import type { Client, CommissionConfig, Transaction } from '../types'
import { COMMISSION_SYSTEM } from './storage-constants'
import type { Balances } from './storage-contract'

export function normalizeText(value: string): string {
  return value.replace(/�/g, 'e').replace(/\s+/g, ' ').trim()
}

export function parseSeedDate(value: unknown): string {
  if (typeof value !== 'string' || !value) return new Date().toISOString()
  if (value.includes('T') || /^\d{4}-\d{2}-\d{2}/.test(value)) {
    const parsed = new Date(value)
    return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString()
  }
  const match = value.match(/^(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}):(\d{2}))?/)
  if (!match) return new Date().toISOString()
  const [, dd, MM, yyyy, hh = '00', mm = '00', ss = '00'] = match
  const parsed = new Date(`${yyyy}-${MM}-${dd}T${hh}:${mm}:${ss}`)
  return Number.isNaN(parsed.getTime()) ? new Date().toISOString() : parsed.toISOString()
}

export function balancesFromTransactions(transactions: Transaction[]): Balances {
  let totalDepots = 0
  let totalRetraits = 0
  let totalCommissions = 0
  for (const transaction of transactions) {
    if (transaction.sourceDestination === COMMISSION_SYSTEM) {
      totalCommissions += transaction.montant
      continue
    }
    if (transaction.type === 'depot') totalDepots += transaction.montant
    else totalRetraits += transaction.montant
  }
  return {
    totalDepots,
    totalRetraits,
    totalCommissions,
    soldeBrut: totalDepots - totalRetraits,
    soldeNet: totalDepots - totalRetraits - totalCommissions,
  }
}

export function commissionForSolde(soldeBrut: number, config: CommissionConfig[]): { commission: number; tranche: CommissionConfig | null } {
  const sorted = [...config].sort((a, b) => a.ordre - b.ordre)
  for (const tranche of sorted) {
    const inside = tranche.montantMax === null
      ? soldeBrut >= tranche.montantMin
      : soldeBrut >= tranche.montantMin && soldeBrut <= tranche.montantMax
    if (inside) return { commission: tranche.montant, tranche }
  }
  return { commission: 0, tranche: null }
}

export function validateCommissionConfig(config: CommissionConfig[]): string | null {
  if (config.length === 0) return 'Au moins une tranche est requise'
  const sorted = [...config].sort((a, b) => a.montantMin - b.montantMin)
  if (sorted[0].montantMin !== 0) return 'La première tranche doit commencer à 0 FCFA'
  for (let index = 0; index < sorted.length - 1; index += 1) {
    const current = sorted[index]
    const next = sorted[index + 1]
    if (current.montantMax === null) return 'Seule la dernière tranche peut être illimitée'
    if (current.montantMax < current.montantMin) return `Tranche ${index + 1}: le montant final doit être ≥ au montant initial`
    if (next.montantMin <= current.montantMax) return `Chevauchement entre tranche ${index + 1} et ${index + 2}`
    if (next.montantMin !== current.montantMax + 1) return `Trou entre tranche ${index + 1} et ${index + 2}`
  }
  if (sorted[sorted.length - 1].montantMax !== null) return 'La dernière tranche doit être illimitée'
  return null
}

export function nextMatricule(clients: Pick<Client, 'matricule'>[]): string {
  let prefix = 'SN'
  let max = 0
  for (const client of clients) {
    const match = client.matricule.match(/^([A-Z]*)(\d+)$/)
    if (!match) continue
    const [, foundPrefix, digits] = match
    if (foundPrefix) prefix = foundPrefix
    max = Math.max(max, parseInt(digits, 10))
  }
  if (max === 0) return `${prefix}001`
  return `${prefix}${String(max + 1).padStart(3, '0')}`
}

export function inExportRange(createdAt: string, from?: string, to?: string): boolean {
  if (from && createdAt < from) return false
  if (to && createdAt > to) return false
  return true
}
