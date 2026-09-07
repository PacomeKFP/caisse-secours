import { ChevronRight, Percent } from 'lucide-react'
import type { Commission } from '../types'
import type { MonthStatus } from '../lib/storage-contract'
import { monthLabel } from '../lib/domain'
import { formatMoney } from '../lib/format'

interface CommissionHistoryProps {
  grouped: Record<string, Commission[]>
  totals: Record<string, number>
  pending: MonthStatus[]
  onCollect: (mois: string | null) => void
  onSelectMonth: (mois: string) => void
}

export default function CommissionHistory({ grouped, totals, pending, onCollect, onSelectMonth }: CommissionHistoryProps) {
  return (
    <>
      <div className="group">
        <article className="group-row" onClick={() => onCollect(null)}>
          <div className="row-main">
            <span className="soft-check depot" aria-hidden>
              <Percent size={19} />
            </span>
            <div className="row-text">
              <p className="row-title">Collecter</p>
              <p className="row-sub">
                {pending.length === 0
                  ? 'Tout est à jour'
                  : `${pending.length} mois en attente · ${pending.slice(0, 2).map(month => month.label).join(', ')}${pending.length > 2 ? '…' : ''}`}
              </p>
            </div>
            {pending.length > 0 && <span className="count-badge">{pending.length}</span>}
            <ChevronRight size={18} className="row-chevron" aria-hidden />
          </div>
        </article>
      </div>

      {pending.length > 0 && (
        <>
          <p className="section-title">À collecter</p>
          <div className="group">
            {pending.map(month => (
              <article key={month.moisAnnee} className="group-row" onClick={() => onCollect(month.moisAnnee)}>
                <div className="row-main">
                  <div className="row-text">
                    <p className="row-title">{month.label}</p>
                    <p className="row-sub">{month.deposits} dépôt{month.deposits > 1 ? 's' : ''} non marqué{month.deposits > 1 ? 's' : ''}</p>
                  </div>
                  <div className="row-trailing">
                    <span className="row-amount accent">À collecter</span>
                    <ChevronRight size={18} className="row-chevron" aria-hidden />
                  </div>
                </div>
              </article>
            ))}
          </div>
        </>
      )}

      <p className="section-title">Collectes</p>
      {Object.keys(grouped).length === 0 ? (
        <div className="empty-state">
          <h3>Aucune collecte</h3>
          <p>Les mois collectés apparaîtront ici</p>
        </div>
      ) : (
        <div className="group">
          {Object.entries(grouped)
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([mois, items]) => {
              const collectedAt = items[0]?.createdAt ?? ''
              const collectedLabel = Number.isNaN(new Date(collectedAt).getTime())
                ? ''
                : new Date(collectedAt).toLocaleDateString('fr-FR', { day: '2-digit', month: '2-digit', year: '2-digit' })
              return (
                <article key={mois} className="group-row" onClick={() => onSelectMonth(mois)}>
                  <div className="row-main">
                    <div className="row-text">
                      <p className="row-title">{monthLabel(mois)}</p>
                      <p className="row-sub">
                        {collectedLabel ? `Collecté le ${collectedLabel} · ` : ''}{items.length} client{items.length > 1 ? 's' : ''}
                      </p>
                    </div>
                    <div className="row-trailing">
                      <span className="row-amount accent">{formatMoney(totals[mois] ?? 0)}</span>
                      <ChevronRight size={18} className="row-chevron" aria-hidden />
                    </div>
                  </div>
                </article>
              )
            })}
        </div>
      )}
    </>
  )
}
