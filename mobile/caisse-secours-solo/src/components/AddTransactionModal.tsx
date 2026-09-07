import { useState } from 'react'
import { toast } from 'sonner'
import type { Transaction } from '../types'

interface AddTransactionModalProps {
  clientName: string
  onSave: (transaction: {
    type: 'depot' | 'retrait'
    montant: number
    description?: string
    sourceDestination: string
  }) => void | Promise<void>
  onClose: () => void
  editingTransaction?: Transaction | null
}

export default function AddTransactionModal({ clientName, onSave, onClose, editingTransaction }: AddTransactionModalProps) {
  const isEditing = !!editingTransaction
  const [type, setType] = useState<'depot' | 'retrait'>(editingTransaction?.type || 'depot')
  const [montant, setMontant] = useState(editingTransaction?.montant.toString() || '')
  const [description, setDescription] = useState(editingTransaction?.description || '')
  const [sourceDestination, setSourceDestination] = useState(editingTransaction?.sourceDestination || 'Recette journalière')
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    const raw = montant.trim()
    if (!/^\d+$/.test(raw)) {
      toast.error('Montant invalide : chiffres uniquement')
      return
    }
    const amount = parseInt(raw, 10)

    if (amount <= 0) {
      toast.error('Le montant doit être supérieur à 0')
      return
    }

    const source = sourceDestination.trim() || (type === 'depot' ? 'Recette journalière' : 'Retrait espèces')

    setSaving(true)
    try {
      await onSave({
        type,
        montant: amount,
        description: description.trim() || undefined,
        sourceDestination: source
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-handle" />
        <h2>{isEditing ? 'Modifier la transaction' : 'Nouvelle transaction'}</h2>
        <p style={{ color: '#86868b', marginBottom: '1rem' }}>Client: {clientName}</p>
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="tx-type">Type de transaction</label>
            <select id="tx-type" value={type} onChange={e => setType(e.target.value as 'depot' | 'retrait')}>
              <option value="depot">Dépôt</option>
              <option value="retrait">Retrait</option>
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="tx-amount">Montant (FCFA)</label>
            <input
              id="tx-amount"
              type="number"
              value={montant}
              onChange={e => setMontant(e.target.value)}
              placeholder="Ex: 50000"
              min="1"
              step="1"
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="tx-source">Source/Destination</label>
            <input
              id="tx-source"
              type="text"
              value={sourceDestination}
              onChange={e => setSourceDestination(e.target.value)}
              placeholder={type === 'depot' ? 'Ex: Espèces, Virement' : 'Ex: Retrait espèces'}
            />
          </div>

          <div className="form-group">
            <label htmlFor="tx-desc">Description (optionnel)</label>
            <textarea
              id="tx-desc"
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Ex: Épargne journalière"
              rows={2}
            />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Annuler
            </button>
            <button type="submit" className="btn" disabled={saving}>
              {saving ? 'Enregistrement…' : isEditing ? 'Mettre à jour' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}