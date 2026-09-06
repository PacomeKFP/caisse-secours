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
  }) => void
  onClose: () => void
  editingTransaction?: Transaction | null
}

export default function AddTransactionModal({ clientName, onSave, onClose, editingTransaction }: AddTransactionModalProps) {
  const isEditing = !!editingTransaction
  const [type, setType] = useState<'depot' | 'retrait'>(editingTransaction?.type || 'depot')
  const [montant, setMontant] = useState(editingTransaction?.montant.toString() || '')
  const [description, setDescription] = useState(editingTransaction?.description || '')
  const [sourceDestination, setSourceDestination] = useState(editingTransaction?.sourceDestination || 'Recette journalière')

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    
    const amount = parseFloat(montant)
    
    if (!amount || amount <= 0) {
      toast.error('Le montant doit être supérieur à 0')
      return
    }

    const source = sourceDestination.trim() || (type === 'depot' ? 'Recette journalière' : 'Retrait espèces')

    onSave({
      type,
      montant: amount,
      description: description.trim() || undefined,
      sourceDestination: source
    })
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-handle" />
        <h2>{isEditing ? 'Modifier la transaction' : 'Nouvelle transaction'}</h2>
        <p style={{ color: '#86868b', marginBottom: '1rem' }}>Client: {clientName}</p>
        
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Type de transaction</label>
            <select value={type} onChange={e => setType(e.target.value as 'depot' | 'retrait')}>
              <option value="depot">Dépôt</option>
              <option value="retrait">Retrait</option>
            </select>
          </div>

          <div className="form-group">
            <label>Montant (FCFA)</label>
            <input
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
            <label>Source/Destination</label>
            <input
              type="text"
              value={sourceDestination}
              onChange={e => setSourceDestination(e.target.value)}
              placeholder={type === 'depot' ? 'Ex: Espèces, Virement' : 'Ex: Retrait espèces'}
            />
          </div>

          <div className="form-group">
            <label>Description (optionnel)</label>
            <textarea
              value={description}
              onChange={e => setDescription(e.target.value)}
              placeholder="Ex: Épargne journalière"
              rows={2}
            />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Annuler
            </button>
            <button type="submit" className="btn">
              {isEditing ? 'Mettre à jour' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}