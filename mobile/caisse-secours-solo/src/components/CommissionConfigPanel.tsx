import { Plus, Trash2 } from 'lucide-react'
import type { CommissionConfig } from '../types'
import { formatMoney } from '../lib/format'
import TrancheForm from './TrancheForm'

interface CommissionConfigPanelProps {
  config: CommissionConfig[]
  validationError: string
  editingIndex: number | null
  isTrancheUnsaved: (tranche: CommissionConfig) => boolean
  onEdit: (index: number) => void
  onCancelEdit: () => void
  onSaveTranche: (index: number, tranche: CommissionConfig) => void
  onDelete: (index: number) => void
  onAdd: () => void
  showReset: boolean
  onReset: () => void
  onSave: () => void
}

export default function CommissionConfigPanel({
  config,
  validationError,
  editingIndex,
  isTrancheUnsaved,
  onEdit,
  onCancelEdit,
  onSaveTranche,
  onDelete,
  onAdd,
  showReset,
  onReset,
  onSave,
}: CommissionConfigPanelProps) {
  return (
    <>
      {validationError && <p className="error-box" role="alert">{validationError}</p>}
      <div className="group">
        {[...config]
          .sort((a, b) => a.montantMin - b.montantMin)
          .map((tranche) => {
            const actualIdx = config.findIndex(item => item.id === tranche.id)
            if (editingIndex === actualIdx) {
              return (
                <div key={tranche.id} className="group-row" style={{ cursor: 'default' }}>
                  <TrancheForm tranche={tranche} index={actualIdx} onSave={onSaveTranche} onCancel={onCancelEdit} />
                </div>
              )
            }
            return (
              <article key={tranche.id} className="group-row" onClick={() => onEdit(actualIdx)}>
                <div className="row-main">
                  <div className="row-text">
                    <p className="row-title up">
                      {isTrancheUnsaved(tranche) && <span className="status-dot" title="Non enregistré" />}
                      {formatMoney(tranche.montant)}
                    </p>
                    <p className="row-sub">
                      Dépôts de {tranche.montantMin.toLocaleString('fr-FR')} à {tranche.montantMax === null ? "l'infini" : `${tranche.montantMax.toLocaleString('fr-FR')} FCFA`}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="text-btn plain danger"
                    style={{ flex: '0 0 auto' }}
                    onClick={event => {
                      event.stopPropagation()
                      onDelete(actualIdx)
                    }}
                    aria-label="Supprimer la tranche"
                  >
                    <Trash2 size={17} aria-hidden />
                  </button>
                </div>
              </article>
            )
          })}
      </div>

      <button type="button" className="text-btn btn-block" onClick={onAdd}>
        <Plus size={16} aria-hidden /> Ajouter une tranche
      </button>
      {showReset && (
        <button type="button" className="text-btn plain btn-block" onClick={onReset}>
          Restaurer le barème officiel
        </button>
      )}
      <button type="button" className="btn btn-block btn-spaced" onClick={onSave}>
        Enregistrer le barème
      </button>
    </>
  )
}
