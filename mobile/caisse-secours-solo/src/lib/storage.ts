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
  importClients,
  getTransactions,
  saveTransaction,
  updateTransaction,
  deleteTransaction,
  isMonthCommissionsCollected,
  calculateClientBalances,
  getClientsWithBalance,
  getCommissionConfig,
  saveCommissionConfig,
  calculateCommission,
  previewCommissions,
  collectCommissions,
  getMonthStatus,
  getCommissions,
  getTodayStats,
  getTotalClientsBalance,
  getTotalClientsBalances,
  getTotalCommissionsThisMonth,
  getActiveClientsCount,
  exportAllData,
  getInsights
} from './storage-localStorage'

export type { AppSettings, Client, Transaction, CommissionConfig, Commission, ClientWithBalance, CommissionPreview } from '../types'
