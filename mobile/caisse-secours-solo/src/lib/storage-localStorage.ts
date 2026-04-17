// localStorage implementation - compatible with SQLite interface
// Use this for development/testing or as fallback when SQLite is unavailable

import type { Client, Transaction, CommissionConfig, Commission, CommissionPreview } from '../types'

// In-memory cache (localStorage wrapper)
const storage = typeof window !== 'undefined' ? window.localStorage : null

// Initialize (no-op for localStorage, but kept for API compatibility)
export async function initDB(): Promise<void> {
  console.log('localStorage initialized')
  // localStorage is always available, nothing to init
}

// Generate unique ID
export const generateId = (): string => Math.random().toString(36).substring(2) + Date.now().toString(36)

// Generate matricule
export async function generateMatricule(): Promise<string> {
  const clients = await getClients()
  if (clients.length === 0) return 'CLT001'

  const lastClient = clients[0]  // Already sorted by creation
  const match = lastClient.matricule.match(/\d+$/)
  if (!match) return 'CLT001'

  const nextNum = parseInt(match[0]) + 1
  return `CLT${nextNum.toString().padStart(3, '0')}`
}

// Helper: Get items from localStorage
function getStorageItem(key: string): any[] {
  if (!storage) return []
  try {
    const data = storage.getItem(key)
    return data ? JSON.parse(data) : []
  } catch (error) {
    console.error(`Error reading ${key}:`, error)
    return []
  }
}

// Helper: Set items in localStorage
function setStorageItem(key: string, data: any[]): void {
  if (!storage) return
  try {
    storage.setItem(key, JSON.stringify(data))
  } catch (error) {
    console.error(`Error writing ${key}:`, error)
  }
}

// CLIENTS
export async function getClients(): Promise<Client[]> {
  return Promise.resolve(getStorageItem('clients') as Client[])
}

export async function saveClient(client: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client> {
  const newClient: Client = {
    ...client,
    id: generateId(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }

  const clients = await getClients()
  clients.push(newClient)
  setStorageItem('clients', clients)

  return Promise.resolve(newClient)
}

export async function importClients(clientsData: Array<{
  id?: string
  matricule: string
  nom: string
  telephone: string
  createdAt?: string
  updatedAt?: string
}>): Promise<{ imported: number; skipped: number; errors: string[] }> {
  let imported = 0
  let skipped = 0
  const errors: string[] = []
  const clients = await getClients()

  for (let i = 0; i < clientsData.length; i++) {
    const clientData = clientsData[i]
    try {
      if (!clientData.matricule || !clientData.nom || !clientData.telephone) {
        errors.push(`Ligne ${i + 1}: Champs requis manquants`)
        continue
      }

      // Check if client exists
      if (clients.some(c => c.matricule === clientData.matricule || c.id === clientData.id)) {
        skipped++
        continue
      }

      const clientId = clientData.id || generateId()
      const createdAt = clientData.createdAt || new Date().toISOString()
      const updatedAt = clientData.updatedAt || new Date().toISOString()

      clients.push({
        id: clientId,
        matricule: clientData.matricule,
        nom: clientData.nom,
        telephone: clientData.telephone,
        createdAt,
        updatedAt
      })

      imported++
    } catch (error) {
      errors.push(`Ligne ${i + 1}: ${error instanceof Error ? error.message : 'Erreur inconnue'}`)
    }
  }

  setStorageItem('clients', clients)
  return Promise.resolve({ imported, skipped, errors })
}

// TRANSACTIONS
export async function getTransactions(clientId?: string): Promise<Transaction[]> {
  const transactions = getStorageItem('transactions') as Transaction[]
  if (clientId) {
    return Promise.resolve(transactions.filter(t => t.clientId === clientId))
  }
  return Promise.resolve(transactions)
}

export async function saveTransaction(transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt'>): Promise<Transaction> {
  const newTransaction: Transaction = {
    ...transaction,
    id: generateId(),
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }

  const transactions = await getTransactions()
  transactions.push(newTransaction)
  setStorageItem('transactions', transactions)

  return Promise.resolve(newTransaction)
}

// CALCULATE BALANCE
export async function calculateClientBalance(clientId: string): Promise<number> {
  const transactions = await getTransactions(clientId)
  const depots = transactions
    .filter(t => t.type === 'depot')
    .reduce((sum, t) => sum + t.montant, 0)
  const retraits = transactions
    .filter(t => t.type === 'retrait')
    .reduce((sum, t) => sum + t.montant, 0)

  return Promise.resolve(depots - retraits)
}

export async function getClientsWithBalance(): Promise<(Client & { solde: number })[]> {
  const clients = await getClients()
  const clientsWithBalance = await Promise.all(
    clients.map(async (client) => ({
      ...client,
      solde: await calculateClientBalance(client.id)
    }))
  )
  return Promise.resolve(clientsWithBalance)
}

// COMMISSION CONFIG
export async function getCommissionConfig(): Promise<CommissionConfig[]> {
  return Promise.resolve(getStorageItem('commissionConfig') as CommissionConfig[])
}

export async function saveCommissionConfig(config: CommissionConfig[]): Promise<void> {
  setStorageItem('commissionConfig', config)
  return Promise.resolve()
}

// DASHBOARD STATS
export async function getTodayStats() {
  const today = new Date().toISOString().split('T')[0]
  const transactions = await getTransactions()

  const todayTransactions = transactions.filter(
    t => t.createdAt.split('T')[0] === today
  )

  const totalCollected = todayTransactions
    .filter(t => t.type === 'depot')
    .reduce((sum, t) => sum + t.montant, 0)

  return Promise.resolve({
    totalCollected,
    totalTransactions: todayTransactions.length,
    todayTransactions
  })
}

export async function calculateClientBalances(clientId: string): Promise<{
  soldeBrut: number
  soldeNet: number
  totalDepots: number
  totalRetraits: number
  totalCommissions: number
}> {
  const transactions = await getTransactions()
  const clientTransactions = transactions.filter(t => t.clientId === clientId)

  const depots = clientTransactions
    .filter(t => t.type === 'depot')
    .reduce((sum, t) => sum + t.montant, 0)

  const retraits = clientTransactions
    .filter(t => t.type === 'retrait' && t.sourceDestination !== 'COMMISSION_SYSTEM')
    .reduce((sum, t) => sum + t.montant, 0)

  const commissions = clientTransactions
    .filter(t => t.sourceDestination === 'COMMISSION_SYSTEM')
    .reduce((sum, t) => sum + t.montant, 0)

  return Promise.resolve({
    totalDepots: depots,
    totalRetraits: retraits,
    totalCommissions: commissions,
    soldeBrut: depots - retraits,
    soldeNet: depots - retraits - commissions
  })
}

export async function getTotalClientsBalances(): Promise<{ totalBrut: number; totalNet: number }> {
  const clients = await getClientsWithBalance()
  return Promise.resolve({
    totalBrut: clients.reduce((sum, c) => sum + c.soldeBrut, 0),
    totalNet: clients.reduce((sum, c) => sum + c.soldeNet, 0),
  })
}

export async function getTotalClientsBalance(): Promise<number> {
  const clients = await getClientsWithBalance()
  return Promise.resolve(clients.reduce((sum, client) => sum + client.solde, 0))
}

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

export async function previewCommissions(moisAnnee: string): Promise<any> {
  return Promise.resolve({ previews: [], alreadyCollected: false })
}

export async function collectCommissions(moisAnnee: string): Promise<{ collected: number; total: number }> {
  return Promise.resolve({ collected: 0, total: 0 })
}

export async function getCommissions(clientId?: string, moisAnnee?: string): Promise<any[]> {
  return Promise.resolve([])
}

export async function getTotalCommissionsThisMonth(): Promise<number> {
  return Promise.resolve(0)
}

export async function getActiveClientsCount(): Promise<number> {
  const thirtyDaysAgo = new Date()
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30)

  const transactions = await getTransactions()
  const activeClientIds = new Set(
    transactions
      .filter(t => new Date(t.createdAt) > thirtyDaysAgo)
      .map(t => t.clientId)
  )

  return Promise.resolve(activeClientIds.size)
}

// EXPORT
export async function exportAllData(): Promise<{ clients: Client[]; transactions: Transaction[] }> {
  const clients = await getClients()
  const transactions = await getTransactions()
  return Promise.resolve({ clients, transactions })
}

// Compatibility with old storage API
export const getExportRecord = async () => null
export const updateExportRecord = async (_exportDate: string) => {}
export const getTransactionsForExport = async () => {
  const transactions = await getTransactions()
  return Promise.resolve({ transactions })
}
