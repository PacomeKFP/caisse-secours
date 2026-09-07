import type { Client } from '../../types'
import { generateId as newId } from '../storage-constants'
import { isStale, nextMatricule, parseSeedDate, pushError } from '../domain'
import { loadClients, loadSettings, loadTransactions, storeClients } from './io'

export async function normalizeClientDates(): Promise<void> {
  const clients = await loadClients()
  let fixed = false
  const repair = (value: unknown): string => {
    if (typeof value === 'string' && !Number.isNaN(new Date(value).getTime())) return value
    fixed = true
    return parseSeedDate(typeof value === 'string' ? value : undefined)
  }
  for (const client of clients) {
    client.createdAt = repair(client.createdAt)
    client.updatedAt = repair(client.updatedAt)
    if (typeof client.archivedAt === 'string' && Number.isNaN(new Date(client.archivedAt).getTime())) {
      client.archivedAt = parseSeedDate(client.archivedAt)
      fixed = true
    }
  }
  if (fixed) await storeClients(clients)
}

export const nextClientMatricule = async (): Promise<string> =>
  nextMatricule(await loadClients())

export const listClients = (): Promise<Client[]> =>
  loadClients()

export async function createClient(
  input: Omit<Client, 'id' | 'createdAt' | 'updatedAt' | 'archived' | 'archivedAt'>,
): Promise<Client> {
  const now = new Date().toISOString()
  const client: Client = {
    ...input,
    matricule: input.matricule.trim(),
    nom: input.nom.trim(),
    telephone: input.telephone.trim(),
    archived: false,
    archivedAt: null,
    id: newId(),
    createdAt: now,
    updatedAt: now,
  }
  const clients = await loadClients()
  clients.push(client)
  await storeClients(clients)
  return client
}

export async function setArchived(id: string, archived: boolean): Promise<void> {
  const clients = await loadClients()
  const client = clients.find((item) => item.id === id)
  if (!client || client.archived === archived) return
  const now = new Date().toISOString()
  client.archived = archived
  client.archivedAt = archived ? now : null
  client.updatedAt = now
  await storeClients(clients)
}

export async function autoArchiveClients(): Promise<number> {
  const [clients, transactions, settings] = await Promise.all([loadClients(), loadTransactions(), loadSettings()])
  const delay = settings.archiveDelayMonths || 3
  const latest = new Map<string, string>()
  for (const transaction of transactions) {
    if (transaction.sourceDestination === 'COMMISSION_SYSTEM') continue
    const known = latest.get(transaction.clientId)
    if (!known || transaction.createdAt > known) latest.set(transaction.clientId, transaction.createdAt)
  }
  let archived = 0
  for (const client of clients) {
    if (client.archived) continue
    if (isStale(latest.get(client.id) ?? client.createdAt, delay)) {
      client.archived = true
      client.archivedAt = new Date().toISOString()
      client.updatedAt = client.archivedAt
      archived += 1
    }
  }
  if (archived > 0) await storeClients(clients)
  return archived
}

export async function importClientRows(
  rows: Array<Partial<Client> & { matricule: string; nom: string; telephone: string }>,
) {
  const clients = await loadClients()
  const matricules = new Set(clients.map((client) => client.matricule))
  const ids = new Set(clients.map((client) => client.id))
  let imported = 0
  let skipped = 0
  const errors: string[] = []
  for (const [index, row] of rows.entries()) {
    const matricule = row.matricule?.trim() ?? ''
    const nom = row.nom?.trim() ?? ''
    const telephone = row.telephone?.trim() ?? ''
    if (!matricule || !nom || !telephone) {
      pushError(errors, `Ligne ${index + 1}: champs requis manquants`)
      continue
    }
    if (matricules.has(matricule) || (row.id && ids.has(row.id))) {
      skipped += 1
      continue
    }
    const now = new Date().toISOString()
    const archived = row.archived === true
    const client: Client = {
      id: row.id || newId(),
      matricule,
      nom,
      telephone,
      archived,
      archivedAt: archived && typeof row.archivedAt === 'string' ? parseSeedDate(row.archivedAt) : null,
      createdAt: typeof row.createdAt === 'string' ? parseSeedDate(row.createdAt) : now,
      updatedAt: typeof row.updatedAt === 'string' ? parseSeedDate(row.updatedAt) : now,
    }
    clients.push(client)
    matricules.add(matricule)
    ids.add(client.id)
    imported += 1
  }
  await storeClients(clients)
  return { imported, skipped, errors }
}
