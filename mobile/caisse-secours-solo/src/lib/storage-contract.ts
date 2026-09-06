import type { Client, ClientWithBalance, Commission, CommissionConfig, CommissionPreview, Transaction } from '../types'

export interface ExportFilter {
  from?: string
  to?: string
}

export interface ExportMetadata {
  exportDate: string
  source: 'mobile'
  version: string
  total: number
}

export interface FullExport {
  clients: Client[]
  transactions: Transaction[]
  commissions: Commission[]
  commissionConfig: CommissionConfig[]
  metadata: ExportMetadata
}

export interface ImportResult {
  imported: number
  skipped: number
  errors: string[]
}

export type TransactionFilter = 'all' | 'depot' | 'retrait' | 'commission'

export interface Balances {
  soldeBrut: number
  soldeNet: number
  totalDepots: number
  totalRetraits: number
  totalCommissions: number
}

export interface TodayStats {
  totalCollected: number
  totalTransactions: number
}

export interface StorageProvider {
  init(): Promise<void>
  generateMatricule(): Promise<string>
  clients(): Promise<Client[]>
  saveClient(input: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Promise<Client>
  importClients(rows: Array<Partial<Client> & { matricule: string; nom: string; telephone: string }>): Promise<ImportResult>
  transactions(clientId?: string, filter?: TransactionFilter): Promise<Transaction[]>
  saveTransaction(input: Omit<Transaction, 'id' | 'createdAt' | 'updatedAt' | 'commissionCollected'>): Promise<Transaction>
  updateTransaction(id: string, patch: Partial<Omit<Transaction, 'id' | 'createdAt'>>): Promise<Transaction | null>
  deleteTransaction(id: string): Promise<boolean>
  balances(clientId: string): Promise<Balances>
  clientsWithBalance(): Promise<ClientWithBalance[]>
  commissionConfig(): Promise<CommissionConfig[]>
  saveCommissionConfig(config: CommissionConfig[]): Promise<void>
  previewCommissions(moisAnnee: string): Promise<{ previews: CommissionPreview[]; alreadyCollected: boolean }>
  collectCommissions(moisAnnee: string): Promise<{ collected: number; total: number }>
  commissions(clientId?: string, moisAnnee?: string): Promise<Commission[]>
  todayStats(): Promise<TodayStats>
  totalBalances(): Promise<{ totalBrut: number; totalNet: number }>
  activeClientsCount(): Promise<number>
  totalCommissionsThisMonth(): Promise<number>
  exportAll(filter?: ExportFilter): Promise<FullExport>
}
