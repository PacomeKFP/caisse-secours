import type { AppSettings, Client, Commission, CommissionConfig, Transaction } from '../types'
import { persistGet, persistSet, persistClearAll } from './persist'
import { APP_EXPORT_VERSION, COMMISSION_SYSTEM, STORAGE_KEYS, createDefaultCommissionConfig, generateId as newId, defaultSettings } from './storage-constants'
import { balancesFromTransactions, bucketLabel, commissionForSolde, currentMonth, inExportRange, isLegacyCommissionConfig, isStale, lastActivityOf, looksLikeClients, looksLikeTransactions, monthLabel, nextMatricule, nextMonth, parseSeedDate, sanitizeCommission, sanitizeTransaction, validateCommissionConfig } from './domain'
import { fetchSeedClients, fetchSeedTransactions, migrateLegacyKeys } from './seed'
import type { ExportFilter, FullExport, StorageProvider, TransactionFilter } from './storage-contract'

async function loadClients(): Promise<Client[]> {
  return persistGet<Client[]>(STORAGE_KEYS.clients, [])
}

async function loadTransactions(): Promise<Transaction[]> {
  return persistGet<Transaction[]>(STORAGE_KEYS.transactions, [])
}

async function loadCommissions(): Promise<Commission[]> {
  return persistGet<Commission[]>(STORAGE_KEYS.commissions, [])
}

async function loadConfig(): Promise<CommissionConfig[]> {
  return persistGet<CommissionConfig[]>(STORAGE_KEYS.commissionConfig, [])
}

async function loadSettings(): Promise<AppSettings> {
  return persistGet<AppSettings>(STORAGE_KEYS.settings, defaultSettings())
}

function asValidDate(value: unknown): { date: string; fixed: boolean } {
  if (typeof value !== 'string' || Number.isNaN(new Date(value).getTime())) {
    return { date: parseSeedDate(typeof value === 'string' ? value : undefined), fixed: true }
  }
  return { date: value, fixed: false }
}

async function normalizeStoredClientDates(): Promise<void> {
  const clients = await loadClients()
  let fixed = false
  for (const client of clients) {
    const created = asValidDate(client.createdAt)
    if (created.fixed) {
      client.createdAt = created.date
      fixed = true
    }
    const updated = asValidDate(client.updatedAt)
    if (updated.fixed) {
      client.updatedAt = updated.date
      fixed = true
    }
    if (typeof client.archivedAt === 'string' && Number.isNaN(new Date(client.archivedAt).getTime())) {
      client.archivedAt = parseSeedDate(client.archivedAt)
      fixed = true
    }
  }
  if (fixed) await persistSet(STORAGE_KEYS.clients, clients)
}

function applyTransactionFilter(transactions: Transaction[], filter?: TransactionFilter): Transaction[] {
  if (!filter || filter === 'all') return transactions
  if (filter === 'commission') return transactions.filter((transaction) => transaction.sourceDestination === COMMISSION_SYSTEM)
  if (filter === 'depot') return transactions.filter((transaction) => transaction.type === 'depot')
  return transactions.filter((transaction) => transaction.type === 'retrait' && transaction.sourceDestination !== COMMISSION_SYSTEM)
}

function mergeById<T extends { id: string }>(stored: T[], incoming: T[]): { merged: T[]; imported: number; skipped: number } {
  const known = new Set(stored.map(item => item.id))
  const fresh = incoming.filter(item => !known.has(item.id))
  return { merged: [...stored, ...fresh], imported: fresh.length, skipped: incoming.length - fresh.length }
}

function pushError(errors: string[], message: string): void {
  if (errors.length < 20) errors.push(message)
  else if (errors.length === 20) errors.push('…')
}

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

export const provider: StorageProvider = {
  async init(): Promise<void> {
    migrateLegacyKeys()
    let config = await loadConfig()
    if (config.length === 0 || isLegacyCommissionConfig(config)) {
      config = createDefaultCommissionConfig()
      await persistSet(STORAGE_KEYS.commissionConfig, config)
    }
    await normalizeStoredClientDates()
    await backfillCommissionRefs()
    const settings = await loadSettings()
    if (!settings || !Number.isFinite(settings.archiveDelayMonths)) await persistSet(STORAGE_KEYS.settings, defaultSettings())
    await provider.runAutoArchive()
  },

  async generateMatricule(): Promise<string> {
    return nextMatricule(await loadClients())
  },

  async clients(): Promise<Client[]> {
    return loadClients()
  },

  async saveClient(input): Promise<Client> {
    const client: Client = { ...input, archived: false, archivedAt: null, id: newId(), createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
    const clients = await loadClients()
    clients.push(client)
    await persistSet(STORAGE_KEYS.clients, clients)
    return client
  },

  async archiveClient(id): Promise<void> {
    const clients = await loadClients()
    const client = clients.find((item) => item.id === id)
    if (!client || client.archived) return
    client.archived = true
    client.archivedAt = new Date().toISOString()
    client.updatedAt = client.archivedAt
    await persistSet(STORAGE_KEYS.clients, clients)
  },

  async unarchiveClient(id): Promise<void> {
    const clients = await loadClients()
    const client = clients.find((item) => item.id === id)
    if (!client || !client.archived) return
    client.archived = false
    client.archivedAt = null
    client.updatedAt = new Date().toISOString()
    await persistSet(STORAGE_KEYS.clients, clients)
  },

  async runAutoArchive(): Promise<number> {
    const [clients, transactions, settings] = await Promise.all([loadClients(), loadTransactions(), loadSettings()])
    const delay = settings.archiveDelayMonths || 3
    const grouped = new Map<string, string>()
    for (const transaction of transactions) {
      const latest = grouped.get(transaction.clientId)
      if (!latest || transaction.createdAt > latest) grouped.set(transaction.clientId, transaction.createdAt)
    }
    let archived = 0
    for (const client of clients) {
      if (client.archived) continue
      const activity = grouped.get(client.id) ?? client.createdAt
      if (isStale(activity, delay)) {
        client.archived = true
        client.archivedAt = new Date().toISOString()
        client.updatedAt = client.archivedAt
        archived += 1
      }
    }
    if (archived > 0) await persistSet(STORAGE_KEYS.clients, clients)
    return archived
  },

  async settings(): Promise<AppSettings> {
    return loadSettings()
  },

  async saveSettings(next): Promise<void> {
    const delay = Math.min(24, Math.max(1, Math.round(next.archiveDelayMonths) || 3))
    await persistSet(STORAGE_KEYS.settings, { archiveDelayMonths: delay })
  },

  async importClients(rows) {
    const clients = await loadClients()
    let imported = 0
    let skipped = 0
    const errors: string[] = []
    rows.forEach((row, index) => {
      if (!row.matricule || !row.nom || !row.telephone) {
        pushError(errors, `Ligne ${index + 1}: champs requis manquants`)
        return
      }
      if (clients.some((client) => client.matricule === row.matricule || (row.id && client.id === row.id))) {
        skipped += 1
        return
      }
      const now = new Date().toISOString()
      clients.push({
        id: row.id || newId(),
        matricule: row.matricule,
        nom: row.nom,
        telephone: row.telephone,
        archived: row.archived === true,
        archivedAt: typeof row.archivedAt === 'string' ? parseSeedDate(row.archivedAt) : null,
        createdAt: typeof row.createdAt === 'string' ? parseSeedDate(row.createdAt) : now,
        updatedAt: typeof row.updatedAt === 'string' ? parseSeedDate(row.updatedAt) : now,
      })
      imported += 1
    })
    await persistSet(STORAGE_KEYS.clients, clients)
    return { imported, skipped, errors }
  },

  async importSeedClients() {
    const incoming = await fetchSeedClients()
    return provider.importClients(incoming)
  },

  async importSeedTransactions() {
    const clients = await loadClients()
    const incoming = await fetchSeedTransactions(new Set(clients.map(client => client.id)))
    const stored = await loadTransactions()
    const known = new Set(stored.map(transaction => transaction.id))
    const fresh = incoming.filter(transaction => !known.has(transaction.id))
    if (fresh.length > 0) await persistSet(STORAGE_KEYS.transactions, [...stored, ...fresh])
    return { imported: fresh.length, skipped: incoming.length - fresh.length, errors: [] as string[] }
  },

  async transactions(clientId?, filter?) {
    const transactions = await loadTransactions()
    const scoped = clientId ? transactions.filter((transaction) => transaction.clientId === clientId) : transactions
    return applyTransactionFilter(scoped, filter)
  },

  async saveTransaction(input) {
    if (!Number.isFinite(input.montant) || input.montant <= 0) throw new Error('Montant invalide')
    const { commissionId: _locked, ...editable } = input as typeof input & { commissionId?: unknown }
    const transaction: Transaction = {
      ...editable,
      id: newId(),
      commissionCollected: false,
      commissionId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    }
    const transactions = await loadTransactions()
    transactions.push(transaction)
    await persistSet(STORAGE_KEYS.transactions, transactions)
    const clients = await loadClients()
    const client = clients.find((item) => item.id === transaction.clientId)
    if (client?.archived) {
      client.archived = false
      client.archivedAt = null
      client.updatedAt = transaction.createdAt
      await persistSet(STORAGE_KEYS.clients, clients)
    }
    return transaction
  },

  async updateTransaction(id, patch) {
    const transactions = await loadTransactions()
    const index = transactions.findIndex((transaction) => transaction.id === id)
    if (index === -1) return null
    const current = transactions[index]
    if (current.commissionId) throw new Error('Transaction verrouillée : mois déjà collecté')
    const { commissionId: _locked, ...safePatch } = patch as typeof patch & { commissionId?: unknown }
    transactions[index] = { ...current, ...safePatch, updatedAt: new Date().toISOString() }
    await persistSet(STORAGE_KEYS.transactions, transactions)
    return transactions[index]
  },

  async deleteTransaction(id) {
    const transactions = await loadTransactions()
    const index = transactions.findIndex((transaction) => transaction.id === id)
    if (index === -1) return false
    if (transactions[index].commissionId) throw new Error('Transaction verrouillée : mois déjà collecté')
    transactions.splice(index, 1)
    await persistSet(STORAGE_KEYS.transactions, transactions)
    return true
  },

  async balances(clientId) {
    const transactions = await loadTransactions()
    return balancesFromTransactions(transactions.filter((transaction) => transaction.clientId === clientId))
  },

  async clientsWithBalance() {
    const [clients, transactions] = await Promise.all([loadClients(), loadTransactions()])
    const grouped = new Map<string, Transaction[]>()
    for (const transaction of transactions) {
      const list = grouped.get(transaction.clientId)
      if (list) list.push(transaction)
      else grouped.set(transaction.clientId, [transaction])
    }
    return clients.map((client) => {
      const owned = grouped.get(client.id) ?? []
      return { ...client, ...balancesFromTransactions(owned), lastActivityAt: lastActivityOf(owned, client.createdAt) }
    })
  },

  async commissionConfig() {
    return loadConfig()
  },

  async saveCommissionConfig(config) {
    const error = validateCommissionConfig(config)
    if (error) throw new Error(error)
    const sorted = [...config].sort((a, b) => a.montantMin - b.montantMin).map((tranche, index) => ({ ...tranche, ordre: index + 1 }))
    await persistSet(STORAGE_KEYS.commissionConfig, sorted)
  },

  async previewCommissions(moisAnnee) {
    if (!MONTH_RE.test(moisAnnee)) throw new Error('Mois invalide')
    const [config, clients, transactions] = await Promise.all([loadConfig(), getClients(), loadTransactions()])
    const byId = new Map(clients.map(client => [client.id, client]))
    const sums = new Map<string, number>()
    for (const transaction of transactions) {
      if (transaction.type !== 'depot' || transaction.sourceDestination === COMMISSION_SYSTEM) continue
      if (!transaction.createdAt.startsWith(moisAnnee)) continue
      if (transaction.commissionId) continue
      sums.set(transaction.clientId, (sums.get(transaction.clientId) ?? 0) + transaction.montant)
    }
    if (sums.size === 0) return { previews: [], alreadyCollected: true }
    const previews = []
    for (const [clientId, depotsMois] of sums) {
      const client = byId.get(clientId)
      if (!client || depotsMois <= 0) continue
      const { commission, tranche } = commissionForSolde(depotsMois, config)
      if (commission > 0 && tranche) previews.push({ client, depotsMois, commission, tranche })
    }
    if (previews.length === 0) return { previews: [], alreadyCollected: true }
    return { previews, alreadyCollected: false }
  },

  async collectCommissions(moisAnnee) {
    const { previews, alreadyCollected } = await provider.previewCommissions(moisAnnee)
    if (alreadyCollected) return { collected: 0, total: 0 }
    const transactions = await loadTransactions()
    const commissions = await loadCommissions()
    const now = new Date().toISOString()
    let total = 0
    for (const preview of previews) {
      const label = `Commission ${moisAnnee}`
      const commissionId = newId()
      for (const transaction of transactions) {
        if (transaction.clientId === preview.client.id &&
            transaction.sourceDestination !== COMMISSION_SYSTEM &&
            !transaction.commissionId &&
            transaction.createdAt.startsWith(moisAnnee)) {
          transaction.commissionId = commissionId
        }
      }
      transactions.push({
        id: commissionId,
        clientId: preview.client.id,
        type: 'retrait',
        montant: preview.commission,
        description: label,
        sourceDestination: COMMISSION_SYSTEM,
        commissionCollected: true,
        commissionId,
        createdAt: now,
        updatedAt: now,
      })
      commissions.push({
        id: newId(),
        clientId: preview.client.id,
        montantTotal: preview.depotsMois,
        commission: preview.commission,
        label,
        type: 'mensuelle',
        moisAnnee,
        createdAt: now,
        updatedAt: now,
      })
      total += preview.commission
    }
    await persistSet(STORAGE_KEYS.transactions, transactions)
    await persistSet(STORAGE_KEYS.commissions, commissions)
    return { collected: previews.length, total }
  },

  async monthStatus() {
    const transactions = await loadTransactions()
    const stats = new Map<string, { deposits: number; unmarked: number }>()
    let oldest: string | null = null
    for (const transaction of transactions) {
      if (transaction.sourceDestination === COMMISSION_SYSTEM) continue
      const month = transaction.createdAt.substring(0, 7)
      if (!MONTH_RE.test(month)) continue
      if (!oldest || month < oldest) oldest = month
      if (transaction.type !== 'depot') continue
      const entry = stats.get(month) ?? { deposits: 0, unmarked: 0 }
      entry.deposits += 1
      if (!transaction.commissionId) entry.unmarked += 1
      stats.set(month, entry)
    }
    const start = oldest ?? currentMonth()
    const end = currentMonth()
    const months = []
    let cursor = start
    while (cursor <= end) {
      const entry = stats.get(cursor) ?? { deposits: 0, unmarked: 0 }
      const pending = entry.unmarked > 0
      months.push({ moisAnnee: cursor, label: monthLabel(cursor), collected: !pending, pending, deposits: entry.deposits })
      cursor = nextMonth(cursor)
    }
    return months.reverse()
  },

  async commissions(clientId?, moisAnnee?) {
    const commissions = await loadCommissions()
    return commissions.filter((commission) => {
      if (clientId && commission.clientId !== clientId) return false
      if (moisAnnee && commission.moisAnnee !== moisAnnee) return false
      return true
    })
  },

  async clearAllData(): Promise<void> {
    await persistClearAll()
  },

  async importBackup(data) {
    const doc = (data !== null && typeof data === 'object' && !Array.isArray(data) ? data : {}) as Record<string, unknown>
    const rawList = (value: unknown): unknown[] => (Array.isArray(value) ? value : [])
    let clientRows = rawList(doc.clients)
    let transactionRows = rawList(doc.transactions)
    const commissionRows = rawList(doc.commissions)
    if (Array.isArray(data)) {
      if (data.length > 0 && looksLikeClients(data)) clientRows = data
      else if (data.length > 0 && looksLikeTransactions(data)) transactionRows = data
    }
    if (clientRows.length === 0 && transactionRows.length === 0 && commissionRows.length === 0) {
      throw new Error('Format non reconnu')
    }
    const errors: string[] = []
    let imported = 0
    let skipped = 0
    if (clientRows.length > 0) {
      const result = await provider.importClients(clientRows as Array<Partial<Client> & { matricule: string; nom: string; telephone: string }>)
      imported += result.imported
      skipped += result.skipped
      result.errors.forEach(error => pushError(errors, error))
    }
    const validIds = new Set((await loadClients()).map(client => client.id))
    if (transactionRows.length > 0) {
      const clean = transactionRows
        .map(row => sanitizeTransaction(row, validIds))
        .filter((transaction): transaction is Transaction => transaction !== null)
      skipped += transactionRows.length - clean.length
      const stored = await loadTransactions()
      const merged = mergeById(stored, clean)
      if (merged.imported > 0) await persistSet(STORAGE_KEYS.transactions, merged.merged)
      imported += merged.imported
      skipped += merged.skipped
    }
    if (commissionRows.length > 0) {
      const clean = commissionRows
        .map(row => sanitizeCommission(row, validIds))
        .filter((commission): commission is Commission => commission !== null)
      skipped += commissionRows.length - clean.length
      const stored = await loadCommissions()
      const merged = mergeById(stored, clean)
      if (merged.imported > 0) await persistSet(STORAGE_KEYS.commissions, merged.merged)
      imported += merged.imported
      skipped += merged.skipped
    }
    const rawConfig = doc.commissionConfig
    if (Array.isArray(rawConfig) && rawConfig.length > 0) {
      try {
        await provider.saveCommissionConfig(rawConfig as CommissionConfig[])
      } catch (error) {
        pushError(errors, error instanceof Error ? error.message : 'Barème invalide')
      }
    }
    const rawSettings = doc.settings as { archiveDelayMonths?: unknown } | undefined
    if (rawSettings && Number.isFinite(Number(rawSettings.archiveDelayMonths))) {
      await provider.saveSettings({ archiveDelayMonths: Number(rawSettings.archiveDelayMonths) })
    }
    return { imported, skipped, errors }
  },

  async exportAll(filter?) {
    const [clients, transactions, commissions, commissionConfig, settings] = await Promise.all([
      loadClients(),
      loadTransactions(),
      loadCommissions(),
      loadConfig(),
      loadSettings(),
    ])
    const keptTransactions = transactions.filter((transaction) => inExportRange(transaction.createdAt, filter?.from, filter?.to))
    const keptCommissions = commissions.filter((commission) => inExportRange(commission.createdAt, filter?.from, filter?.to))
    const payload: FullExport = {
      clients,
      transactions: keptTransactions,
      commissions: keptCommissions,
      commissionConfig,
      settings,
      metadata: {
        exportDate: new Date().toISOString(),
        source: 'mobile',
        version: APP_EXPORT_VERSION,
        total: clients.length + keptTransactions.length + keptCommissions.length,
      },
    }
    return payload
  },

  async insights() {
    const [clients, transactions, commissions] = await Promise.all([loadClients(), loadTransactions(), loadCommissions()])
    const now = Date.now()
    const day = 24 * 60 * 60 * 1000
    const month = 30 * day
    const midnight = new Date()
    midnight.setHours(0, 0, 0, 0)
    const midnightTime = midnight.getTime()
    const startOf = (iso: string) => {
      const date = new Date(iso)
      date.setHours(0, 0, 0, 0)
      return date.getTime()
    }
    const daily7 = Array.from({ length: 7 }, (_, index) => {
      const time = midnightTime - (6 - index) * day
      return {
        label: new Date(time).toLocaleDateString('fr-FR', { weekday: 'narrow' }),
        total: 0,
      }
    })
    let collected7 = 0
    let collected30 = 0
    let depots30 = 0
    let retraits30 = 0
    let transactions30 = 0
    let ticketSum30 = 0
    let totalNet = 0
    let totalBrut = 0
    const activeIds = new Set<string>()
    for (const transaction of transactions) {
      if (transaction.sourceDestination === COMMISSION_SYSTEM) {
        totalNet -= transaction.montant
        continue
      }
      const age = now - new Date(transaction.createdAt).getTime()
      if (transaction.type === 'depot') {
        totalBrut += transaction.montant
        totalNet += transaction.montant
        if (age <= 7 * day) collected7 += transaction.montant
        if (age <= month) {
          collected30 += transaction.montant
          depots30 += transaction.montant
        }
        const slot = Math.floor((midnightTime - startOf(transaction.createdAt)) / day)
        if (slot >= 0 && slot < 7) daily7[6 - slot].total += transaction.montant
      } else {
        totalBrut -= transaction.montant
        totalNet -= transaction.montant
        if (age <= month) retraits30 += transaction.montant
      }
      if (age <= month) {
        transactions30 += 1
        ticketSum30 += transaction.montant
        activeIds.add(transaction.clientId)
      }
    }
    const currentMonth = new Date().toISOString().substring(0, 7)
    return {
      totalNet,
      totalBrut,
      collected7,
      collected30,
      depots30,
      retraits30,
      commissionsMois: commissions.filter(commission => commission.moisAnnee === currentMonth).reduce((sum, commission) => sum + commission.commission, 0),
      transactions30,
      ticketMoyen30: transactions30 === 0 ? 0 : Math.round(ticketSum30 / transactions30),
      nouveaux30: clients.filter((client) => now - new Date(client.createdAt).getTime() <= month).length,
      actifs30: activeIds.size,
      archives: clients.filter((client) => client.archived).length,
      daily7,
    }
  },

  async periodStats(fromISO, toISO) {
    const [clients, transactions, commissions] = await Promise.all([loadClients(), loadTransactions(), loadCommissions()])
    const from = new Date(fromISO).getTime()
    const to = new Date(toISO).getTime()
    const span = Math.max(1, to - from)
    const day = 24 * 60 * 60 * 1000
    const bucketMs = span <= 1.5 * day ? 6 * 60 * 60 * 1000 : span <= 8 * day ? day : span <= 35 * day ? 3 * day : 7 * day
    const count = Math.max(1, Math.ceil(span / bucketMs))
    const buckets = Array.from({ length: count }, (_, index) => ({
      label: bucketLabel(from + index * bucketMs, bucketMs),
      total: 0,
    }))
    let depots = 0
    let retraits = 0
    let txCount = 0
    const collectedIds = new Set<string>()
    for (const transaction of transactions) {
      if (transaction.sourceDestination === COMMISSION_SYSTEM) continue
      const time = new Date(transaction.createdAt).getTime()
      if (time < from || time > to) continue
      txCount += 1
      if (transaction.type === 'depot') {
        depots += transaction.montant
        collectedIds.add(transaction.clientId)
        const slot = Math.min(count - 1, Math.floor((time - from) / bucketMs))
        buckets[slot].total += transaction.montant
      } else {
        retraits += transaction.montant
      }
    }
    const collectedMonths = new Set<string>()
    for (const commission of commissions) collectedMonths.add(commission.moisAnnee)
    for (const transaction of transactions) {
      if (transaction.sourceDestination === COMMISSION_SYSTEM) collectedMonths.add(transaction.createdAt.substring(0, 7))
    }
    const mois = []
    let cursor = fromISO.substring(0, 7)
    const last = toISO.substring(0, 7)
    while (cursor <= last) {
      mois.push({
        moisAnnee: cursor,
        label: monthLabel(cursor),
        collected: collectedMonths.has(cursor),
        montant: commissions.filter(commission => commission.moisAnnee === cursor).reduce((sum, commission) => sum + commission.commission, 0),
      })
      cursor = nextMonth(cursor)
    }
    const preview = await provider.previewCommissions(currentMonth())
    return {
      depots,
      retraits,
      net: depots - retraits,
      nouveaux: clients.filter(client => {
        const created = new Date(client.createdAt).getTime()
        return created >= from && created <= to
      }).length,
      collectes: collectedIds.size,
      transactions: txCount,
      theoriques: preview.previews.reduce((sum, item) => sum + item.commission, 0),
      theoriquesClients: preview.previews.length,
      mois,
      series: buckets,
    }
  },
}

async function backfillCommissionRefs(): Promise<void> {
  const [transactions, commissions] = await Promise.all([loadTransactions(), loadCommissions()])
  let touched = false
  for (const row of commissions) {
    const recordMonth = row.createdAt.substring(0, 7)
    const recording = transactions.find(transaction =>
      transaction.clientId === row.clientId &&
      transaction.sourceDestination === COMMISSION_SYSTEM &&
      !transaction.commissionId &&
      transaction.createdAt.startsWith(recordMonth) &&
      transaction.montant === row.commission)
    if (!recording) continue
    recording.commissionId = recording.id
    touched = true
    for (const transaction of transactions) {
      if (transaction.clientId === row.clientId &&
          transaction.sourceDestination !== COMMISSION_SYSTEM &&
          !transaction.commissionId &&
          transaction.createdAt.startsWith(row.moisAnnee)) {
        transaction.commissionId = recording.id
        touched = true
      }
    }
  }
  for (const transaction of transactions) {
    if (transaction.sourceDestination === COMMISSION_SYSTEM && !transaction.commissionId) {
      transaction.commissionId = transaction.id
      touched = true
    }
  }
  if (touched) await persistSet(STORAGE_KEYS.transactions, transactions)
}

export const initDB = () => provider.init()
export const generateId = () => newId()
export const generateMatricule = () => provider.generateMatricule()
export const getClients = () => provider.clients()
export const saveClient = (input: Omit<Client, 'id' | 'createdAt' | 'updatedAt' | 'archived' | 'archivedAt'>) => provider.saveClient(input)
export const archiveClient = (id: string) => provider.archiveClient(id)
export const unarchiveClient = (id: string) => provider.unarchiveClient(id)
export const runAutoArchive = () => provider.runAutoArchive()
export const getSettings = () => provider.settings()
export const saveSettings = (settings: AppSettings) => provider.saveSettings(settings)
export const importSeedClients = () => provider.importSeedClients()
export const importSeedTransactions = () => provider.importSeedTransactions()
export const getTransactions = (clientId?: string, filter?: TransactionFilter) => provider.transactions(clientId, filter)
export const saveTransaction = (input: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'commissionCollected' | 'commissionId'>) => provider.saveTransaction(input)
export const updateTransaction = (id: string, patch: Partial<Pick<Transaction, 'type' | 'montant' | 'description' | 'sourceDestination'>>) => provider.updateTransaction(id, patch)
export const deleteTransaction = (id: string) => provider.deleteTransaction(id)
export const calculateClientBalances = (clientId: string) => provider.balances(clientId)
export const getClientsWithBalance = () => provider.clientsWithBalance()
export const getCommissionConfig = () => provider.commissionConfig()
export const saveCommissionConfig = (config: CommissionConfig[]) => provider.saveCommissionConfig(config)
export const calculateCommission = (soldeBrut: number, config: CommissionConfig[]) => commissionForSolde(soldeBrut, config)
export const previewCommissions = (moisAnnee: string) => provider.previewCommissions(moisAnnee)
export const collectCommissions = (moisAnnee: string) => provider.collectCommissions(moisAnnee)
export const getMonthStatus = () => provider.monthStatus()
export const getCommissions = (clientId?: string, moisAnnee?: string) => provider.commissions(clientId, moisAnnee)
export const getInsights = () => provider.insights()
export const getPeriodStats = (fromISO: string, toISO: string) => provider.periodStats(fromISO, toISO)
export const importBackup = (data: unknown) => provider.importBackup(data)
export const clearAllData = () => provider.clearAllData()
export const exportAllData = (filter?: ExportFilter) => provider.exportAll(filter)
