// Storage abstraction layer - exports SQLite implementation
// This allows changing the underlying storage without modifying components

export {
  initDB,
  generateId,
  getClients,
  saveClient,
  importClients,
  getTransactions,
  saveTransaction,
  calculateClientBalance,
  getClientsWithBalance,
  getCommissionConfig,
  saveCommissionConfig,
  getTodayStats,
  getTotalClientsBalance,
  getActiveClientsCount,
  exportAllData,
  getExportRecord,
  updateExportRecord,
  getTransactionsForExport
} from './storage-sqlite'

export type { Client, Transaction, CommissionConfig } from '../types'
