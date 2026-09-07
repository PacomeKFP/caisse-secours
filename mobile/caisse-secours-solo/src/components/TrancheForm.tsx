import { useState } from 'react'
import type { CommissionConfig } from '../types'

interface TrancheFormProps {
  tranche: CommissionConfig
  index: number
  onSave: (index: number, tranche: CommissionConfig) => void
  onCancel: () => void
}

export default function TrancheForm({ tranche, index, onSave, onCancel }: TrancheFormProps) {
  const [montantMin, setMontantMin] = useState(tranche.montantMin.toString())
  const [montantMax, setMontantMax] = useState(tranche.montantMax?.toString() ?? '')
  const [montant, setMontant] = useState(tranche.montant.toString())
  const [error, setError] = useState('')

  const handleSave = () => {
    setError('')
    const min = parseInt(montantMin, 10)
    const max = montantMax ? parseInt(montantMax, 10) : null
    const com = parseInt(montant, 10)
    if (Number.isNaN(min) || min < 0) {
      setError('Montant initial invalide')
      return
    }
    if (montantMax && (max === null || Number.isNaN(max) || max <= min)) {
      setError('Le montant final doit dépasser le montant initial')
      return
    }
    if (Number.isNaN(com) || com < 0) {
      setError('Commission invalide')
      return
    }
    onSave(index, { ...tranche, montantMin: min, montantMax: max, montant: com })
  }

  return (
    <div onClick={event => event.stopPropagation()}>
      <div className="form-group">
        <label htmlFor={`tranche-min-${tranche.id}`}>À partir de (FCFA)</label>
        <input id={`tranche-min-${tranche.id}`} type="number" inputMode="numeric" value={montantMin} onChange={event => setMontantMin(event.target.value)} min="0" />
      </div>
      <div className="form-group">
        <label htmlFor={`tranche-max-${tranche.id}`}>Jusqu'à (vide = ∞)</label>
        <input id={`tranche-max-${tranche.id}`} type="number" inputMode="numeric" value={montantMax} onChange={event => setMontantMax(event.target.value)} placeholder="—" />
      </div>
      <div className="form-group">
        <label htmlFor={`tranche-com-${tranche.id}`}>Commission (FCFA)</label>
        <input id={`tranche-com-${tranche.id}`} type="number" inputMode="numeric" value={montant} onChange={event => setMontant(event.target.value)} min="0" />
      </div>
      {error && <p className="error-box" role="alert">{error}</p>}
      <div className="row-actions row-actions-flat">
        <button type="button" className="text-btn plain" onClick={onCancel}>Annuler</button>
        <button type="button" className="text-btn" onClick={handleSave}>Valider</button>
      </div>
    </div>
  )
}
