import type { Client, Commission, CommissionConfig, Transaction } from '../types'
import { COMMISSION_SYSTEM, DEFAULT_COMMISSION_CONFIG, type CommissionTranche } from './storage-constants'
import type { Balances } from './storage-contract'
import { MONTH_RE, bucketLabel, currentMonth, monthLabel, nextMonth, parseSeedDate, relativeDate } from './dates'

export { MONTH_RE, bucketLabel, currentMonth, monthLabel, nextMonth, parseSeedDate, relativeDate }

export function normalizeText(value: string): string {
  return value.replace(/�/g, 'e').replace(/\s+/g, ' ').trim()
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

export function trancheUnsaved(saved: CommissionConfig | undefined, current: CommissionConfig): boolean {
  if (!saved) return true
  return (
    current.montantMin !== saved.montantMin ||
    current.montantMax !== saved.montantMax ||
    current.montant !== saved.montant
  )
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

export function lastActivityOf(transactions: Transaction[], fallback: string): string | null {
  let latest: string | null = null
  for (const transaction of transactions) {
    if (!latest || transaction.createdAt > latest) latest = transaction.createdAt
  }
  return latest ?? fallback
}

export function isStale(lastActivityAt: string | null, delayMonths: number, now = Date.now()): boolean {
  if (!lastActivityAt) return true
  const time = new Date(lastActivityAt).getTime()
  if (Number.isNaN(time)) return true
  const limit = delayMonths * 30 * 24 * 60 * 60 * 1000
  return now - time > limit
}

export function initials(nom: string): string {
  const parts = nom.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
}

export function avatarHue(nom: string): number {
  let hash = 0
  for (let index = 0; index < nom.length; index += 1) hash = (hash * 31 + nom.charCodeAt(index)) % 360
  return hash
}

function asRecord(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null
}

export function sanitizeTransaction(raw: unknown, validIds: Set<string>): Transaction | null {
  const row = asRecord(raw)
  if (!row) return null
  const montant = Number(row.montant)
  if (typeof row.id !== 'string' || typeof row.clientId !== 'string') return null
  if (!validIds.has(row.clientId)) return null
  if (!Number.isFinite(montant) || montant <= 0) return null
  return {
    id: row.id,
    clientId: row.clientId,
    type: row.type === 'retrait' ? 'retrait' : 'depot',
    montant,
    description: typeof row.description === 'string' && row.description.trim() ? normalizeText(row.description) : undefined,
    sourceDestination: typeof row.sourceDestination === 'string' && row.sourceDestination.trim()
      ? normalizeText(row.sourceDestination)
      : 'Recette journalière',
    commissionId: typeof row.commissionId === 'string' ? row.commissionId : null,
    createdAt: parseSeedDate(row.createdAt),
    updatedAt: parseSeedDate(row.updatedAt ?? row.createdAt),
  }
}

export function sanitizeCommission(raw: unknown, validIds: Set<string>): Commission | null {
  const row = asRecord(raw)
  if (!row) return null
  const commission = Number(row.commission)
  if (typeof row.id !== 'string' || typeof row.clientId !== 'string') return null
  if (!validIds.has(row.clientId)) return null
  if (!Number.isFinite(commission) || commission < 0) return null
  const moisAnnee = typeof row.moisAnnee === 'string' && /^\d{4}-\d{2}$/.test(row.moisAnnee)
    ? row.moisAnnee
    : parseSeedDate(row.createdAt).substring(0, 7)
  return {
    id: row.id,
    clientId: row.clientId,
    montantTotal: Number(row.montantTotal) || 0,
    commission,
    label: typeof row.label === 'string' && row.label ? row.label : `Commission ${moisAnnee}`,
    type: 'mensuelle',
    moisAnnee,
    createdAt: parseSeedDate(row.createdAt),
    updatedAt: parseSeedDate(row.updatedAt ?? row.createdAt),
  }
}

export function looksLikeClients(rows: unknown[]): boolean {
  const first = asRecord(rows[0])
  return !!first && typeof first.matricule === 'string' && typeof first.nom === 'string'
}

export function looksLikeTransactions(rows: unknown[]): boolean {
  const first = asRecord(rows[0])
  return !!first && typeof first.clientId === 'string' && Number.isFinite(Number(first.montant))
}

export function mergeById<T extends { id: string }>(stored: T[], incoming: T[]): { merged: T[]; imported: number; skipped: number } {
  const known = new Set(stored.map(item => item.id))
  const fresh = incoming.filter(item => !known.has(item.id))
  return { merged: [...stored, ...fresh], imported: fresh.length, skipped: incoming.length - fresh.length }
}

export function pushError(errors: string[], message: string): void {
  if (errors.length < 20) errors.push(message)
  else if (errors.length === 20) errors.push('…')
}

function configFingerprint(config: CommissionTranche[]): string {
  return [...config]
    .sort((a, b) => a.montantMin - b.montantMin)
    .map(tranche => `${tranche.montantMin}-${tranche.montantMax ?? ''}:${tranche.montant}`)
    .join('|')
}

const LEGACY_CONFIG_FINGERPRINT = '0-50000:600|50001-100000:1000|100001-500000:2500|500001-:5000'

export function isLegacyCommissionConfig(config: CommissionConfig[]): boolean {
  return configFingerprint(config) === LEGACY_CONFIG_FINGERPRINT
}

export function isDefaultCommissionConfig(config: CommissionConfig[]): boolean {
  return configFingerprint(config) === configFingerprint(DEFAULT_COMMISSION_CONFIG)
}
