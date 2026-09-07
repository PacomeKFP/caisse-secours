import type { ClientWithBalance, Transaction } from '../../types'
import { COMMISSION_SYSTEM, generateId as newId } from '../storage-constants'
import { balancesFromTransactions, lastActivityOf } from '../domain'
import type { Balances, TransactionFilter } from '../storage-contract'
import { loadClients, loadTransactions, storeClients, storeTransactions } from './io'

function applyFilter(transactions: Transaction[], filter?: TransactionFilter): Transaction[] {
  if (!filter || filter === 'all') return transactions
  if (filter === 'commission') return transactions.filter((t) => t.sourceDestination === COMMISSION_SYSTEM)
  if (filter === 'depot') return transactions.filter((t) => t.type === 'depot')
  return transactions.filter((t) => t.type === 'retrait' && t.sourceDestination !== COMMISSION_SYSTEM)
}

export async function listTransactions(clientId?: string, filter?: TransactionFilter): Promise<Transaction[]> {
  const transactions = await loadTransactions()
  const scoped = clientId ? transactions.filter((t) => t.clientId === clientId) : transactions
  return applyFilter(scoped, filter)
}

export async function createTransaction(
  input: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'commissionId'>,
): Promise<Transaction> {
  if (input.type !== 'depot' && input.type !== 'retrait') throw new Error('Type invalide')
  if (!Number.isFinite(input.montant) || input.montant <= 0) throw new Error('Montant invalide')
  const clients = await loadClients()
  const client = clients.find((item) => item.id === input.clientId)
  if (!client) throw new Error('Client introuvable')
  const transaction: Transaction = {
    ...input,
    id: newId(),
    commissionId: null,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  }
  const transactions = await loadTransactions()
  transactions.push(transaction)
  await storeTransactions(transactions)
  if (client.archived) {
    client.archived = false
    client.archivedAt = null
    client.updatedAt = transaction.createdAt
    await storeClients(clients)
  }
  return transaction
}

type TransactionPatch = Partial<Pick<Transaction, 'type' | 'montant' | 'description' | 'sourceDestination'>>

export async function editTransaction(id: string, patch: TransactionPatch): Promise<Transaction | null> {
  const transactions = await loadTransactions()
  const index = transactions.findIndex((t) => t.id === id)
  if (index === -1) return null
  const current = transactions[index]
  if (current.commissionId) throw new Error('Transaction verrouillée : mois déjà collecté')
  if (patch.type !== undefined && patch.type !== 'depot' && patch.type !== 'retrait') {
    throw new Error('Type invalide')
  }
  if (patch.montant !== undefined && (!Number.isFinite(patch.montant) || patch.montant <= 0)) {
    throw new Error('Montant invalide')
  }
  if (patch.sourceDestination === COMMISSION_SYSTEM) throw new Error('Source système réservée')
  transactions[index] = {
    ...current,
    ...(patch.type !== undefined && { type: patch.type }),
    ...(patch.montant !== undefined && { montant: patch.montant }),
    ...(patch.description !== undefined && { description: patch.description }),
    ...(patch.sourceDestination !== undefined && { sourceDestination: patch.sourceDestination }),
    updatedAt: new Date().toISOString(),
  }
  await storeTransactions(transactions)
  return transactions[index]
}

export async function removeTransaction(id: string): Promise<boolean> {
  const transactions = await loadTransactions()
  const index = transactions.findIndex((t) => t.id === id)
  if (index === -1) return false
  if (transactions[index].commissionId) throw new Error('Transaction verrouillée : mois déjà collecté')
  transactions.splice(index, 1)
  await storeTransactions(transactions)
  return true
}

export async function balancesOf(clientId: string): Promise<Balances> {
  const transactions = await loadTransactions()
  return balancesFromTransactions(transactions.filter((t) => t.clientId === clientId))
}

export async function clientsWithBalance(): Promise<ClientWithBalance[]> {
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
}
