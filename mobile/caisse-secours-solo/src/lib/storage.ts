// Façade unique : l'UI ne connaît que ce contrat.
// Aujourd'hui : localStorage via persist. Demain : SQLite derrière le même contrat.
export {
  initDB,
  generateId,
  generateMatricule,
  getClients,
  saveClient,
  archiveClient,
  unarchiveClient,
  runAutoArchive,
  getSettings,
  saveSettings,
  importSeedClients,
  importSeedTransactions,
  importBackup,
  clearAllData,
  getTransactions,
  saveTransaction,
  updateTransaction,
  deleteTransaction,
  calculateClientBalances,
  getClientsWithBalance,
  getCommissionConfig,
  saveCommissionConfig,
  calculateCommission,
  previewCommissions,
  collectCommissions,
  getMonthStatus,
  getCommissions,
  exportAllData,
  getInsights,
  getPeriodStats
} from './storage-localStorage'

export type { AppSettings, Client, Transaction, CommissionConfig, Commission, ClientWithBalance, CommissionPreview } from '../types'
