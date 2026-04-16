import { CapacitorSQLite, SQLiteDBConnection } from '@capacitor-community/sqlite'
import type { Client, Transaction, CommissionConfig } from '../types'

let db: SQLiteDBConnection | null = null

const DATABASE_NAME = 'caisse-secours.db'

// Initialize database and create tables if not exist
export async function initDB(): Promise<void> {
  try {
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
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY(client_id) REFERENCES clients(id)
      );

      CREATE TABLE IF NOT EXISTS commission_config (
        id TEXT PRIMARY KEY,
        montant_min REAL NOT NULL,
        montant_max REAL,
        montant REAL NOT NULL,
        ordre INTEGER NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_transactions_client_id ON transactions(client_id);
      CREATE INDEX IF NOT EXISTS idx_transactions_created_at ON transactions(created_at);
    `)

    console.log('Database initialized successfully')
  } catch (error) {
    console.error('Failed to initialize database:', error)
    throw error
  }
}

// Generate unique ID
export const generateId = (): string => Math.random().toString(36).substring(2) + Date.now().toString(36)

// CLIENTS
export async function getClients(): Promise<Client[]> {
  if (!db) throw new Error('Database not initialized')
  try {
    const result = await db.query('SELECT * FROM clients ORDER BY created_at DESC')
    return (result.values || []) as Client[]
  } catch (error) {
    console.error('Error fetching clients:', error)
    return []
  }
}

export async function saveClient(client: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client> {
  if (!db) throw new Error('Database not initialized')
  try {
    const newClient: Client = {
      ...client,
      id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    await db.run(
      `INSERT INTO clients (id, matricule, nom, telephone, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [newClient.id, newClient.matricule, newClient.nom, newClient.telephone, newClient.createdAt, newClient.updatedAt]
    )

    return newClient
  } catch (error) {
    console.error('Error saving client:', error)
    throw error
  }
}

export async function importClients(clientsData: Array<{
  id?: string
  matricule: string
  nom: string
  telephone: string
  createdAt?: string
  updatedAt?: string
}>): Promise<{ imported: number; skipped: number; errors: string[] }> {
  if (!db) throw new Error('Database not initialized')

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

        // Check if client exists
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
          `INSERT INTO clients (id, matricule, nom, telephone, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [clientId, clientData.matricule, clientData.nom, clientData.telephone, createdAt, updatedAt]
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

// TRANSACTIONS
export async function getTransactions(clientId?: string): Promise<Transaction[]> {
  if (!db) throw new Error('Database not initialized')
  try {
    let result
    if (clientId) {
      result = await db.query(
        'SELECT * FROM transactions WHERE client_id = ? ORDER BY created_at DESC',
        [clientId]
      )
    } else {
      result = await db.query('SELECT * FROM transactions ORDER BY created_at DESC')
    }
    return (result.values || []) as Transaction[]
  } catch (error) {
    console.error('Error fetching transactions:', error)
    return []
  }
}

export async function saveTransaction(transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<Transaction> {
  if (!db) throw new Error('Database not initialized')
  try {
    const newTransaction: Transaction = {
      ...transaction,
      id: generateId(),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }

    await db.run(
      `INSERT INTO transactions (id, client_id, type, montant, description, source_destination, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        newTransaction.id,
        newTransaction.clientId,
        newTransaction.type,
        newTransaction.montant,
        newTransaction.description || '',
        newTransaction.sourceDestination,
        newTransaction.createdAt,
        newTransaction.updatedAt
      ]
    )

    return newTransaction
  } catch (error) {
    console.error('Error saving transaction:', error)
    throw error
  }
}

// CALCULATE BALANCE
export async function calculateClientBalance(clientId: string): Promise<number> {
  if (!db) throw new Error('Database not initialized')
  try {
    const result = await db.query(
      `SELECT
        COALESCE(SUM(CASE WHEN type = 'depot' THEN montant ELSE 0 END), 0) as depots,
        COALESCE(SUM(CASE WHEN type = 'retrait' THEN montant ELSE 0 END), 0) as retraits
       FROM transactions WHERE client_id = ?`,
      [clientId]
    )

    if (result.values && result.values.length > 0) {
      const row = result.values[0]
      return Number(row.depots) - Number(row.retraits)
    }
    return 0
  } catch (error) {
    console.error('Error calculating balance:', error)
    return 0
  }
}

export async function getClientsWithBalance(): Promise<(Client & { solde: number })[]> {
  try {
    const clients = await getClients()
    const clientsWithBalance = await Promise.all(
      clients.map(async (client) => ({
        ...client,
        solde: await calculateClientBalance(client.id)
      }))
    )
    return clientsWithBalance
  } catch (error) {
    console.error('Error getting clients with balance:', error)
    return []
  }
}

// COMMISSION CONFIG
export async function getCommissionConfig(): Promise<CommissionConfig[]> {
  if (!db) throw new Error('Database not initialized')
  try {
    const result = await db.query('SELECT * FROM commission_config ORDER BY ordre')
    return (result.values || []) as CommissionConfig[]
  } catch (error) {
    console.error('Error fetching commission config:', error)
    return []
  }
}

export async function saveCommissionConfig(config: CommissionConfig[]): Promise<void> {
  if (!db) throw new Error('Database not initialized')
  try {
    // Clear existing
    await db.run('DELETE FROM commission_config')

    // Insert new
    for (const item of config) {
      await db.run(
        `INSERT INTO commission_config (id, montant_min, montant_max, montant, ordre)
         VALUES (?, ?, ?, ?, ?)`,
        [item.id, item.montantMin, item.montantMax, item.montant, item.ordre]
      )
    }
  } catch (error) {
    console.error('Error saving commission config:', error)
    throw error
  }
}

// DASHBOARD STATS
export async function getTodayStats() {
  if (!db) throw new Error('Database not initialized')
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
    return {
      totalCollected: row?.totalCollected || 0,
      totalTransactions: row?.count || 0,
      todayTransactions: await getTransactions()
    }
  } catch (error) {
    console.error('Error getting today stats:', error)
    return { totalCollected: 0, totalTransactions: 0, todayTransactions: [] }
  }
}

export async function getTotalClientsBalance(): Promise<number> {
  try {
    const clients = await getClientsWithBalance()
    return clients.reduce((sum, client) => sum + client.solde, 0)
  } catch (error) {
    console.error('Error getting total balance:', error)
    return 0
  }
}

export async function getActiveClientsCount(): Promise<number> {
  if (!db) throw new Error('Database not initialized')
  try {
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

    const result = await db.query(
      `SELECT COUNT(DISTINCT client_id) as count
       FROM transactions
       WHERE created_at > ?`,
      [thirtyDaysAgo.toISOString()]
    )

    return result.values?.[0]?.count || 0
  } catch (error) {
    console.error('Error getting active clients count:', error)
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

// Compatibility with old storage API
export const getExportRecord = async () => null
export const updateExportRecord = async (_exportDate: string) => {}
export const getTransactionsForExport = async () => ({ transactions: await getTransactions() })
