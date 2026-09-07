import type { AppSettings, Client, Commission, CommissionConfig, Transaction } from '../../types'
import { persistGet, persistSet } from '../persist'
import { STORAGE_KEYS, defaultSettings } from '../storage-constants'

export const loadClients = (): Promise<Client[]> =>
  persistGet<Client[]>(STORAGE_KEYS.clients, [])

export const loadTransactions = (): Promise<Transaction[]> =>
  persistGet<Transaction[]>(STORAGE_KEYS.transactions, [])

export const loadCommissions = (): Promise<Commission[]> =>
  persistGet<Commission[]>(STORAGE_KEYS.commissions, [])

export const loadConfig = (): Promise<CommissionConfig[]> =>
  persistGet<CommissionConfig[]>(STORAGE_KEYS.commissionConfig, [])

export const loadSettings = (): Promise<AppSettings> =>
  persistGet<AppSettings>(STORAGE_KEYS.settings, defaultSettings())

export const storeClients = (clients: Client[]): Promise<void> =>
  persistSet(STORAGE_KEYS.clients, clients)

export const storeTransactions = (transactions: Transaction[]): Promise<void> =>
  persistSet(STORAGE_KEYS.transactions, transactions)

export const storeCommissions = (commissions: Commission[]): Promise<void> =>
  persistSet(STORAGE_KEYS.commissions, commissions)

export const storeConfig = (config: CommissionConfig[]): Promise<void> =>
  persistSet(STORAGE_KEYS.commissionConfig, config)

export const storeSettings = (settings: AppSettings): Promise<void> =>
  persistSet(STORAGE_KEYS.settings, settings)
