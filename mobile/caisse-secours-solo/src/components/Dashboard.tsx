import { useState, useEffect } from 'react'
import { TrendingUp, Users, DollarSign, Activity, Percent } from 'lucide-react'
import { getTodayStats, getTotalClientsBalances, getActiveClientsCount, getTotalCommissionsThisMonth } from '../lib/storage'
import type { DashboardStats } from '../types'
import ExportSection from './ExportSection'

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

  const formatCurrency = (amount: number) => {
    return amount.toLocaleString('fr-FR') + ' FCFA'
  }

  const statCards = [
    {
      icon: DollarSign,
      label: "Collecté aujourd'hui",
      value: formatCurrency(stats.totalCollected),
      color: '#28a745',
    },
    {
      icon: Activity,
      label: "Transactions aujourd'hui",
      value: stats.totalTransactions.toString(),
      color: '#007AFF',
    },
    {
      icon: TrendingUp,
      label: 'Solde brut total',
      value: formatCurrency(stats.totalBrut),
      color: '#6f42c1',
    },
    {
      icon: TrendingUp,
      label: 'Solde net total',
      value: formatCurrency(stats.totalNet),
      color: '#fd7e14',
    },
    {
      icon: Users,
      label: 'Clients actifs',
      value: stats.activeClients.toString(),
      color: '#17a2b8',
    },
    {
      icon: Percent,
      label: 'Commissions ce mois',
      value: formatCurrency(stats.totalCommissionsThisMonth),
      color: '#dc3545',
    },
  ]

  return (
    <div className="dashboard">
      <div className="dashboard-header">
        <h1>Tableau de bord</h1>
        <p className="dashboard-date">
          {new Date().toLocaleDateString('fr-FR', {
            weekday: 'long',
            year: 'numeric',
            month: 'long',
            day: 'numeric',
          })}
        </p>
      </div>

      <div className="stats-grid">
        {statCards.map((card, index) => {
          const Icon = card.icon
          return (
            <div key={index} className="stat-card">
              <div className="stat-icon">
                <Icon size={24} style={{ color: card.color }} />
              </div>
              <div className="stat-content">
                <p className="stat-value">{card.value}</p>
                <p className="stat-label">{card.label}</p>
              </div>
            </div>
          )
        })}
      </div>

      <ExportSection />
    </div>
  )
}
