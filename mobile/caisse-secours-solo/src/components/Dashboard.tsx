import { useState, useEffect } from 'react'
import { ArrowDownLeft, ArrowUpRight, Percent, ReceiptText, UserPlus, Users, Wallet } from 'lucide-react'
import { getInsights, getPeriodStats } from '../lib/storage'
import type { Insights, PeriodStats } from '../lib/storage-contract'

type Period = 'day' | 'week' | 'month' | 'quarter'

const periods: Array<{ id: Period; label: string; hint: string }> = [
  { id: 'day', label: '1 J', hint: "aujourd'hui" },
  { id: 'week', label: '7 J', hint: '7 derniers jours' },
  { id: 'month', label: '30 J', hint: '30 derniers jours' },
  { id: 'quarter', label: '3 M', hint: '3 derniers mois' },
]

function rangeFor(period: Period): { from: string; to: string; label: string } {
  const to = new Date()
  const from = new Date()
  if (period === 'day') {
    from.setHours(0, 0, 0, 0)
    return { from: from.toISOString(), to: to.toISOString(), label: "Dépôts d'aujourd'hui" }
  }
  if (period === 'week') from.setDate(to.getDate() - 6)
  if (period === 'month') from.setDate(to.getDate() - 29)
  if (period === 'quarter') from.setMonth(to.getMonth() - 3)
  from.setHours(0, 0, 0, 0)
  const rangeLabel = period === 'week' ? 'Dépôts · 7 derniers jours' : period === 'month' ? 'Dépôts · 30 derniers jours' : 'Dépôts · 3 derniers mois'
  return { from: from.toISOString(), to: to.toISOString(), label: rangeLabel }
}

const tiles = [
  { key: 'depots', icon: ArrowDownLeft, label: 'Collecté', tint: '#e3f2ec', color: '#0a5c48' },
  { key: 'retraits', icon: ArrowUpRight, label: 'Sorties', tint: '#fdecea', color: '#c0392b' },
  { key: 'net', icon: Wallet, label: 'Net période', tint: '#e8effd', color: '#175cd3' },
  { key: 'collectes', icon: Users, label: 'Clients collectés', tint: '#f2f4f7', color: '#344054' },
  { key: 'nouveaux', icon: UserPlus, label: 'Nouveaux clients', tint: '#e8effd', color: '#175cd3' },
  { key: 'transactions', icon: ReceiptText, label: 'Transactions', tint: '#f2f4f7', color: '#344054' },
] as const

export default function Dashboard() {
  const [insights, setInsights] = useState<Insights | null>(null)
  const [period, setPeriod] = useState<Period>('week')
  const [stats, setStats] = useState<PeriodStats | null>(null)

  useEffect(() => {
    getInsights().then(setInsights).catch(error => console.error('Failed to load insights:', error))
  }, [])

  useEffect(() => {
    const range = rangeFor(period)
    getPeriodStats(range.from, range.to).then(setStats).catch(error => console.error('Failed to load period:', error))
  }, [period])

  const money = (amount: number) => `${amount.toLocaleString('fr-FR')} FCFA`
  const range = rangeFor(period)
  const series = stats?.series ?? []
  const max = Math.max(1, ...series.map(point => point.total))
  const step = Math.max(1, Math.ceil(series.length / 6))
  const peak = series.reduce<{ total: number; label: string }>(
    (best, point) => (point.total > best.total ? point : best),
    { total: 0, label: '' },
  )
  const average = series.length === 0 ? 0 : Math.round((stats?.depots ?? 0) / series.length)

  const values: Record<string, string> = {
    depots: money(stats?.depots ?? 0),
    retraits: money(stats?.retraits ?? 0),
    net: money(stats?.net ?? 0),
    collectes: (stats?.collectes ?? 0).toString(),
    nouveaux: (stats?.nouveaux ?? 0).toString(),
    transactions: (stats?.transactions ?? 0).toString(),
  }

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Caisse Secours</h1>
        <p className="dashboard-date">
          {new Date().toLocaleDateString('fr-FR', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </div>

      <div className="hero">
        <p className="hero-label">Trésorerie nette</p>
        <p className="hero-value">{money(insights?.totalNet ?? 0)}</p>
        <div className="hero-row">
          <div className="hero-chip">
            <span>Brut total</span>
            <strong>{money(insights?.totalBrut ?? 0)}</strong>
          </div>
          <div className="hero-chip">
            <span>Collecté jour</span>
            <strong>{money(insights ? insights.daily7[6].total : 0)}</strong>
          </div>
        </div>
      </div>

      <p className="section-title">Période</p>
      <div className="form-group" style={{ marginBottom: '0.75rem' }}>
        <label htmlFor="period-select">Période analysée</label>
        <select id="period-select" value={period} onChange={event => setPeriod(event.target.value as Period)}>
          {periods.map(item => (
            <option key={item.id} value={item.id}>{item.label} — {item.hint}</option>
          ))}
        </select>
      </div>

      <div className="card" style={{ cursor: 'default' }}>
        <div className="chart-head">
          <h3>{range.label}</h3>
          <strong>{money(stats?.depots ?? 0)}</strong>
        </div>
        <div className="chart" role="img" aria-label={`${range.label} : total ${money(stats?.depots ?? 0)}`}>
          {series.map((point, index) => (
            <div className="bar" key={`${point.label}-${index}`} title={`${point.label} : ${money(point.total)}`}>
              <div className="bar-track">
                <div className="bar-fill" style={{ height: `${Math.max(4, Math.round((point.total / max) * 100))}%` }} />
              </div>
              <span>{index % step === 0 || index === series.length - 1 ? point.label : ''}</span>
            </div>
          ))}
        </div>
        <p className="hint-text" style={{ marginBottom: 0 }}>
          Moyenne {money(average)} par barre{peak.label ? ` · Pic ${money(peak.total)} (${peak.label})` : ''}
        </p>
      </div>

      <div className="stats-grid">
        {tiles.map(tile => {
          const Icon = tile.icon
          return (
            <div key={tile.key} className="stat-card">
              <div className="stat-top">
                <span className="stat-icon" style={{ background: tile.tint }}>
                  <Icon size={17} style={{ color: tile.color }} />
                </span>
                <span className="stat-label">{tile.label}</span>
              </div>
              <p className="stat-value">{values[tile.key]}</p>
            </div>
          )
        })}
      </div>

      <p className="section-title">Commissions</p>
      <div className="card" style={{ cursor: 'default' }}>
        <div className="chart-head">
          <h3><Percent size={16} aria-hidden /> Théoriques — mois en cours</h3>
          <strong>{money(stats?.theoriques ?? 0)}</strong>
        </div>
        <p className="hint-text" style={{ marginBottom: stats && stats.theoriquesClients > 0 ? '0.75rem' : 0 }}>
          {stats == null
            ? 'Calcul…'
            : stats.theoriquesClients === 0
              ? 'Aucun dépôt non collecté ce mois-ci.'
              : `Sur ${stats.theoriquesClients} client${stats.theoriquesClients > 1 ? 's' : ''} avec dépôts ce mois-ci.`}
        </p>
        {(stats?.mois ?? []).map(month => (
          <div className="setting-row" key={month.moisAnnee}>
            <span>{month.label}</span>
            {month.collected ? (
              <strong className="month-done">✓ {money(month.montant)}</strong>
            ) : (
              <strong className="month-todo">À collecter</strong>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}
