import { useState, useEffect } from 'react'
import { Users, ArrowDownLeft, ReceiptText, Percent } from 'lucide-react'
import { getTodayStats, getTotalClientsBalances, getActiveClientsCount, getTotalCommissionsThisMonth } from '../lib/storage'
import type { DashboardStats } from '../types'
import ExportSection from './ExportSection'

const tiles = [
  { key: 'collected', icon: ArrowDownLeft, label: "Collecté aujourd'hui", tint: '#e3f2ec', color: '#0a5c48' },
  { key: 'transactions', icon: ReceiptText, label: "Transactions aujourd'hui", tint: '#e8effd', color: '#175cd3' },
  { key: 'active', icon: Users, label: 'Clients actifs', tint: '#f2f4f7', color: '#344054' },
  { key: 'commissions', icon: Percent, label: 'Commissions ce mois', tint: '#faf3e3', color: '#93370d' },
] as const

export default function Dashboard() {
  const [stats, setStats] = useState<DashboardStats>({
    totalCollected: 0,
    totalTransactions: 0,
    totalBrut: 0,
    totalNet: 0,
    activeClients: 0,
    totalCommissionsThisMonth: 0,
  })

  useEffect(() => {
    Promise.all([
      getTodayStats(),
      getTotalClientsBalances(),
      getActiveClientsCount(),
      getTotalCommissionsThisMonth(),
    ])
      .then(([todayStats, balances, activeClients, totalCommissionsThisMonth]) => {
        setStats({
          totalCollected: todayStats.totalCollected,
          totalTransactions: todayStats.totalTransactions,
          totalBrut: balances.totalBrut,
          totalNet: balances.totalNet,
          activeClients,
          totalCommissionsThisMonth,
        })
      })
      .catch(err => {
        console.error('Failed to load dashboard stats:', err)
      })
  }, [])

  const formatCurrency = (amount: number) => amount.toLocaleString('fr-FR') + ' FCFA'

  const values: Record<string, string> = {
    collected: formatCurrency(stats.totalCollected),
    transactions: stats.totalTransactions.toString(),
    active: stats.activeClients.toString(),
    commissions: formatCurrency(stats.totalCommissionsThisMonth),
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
        <p className="hero-value">{formatCurrency(stats.totalNet)}</p>
        <div className="hero-row">
          <div className="hero-chip">
            <span>Brut total</span>
            <strong>{formatCurrency(stats.totalBrut)}</strong>
          </div>
          <div className="hero-chip">
            <span>Collecté jour</span>
            <strong>{formatCurrency(stats.totalCollected)}</strong>
          </div>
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

      <p className="section-title">Sauvegarde</p>
      <ExportSection />
    </div>
  )
}
