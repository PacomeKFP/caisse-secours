import type { Commission } from '../types'
import { monthLabel } from '../lib/domain'
import { formatMoney } from '../lib/format'

interface CommissionMonthDetailProps {
  moisAnnee: string
  commissions: Commission[]
  names: Record<string, { nom: string; matricule: string }>
  total: number
  onClose: () => void
}

export default function CommissionMonthDetail({ moisAnnee, commissions, names, total, onClose }: CommissionMonthDetailProps) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-label={monthLabel(moisAnnee)}>
        <div className="modal-handle" />
        <h2>{monthLabel(moisAnnee)}</h2>
        <p className="row-sub" style={{ marginBottom: '1rem' }}>
          {formatMoney(total)} · {commissions.length} client{commissions.length > 1 ? 's' : ''}
        </p>
        <div className="group">
          {commissions.map(item => {
            const person = names[item.clientId]
            return (
              <div key={item.id} className="group-row" style={{ cursor: 'default' }}>
                <div className="row-main">
                  <div className="row-text">
                    <p className="row-title">{person?.nom ?? 'Client'}</p>
                    <p className="row-sub">
                      {person ? `${person.matricule} · ` : ''}Dépôts {formatMoney(item.montantTotal)}
                    </p>
                  </div>
                  <span className="row-amount accent">{formatMoney(item.commission)}</span>
                </div>
              </div>
            )
          })}
        </div>
        <div className="form-actions">
          <button type="button" className="btn btn-secondary" onClick={onClose}>
            Fermer
          </button>
        </div>
      </div>
    </div>
  )
}
