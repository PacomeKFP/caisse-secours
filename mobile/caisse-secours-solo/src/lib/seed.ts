import type { Client, Transaction } from '../types'
import { normalizeText, parseSeedDate } from './domain'
import { LEGACY_STORAGE_KEYS, STORAGE_KEYS } from './storage-constants'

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
    commissionId: null,
    createdAt: parseSeedDate(raw.createdAt),
    updatedAt: parseSeedDate(raw.updatedAt),
  }
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Données introuvables: ${url}`)
  return response.json() as Promise<T>
}

export function migrateLegacyKeys(): void {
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

export async function fetchSeedClients(): Promise<Client[]> {
  const file = await fetchJson<{ clients?: Record<string, unknown>[] }>('/seed/clients.json')
  return (file.clients ?? [])
    .map(mapClient)
    .filter((client): client is Client => client !== null)
}

export async function fetchSeedTransactions(clientIds: Set<string>): Promise<Transaction[]> {
  const file = await fetchJson<{ transactions?: Record<string, unknown>[] }>('/seed/transactions.json')
  return (file.transactions ?? [])
    .map((raw) => mapTransaction(raw, clientIds))
    .filter((transaction): transaction is Transaction => transaction !== null)
}
