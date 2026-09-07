import { Percent } from 'lucide-react'
import type { PeriodStats } from '../lib/storage-contract'
import { formatMoney } from '../lib/format'

export default function CommissionSummary({ stats }: { stats: PeriodStats | null }) {
  return (
    <div className="card" style={{ cursor: 'default' }}>
      <div className="chart-head">
        <h3><Percent size={16} aria-hidden /> Théoriques — mois en cours</h3>
        <strong>{formatMoney(stats?.theoriques ?? 0)}</strong>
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
            <strong className="month-done">✓ {formatMoney(month.montant)}</strong>
          ) : (
            <strong className="month-todo">À collecter</strong>
          )}
        </div>
      ))}
    </div>
  )
}
