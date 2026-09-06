import type { AppSettings, Client, ClientWithBalance, Commission, CommissionConfig, CommissionPreview, Transaction } from '../types'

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
  settings: AppSettings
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

export interface DayPoint {
  label: string
  total: number
}

export interface MonthStatus {
  moisAnnee: string
  label: string
  collected: boolean
}

export interface PeriodPoint {
  label: string
  total: number
}

export interface PeriodMonth {
  moisAnnee: string
  label: string
  collected: boolean
  montant: number
}

export interface PeriodStats {
  depots: number
  retraits: number
  net: number
  nouveaux: number
  collectes: number
  transactions: number
  theoriques: number
  theoriquesClients: number
  mois: PeriodMonth[]
  series: PeriodPoint[]
}

export interface Insights {
  totalNet: number
  totalBrut: number
  collected7: number
  collected30: number
  depots30: number
  retraits30: number
  commissionsMois: number
  transactions30: number
  ticketMoyen30: number
  nouveaux30: number
  actifs30: number
  archives: number
  daily7: DayPoint[]
}

export interface StorageProvider {
  init(): Promise<void>
  generateMatricule(): Promise<string>
  clients(): Promise<Client[]>
  saveClient(input: Omit<Client, 'id' | 'createdAt' | 'updatedAt' | 'archived' | 'archivedAt'>): Promise<Client>
  archiveClient(id: string): Promise<void>
  unarchiveClient(id: string): Promise<void>
  runAutoArchive(): Promise<number>
  settings(): Promise<AppSettings>
  saveSettings(settings: AppSettings): Promise<void>
  importClients(rows: Array<Partial<Client> & { matricule: string; nom: string; telephone: string }>): Promise<ImportResult>
  importSeedClients(): Promise<ImportResult>
  importSeedTransactions(): Promise<ImportResult>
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
  monthStatus(): Promise<MonthStatus[]>
  commissions(clientId?: string, moisAnnee?: string): Promise<Commission[]>
  todayStats(): Promise<TodayStats>
  insights(): Promise<Insights>
  periodStats(fromISO: string, toISO: string): Promise<PeriodStats>
  totalBalances(): Promise<{ totalBrut: number; totalNet: number }>
  activeClientsCount(): Promise<number>
  totalCommissionsThisMonth(): Promise<number>
  exportAll(filter?: ExportFilter): Promise<FullExport>
}
