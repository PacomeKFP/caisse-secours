import { useState, useEffect } from 'react'
import { ArrowDownLeft, Percent, ReceiptText, Trophy, UserPlus, Users, Wallet } from 'lucide-react'
import { getInsights } from '../lib/storage'
import type { Insights } from '../lib/storage-contract'

const tiles = [
  { key: 'collected7', icon: ArrowDownLeft, label: 'Collecté · 7 j', tint: '#e3f2ec', color: '#0a5c48', money: true },
  { key: 'ticket', icon: Wallet, label: 'Ticket moyen · 30 j', tint: '#e8effd', color: '#175cd3', money: true },
  { key: 'transactions', icon: ReceiptText, label: 'Transactions · 30 j', tint: '#f2f4f7', color: '#344054', money: false },
  { key: 'active', icon: Users, label: 'Clients actifs · 30 j', tint: '#f2f4f7', color: '#344054', money: false },
  { key: 'new', icon: UserPlus, label: 'Nouveaux · 30 j', tint: '#e8effd', color: '#175cd3', money: false },
  { key: 'commissions', icon: Percent, label: 'Commissions ce mois', tint: '#faf3e3', color: '#93370d', money: true },
] as const

export default function Dashboard() {
  const [insights, setInsights] = useState<Insights | null>(null)

  useEffect(() => {
    getInsights().then(setInsights).catch(error => console.error('Failed to load insights:', error))
  }, [])

  const money = (amount: number) => `${amount.toLocaleString('fr-FR')} FCFA`
  const collected7 = insights?.collected7 ?? 0
  const collectedDay = insights ? insights.daily7[6].total : 0
  const maxDay = Math.max(1, ...(insights?.daily7.map(day => day.total) ?? [1]))
  const fluxTotal = (insights?.depots30 ?? 0) + (insights?.retraits30 ?? 0)
  const depotShare = fluxTotal === 0 ? 50 : Math.round(((insights?.depots30 ?? 0) / fluxTotal) * 100)

  const values: Record<string, string> = {
    collected7: money(collected7),
    ticket: money(insights?.ticketMoyen30 ?? 0),
    transactions: (insights?.transactions30 ?? 0).toString(),
    active: (insights?.actifs30 ?? 0).toString(),
    new: (insights?.nouveaux30 ?? 0).toString(),
    commissions: money(insights?.commissionsMois ?? 0),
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
            <strong>{money(collectedDay)}</strong>
          </div>
        </div>
      </div>

      <p className="section-title">7 derniers jours</p>
      <div className="card" style={{ cursor: 'default' }}>
        <div className="chart" role="img" aria-label="Dépôts des 7 derniers jours">
          {(insights?.daily7 ?? []).map((day, index) => (
            <div className="bar" key={index}>
              <div className="bar-track">
                <div className="bar-fill" style={{ height: `${Math.max(4, Math.round((day.total / maxDay) * 100))}%` }} />
              </div>
              <span>{day.label}</span>
            </div>
          ))}
        </div>
        <div className="flux-row">
          <span>Dépôts 30 j · {money(insights?.depots30 ?? 0)}</span>
          <div className="flux-bar" aria-hidden>
            <div className="flux-depots" style={{ width: `${depotShare}%` }} />
          </div>
          <span>Retraits 30 j · {money(insights?.retraits30 ?? 0)}</span>
        </div>
      </div>

      <p className="section-title">Activité</p>
      <div className="stats-grid">
        {tiles.map(tile => {
          const Icon = tile.icon
          return (
            <div key={tile.key} className="stat-card">
              <div className="stat-icon" style={{ background: tile.tint }}>
                <Icon size={20} style={{ color: tile.color }} />
              </div>
              <div className="stat-content">
                <p className="stat-value">{values[tile.key]}</p>
                <p className="stat-label">{tile.label}</p>
              </div>
            </div>
          )
        })}
      </div>

      {insights?.topCollecteur && (
        <>
          <p className="section-title">Top collecteur · 30 j</p>
          <div className="card top-card" style={{ cursor: 'default' }}>
            <span className="top-icon" aria-hidden>
              <Trophy size={20} />
            </span>
            <div>
              <h3>{insights.topCollecteur.nom}</h3>
              <p>{money(insights.topCollecteur.total)} déposés</p>
            </div>
          </div>
        </>
      )}
    </div>
  )
}
