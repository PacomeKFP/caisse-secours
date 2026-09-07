import type { CommissionConfig } from '../../types'
import { COMMISSION_SYSTEM, createDefaultCommissionConfig, generateId as newId } from '../storage-constants'
import { MONTH_RE, commissionForSolde, currentMonth, isLegacyCommissionConfig, monthLabel, nextMonth, validateCommissionConfig } from '../domain'
import type { MonthStatus } from '../storage-contract'
import { loadClients, loadCommissions, loadConfig, loadTransactions, storeCommissions, storeConfig, storeTransactions } from './io'

export async function ensureDefaultConfig(): Promise<void> {
  const config = await loadConfig()
  if (config.length === 0 || isLegacyCommissionConfig(config)) {
    await storeConfig(createDefaultCommissionConfig())
  }
}

export const configList = (): Promise<CommissionConfig[]> =>
  loadConfig()

export async function listCommissions(clientId?: string, moisAnnee?: string) {
  const commissions = await loadCommissions()
  return commissions.filter((commission) => {
    if (clientId && commission.clientId !== clientId) return false
    if (moisAnnee && commission.moisAnnee !== moisAnnee) return false
    return true
  })
}

export async function storeCommissionConfig(config: CommissionConfig[]): Promise<void> {
  const error = validateCommissionConfig(config)
  if (error) throw new Error(error)
  const sorted = [...config]
    .sort((a, b) => a.montantMin - b.montantMin)
    .map((tranche, index) => ({ ...tranche, ordre: index + 1 }))
  await storeConfig(sorted)
}

export async function previewMonth(moisAnnee: string) {
  if (!MONTH_RE.test(moisAnnee)) throw new Error('Mois invalide')
  const [config, clients, transactions] = await Promise.all([loadConfig(), loadClients(), loadTransactions()])
  const byId = new Map(clients.map((client) => [client.id, client]))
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
}

export async function collectMonth(moisAnnee: string): Promise<{ collected: number; total: number }> {
  const { previews, alreadyCollected } = await previewMonth(moisAnnee)
  if (alreadyCollected) return { collected: 0, total: 0 }
  const transactions = await loadTransactions()
  const commissions = await loadCommissions()
  const now = new Date().toISOString()
  const label = `Commission ${moisAnnee}`
  let total = 0
  for (const preview of previews) {
    const commissionId = newId()
    for (const transaction of transactions) {
      if (
        transaction.clientId === preview.client.id &&
        transaction.sourceDestination !== COMMISSION_SYSTEM &&
        !transaction.commissionId &&
        transaction.createdAt.startsWith(moisAnnee)
      ) {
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
  await storeTransactions(transactions)
  await storeCommissions(commissions)
  return { collected: previews.length, total }
}

export async function monthStatusList(): Promise<MonthStatus[]> {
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
  const months: MonthStatus[] = []
  let cursor = start
  while (cursor <= end) {
    const entry = stats.get(cursor) ?? { deposits: 0, unmarked: 0 }
    const pending = entry.unmarked > 0
    months.push({ moisAnnee: cursor, label: monthLabel(cursor), collected: !pending, pending, deposits: entry.deposits })
    cursor = nextMonth(cursor)
  }
  return months.reverse()
}

export async function backfillCommissionRefs(): Promise<void> {
  const [transactions, commissions] = await Promise.all([loadTransactions(), loadCommissions()])
  let touched = false
  for (const row of commissions) {
    const recordMonth = row.createdAt.substring(0, 7)
    const recording = transactions.find(
      (t) =>
        t.clientId === row.clientId &&
        t.sourceDestination === COMMISSION_SYSTEM &&
        !t.commissionId &&
        t.createdAt.startsWith(recordMonth) &&
        t.montant === row.commission,
    )
    if (!recording) continue
    recording.commissionId = recording.id
    touched = true
    for (const transaction of transactions) {
      if (
        transaction.clientId === row.clientId &&
        transaction.sourceDestination !== COMMISSION_SYSTEM &&
        !transaction.commissionId &&
        transaction.createdAt.startsWith(row.moisAnnee)
      ) {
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
  if (touched) await storeTransactions(transactions)
}
