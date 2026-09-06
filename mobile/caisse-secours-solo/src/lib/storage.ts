// Façade unique : l'UI ne connaît que ce contrat.
// Aujourd'hui : localStorage via persist. Demain : SQLite derrière le même contrat.
export {
  initDB,
  generateId,
  generateMatricule,
  getClients,
  saveClient,
  importClients,
  getTransactions,
  saveTransaction,
  updateTransaction,
  deleteTransaction,
  isMonthCommissionsCollected,
  calculateClientBalance,
  calculateClientBalances,
  getClientsWithBalance,
  getCommissionConfig,
  saveCommissionConfig,
  calculateCommission,
  previewCommissions,
  collectCommissions,
  getCommissions,
  getTodayStats,
  getTotalClientsBalance,
  getTotalClientsBalances,
  getTotalCommissionsThisMonth,
  getActiveClientsCount,
  exportAllData,
  getExportRecord,
  updateExportRecord,
  getTransactionsForExport
} from './storage-localStorage'

export type { Client, Transaction, CommissionConfig, Commission, ClientWithBalance, CommissionPreview } from '../types'
