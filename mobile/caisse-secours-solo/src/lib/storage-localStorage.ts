// localStorage implementation - compatible with SQLite interface
// Use this for development/testing or as fallback when SQLite is unavailable

import { toast } from 'sonner'
import type { Client, Transaction, CommissionConfig, CommissionPreview, Commission } from '../types'

// In-memory cache (localStorage wrapper)
const storage = typeof window !== 'undefined' ? window.localStorage : null

// Initialize (no-op for localStorage, but kept for API compatibility)
export async function initDB(): Promise<void> {
  console.log('localStorage initialized')

  // Initialize default commission config if not already set
  const existingConfig = getStorageItem('commissionConfig')
  if (!existingConfig || existingConfig.length === 0) {
    const defaultCommissionConfig: CommissionConfig[] = [
      {
        id: generateId(),
        montantMin: 0,
        montantMax: 20000,
        montant: 500,
        ordre: 1
      },
      {
        id: generateId(),
        montantMin: 20001,
        montantMax: 50000,
        montant: 1000,
        ordre: 2
      },
      {
        id: generateId(),
        montantMin: 50001,
        montantMax: 75000,
        montant: 1500,
        ordre: 3
      },
      {
        id: generateId(),
        montantMin: 75001,
        montantMax: 100000,
        montant: 2000,
        ordre: 4
      },
      {
        id: generateId(),
        montantMin: 100001,
        montantMax: 300000,
        montant: 3000,
        ordre: 5
      },
      {
        id: generateId(),
        montantMin: 300001,
        montantMax: null,
        montant: 5000,
        ordre: 6
      }
    ]
    setStorageItem('commissionConfig', defaultCommissionConfig)
  }
}

// Generate unique ID
export const generateId = (): string => Math.random().toString(36).substring(2) + Date.now().toString(36)

// Generate matricule
export async function generateMatricule(): Promise<string> {
  const clients = await getClients()
  if (clients.length === 0) return 'CLT001'

  const lastClient = clients[clients.length - 1]  // Get the most recently created client
  const match = lastClient.matricule.match(/\d+$/)
  if (!match) return 'CLT001'

  const nextNum = parseInt(match[0]) + 1
  return `CLT${nextNum.toString().padStart(3, '0')}`
}

// Helper: Get items from localStorage
function getStorageItem(key: string): Record<string, unknown>[] {
  if (!storage) {
    const msg = `localStorage not available (reading ${key})`
    toast.error(msg)
    throw new Error(msg)
  }
  try {
    const data = storage.getItem(key)
    return data ? JSON.parse(data) : []
  } catch (error) {
    const msg = `Error reading ${key} from localStorage`
    toast.error(msg)
    throw error
  }
}

// Helper: Set items in localStorage
function setStorageItem(key: string, data: Record<string, unknown>[]): void {
  if (!storage) {
    const msg = `localStorage not available (writing ${key})`
    toast.error(msg)
    throw new Error(msg)
  }
  try {
    storage.setItem(key, JSON.stringify(data))
  } catch (error) {
    const msg = `Error writing ${key} to localStorage`
    toast.error(msg)
    throw error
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

export async function saveTransaction(transaction: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'commissionCollected'>): Promise<Transaction> {
  const newTransaction: Transaction = {
    ...transaction,
    id: generateId(),
    commissionCollected: false,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }

  const transactions = await getTransactions()
  transactions.push(newTransaction)
  setStorageItem('transactions', transactions)

  return Promise.resolve(newTransaction)
}

// Check if a month has had commissions collected
export async function isMonthCommissionsCollected(moisAnnee: string): Promise<boolean> {
  const commissions = await getCommissions(undefined, moisAnnee)
  return commissions.length > 0
}

// Update an existing transaction
export async function updateTransaction(transactionId: string, updates: Partial<Omit<Transaction, 'id' | 'createdAt'>>): Promise<Transaction | null> {
  const transactions = await getTransactions()
  const index = transactions.findIndex(t => t.id === transactionId)

  if (index === -1) {
    return Promise.resolve(null)
  }

  const transaction = transactions[index]

  // Check if commission was collected for this month
  const moisAnnee = transaction.createdAt.substring(0, 7)
  const commissionCollected = await isMonthCommissionsCollected(moisAnnee)

  if (commissionCollected) {
    throw new Error('Impossible de modifier une transaction pour laquelle la commission a déjà été prélevée')
  }

  const updated: Transaction = {
    ...transaction,
    ...updates,
    updatedAt: new Date().toISOString()
  }

  transactions[index] = updated
  setStorageItem('transactions', transactions)

  return Promise.resolve(updated)
}

// Delete a transaction
export async function deleteTransaction(transactionId: string): Promise<boolean> {
  const transactions = await getTransactions()
  const index = transactions.findIndex(t => t.id === transactionId)

  if (index === -1) {
    return Promise.resolve(false)
  }

  const transaction = transactions[index]

  // Check if commission was collected for this month
  const moisAnnee = transaction.createdAt.substring(0, 7)
  const commissionCollected = await isMonthCommissionsCollected(moisAnnee)

  if (commissionCollected) {
    throw new Error('Impossible de supprimer une transaction pour laquelle la commission a déjà été prélevée')
  }

  transactions.splice(index, 1)
  setStorageItem('transactions', transactions)

  return Promise.resolve(true)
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

export async function getClientsWithBalance(): Promise<ClientWithBalance[]> {
  const clients = await getClients()
  const clientsWithBalance = await Promise.all(
    clients.map(async (client) => {
      const balances = await calculateClientBalances(client.id)
      return {
        ...client,
        ...balances
      }
    })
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
  return Promise.resolve(clients.reduce((sum, client) => sum + client.soldeBrut, 0))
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

export async function previewCommissions(moisAnnee: string): Promise<{ previews: CommissionPreview[]; alreadyCollected: boolean }> {
  const clients = await getClients()
  const config = await getCommissionConfig()
  const transactions = await getTransactions()

  // Vérifier si les commissions ont déjà été prélevées pour ce mois
  const alreadyCollected = transactions.some(
    t => t.sourceDestination === 'COMMISSION_SYSTEM' && t.createdAt.startsWith(moisAnnee)
  )

  if (alreadyCollected) {
    return Promise.resolve({ previews: [], alreadyCollected: true })
  }

  const previews: CommissionPreview[] = []

  for (const client of clients) {
    const balances = await calculateClientBalances(client.id)

    // Seulement calculer commission si solde brut > 0
    if (balances.soldeBrut > 0) {
      const { commission, tranche } = calculateCommission(balances.soldeBrut, config)

      if (commission > 0 && tranche) {
        previews.push({
          client,
          soldeBrut: balances.soldeBrut,
          commission: commission,
          tranche: tranche
        })
      }
    }
  }

  return Promise.resolve({ previews, alreadyCollected: false })
}

export async function collectCommissions(moisAnnee: string): Promise<{ collected: number; total: number }> {
  const preview = await previewCommissions(moisAnnee)

  if (preview.alreadyCollected) {
    return Promise.resolve({ collected: 0, total: 0 })
  }

  let totalCollected = 0

  for (const item of preview.previews) {
    // Créer une transaction de retrait avec sourceDestination: COMMISSION_SYSTEM
    await saveTransaction({
      clientId: item.client.id,
      type: 'retrait',
      montant: item.commission,
      sourceDestination: 'COMMISSION_SYSTEM',
      description: `Prélèvement commission - ${moisAnnee}`
    })

    totalCollected += item.commission
  }

  return Promise.resolve({
    collected: preview.previews.length,
    total: totalCollected
  })
}

export async function getCommissions(clientId?: string, moisAnnee?: string): Promise<Commission[]> {
  const transactions = await getTransactions()

  // Filter for commission transactions (marked with COMMISSION_SYSTEM source)
  let commissionTransactions = transactions.filter(
    t => t.sourceDestination === 'COMMISSION_SYSTEM'
  )

  // Filter by clientId if provided
  if (clientId) {
    commissionTransactions = commissionTransactions.filter(t => t.clientId === clientId)
  }

  // Filter by moisAnnee if provided
  if (moisAnnee) {
    commissionTransactions = commissionTransactions.filter(t => t.createdAt.startsWith(moisAnnee))
  }

  // Convert transactions to Commission objects
  const commissions = commissionTransactions.map(t => ({
    id: t.id,
    clientId: t.clientId,
    montantTotal: 0, // We don't have the original balance, approximate with commission amount
    commission: t.montant,
    label: t.description || `Commission ${t.createdAt.substring(0, 7)}`,
    type: 'mensuelle',
    moisAnnee: t.createdAt.substring(0, 7),
    createdAt: t.createdAt,
    updatedAt: t.updatedAt
  }))

  return Promise.resolve(commissions)
}

export async function getTotalCommissionsThisMonth(): Promise<number> {
  const currentMonth = new Date().toISOString().substring(0, 7) // YYYY-MM
  const commissions = await getCommissions(undefined, currentMonth)
  const total = commissions.reduce((sum, c) => sum + c.commission, 0)
  return Promise.resolve(total)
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
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export const updateExportRecord = async (_exportDate: string) => { }
export const getTransactionsForExport = async () => {
  const transactions = await getTransactions()
  return Promise.resolve({ transactions })
}
