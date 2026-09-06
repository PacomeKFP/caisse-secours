import { useState, useEffect, useMemo } from 'react'
import { ChevronRight, Percent, Plus, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { getClients, getCommissions, getCommissionConfig, getMonthStatus, saveCommissionConfig, generateId } from '../lib/storage'
import { monthLabel, validateCommissionConfig, isDefaultCommissionConfig } from '../lib/domain'
import { createDefaultCommissionConfig } from '../lib/storage-constants'
import type { Commission, CommissionConfig } from '../types'
import type { MonthStatus } from '../lib/storage-contract'
import { useBackHandler } from '../hooks/useBackHandler'
import CommissionPreviewModal from './CommissionPreviewModal'

export default function CommissionPage() {
  const [activeTab, setActiveTab] = useState<'history' | 'config'>('history')
  const [commissions, setCommissions] = useState<Commission[]>([])
  const [names, setNames] = useState<Record<string, { nom: string; matricule: string }>>({})
  const [config, setConfig] = useState<CommissionConfig[]>([])
  const [savedConfig, setSavedConfig] = useState<CommissionConfig[]>([])
  const [showCollect, setShowCollect] = useState(false)
  const [collectMonth, setCollectMonth] = useState<string | null>(null)
  const [status, setStatus] = useState<MonthStatus[]>([])
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [validationError, setValidationError] = useState<string>('')
  const [selectedCommissionMonth, setSelectedCommissionMonth] = useState<string | null>(null)

  useBackHandler(selectedCommissionMonth !== null, () => setSelectedCommissionMonth(null))

  const loadCommissions = () => {
    getCommissions().then(setCommissions).catch(error => console.error('Failed to load commissions:', error))
    getClients()
      .then(clients => {
        const table: Record<string, { nom: string; matricule: string }> = {}
        for (const client of clients) table[client.id] = { nom: client.nom, matricule: client.matricule }
        setNames(table)
      })
      .catch(error => console.error('Failed to load client names:', error))
  }

  const loadConfig = () => {
    getCommissionConfig()
      .then(cfg => {
        setConfig(cfg)
        setSavedConfig(cfg)
      })
      .catch(error => console.error('Failed to load commission config:', error))
  }

  useEffect(() => {
    loadCommissions()
    loadConfig()
    getMonthStatus().then(setStatus).catch(() => {})
  }, [])

  const isTrancheUnsaved = (tranche: CommissionConfig): boolean => {
    const saved = savedConfig.find(item => item.id === tranche.id)
    if (!saved) return true
    return (
      tranche.montantMin !== saved.montantMin ||
      tranche.montantMax !== saved.montantMax ||
      tranche.montant !== saved.montant
    )
  }

  const handleAddTranche = () => {
    const lastTranche = [...config].sort((a, b) => a.montantMin - b.montantMin)[config.length - 1]
    if (lastTranche && lastTranche.montantMax === null) {
      toast.error('Terminez la dernière tranche avant d’en ajouter une')
      return
    }
    const nextMin = lastTranche?.montantMax ? lastTranche.montantMax + 1 : 0
    const updated = [...config, {
      id: generateId(),
      montantMin: nextMin,
      montantMax: null,
      montant: 0,
      ordre: config.length + 1,
    } as CommissionConfig]
    setConfig(updated)
    setEditingIndex(updated.length - 1)
    setValidationError('')
  }

  const handleDeleteTranche = (index: number) => {
    setConfig(config.filter((_, i) => i !== index).map((item, i) => ({ ...item, ordre: i + 1 })))
    setValidationError('')
    toast.success('Tranche retirée — pensez à enregistrer')
  }

  const handleSaveTranche = (index: number, tranche: CommissionConfig) => {
    const updated = [...config]
    updated[index] = tranche
    const error = validateCommissionConfig(updated)
    if (error) {
      setValidationError(error)
      return
    }
    setConfig(updated)
    setEditingIndex(null)
    setValidationError('')
    toast.success('Tranche modifiée')
  }

  const handleResetConfig = async () => {
    try {
      const defaults = createDefaultCommissionConfig()
      await saveCommissionConfig(defaults)
      const fresh = await getCommissionConfig()
      setConfig(fresh)
      setSavedConfig(fresh)
      setEditingIndex(null)
      setValidationError('')
      toast.success('Barème officiel restauré')
    } catch {
      toast.error('Restauration impossible')
    }
  }

  const handleSaveConfig = async () => {
    setValidationError('')
    const error = validateCommissionConfig(config)
    if (error) {
      toast.error(error)
      return
    }
    try {
      const sorted = [...config]
        .sort((a, b) => a.montantMin - b.montantMin)
        .map((tranche, idx) => ({ ...tranche, ordre: idx + 1 }))
      await saveCommissionConfig(sorted)
      setValidationError('')
      setEditingIndex(null)
      setSavedConfig(sorted)
      setConfig(sorted)
      toast.success('Configuration enregistrée')
    } catch {
      toast.error("Erreur lors de la sauvegarde")
    }
  }

  const grouped = useMemo(() => commissions.reduce((acc, item) => {
    if (!acc[item.moisAnnee]) acc[item.moisAnnee] = []
    acc[item.moisAnnee].push(item)
    return acc
  }, {} as Record<string, Commission[]>), [commissions])

  const totals = useMemo(() => {
    const table: Record<string, number> = {}
    for (const item of commissions) table[item.moisAnnee] = (table[item.moisAnnee] ?? 0) + item.commission
    return table
  }, [commissions])

  const monthTotal = (mois: string) => totals[mois] ?? 0

  const pending = useMemo(() => status.filter(month => month.pending), [status])
  const openCollect = (mois: string | null) => {
    setCollectMonth(mois)
    setShowCollect(true)
  }

  return (
    <div className="sync-page">
      <div className="sync-header">
        <h1>Commissions</h1>
        <p>Collecte mensuelle et barème</p>
      </div>

      <div className="segmented" role="tablist" aria-label="Commissions">
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'history'}
          className={activeTab === 'history' ? 'active' : ''}
          onClick={() => setActiveTab('history')}
        >
          Historique
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={activeTab === 'config'}
          className={activeTab === 'config' ? 'active' : ''}
          onClick={() => setActiveTab('config')}
        >
          Barème
        </button>
      </div>

      {activeTab === 'history' && (
        <>
          <div className="group">
            <article className="group-row" onClick={() => openCollect(null)}>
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
                  <article key={month.moisAnnee} className="group-row" onClick={() => openCollect(month.moisAnnee)}>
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
                    <article key={mois} className="group-row" onClick={() => setSelectedCommissionMonth(mois)}>
                      <div className="row-main">
                        <div className="row-text">
                          <p className="row-title">{monthLabel(mois)}</p>
                          <p className="row-sub">
                            {collectedLabel ? `Collecté le ${collectedLabel} · ` : ''}{items.length} client{items.length > 1 ? 's' : ''}
                          </p>
                        </div>
                        <div className="row-trailing">
                          <span className="row-amount accent">{monthTotal(mois).toLocaleString('fr-FR')} <small>FCFA</small></span>
                          <ChevronRight size={18} className="row-chevron" aria-hidden />
                        </div>
                      </div>
                    </article>
                  )
                })}
            </div>
          )}
        </>
      )}

      {activeTab === 'config' && (
        <>
          {validationError && <p className="error-box" role="alert">{validationError}</p>}
          <div className="group">
            {[...config]
              .sort((a, b) => a.montantMin - b.montantMin)
              .map((tranche, displayIdx) => {
                const actualIdx = config.findIndex(item => item.id === tranche.id)
                const unsaved = isTrancheUnsaved(tranche)
                if (editingIndex === actualIdx) {
                  return (
                    <div key={tranche.id} className="group-row" style={{ cursor: 'default' }}>
                      <TrancheEditForm
                        tranche={tranche}
                        index={actualIdx}
                        onSave={handleSaveTranche}
                        onCancel={() => setEditingIndex(null)}
                      />
                    </div>
                  )
                }
                return (
                  <article key={tranche.id} className="group-row" onClick={() => setEditingIndex(actualIdx)}>
                    <div className="row-main">
                      <div className="row-text">
                        <p className="row-title up">
                          {unsaved && <span className="status-dot" title="Non enregistré" />}
                          {tranche.montant.toLocaleString('fr-FR')} <small>FCFA</small>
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
                          handleDeleteTranche(actualIdx)
                        }}
                        aria-label={`Supprimer la tranche ${displayIdx + 1}`}
                      >
                        <Trash2 size={17} aria-hidden />
                      </button>
                    </div>
                  </article>
                )
              })}
          </div>

          <button type="button" className="text-btn" onClick={handleAddTranche} style={{ width: '100%' }}>
            <Plus size={16} aria-hidden /> Ajouter une tranche
          </button>
          {!isDefaultCommissionConfig(config) && editingIndex === null && (
            <button type="button" className="text-btn plain" onClick={handleResetConfig} style={{ width: '100%' }}>
              Restaurer le barème officiel
            </button>
          )}
          <button type="button" className="btn" onClick={handleSaveConfig} style={{ width: '100%', marginTop: '0.75rem' }}>
            Enregistrer le barème
          </button>
        </>
      )}

      {showCollect && (
        <CommissionPreviewModal
          initialMonth={collectMonth}
          onClose={() => setShowCollect(false)}
          onCollected={() => {
            loadCommissions()
            getMonthStatus().then(setStatus).catch(() => {})
            setShowCollect(false)
          }}
        />
      )}

      {selectedCommissionMonth && (
        <div className="modal-overlay" onClick={() => setSelectedCommissionMonth(null)}>
          <div className="modal" onClick={event => event.stopPropagation()}>
            <div className="modal-handle" />
            <h2>{monthLabel(selectedCommissionMonth)}</h2>
            <p className="row-sub" style={{ marginBottom: '1rem' }}>
              {monthTotal(selectedCommissionMonth).toLocaleString('fr-FR')} FCFA · {commissions.filter(item => item.moisAnnee === selectedCommissionMonth).length} client{commissions.filter(item => item.moisAnnee === selectedCommissionMonth).length > 1 ? 's' : ''}
            </p>
            <div className="group">
              {commissions
                .filter(item => item.moisAnnee === selectedCommissionMonth)
                .map(item => {
                  const person = names[item.clientId]
                  return (
                    <div key={item.id} className="group-row" style={{ cursor: 'default' }}>
                      <div className="row-main">
                        <div className="row-text">
                          <p className="row-title">{person?.nom ?? 'Client'}</p>
                          <p className="row-sub">
                            {person ? `${person.matricule} · ` : ''}Dépôts {item.montantTotal.toLocaleString('fr-FR')} FCFA
                          </p>
                        </div>
                        <span className="row-amount accent">{item.commission.toLocaleString('fr-FR')} <small>FCFA</small></span>
                      </div>
                    </div>
                  )
                })}
            </div>
            <div className="form-actions">
              <button type="button" className="btn btn-secondary" onClick={() => setSelectedCommissionMonth(null)}>
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function TrancheEditForm({
  tranche,
  index,
  onSave,
  onCancel,
}: {
  tranche: CommissionConfig
  index: number
  onSave: (index: number, tranche: CommissionConfig) => void
  onCancel: () => void
}) {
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
        <label>À partir de (FCFA)</label>
        <input type="number" value={montantMin} onChange={event => setMontantMin(event.target.value)} min="0" />
      </div>
      <div className="form-group">
        <label>Jusqu'à (vide = ∞)</label>
        <input type="number" value={montantMax} onChange={event => setMontantMax(event.target.value)} placeholder="—" />
      </div>
      <div className="form-group">
        <label>Commission (FCFA)</label>
        <input type="number" value={montant} onChange={event => setMontant(event.target.value)} min="0" />
      </div>
      {error && <p className="error-box" role="alert">{error}</p>}
      <div className="row-actions" style={{ borderTop: 'none', marginTop: '0.25rem', paddingTop: 0 }}>
        <button type="button" className="text-btn plain" onClick={onCancel}>Annuler</button>
        <button type="button" className="text-btn" onClick={handleSave}>Valider</button>
      </div>
    </div>
  )
}
