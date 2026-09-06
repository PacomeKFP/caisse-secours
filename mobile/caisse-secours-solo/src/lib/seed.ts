import type { Client, Commission, Transaction } from '../types'
import { normalizeText, parseSeedDate } from './domain'
import { persistGet, persistSet } from './persist'
import { COMMISSION_SYSTEM, LEGACY_STORAGE_KEYS, STORAGE_KEYS } from './storage-constants'

function mapClient(raw: Record<string, unknown>): Client | null {
  if (!raw.id || !raw.matricule || !raw.nom) return null
  return {
    id: String(raw.id),
    matricule: String(raw.matricule),
    nom: normalizeText(String(raw.nom)),
    telephone: String(raw.telephone ?? '0'),
    archived: raw.archived === true,
    archivedAt: typeof raw.archivedAt === 'string' ? raw.archivedAt : null,
    createdAt: parseSeedDate(raw.createdAt),
    updatedAt: parseSeedDate(raw.updatedAt),
  }
}

function mapTransaction(raw: Record<string, unknown>, clientIds: Set<string>): Transaction | null {
  const montant = Number(raw.montant)
  if (!raw.id || !raw.clientId || !clientIds.has(String(raw.clientId))) return null
  if (!Number.isFinite(montant) || montant <= 0) return null
  const description = typeof raw.description === 'string' ? normalizeText(raw.description) : undefined
  return {
    id: String(raw.id),
    clientId: String(raw.clientId),
    type: raw.type === 'retrait' ? 'retrait' : 'depot',
    montant,
    description: description || undefined,
    sourceDestination: normalizeText(String(raw.sourceDestination ?? '')) || 'Recette journalière',
    createdAt: parseSeedDate(raw.createdAt),
    updatedAt: parseSeedDate(raw.updatedAt),
  }
}

function commissionsFromTransactions(transactions: Transaction[]): Commission[] {
  return transactions
    .filter((transaction) => transaction.sourceDestination === COMMISSION_SYSTEM)
    .map((transaction) => ({
      id: transaction.id,
      clientId: transaction.clientId,
      montantTotal: 0,
      commission: transaction.montant,
      label: transaction.description || `Commission ${transaction.createdAt.substring(0, 7)}`,
      type: 'mensuelle',
      moisAnnee: transaction.createdAt.substring(0, 7),
      createdAt: transaction.createdAt,
      updatedAt: transaction.updatedAt,
    }))
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Seed introuvable: ${url}`)
  return response.json() as Promise<T>
}

function migrateLegacyKeys(): void {
  if (typeof localStorage === 'undefined') return
  const pairs: Array<[string, string]> = [
    [LEGACY_STORAGE_KEYS.clients, STORAGE_KEYS.clients],
    [LEGACY_STORAGE_KEYS.transactions, STORAGE_KEYS.transactions],
    [LEGACY_STORAGE_KEYS.commissions, STORAGE_KEYS.commissions],
    [LEGACY_STORAGE_KEYS.commissionConfig, STORAGE_KEYS.commissionConfig],
  ]
  for (const [from, to] of pairs) {
    const raw = localStorage.getItem(from)
    if (raw && !localStorage.getItem(to)) localStorage.setItem(to, raw)
  }
}

export async function seedV1IfNeeded(): Promise<{ seeded: boolean; clients: number; transactions: number }> {
  migrateLegacyKeys()
  const already = await persistGet<string | null>(STORAGE_KEYS.seeded, null)
  if (already === '1') return { seeded: false, clients: 0, transactions: 0 }

  const [clientsFile, transactionsFile] = await Promise.all([
    fetchJson<{ clients?: Record<string, unknown>[] }>('/seed/clients.json'),
    fetchJson<{ transactions?: Record<string, unknown>[] }>('/seed/transactions.json'),
  ])

  const clients = (clientsFile.clients ?? [])
    .map(mapClient)
    .filter((client): client is Client => client !== null)
  const clientIds = new Set(clients.map((client) => client.id))
  const transactions = (transactionsFile.transactions ?? [])
    .map((raw) => mapTransaction(raw, clientIds))
    .filter((transaction): transaction is Transaction => transaction !== null)

  await persistSet(STORAGE_KEYS.clients, clients)
  await persistSet(STORAGE_KEYS.transactions, transactions)
  await persistSet(STORAGE_KEYS.commissions, commissionsFromTransactions(transactions))
  await persistSet(STORAGE_KEYS.seeded, '1')

  return { seeded: true, clients: clients.length, transactions: transactions.length }
}
