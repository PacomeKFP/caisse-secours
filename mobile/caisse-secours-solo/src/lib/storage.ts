// Storage abstraction layer
// Switch between SQLite (production) and localStorage (development/fallback)
// Simply comment/uncomment the appropriate import below

// ============================================================================
// CHOOSE ONE OF THE FOLLOWING:
// ============================================================================

// Option 1: SQLite (recommended for production - persistent offline storage)
/*
export {
  initDB,
  waitForDB,
  generateId,
  generateMatricule,
  getClients,
  saveClient,
  importClients,
  getTransactions,
  saveTransaction,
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
} from './storage-sqlite'
*/

// Option 2: localStorage (development/testing fallback)
// Uncomment the block below and comment out the SQLite block above to use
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

// ============================================================================

export type { Client, Transaction, CommissionConfig, Commission, ClientWithBalance, CommissionPreview } from '../types'
