import { COMMISSION_SYSTEM } from '../storage-constants'
import { bucketLabel, currentMonth, monthLabel, nextMonth } from '../domain'
import type { Insights, PeriodStats } from '../storage-contract'
import { loadClients, loadCommissions, loadTransactions } from './io'
import { previewMonth } from './commissions'

const DAY = 24 * 60 * 60 * 1000

export async function insightsData(): Promise<Insights> {
  const [clients, transactions, commissions] = await Promise.all([loadClients(), loadTransactions(), loadCommissions()])
  const now = Date.now()
  const month = 30 * DAY
  const midnight = new Date()
  midnight.setHours(0, 0, 0, 0)
  const midnightTime = midnight.getTime()
  const startOf = (iso: string) => {
    const date = new Date(iso)
    date.setHours(0, 0, 0, 0)
    return date.getTime()
  }
  const daily7 = Array.from({ length: 7 }, (_, index) => {
    const time = midnightTime - (6 - index) * DAY
    return {
      label: new Date(time).toLocaleDateString('fr-FR', { weekday: 'narrow' }),
      total: 0,
    }
  })
  let collected7 = 0
  let collected30 = 0
  let depots30 = 0
  let retraits30 = 0
  let transactions30 = 0
  let ticketSum30 = 0
  let totalNet = 0
  let totalBrut = 0
  const activeIds = new Set<string>()
  for (const transaction of transactions) {
    if (transaction.sourceDestination === COMMISSION_SYSTEM) {
      totalNet -= transaction.montant
      continue
    }
    const age = now - new Date(transaction.createdAt).getTime()
    if (transaction.type === 'depot') {
      totalBrut += transaction.montant
      totalNet += transaction.montant
      if (age <= 7 * DAY) collected7 += transaction.montant
      if (age <= month) {
        collected30 += transaction.montant
        depots30 += transaction.montant
      }
      const slot = Math.floor((midnightTime - startOf(transaction.createdAt)) / DAY)
      if (slot >= 0 && slot < 7) daily7[6 - slot].total += transaction.montant
    } else {
      totalBrut -= transaction.montant
      totalNet -= transaction.montant
      if (age <= month) retraits30 += transaction.montant
    }
    if (age <= month) {
      transactions30 += 1
      ticketSum30 += transaction.montant
      activeIds.add(transaction.clientId)
    }
  }
  const thisMonth = currentMonth()
  return {
    totalNet,
    totalBrut,
    collected7,
    collected30,
    depots30,
    retraits30,
    commissionsMois: commissions
      .filter((commission) => commission.moisAnnee === thisMonth)
      .reduce((sum, commission) => sum + commission.commission, 0),
    transactions30,
    ticketMoyen30: transactions30 === 0 ? 0 : Math.round(ticketSum30 / transactions30),
    nouveaux30: clients.filter((client) => now - new Date(client.createdAt).getTime() <= month).length,
    actifs30: activeIds.size,
    archives: clients.filter((client) => client.archived).length,
    daily7,
  }
}

export async function periodData(fromISO: string, toISO: string): Promise<PeriodStats> {
  const [clients, transactions, commissions] = await Promise.all([loadClients(), loadTransactions(), loadCommissions()])
  const from = new Date(fromISO).getTime()
  const to = new Date(toISO).getTime()
  const span = Math.max(1, to - from)
  const bucketMs = span <= 1.5 * DAY ? 6 * 60 * 60 * 1000 : span <= 8 * DAY ? DAY : span <= 35 * DAY ? 3 * DAY : 7 * DAY
  const count = Math.max(1, Math.ceil(span / bucketMs))
  const buckets = Array.from({ length: count }, (_, index) => ({
    label: bucketLabel(from + index * bucketMs, bucketMs),
    total: 0,
  }))
  let depots = 0
  let retraits = 0
  let txCount = 0
  const collectedIds = new Set<string>()
  for (const transaction of transactions) {
    if (transaction.sourceDestination === COMMISSION_SYSTEM) continue
    const time = new Date(transaction.createdAt).getTime()
    if (time < from || time > to) continue
    txCount += 1
    if (transaction.type === 'depot') {
      depots += transaction.montant
      collectedIds.add(transaction.clientId)
      const slot = Math.min(count - 1, Math.floor((time - from) / bucketMs))
      buckets[slot].total += transaction.montant
    } else {
      retraits += transaction.montant
    }
  }
  const collectedMonths = new Set<string>()
  for (const commission of commissions) collectedMonths.add(commission.moisAnnee)
  for (const transaction of transactions) {
    if (transaction.sourceDestination === COMMISSION_SYSTEM) collectedMonths.add(transaction.createdAt.substring(0, 7))
  }
  const mois = []
  let cursor = fromISO.substring(0, 7)
  const last = toISO.substring(0, 7)
  while (cursor <= last) {
    mois.push({
      moisAnnee: cursor,
      label: monthLabel(cursor),
      collected: collectedMonths.has(cursor),
      montant: commissions
        .filter((commission) => commission.moisAnnee === cursor)
        .reduce((sum, commission) => sum + commission.commission, 0),
    })
    cursor = nextMonth(cursor)
  }
  const preview = await previewMonth(currentMonth())
  return {
    depots,
    retraits,
    net: depots - retraits,
    nouveaux: clients.filter((client) => {
      const created = new Date(client.createdAt).getTime()
      return created >= from && created <= to
    }).length,
    collectes: collectedIds.size,
    transactions: txCount,
    theoriques: preview.previews.reduce((sum, item) => sum + item.commission, 0),
    theoriquesClients: preview.previews.length,
    mois,
    series: buckets,
  }
}
