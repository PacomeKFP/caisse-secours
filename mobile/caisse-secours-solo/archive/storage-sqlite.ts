import { CapacitorSQLite, SQLiteDBConnection } from '@capacitor-community/sqlite'
import type { Client, Transaction, CommissionConfig, Commission, ClientWithBalance, CommissionPreview } from '../types'
import { monthLabel, nextMonth } from './domain'

let db: SQLiteDBConnection | null = null
let dbReadyResolve: (() => void) | null = null

const DATABASE_NAME = 'caisse-secours.db'
const DB_INIT_TIMEOUT = 10000 // 10 seconds timeout

// Create a promise that resolves when DB is ready
function createDbReadyPromise() {
  return new Promise<void>((resolve) => {
    dbReadyResolve = resolve
    // Add timeout to prevent infinite waiting
    setTimeout(() => {
      if (dbReadyResolve) {
        console.warn('Database initialization timeout - proceeding anyway')
        dbReadyResolve()
        dbReadyResolve = null
      }
    }, DB_INIT_TIMEOUT)
  })
}

const dbReady: Promise<void> = createDbReadyPromise()

// Generate unique ID
export const generateId = (): string => Math.random().toString(36).substring(2) + Date.now().toString(36)

// Initialize database and create tables if not exist
export async function initDB(): Promise<void> {
  try {
    // Skip DB initialization on web platform (dev mode)
    if (typeof window !== 'undefined' && !window.location.protocol.includes('capacitor')) {
      console.warn('Running on web platform - skipping SQLite initialization')
      // Signal ready even on web platform
      if (dbReadyResolve) {
        dbReadyResolve()
        dbReadyResolve = null
      }
      return
    }

    db = (await CapacitorSQLite.open({
      database: DATABASE_NAME
    })) as unknown as SQLiteDBConnection

    // Create tables
    await db!.execute(`
      CREATE TABLE IF NOT EXISTS clients (
        id TEXT PRIMARY KEY,
        matricule TEXT NOT NULL,
        nom TEXT NOT NULL,
        telephone TEXT NOT NULL,
        archived INTEGER NOT NULL DEFAULT 0,
        archived_at TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS transactions (
        id TEXT PRIMARY KEY,
        client_id TEXT NOT NULL,
        type TEXT NOT NULL,
        montant REAL NOT NULL,
        description TEXT,
        source_destination TEXT NOT NULL,
        commission_id TEXT,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY(client_id) REFERENCES clients(id)
      );

      CREATE TABLE IF NOT EXISTS commissions (
        id TEXT PRIMARY KEY,
        client_id TEXT NOT NULL REFERENCES clients(id) ON DELETE CASCADE,
        montant_total REAL NOT NULL,
        commission REAL NOT NULL,
        label TEXT NOT NULL,
        type TEXT NOT NULL DEFAULT 'mensuelle',
        mois_annee TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS commission_config (
        id TEXT PRIMARY KEY,
        montant_min REAL NOT NULL,
        montant_max REAL,
        montant REAL NOT NULL,
        ordre INTEGER NOT NULL
      );

      CREATE TABLE IF NOT EXISTS settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_transactions_client_id ON transactions(client_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);
    `)

    for (const migration of [
      'ALTER TABLE clients ADD COLUMN archived INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE clients ADD COLUMN archived_at TEXT',
      'ALTER TABLE transactions ADD COLUMN commission_id TEXT',
    ]) {
      try {
        await db!.execute(migration)
      } catch {
        /* colonne déjà présente */
      }
    }

    // Seed commission_config si vide
    const configCount = await db!.query('SELECT COUNT(*) as count FROM commission_config')
    const count = configCount.values?.[0]?.count ?? configCount.values?.[0]?.[0] ?? 0
    if (Number(count) === 0) {
      const defaultConfig = [
        { id: generateId(), montant_min: 0, montant_max: 20000, montant: 500, ordre: 1 },
        { id: generateId(), montant_min: 20001, montant_max: 50000, montant: 1000, ordre: 2 },
        { id: generateId(), montant_min: 50001, montant_max: 75000, montant: 1500, ordre: 3 },
        { id: generateId(), montant_min: 75001, montant_max: 100000, montant: 2000, ordre: 4 },
        { id: generateId(), montant_min: 100001, montant_max: 300000, montant: 3000, ordre: 5 },
        { id: generateId(), montant_min: 300001, montant_max: null, montant: 5000, ordre: 6 },
      ]
      for (const c of defaultConfig) {
        await db!.run(
          `INSERT INTO commission_config (id, montant_min, montant_max, montant, ordre) VALUES (?, ?, ?, ?, ?)`,
          [c.id, c.montant_min, c.montant_max, c.montant, c.ordre]
        )
      }
    }

    console.log('Database initialized successfully')
    // Signal that database is ready
    if (dbReadyResolve) {
      dbReadyResolve()
      dbReadyResolve = null
    }
  } catch (error) {
    console.error('Failed to initialize database:', error)
    // Mark as ready even on error so app doesn't hang
    if (dbReadyResolve) {
      dbReadyResolve()
      dbReadyResolve = null
    }
  }
}

// Export a function to wait for database to be ready
export async function waitForDB(): Promise<void> {
  return dbReady
}

function getDB(): SQLiteDBConnection | null {
  return db
}

// Helper: map a SQLite row (object) to Client
function rowToClient(row: Record<string, unknown>): Client {
  return {
    id: row.id as string,
    matricule: row.matricule as string,
    nom: row.nom as string,
    telephone: row.telephone as string,
    archived: Number(row.archived ?? 0) === 1,
    archivedAt: (row.archived_at as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  }
}

// Helper: map a SQLite row (object) to Transaction
function rowToTransaction(row: Record<string, unknown>): Transaction {
  return {
    id: row.id as string,
    clientId: row.client_id as string,
    type: row.type as 'depot' | 'retrait',
    montant: row.montant as number,
    description: row.description as string | undefined,
    sourceDestination: row.source_destination as string,
    commissionCollected: (row.source_destination as string) === 'COMMISSION_SYSTEM',
    commissionId: (row.commission_id as string | null) ?? null,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  }
}

// Helper: map a SQLite row (object) to CommissionConfig
function rowToCommissionConfig(row: Record<string, unknown>): CommissionConfig {
  return {
    id: row.id as string,
    montantMin: row.montant_min as number,
    montantMax: (row.montant_max as number | null) ?? null,
    montant: row.montant as number,
    ordre: row.ordre as number,
  }
}

// Helper: map a SQLite row (object) to Commission
function rowToCommission(row: Record<string, unknown>): Commission {
  return {
    id: row.id as string,
    clientId: row.client_id as string,
    montantTotal: row.montant_total as number,
    commission: row.commission as number,
    label: row.label as string,
    type: row.type as 'mensuelle',
    moisAnnee: row.mois_annee as string,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  }
}

// GENERATE MATRICULE
export async function generateMatricule(): Promise<string> {
  const db = getDB()
  if (!db) return 'SN001'
  try {
    const result = await db.query('SELECT matricule FROM clients')
    const rows = result.values || []
    if (rows.length === 0) return 'SN001'
    let prefix = 'SN'
    let max = 0
    for (const row of rows) {
      const value = String(row.matricule ?? row[0] ?? '')
      const match = value.match(/^([A-Z]*)(\d+)$/)
      if (!match) continue
      prefix = match[1] || prefix
      max = Math.max(max, parseInt(match[2], 10))
    }
    return `${prefix}${String(max + 1).padStart(3, '0')}`
  } catch (error) {
    console.error('Error generating matricule:', error)
    return 'SN001'
  }
}

// CLIENTS
export async function getClients(): Promise<Client[]> {
  const db = getDB()
  if (!db) return [] // Database not available (web platform)
  try {
    const result = await db.query('SELECT * FROM clients ORDER BY created_at DESC')
    return (result.values || []).map(rowToClient)
  } catch (error) {
    console.error('Error fetching clients:', error)
    return []
  }
}

export async function saveClient(client: Omit<Client, 'id' | 'createdAt' | 'updatedAt' | 'archived' | 'archivedAt'>): Promise<Client> {
  const db = getDB()
  if (!db) throw new Error('Database not initialized') // Cannot save on web platform
  try {
    const newClient: Client = {
      ...client,
      archived: false,
      archivedAt: null,
      id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    await db.run(
      `INSERT INTO clients (id, matricule, nom, telephone, archived, archived_at, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [newClient.id, newClient.matricule, newClient.nom, newClient.telephone, 0, null, newClient.createdAt, newClient.updatedAt]
    )

    return newClient
  } catch (error) {
    console.error('Error saving client:', error)
    throw error
  }
}

export async function archiveClient(id: string): Promise<void> {
  const db = getDB()
  if (!db) throw new Error('Database not initialized')
  const now = new Date().toISOString()
  await db.run('UPDATE clients SET archived = 1, archived_at = ?, updated_at = ? WHERE id = ?', [now, now, id])
}

export async function unarchiveClient(id: string): Promise<void> {
  const db = getDB()
  if (!db) throw new Error('Database not initialized')
  await db.run('UPDATE clients SET archived = 0, archived_at = NULL, updated_at = ? WHERE id = ?', [new Date().toISOString(), id])
}

export async function getSettings(): Promise<{ archiveDelayMonths: number }> {
  const db = getDB()
  if (!db) return { archiveDelayMonths: 3 }
  try {
    const result = await db.query('SELECT value FROM settings WHERE key = ?', ['archiveDelayMonths'])
    const raw = result.values?.[0]?.value ?? result.values?.[0]?.[0]
    const delay = Number(raw)
    return { archiveDelayMonths: Number.isFinite(delay) ? Math.min(24, Math.max(1, Math.round(delay))) : 3 }
  } catch {
    return { archiveDelayMonths: 3 }
  }
}

export async function saveSettings(settings: { archiveDelayMonths: number }): Promise<void> {
  const db = getDB()
  if (!db) throw new Error('Database not initialized')
  const delay = Math.min(24, Math.max(1, Math.round(settings.archiveDelayMonths) || 3))
  await db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', ['archiveDelayMonths', String(delay)])
}

export async function importClients(clientsData: Array<{
  id?: string
  matricule: string
  nom: string
  telephone: string
  createdAt?: string
  updatedAt?: string
}>): Promise<{ imported: number; skipped: number; errors: string[] }> {
  const db = getDB()
  if (!db) return { imported: 0, skipped: 0, errors: ['Database not initialized'] } // Cannot import on web platform

  let imported = 0
  let skipped = 0
  const errors: string[] = []

  try {
    for (let i = 0; i < clientsData.length; i++) {
      const clientData = clientsData[i]
      try {
        if (!clientData.matricule || !clientData.nom || !clientData.telephone) {
          errors.push(`Ligne ${i + 1}: Champs requis manquants`)
          continue
        }

        const existing = await db.query(
          'SELECT id FROM clients WHERE matricule = ? OR id = ?',
          [clientData.matricule, clientData.id || '']
        )

        if (existing.values && existing.values.length > 0) {
          skipped++
          continue
        }

        const clientId = clientData.id || generateId()
        const createdAt = clientData.createdAt || new Date().toISOString()
        const updatedAt = clientData.updatedAt || new Date().toISOString()

        await db.run(
          `INSERT INTO clients (id, matricule, nom, telephone, archived, archived_at, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
          [clientId, clientData.matricule, clientData.nom, clientData.telephone, 0, null, createdAt, updatedAt]
        )

        imported++
      } catch (error) {
        errors.push(`Ligne ${i + 1}: ${error instanceof Error ? error.message : 'Erreur inconnue'}`)
      }
    }
  } catch (error) {
    console.error('Error importing clients:', error)
    throw error
  }

  return { imported, skipped, errors }
}

// CALCULATE BALANCES
export async function calculateClientBalances(clientId: string): Promise<{
  soldeBrut: number
  soldeNet: number
  totalDepots: number
  totalRetraits: number
  totalCommissions: number
}> {
  const db = getDB()
  if (!db) return { totalDepots: 0, totalRetraits: 0, totalCommissions: 0, soldeBrut: 0, soldeNet: 0 } // Database not available (web platform)

  const depots = await db.query(
    `SELECT COALESCE(SUM(montant), 0) as total FROM transactions WHERE client_id = ? AND type = 'depot'`,
    [clientId]
  )
  const retraits = await db.query(
    `SELECT COALESCE(SUM(montant), 0) as total FROM transactions WHERE client_id = ? AND type = 'retrait' AND source_destination != 'COMMISSION_SYSTEM'`,
    [clientId]
  )
  const commissions = await db.query(
    `SELECT COALESCE(SUM(montant), 0) as total FROM transactions WHERE client_id = ? AND source_destination = 'COMMISSION_SYSTEM'`,
    [clientId]
  )

  const totalDepots = Number(depots.values?.[0]?.total ?? depots.values?.[0]?.[0] ?? 0)
  const totalRetraits = Number(retraits.values?.[0]?.total ?? retraits.values?.[0]?.[0] ?? 0)
  const totalCommissions = Number(commissions.values?.[0]?.total ?? commissions.values?.[0]?.[0] ?? 0)

  return {
    totalDepots,
    totalRetraits,
    totalCommissions,
    soldeBrut: totalDepots - totalRetraits,
    soldeNet: totalDepots - totalRetraits - totalCommissions
  }
}

// Compatibilité ancienne API
export async function calculateClientBalance(clientId: string): Promise<number> {
  const balances = await calculateClientBalances(clientId)
  return balances.soldeBrut
}

export async function getClientsWithBalance(): Promise<ClientWithBalance[]> {
  const clients = await getClients()
  return Promise.all(
    clients.map(async (client) => {
      const balances = await calculateClientBalances(client.id)
      const db = getDB()
      let lastActivityAt: string | null = client.createdAt
      if (db) {
        try {
          const result = await db.query('SELECT MAX(created_at) as latest FROM transactions WHERE client_id = ?', [client.id])
          lastActivityAt = (result.values?.[0]?.latest as string | null) ?? client.createdAt
        } catch {
          lastActivityAt = client.createdAt
        }
      }
      return { ...client, ...balances, lastActivityAt }
    })
  )
}

// TRANSACTIONS
export async function getTransactions(
  clientId?: string,
  filter?: 'all' | 'depot' | 'retrait' | 'commission'
): Promise<Transaction[]> {
  const db = getDB()
  if (!db) return [] // Database not available (web platform)
  try {
    let query = 'SELECT * FROM transactions WHERE 1=1'
    const params: (string | number)[] = []

    if (clientId) {
      query += ' AND client_id = ?'
      params.push(clientId)
    }

    if (filter === 'depot') {
      query += " AND type = 'depot'"
    } else if (filter === 'retrait') {
      query += " AND type = 'retrait' AND source_destination != 'COMMISSION_SYSTEM'"
    } else if (filter === 'commission') {
      query += " AND source_destination = 'COMMISSION_SYSTEM'"
    }

    query += ' ORDER BY created_at DESC'
    const result = await db.query(query, params)
    return (result.values || []).map(rowToTransaction)
  } catch (error) {
    console.error('Error fetching transactions:', error)
    return []
  }
}

export async function saveTransaction(transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'commissionCollected' | 'commissionId'>): Promise<Transaction> {
  const db = getDB()
  if (!db) throw new Error('Database not initialized')
  if (!Number.isFinite(transaction.montant) || transaction.montant <= 0) throw new Error('Montant invalide')
  try {
    const newTransaction: Transaction = {
      ...transaction,
      id: generateId(),
      commissionCollected: false,
      commissionId: null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    await db.run(
      `INSERT INTO transactions (id, client_id, type, montant, description, source_destination, commission_id, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newTransaction.id,
        newTransaction.clientId,
        newTransaction.type,
        newTransaction.montant,
        newTransaction.description || '',
        newTransaction.sourceDestination,
        null,
        newTransaction.createdAt,
        newTransaction.updatedAt
      ]
    )

    await db.run('UPDATE clients SET archived = 0, archived_at = NULL, updated_at = ? WHERE id = ? AND archived = 1', [newTransaction.createdAt, newTransaction.clientId])

    return newTransaction
  } catch (error) {
    console.error('Error saving transaction:', error)
    throw error
  }
}

export async function isMonthCommissionsCollected(moisAnnee: string): Promise<boolean> {
  const db = getDB()
  if (!db) return false
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(moisAnnee)) return false
  const pending = await db.query(
    "SELECT COUNT(*) as count FROM transactions WHERE substr(created_at, 1, 7) = ? AND type = 'depot' AND source_destination != 'COMMISSION_SYSTEM' AND (commission_id IS NULL OR commission_id = '')",
    [moisAnnee],
  )
  return Number(pending.values?.[0]?.count ?? 0) === 0
}

export async function getMonthStatus(): Promise<Array<{ moisAnnee: string; label: string; collected: boolean; pending: boolean; deposits: number }>> {
  const db = getDB()
  if (!db) return []
  const rows = await db.query("SELECT substr(created_at, 1, 7) as month, COUNT(*) as deposits, SUM(CASE WHEN commission_id IS NULL OR commission_id = '' THEN 1 ELSE 0 END) as unmarked FROM transactions WHERE source_destination != 'COMMISSION_SYSTEM' AND type = 'depot' GROUP BY month")
  const byMonth = new Map<string, { deposits: number; unmarked: number }>()
  let oldest = ''
  for (const row of rows.values || []) {
    const month = String(row.month ?? row[0] ?? '')
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) continue
    if (!oldest || month < oldest) oldest = month
    byMonth.set(month, { deposits: Number(row.deposits ?? 0), unmarked: Number(row.unmarked ?? 0) })
  }
  const oldestAll = await db.query("SELECT substr(MIN(created_at), 1, 7) as month FROM transactions WHERE source_destination != 'COMMISSION_SYSTEM'")
  const oldestTx = String(oldestAll.values?.[0]?.month ?? oldestAll.values?.[0]?.[0] ?? '')
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(oldestTx) && (!oldest || oldestTx < oldest)) oldest = oldestTx
  const start = oldest || new Date().toISOString().substring(0, 7)
  const end = new Date().toISOString().substring(0, 7)
  const result = []
  let cursor = start
  while (cursor <= end) {
    const entry = byMonth.get(cursor) ?? { deposits: 0, unmarked: 0 }
    const pending = entry.unmarked > 0
    result.push({ moisAnnee: cursor, label: monthLabel(cursor), collected: !pending, pending, deposits: entry.deposits })
    cursor = nextMonth(cursor)
  }
  return result.reverse()
}

export async function updateTransaction(id: string, patch: Partial<Pick<Transaction, 'type' | 'montant' | 'description' | 'sourceDestination'>>): Promise<Transaction | null> {
  const db = getDB()
  if (!db) throw new Error('Database not initialized')
  const current = await db.query('SELECT * FROM transactions WHERE id = ?', [id])
  const row = current.values?.[0]
  if (!row) return null
  const existing = rowToTransaction(row)
  if (existing.commissionId) {
    throw new Error('Transaction verrouillée : mois déjà collecté')
  }
  if (patch.montant !== undefined && (!Number.isFinite(patch.montant) || patch.montant <= 0)) {
    throw new Error('Montant invalide')
  }
  const updated = { ...existing, ...patch, updatedAt: new Date().toISOString() }
  await db.run(
    'UPDATE transactions SET client_id = ?, type = ?, montant = ?, description = ?, source_destination = ?, updated_at = ? WHERE id = ?',
    [updated.clientId, updated.type, updated.montant, updated.description || '', updated.sourceDestination, updated.updatedAt, id],
  )
  return updated
}

export async function deleteTransaction(id: string): Promise<boolean> {
  const db = getDB()
  if (!db) throw new Error('Database not initialized')
  const current = await db.query('SELECT * FROM transactions WHERE id = ?', [id])
  const row = current.values?.[0]
  if (!row) return false
  const existing = rowToTransaction(row)
  if (existing.commissionId) {
    throw new Error('Transaction verrouillée : mois déjà collecté')
  }
  await db.run('DELETE FROM transactions WHERE id = ?', [id])
  return true
}

// COMMISSION CONFIG
export async function getCommissionConfig(): Promise<CommissionConfig[]> {
  const db = getDB()
  if (!db) return []
  try {
    const result = await db.query('SELECT * FROM commission_config ORDER BY ordre ASC')
    return (result.values || []).map(rowToCommissionConfig)
  } catch (error) {
    console.error('Error fetching commission config:', error)
    return []
  }
}

export async function saveCommissionConfig(config: CommissionConfig[]): Promise<void> {
  const db = getDB()
  if (!db) throw new Error('Database not initialized') // Cannot save on web platform
  try {
    await db.run('DELETE FROM commission_config')
    for (const c of config) {
      await db.run(
        'INSERT INTO commission_config (id, montant_min, montant_max, montant, ordre) VALUES (?, ?, ?, ?, ?)',
        [c.id || generateId(), c.montantMin, c.montantMax ?? null, c.montant, c.ordre]
      )
    }
  } catch (error) {
    console.error('Error saving commission config:', error)
    throw error
  }
}

// COMMISSION LOGIC (pure function)
export function calculateCommission(
  soldeBrut: number,
  config: CommissionConfig[]
): { commission: number; tranche: CommissionConfig | null } {
  const sorted = [...config].sort((a, b) => a.ordre - b.ordre)
  for (const tranche of sorted) {
    const inRange = tranche.montantMax === null
      ? soldeBrut >= tranche.montantMin
      : soldeBrut >= tranche.montantMin && soldeBrut <= tranche.montantMax
    if (inRange) return { commission: tranche.montant, tranche }
  }
  return { commission: 0, tranche: null }
}

export async function previewCommissions(moisAnnee: string): Promise<{
  previews: CommissionPreview[]
  alreadyCollected: boolean
}> {
  const db = getDB()
  if (!db) return { previews: [], alreadyCollected: false } // Database not available (web platform)

  try {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(moisAnnee)) throw new Error('Mois invalide')
    const config = await getCommissionConfig()
    const clients = await getClients()
    const byId = new Map(clients.map(client => [client.id, client]))
    const sums = await db.query(
      "SELECT client_id as clientId, SUM(montant) as total FROM transactions WHERE substr(created_at, 1, 7) = ? AND type = 'depot' AND source_destination != 'COMMISSION_SYSTEM' AND (commission_id IS NULL OR commission_id = '') GROUP BY client_id",
      [moisAnnee],
    )
    if (!sums.values || sums.values.length === 0) return { previews: [], alreadyCollected: true }
    const previews: CommissionPreview[] = []

    for (const row of sums.values) {
      const clientId = String(row.clientId ?? row[0])
      const depotsMois = Number(row.total ?? row[1] ?? 0)
      const client = byId.get(clientId)
      if (!client || depotsMois <= 0) continue
      const { commission, tranche } = calculateCommission(depotsMois, config)
      if (commission > 0 && tranche) {
        previews.push({ client, depotsMois, commission, tranche })
      }
    }
    if (previews.length === 0) return { previews: [], alreadyCollected: true }

    return { previews, alreadyCollected: false }
  } catch (error) {
    console.error('Error previewing commissions:', error)
    return { previews: [], alreadyCollected: false }
  }
}

export async function collectCommissions(moisAnnee: string): Promise<{
  collected: number
  total: number
}> {
  const db = getDB()
  if (!db) throw new Error('Database not initialized') // Cannot collect on web platform

  const { previews, alreadyCollected } = await previewCommissions(moisAnnee)
  if (alreadyCollected) return { collected: 0, total: 0 }
  if (previews.length === 0) return { collected: 0, total: 0 }

  const now = new Date().toISOString()
  const label = `Commission ${moisAnnee}`

  await db.run('BEGIN TRANSACTION')
  try {
    for (const preview of previews) {
      const commissionId = generateId()

      await db.run(
        "UPDATE transactions SET commission_id = ? WHERE client_id = ? AND substr(created_at, 1, 7) = ? AND source_destination != 'COMMISSION_SYSTEM' AND (commission_id IS NULL OR commission_id = '')",
        [commissionId, preview.client.id, moisAnnee],
      )

      await db.run(
        `INSERT INTO commissions (id, client_id, montant_total, commission, label, type, mois_annee, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, 'mensuelle', ?, ?, ?)`,
        [generateId(), preview.client.id, preview.depotsMois, preview.commission, label, moisAnnee, now, now]
      )

      await db.run(
        `INSERT INTO transactions (id, client_id, type, montant, description, source_destination, commission_id, created_at, updated_at)
         VALUES (?, ?, 'retrait', ?, ?, 'COMMISSION_SYSTEM', ?, ?, ?)`,
        [commissionId, preview.client.id, preview.commission, label, commissionId, now, now]
      )
    }
    await db.run('COMMIT')
  } catch (err) {
    await db.run('ROLLBACK')
    throw err
  }

  return { collected: previews.length, total: previews.reduce((s, p) => s + p.commission, 0) }
}

export async function getCommissions(
  clientId?: string,
  moisAnnee?: string
): Promise<Commission[]> {
  const db = getDB()
  if (!db) return [] // Database not available (web platform)
  try {
    let query = 'SELECT * FROM commissions WHERE 1=1'
    const params: (string | number)[] = []
    if (clientId) { query += ' AND client_id = ?'; params.push(clientId) }
    if (moisAnnee) { query += ' AND mois_annee = ?'; params.push(moisAnnee) }
    query += ' ORDER BY created_at DESC'
    const result = await db.query(query, params)
    return (result.values || []).map(rowToCommission)
  } catch {
    console.error('Error fetching commissions')
    return []
  }
}

// DASHBOARD STATS
export async function getTodayStats() {
  const db = getDB()
  if (!db) return { totalCollected: 0, totalTransactions: 0, todayTransactions: [] } // Database not available (web platform)
  try {
    const today = new Date().toISOString().split('T')[0]
    const result = await db.query(
      `SELECT
        COUNT(*) as count,
        SUM(CASE WHEN type = 'depot' THEN montant ELSE 0 END) as totalCollected
       FROM transactions
       WHERE DATE(created_at) = DATE(?)`,
      [today]
    )

    const row = result.values?.[0]
    const daily = await getTransactions()
    return {
      totalCollected: Number(row?.totalCollected ?? 0),
      totalTransactions: Number(row?.count ?? 0),
      todayTransactions: daily.filter((transaction) => transaction.createdAt.split('T')[0] === today)
    }
  } catch (error) {
    console.error('Error getting today stats:', error)
    return { totalCollected: 0, totalTransactions: 0, todayTransactions: [] }
  }
}

export async function getTotalClientsBalances(): Promise<{ totalBrut: number; totalNet: number }> {
  try {
    const clients = await getClientsWithBalance()
    return {
      totalBrut: clients.reduce((sum, c) => sum + c.soldeBrut, 0),
      totalNet: clients.reduce((sum, c) => sum + c.soldeNet, 0),
    }
  } catch (error) {
    console.error('Error getting total balances:', error)
    return { totalBrut: 0, totalNet: 0 }
  }
}

// Compatibilité ancienne API
export async function getTotalClientsBalance(): Promise<number> {
  const { totalBrut } = await getTotalClientsBalances()
  return totalBrut
}

export async function getActiveClientsCount(): Promise<number> {
  const db = getDB()
  if (!db) return 0 // Database not available (web platform)
  try {
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    const result = await db.query(
      `SELECT COUNT(DISTINCT client_id) as count
       FROM transactions
       WHERE created_at > ?`,
      [thirtyDaysAgo.toISOString()]
    )

    return Number(result.values?.[0]?.count ?? 0)
  } catch (error) {
    console.error('Error getting active clients count:', error)
    return 0
  }
}

export async function getTotalCommissionsThisMonth(): Promise<number> {
  const db = getDB()
  if (!db) return 0 // Database not available (web platform)
  try {
    const now = new Date()
    const moisAnnee = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
    const result = await db.query(
      `SELECT COALESCE(SUM(commission), 0) as total FROM commissions WHERE mois_annee = ?`,
      [moisAnnee]
    )
    return Number(result.values?.[0]?.total ?? 0)
  } catch (error) {
    console.error('Error getting total commissions this month:', error)
    return 0
  }
}

// EXPORT
export async function exportAllData(): Promise<{ clients: Client[]; transactions: Transaction[] }> {
  try {
    const clients = await getClients()
    const transactions = await getTransactions()
    return { clients, transactions }
  } catch (error) {
    console.error('Error exporting data:', error)
    throw error
  }
}
