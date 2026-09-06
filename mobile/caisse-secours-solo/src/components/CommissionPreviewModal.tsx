import { useState, useEffect } from 'react'
import { getMonthStatus, previewCommissions, collectCommissions } from '../lib/storage'
import { monthLabel } from '../lib/domain'
import type { CommissionPreview } from '../types'
import type { MonthStatus } from '../lib/storage-contract'

interface Props {
  onClose: () => void
  onCollected: () => void
}

type Step = 'select' | 'preview' | 'loading'

export default function CommissionPreviewModal({ onClose, onCollected }: Props) {
  const [step, setStep] = useState<Step>('select')
  const [months, setMonths] = useState<MonthStatus[]>([])
  const [moisAnnee, setMoisAnnee] = useState('')
  const [previews, setPreviews] = useState<CommissionPreview[]>([])
  const [error, setError] = useState('')
  const [collecting, setCollecting] = useState(false)

  useEffect(() => {
    getMonthStatus()
      .then(status => {
        setMonths(status)
        const firstPending = status.find(month => month.pending)
        if (firstPending) setMoisAnnee(firstPending.moisAnnee)
      })
      .catch(() => setError('Historique des collectes illisible'))
  }, [])

  const pending = months.filter(month => month.pending)
  const collected = months.filter(month => month.collected && !month.pending && month.deposits > 0)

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
        <div className="modal-handle" />
        <h2>Collecte des commissions</h2>

        {step === 'select' && (
          <>
            <div className="form-group">
              <label>Mois à collecter</label>
              {pending.length === 0 ? (
                <p>Tout est à jour, aucune collecte en attente.</p>
              ) : (
                <select value={moisAnnee} onChange={e => setMoisAnnee(e.target.value)}>
                  {pending.map(month => (
                    <option key={month.moisAnnee} value={month.moisAnnee}>{month.label}</option>
                  ))}
                </select>
              )}
            </div>
            {collected.length > 0 && (
              <p className="hint-text">Déjà collectés : {collected.map(month => month.label).join(', ')}</p>
            )}
            {error && <p className="error-text">{error}</p>}
            <div className="form-actions">
              <button className="btn btn-secondary" onClick={onClose}>Annuler</button>
              {pending.length > 0 && <button className="btn" onClick={handlePreview}>Calculer</button>}
            </div>
          </>
        )}

        {step === 'loading' && <p>Calcul en cours...</p>}

        {step === 'preview' && (
          <>
            <p className="preview-subtitle">Aperçu — {monthLabel(moisAnnee)}</p>
            <p className="hint-text">Somme des dépôts du mois, retraits non déduits.</p>
            {previews.length === 0 ? (
              <p>Aucun client éligible (dépôts insuffisants).</p>
            ) : (
              <>
                <div className="preview-table">
                  <div className="preview-header">
                    <span>Client</span>
                    <span>Dépôts mois</span>
                    <span>Commission</span>
                  </div>
                  {previews.map(p => (
                    <div key={p.client.id} className="preview-row">
                      <span>{p.client.nom}</span>
                      <span>{p.depotsMois.toLocaleString('fr-FR')} FCFA</span>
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
