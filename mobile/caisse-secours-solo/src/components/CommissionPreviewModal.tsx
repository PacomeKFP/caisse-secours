import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { getMonthStatus, previewCommissions, collectCommissions } from '../lib/storage'
import { monthLabel } from '../lib/domain'
import type { CommissionPreview } from '../types'
import type { MonthStatus } from '../lib/storage-contract'

interface Props {
  initialMonth?: string | null
  onClose: () => void
  onCollected: () => void
}

type Step = 'select' | 'preview' | 'loading'

export default function CommissionPreviewModal({ initialMonth, onClose, onCollected }: Props) {
  const [step, setStep] = useState<Step>('select')
  const [months, setMonths] = useState<MonthStatus[]>([])
  const [moisAnnee, setMoisAnnee] = useState(initialMonth ?? '')
  const [previews, setPreviews] = useState<CommissionPreview[]>([])
  const [error, setError] = useState('')
  const [loadingMonths, setLoadingMonths] = useState(true)
  const [collecting, setCollecting] = useState(false)

  useEffect(() => {
    getMonthStatus()
      .then(status => {
        setMonths(status)
        const pending = status.filter(month => month.pending)
        if (initialMonth && pending.some(month => month.moisAnnee === initialMonth)) {
          setMoisAnnee(initialMonth)
        } else {
          const firstPending = pending[0]
          if (firstPending) setMoisAnnee(firstPending.moisAnnee)
        }
      })
      .catch(() => setError('Historique des collectes illisible'))
      .finally(() => setLoadingMonths(false))
  }, [initialMonth])

  const pending = months.filter(month => month.pending)
  const collected = months.filter(month => month.collected && !month.pending && month.deposits > 0)

  const handlePreview = async () => {
    if (!moisAnnee) {
      setError('Choisissez un mois à collecter.')
      return
    }
    setStep('loading')
    setError('')
    try {
      const result = await previewCommissions(moisAnnee)
      if (result.alreadyCollected) {
        setError('Plus rien à collecter pour ce mois.')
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
      const result = await collectCommissions(moisAnnee)
      toast.success(`${result.collected} commission${result.collected > 1 ? 's' : ''} collectée${result.collected > 1 ? 's' : ''} · ${result.total.toLocaleString('fr-FR')} FCFA`)
      onCollected()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erreur lors de la collecte')
      setCollecting(false)
    }
  }

  const total = previews.reduce((s, p) => s + p.commission, 0)

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={event => event.stopPropagation()} role="dialog" aria-modal="true" aria-labelledby="collect-title">
        <div className="modal-handle" />
        <h2 id="collect-title">Collecte des commissions</h2>
        <p className="row-sub" style={{ marginBottom: '1rem' }}>
          Dépôts du mois uniquement, retraits non déduits. Chaque mois se collecte séparément.
        </p>

        {step === 'select' && (
          <>
            <div className="form-group">
              <label htmlFor="collect-month">Mois à collecter</label>
              {loadingMonths ? (
                <p>Chargement des mois…</p>
              ) : pending.length === 0 ? (
                <p>Tout est à jour, aucune collecte en attente.</p>
              ) : (
                <select id="collect-month" value={moisAnnee} onChange={e => setMoisAnnee(e.target.value)}>
                  {pending.map(month => (
                    <option key={month.moisAnnee} value={month.moisAnnee}>
                      {month.label} · {month.deposits} dépôt{month.deposits > 1 ? 's' : ''}
                    </option>
                  ))}
                </select>
              )}
            </div>
            {collected.length > 0 && (
              <p className="hint-text">Déjà collectés : {collected.map(month => month.label).join(', ')}</p>
            )}
            {error && <p className="error-box" role="alert">{error}</p>}
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={onClose}>Annuler</button>
              {pending.length > 0 && <button type="button" className="btn" onClick={handlePreview} disabled={!moisAnnee}>Calculer</button>}
            </div>
          </>
        )}

        {step === 'loading' && <p role="status">Calcul en cours…</p>}

        {step === 'preview' && (
          <>
            <div className="collect-total">
              <div>
                <p className="row-sub">{monthLabel(moisAnnee)}</p>
                <p className="collect-amount">{total.toLocaleString('fr-FR')} <small>FCFA</small></p>
              </div>
              <span className="count-badge">{previews.length}</span>
            </div>
            {previews.length === 0 ? (
              <p>Aucun client éligible (dépôts insuffisants).</p>
            ) : (
              <div className="group">
                {previews.map(p => (
                  <div key={p.client.id} className="group-row" style={{ cursor: 'default' }}>
                    <div className="row-main">
                      <div className="row-text">
                        <p className="row-title">{p.client.nom}</p>
                        <p className="row-sub">Dépôts {p.depotsMois.toLocaleString('fr-FR')} FCFA</p>
                      </div>
                      <span className="row-amount accent">{p.commission.toLocaleString('fr-FR')} <small>FCFA</small></span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            <p className="helper">La collecte verrouille les transactions du mois. Irréversible.</p>
            {error && <p className="error-box" role="alert">{error}</p>}
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setStep('select')}>Retour</button>
              {previews.length > 0 && (
                <button type="button" className="btn" onClick={handleCollect} disabled={collecting}>
                  {collecting ? 'Collecte…' : 'Confirmer'}
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
