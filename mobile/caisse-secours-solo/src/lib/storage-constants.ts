import type { CommissionConfig } from '../types'

export const STORAGE_KEYS = {
  clients: 'cs.clients',
  transactions: 'cs.transactions',
  commissions: 'cs.commissions',
  commissionConfig: 'cs.commissionConfig',
  settings: 'cs.settings',
} as const

export const LEGACY_STORAGE_KEYS = {
  clients: 'clients',
  transactions: 'transactions',
  commissions: 'commissions',
  commissionConfig: 'commissionConfig',
  dataLoaded: 'dataLoaded',
} as const

export const generateId = (): string =>
  Math.random().toString(36).substring(2) + Date.now().toString(36)

export interface CommissionTranche {
  montantMin: number
  montantMax: number | null
  montant: number
  ordre: number
}

export const DEFAULT_COMMISSION_CONFIG: CommissionTranche[] = [
  { montantMin: 0, montantMax: 20000, montant: 500, ordre: 1 },
  { montantMin: 20001, montantMax: 50000, montant: 1000, ordre: 2 },
  { montantMin: 50001, montantMax: 75000, montant: 1500, ordre: 3 },
  { montantMin: 75001, montantMax: 100000, montant: 2000, ordre: 4 },
  { montantMin: 100001, montantMax: 300000, montant: 3000, ordre: 5 },
  { montantMin: 300001, montantMax: null, montant: 5000, ordre: 6 },
]

export function createDefaultCommissionConfig(): CommissionConfig[] {
  return DEFAULT_COMMISSION_CONFIG.map(c => ({ ...c, id: generateId() }))
}

export const COMMISSION_SYSTEM = 'COMMISSION_SYSTEM'
export const APP_EXPORT_VERSION = '1.0.0'

export const DEFAULT_ARCHIVE_DELAY_MONTHS = 3

export function defaultSettings(): { archiveDelayMonths: number } {
  return { archiveDelayMonths: DEFAULT_ARCHIVE_DELAY_MONTHS }
}
