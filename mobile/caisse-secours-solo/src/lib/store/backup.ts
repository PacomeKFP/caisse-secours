import type { Client, Commission, CommissionConfig, Transaction } from '../../types'
import { APP_EXPORT_VERSION } from '../storage-constants'
import { inExportRange, looksLikeClients, looksLikeTransactions, mergeById, pushError, sanitizeCommission, sanitizeTransaction } from '../domain'
import type { ExportFilter, FullExport, ImportResult } from '../storage-contract'
import { fetchSeedClients, fetchSeedTransactions } from '../seed'
import { importClientRows } from './clients'
import { loadClients, loadCommissions, loadConfig, loadSettings, loadTransactions, storeCommissions, storeTransactions } from './io'
import { storeCommissionConfig } from './commissions'
import { saveAppSettings } from './settings'

export async function importSeedClientData(): Promise<ImportResult> {
  return importClientRows(await fetchSeedClients())
}

export async function importSeedTransactionData(): Promise<ImportResult> {
  const clients = await loadClients()
  const incoming = await fetchSeedTransactions(new Set(clients.map((client) => client.id)))
  const stored = await loadTransactions()
  const { merged, imported, skipped } = mergeById(stored, incoming)
  if (imported > 0) await storeTransactions(merged)
  return { imported, skipped, errors: [] }
}

export async function importBackupData(data: unknown): Promise<ImportResult> {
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
    const result = await importClientRows(
      clientRows as Array<Partial<Client> & { matricule: string; nom: string; telephone: string }>,
    )
    imported += result.imported
    skipped += result.skipped
    result.errors.forEach((error) => pushError(errors, error))
  }
  const validIds = new Set((await loadClients()).map((client) => client.id))
  if (transactionRows.length > 0) {
    const clean = transactionRows
      .map((row) => sanitizeTransaction(row, validIds))
      .filter((t): t is Transaction => t !== null)
    skipped += transactionRows.length - clean.length
    const merged = mergeById(await loadTransactions(), clean)
    if (merged.imported > 0) await storeTransactions(merged.merged)
    imported += merged.imported
    skipped += merged.skipped
  }
  if (commissionRows.length > 0) {
    const clean = commissionRows
      .map((row) => sanitizeCommission(row, validIds))
      .filter((c): c is Commission => c !== null)
    skipped += commissionRows.length - clean.length
    const merged = mergeById(await loadCommissions(), clean)
    if (merged.imported > 0) await storeCommissions(merged.merged)
    imported += merged.imported
    skipped += merged.skipped
  }
  const rawConfig = doc.commissionConfig
  if (Array.isArray(rawConfig) && rawConfig.length > 0) {
    try {
      await storeCommissionConfig(rawConfig as CommissionConfig[])
    } catch (error) {
      pushError(errors, error instanceof Error ? error.message : 'Barème invalide')
    }
  }
  const rawSettings = doc.settings as { archiveDelayMonths?: unknown } | undefined
  if (rawSettings && Number.isFinite(Number(rawSettings.archiveDelayMonths))) {
    await saveAppSettings({ archiveDelayMonths: Number(rawSettings.archiveDelayMonths) })
  }
  return { imported, skipped, errors }
}

export async function exportData(filter?: ExportFilter): Promise<FullExport> {
  const [clients, transactions, commissions, commissionConfig, settings] = await Promise.all([
    loadClients(),
    loadTransactions(),
    loadCommissions(),
    loadConfig(),
    loadSettings(),
  ])
  const keptTransactions = transactions.filter((t) => inExportRange(t.createdAt, filter?.from, filter?.to))
  const keptCommissions = commissions.filter((c) => inExportRange(c.createdAt, filter?.from, filter?.to))
  return {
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
}
