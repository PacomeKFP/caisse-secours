import { persistSet } from './persist'
import { STORAGE_KEYS } from './storage-constants'
import type { FullExport, StorageProvider } from './storage-contract'

export async function snapshot(source: StorageProvider): Promise<FullExport> {
  return source.exportAll()
}

export async function restoreLocal(snapshotData: FullExport): Promise<void> {
  await persistSet(STORAGE_KEYS.clients, snapshotData.clients)
  await persistSet(STORAGE_KEYS.transactions, snapshotData.transactions)
  await persistSet(STORAGE_KEYS.commissions, snapshotData.commissions)
  await persistSet(STORAGE_KEYS.commissionConfig, snapshotData.commissionConfig)
  if (snapshotData.settings) await persistSet(STORAGE_KEYS.settings, snapshotData.settings)
}
