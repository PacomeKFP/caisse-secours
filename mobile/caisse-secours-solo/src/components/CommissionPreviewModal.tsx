import { useState } from 'react'
import { previewCommissions, collectCommissions } from '../lib/storage'
import type { CommissionPreview } from '../types'

interface Props {
  onClose: () => void
  onCollected: () => void
}

type Step = 'select' | 'preview' | 'loading'

export default function CommissionPreviewModal({ onClose, onCollected }: Props) {
  const [step, setStep] = useState<Step>('select')
  const [moisAnnee, setMoisAnnee] = useState(getCurrentMoisAnnee())
  const [previews, setPreviews] = useState<CommissionPreview[]>([])
  const [error, setError] = useState('')
  const [collecting, setCollecting] = useState(false)

  const handlePreview = async () => {
    setStep('loading')
    setError('')
    try {
      const result = await previewCommissions(moisAnnee)
      if (result.alreadyCollected) {
        setError('Les commissions ont déjà été collectées pour ce mois.')
        setStep('select')
        return
      }
      setPreviews(result.previews)
      setStep('preview')
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur')
      setStep('select')
    }
  }

  const handleCollect = async () => {
    setCollecting(true)
    try {
      await collectCommissions(moisAnnee)
      onCollected()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur lors de la collecte')
      setCollecting(false)
    }
  }

  const total = previews.reduce((s, p) => s + p.commission, 0)

  return (
    <div className="modal-overlay">
      <div className="modal">
        <h2>Collecte des commissions</h2>

        {step === 'select' && (
          <>
            <div className="form-group">
              <label>Mois de collecte</label>
              <select value={moisAnnee} onChange={e => setMoisAnnee(e.target.value)}>
                {getLast7Months().map(m => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </select>
            </div>
            {error && <p className="error-text">{error}</p>}
            <div className="form-actions">
              <button className="btn btn-secondary" onClick={onClose}>Annuler</button>
              <button className="btn" onClick={handlePreview}>Calculer</button>
            </div>
          </>
        )}

        {step === 'loading' && <p>Calcul en cours...</p>}

        {step === 'preview' && (
          <>
            <p className="preview-subtitle">Aperçu — {formatMoisAnnee(moisAnnee)}</p>
            {previews.length === 0 ? (
              <p>Aucun client éligible (solde insuffisant).</p>
            ) : (
              <>
                <div className="preview-table">
                  <div className="preview-header">
                    <span>Client</span>
                    <span>Solde brut</span>
                    <span>Commission</span>
                  </div>
                  {previews.map(p => (
                    <div key={p.client.id} className="preview-row">
                      <span>{p.client.nom}</span>
                      <span>{p.soldeBrut.toLocaleString('fr-FR')} FCFA</span>
                      <span className="commission-amount">{p.commission.toLocaleString('fr-FR')} FCFA</span>
                    </div>
                  ))}
                  <div className="preview-total">
                    <span>{previews.length} client(s)</span>
                    <span></span>
                    <span>{total.toLocaleString('fr-FR')} FCFA</span>
                  </div>
                </div>
                <p className="warning-text">⚠️ Cette action est irréversible.</p>
              </>
            )}
            {error && <p className="error-text">{error}</p>}
            <div className="form-actions">
              <button className="btn btn-secondary" onClick={() => setStep('select')}>Retour</button>
              {previews.length > 0 && (
                <button className="btn btn-success" onClick={handleCollect} disabled={collecting}>
                  {collecting ? 'Collecte...' : 'Confirmer'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function getCurrentMoisAnnee(): string {
  const now = new Date()
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function getLast7Months(): { value: string; label: string }[] {
  const months = ['Janvier','Février','Mars','Avril','Mai','Juin',
                  'Juillet','Août','Septembre','Octobre','Novembre','Décembre']
  const result = []
  const now = new Date()
  for (let i = 0; i < 7; i++) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1)
    const value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    result.push({ value, label: `${months[d.getMonth()]} ${d.getFullYear()}` })
  }
  return result
}

function formatMoisAnnee(moisAnnee: string): string {
  const [year, month] = moisAnnee.split('-')
  const months = ['Janvier','Février','Mars','Avril','Mai','Juin',
                  'Juillet','Août','Septembre','Octobre','Novembre','Décembre']
  return `${months[parseInt(month) - 1]} ${year}`
}
