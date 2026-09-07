import type { Client } from '../types'
import { migrateLegacyKeys } from './seed'
import { persistClearAll } from './persist'
import { commissionForSolde } from './domain'
import type { StorageProvider, TransactionFilter } from './storage-contract'
import { autoArchiveClients, createClient, importClientRows, listClients, nextClientMatricule, normalizeClientDates, setArchived } from './store/clients'
import { balancesOf, clientsWithBalance, createTransaction, editTransaction, listTransactions, removeTransaction } from './store/transactions'
import { backfillCommissionRefs, collectMonth, configList, ensureDefaultConfig, listCommissions, monthStatusList, previewMonth, storeCommissionConfig } from './store/commissions'
import { insightsData, periodData } from './store/stats'
import { exportData, importBackupData, importSeedClientData, importSeedTransactionData } from './store/backup'
import { ensureSettings, getAppSettings, saveAppSettings } from './store/settings'

export const provider: StorageProvider = {
  async init(): Promise<void> {
    migrateLegacyKeys()
    await ensureDefaultConfig()
    await normalizeClientDates()
    await backfillCommissionRefs()
    await ensureSettings()
    await provider.runAutoArchive()
  },

  generateMatricule: () => nextClientMatricule(),
  clients: () => listClients(),
  saveClient: (input) => createClient(input),
  archiveClient: (id) => setArchived(id, true),
  unarchiveClient: (id) => setArchived(id, false),
  runAutoArchive: () => autoArchiveClients(),
  settings: () => getAppSettings(),
  saveSettings: (next) => saveAppSettings(next),
  importClients: (rows) => importClientRows(rows),
  importSeedClients: () => importSeedClientData(),
  importSeedTransactions: () => importSeedTransactionData(),
  transactions: (clientId?, filter?) => listTransactions(clientId, filter),
  saveTransaction: (input) => createTransaction(input),
  updateTransaction: (id, patch) => editTransaction(id, patch),
  deleteTransaction: (id) => removeTransaction(id),
  balances: (clientId) => balancesOf(clientId),
  clientsWithBalance: () => clientsWithBalance(),
  commissionConfig: () => configList(),
  saveCommissionConfig: (config) => storeCommissionConfig(config),
  previewCommissions: (moisAnnee) => previewMonth(moisAnnee),
  collectCommissions: (moisAnnee) => collectMonth(moisAnnee),
  monthStatus: () => monthStatusList(),
  commissions: (clientId?, moisAnnee?) => listCommissions(clientId, moisAnnee),
  insights: () => insightsData(),
  periodStats: (fromISO, toISO) => periodData(fromISO, toISO),
  importBackup: (data) => importBackupData(data),
  clearAllData: () => persistClearAll(),
  exportAll: (filter?) => exportData(filter),
}

export const initDB = () => provider.init()
export { generateId } from './storage-constants'
export const generateMatricule = () => provider.generateMatricule()
export const getClients = () => provider.clients()
export const saveClient = (input: Omit<Client, 'id' | 'createdAt' | 'updatedAt' | 'archived' | 'archivedAt'>) => provider.saveClient(input)
export const archiveClient = (id: string) => provider.archiveClient(id)
export const unarchiveClient = (id: string) => provider.unarchiveClient(id)
export const runAutoArchive = () => provider.runAutoArchive()
export const getSettings = () => provider.settings()
export const saveSettings = (settings: Parameters<StorageProvider['saveSettings']>[0]) => provider.saveSettings(settings)
export const importSeedClients = () => provider.importSeedClients()
export const importSeedTransactions = () => provider.importSeedTransactions()
export const getTransactions = (clientId?: string, filter?: TransactionFilter) => provider.transactions(clientId, filter)
export const saveTransaction = (input: Parameters<StorageProvider['saveTransaction']>[0]) => provider.saveTransaction(input)
export const updateTransaction = (id: string, patch: Parameters<StorageProvider['updateTransaction']>[1]) => provider.updateTransaction(id, patch)
export const deleteTransaction = (id: string) => provider.deleteTransaction(id)
export const calculateClientBalances = (clientId: string) => provider.balances(clientId)
export const getClientsWithBalance = () => provider.clientsWithBalance()
export const getCommissionConfig = () => provider.commissionConfig()
export const saveCommissionConfig = (config: Parameters<StorageProvider['saveCommissionConfig']>[0]) => provider.saveCommissionConfig(config)
export const calculateCommission = (amount: number, config: Parameters<StorageProvider['saveCommissionConfig']>[0]) => commissionForSolde(amount, config)
export const previewCommissions = (moisAnnee: string) => provider.previewCommissions(moisAnnee)
export const collectCommissions = (moisAnnee: string) => provider.collectCommissions(moisAnnee)
export const getMonthStatus = () => provider.monthStatus()
export const getCommissions = (clientId?: string, moisAnnee?: string) => provider.commissions(clientId, moisAnnee)
export const getInsights = () => provider.insights()
export const getPeriodStats = (fromISO: string, toISO: string) => provider.periodStats(fromISO, toISO)
export const importBackup = (data: unknown) => provider.importBackup(data)
export const clearAllData = () => provider.clearAllData()
export const exportAllData = (filter?: Parameters<StorageProvider['exportAll']>[0]) => provider.exportAll(filter)
