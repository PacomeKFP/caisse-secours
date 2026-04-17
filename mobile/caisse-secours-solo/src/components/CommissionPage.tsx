import { useState, useEffect } from 'react'
import { DollarSign, Plus, Trash2, X, Check } from 'lucide-react'
import { Toaster, toast } from 'sonner'
import { getCommissions, getCommissionConfig, saveCommissionConfig, generateId } from '../lib/storage'
import type { Commission, CommissionConfig } from '../types'
import CommissionPreviewModal from './CommissionPreviewModal'

export default function CommissionPage() {
  const [activeTab, setActiveTab] = useState<'history' | 'config'>('history')
  const [commissions, setCommissions] = useState<Commission[]>([])
  const [config, setConfig] = useState<CommissionConfig[]>([])
  const [savedConfig, setSavedConfig] = useState<CommissionConfig[]>([])
  const [showCollect, setShowCollect] = useState(false)
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [validationError, setValidationError] = useState<string>('')
  const [saveError, setSaveError] = useState<string>('')
  const [selectedCommissionMonth, setSelectedCommissionMonth] = useState<string | null>(null)

  const loadCommissions = () => {
    getCommissions().then(setCommissions)
  }

  const loadConfig = () => {
    getCommissionConfig().then(cfg => {
      setConfig(cfg)
      setSavedConfig(cfg)
    })
  }

  // Helper: Check if there are overall unsaved changes
  const hasUnsavedChanges = (): boolean => {
    if (config.length !== savedConfig.length) return true

    return config.some((tranche) => {
      const saved = savedConfig.find(s => s.id === tranche.id)
      if (!saved) return true
      return (
        tranche.montantMin !== saved.montantMin ||
        tranche.montantMax !== saved.montantMax ||
        tranche.montant !== saved.montant
      )
    })
  }

  // Helper: Check if a specific tranche has unsaved changes
  const isTrancheUnsaved = (tranche: CommissionConfig): boolean => {
    const saved = savedConfig.find(s => s.id === tranche.id)
    if (!saved) return true // New tranche
    return (
      tranche.montantMin !== saved.montantMin ||
      tranche.montantMax !== saved.montantMax ||
      tranche.montant !== saved.montant
    )
  }

  useEffect(() => {
    loadCommissions()
    loadConfig()
  }, [])

  // Validation: check if config covers 0 to infinity without gaps or overlaps
  const validateConfig = (cfg: CommissionConfig[]): { valid: boolean; error?: string } => {
    if (cfg.length === 0) {
      return { valid: false, error: 'Au moins une tranche est requise' }
    }

    const sorted = [...cfg].sort((a, b) => a.montantMin - b.montantMin)

    // Check if first tranche starts at 0
    if (sorted[0].montantMin !== 0) {
      return { valid: false, error: 'La première tranche doit commencer à 0 FCFA' }
    }

    // Check for gaps and overlaps
    for (let i = 0; i < sorted.length - 1; i++) {
      const current = sorted[i]
      const next = sorted[i + 1]

      if (current.montantMax === null) {
        return { valid: false, error: 'Seule la dernière tranche peut être illimitée' }
      }

      if (current.montantMax < current.montantMin) {
        return { valid: false, error: `Tranche ${i + 1}: le montant final doit être ≥ au montant initial` }
      }

      if (next.montantMin !== current.montantMax + 1) {
        const isOverlap = next.montantMin <= current.montantMax
        const trancheNum1 = i + 1
        const trancheNum2 = i + 2

        if (isOverlap) {
          const overlapStart = next.montantMin
          const overlapEnd = current.montantMax
          return {
            valid: false,
            error: `Chevauchement entre tranche ${trancheNum1} et ${trancheNum2}: les montants ${overlapStart.toLocaleString('fr-FR')} à ${overlapEnd.toLocaleString('fr-FR')} FCFA sont couverts par les deux tranches`
          }
        } else {
          const gapStart = current.montantMax + 1
          const gapEnd = next.montantMin - 1
          return {
            valid: false,
            error: `Trou entre tranche ${trancheNum1} et ${trancheNum2}: les montants ${gapStart.toLocaleString('fr-FR')} à ${gapEnd.toLocaleString('fr-FR')} FCFA ne sont pas couverts`
          }
        }
      }
    }

    // Check last tranche is unlimited
    const lastTranche = sorted[sorted.length - 1]
    if (lastTranche.montantMax !== null) {
      return { valid: false, error: 'La dernière tranche doit être illimitée (À vide)' }
    }

    return { valid: true }
  }

  const handleAddTranche = () => {
    const lastTranche = config[config.length - 1]
    const nextMin = lastTranche?.montantMax ? lastTranche.montantMax + 1 : 0

    const newTranche: CommissionConfig = {
      id: generateId(),
      montantMin: nextMin,
      montantMax: null,
      montant: 0,
      ordre: config.length + 1
    }

    const updated = [...config, newTranche]
    setConfig(updated)
    setEditingIndex(updated.length - 1) // Directly open in edit mode
    setValidationError('')
  }

  const handleDeleteTranche = (index: number) => {
    const updated = config.filter((_, i) => i !== index).map((c, i) => ({ ...c, ordre: i + 1 }))
    setConfig(updated)
    setValidationError('')
    toast.success('Tranche supprimée')
  }

  const handleSaveTranche = (index: number, tranche: CommissionConfig) => {
    const updated = [...config]
    updated[index] = tranche

    // Validate the entire config to catch overlaps/gaps
    const validation = validateConfig(updated)
    if (!validation.valid) {
      setValidationError(validation.error || 'Configuration invalide')
      return
    }

    setConfig(updated)
    setEditingIndex(null)
    setValidationError('')
    toast.success('Tranche modifiée', {
      description: 'La modification sera appliquée à l\'enregistrement'
    })
  }

  const handleSaveConfig = async () => {
    setSaveError('')
    const validation = validateConfig(config)

    if (!validation.valid) {
      toast.error(validation.error || 'Configuration invalide', {
        description: 'Vérifiez que les tranches couvrent tous les montants de 0 à l\'infini'
      })
      return
    }

    try {
      // Sort and renumber tranches based on montantMin
      const sorted = [...config]
        .sort((a, b) => a.montantMin - b.montantMin)
        .map((tranche, idx) => ({ ...tranche, ordre: idx + 1 }))

      await saveCommissionConfig(sorted)
      setValidationError('')
      setEditingIndex(null)
      setSavedConfig(sorted)
      setConfig(sorted) // Update config with correct ordre values
      toast.success('Configuration enregistrée', {
        description: 'Les tranches de commission ont été mises à jour'
      })
    } catch (error) {
      toast.error('Erreur lors de la sauvegarde', {
        description: 'Impossible d\'enregistrer la configuration'
      })
    }
  }

  // Grouper par mois_annee
  const grouped = commissions.reduce((acc, c) => {
    if (!acc[c.moisAnnee]) acc[c.moisAnnee] = []
    acc[c.moisAnnee].push(c)
    return acc
  }, {} as Record<string, Commission[]>)

  return (
    <div className="sync-page">
      <Toaster
        position="top-center"
        richColors
        closeButton
        theme="light"
      />
      <div className="sync-header">
        <h1>Commissions</h1>
        <p>Gestion et collecte des commissions</p>
      </div>

      {/* Tabs */}
      <div style={{ display: 'flex', gap: '1rem', marginBottom: '2rem', borderBottom: '1px solid #e0e0e0' }}>
        <button
          onClick={() => setActiveTab('history')}
          style={{
            flex: 1,
            padding: '1rem',
            border: 'none',
            backgroundColor: 'transparent',
            borderBottom: activeTab === 'history' ? '3px solid #007AFF' : 'none',
            color: activeTab === 'history' ? '#007AFF' : '#666',
            fontWeight: activeTab === 'history' ? '600' : '400',
            cursor: 'pointer'
          }}
        >
          Historique
        </button>
        <button
          onClick={() => setActiveTab('config')}
          style={{
            flex: 1,
            padding: '1rem',
            border: 'none',
            backgroundColor: 'transparent',
            borderBottom: activeTab === 'config' ? '3px solid #007AFF' : 'none',
            color: activeTab === 'config' ? '#007AFF' : '#666',
            fontWeight: activeTab === 'config' ? '600' : '400',
            cursor: 'pointer'
          }}
        >
          Configuration
        </button>
      </div>

      {/* History Tab */}
      {activeTab === 'history' && (
        <div className="commission-history">
          <button className="sync-card commission-collect-btn" onClick={() => setShowCollect(true)}>
            <DollarSign className="sync-icon" size={24} color="#28a745" />
            <div className="sync-content">
              <h3>Collecter ce mois</h3>
              <p>Prélever les commissions mensuelles</p>
            </div>
          </button>

          <h2 className="clients-header" style={{ marginTop: '2rem' }}>Historique des collectes</h2>
          {Object.keys(grouped).length === 0 ? (
            <div className="empty-state">
              <h3>Aucune collecte</h3>
              <p>Les collectes mensuelles apparaîtront ici</p>
            </div>
          ) : (
            Object.entries(grouped)
              .sort(([a], [b]) => b.localeCompare(a))
              .map(([mois, items]) => {
                const firstCommissionDate = items[0]?.createdAt || new Date().toISOString()
                const collectionDate = new Date(firstCommissionDate).toLocaleDateString('fr-FR', {
                  day: '2-digit',
                  month: '2-digit',
                  year: '2-digit'
                })

                return (
                  <div
                    key={mois}
                    className="commission-month-card"
                    onClick={() => setSelectedCommissionMonth(mois)}
                    style={{ cursor: 'pointer', transition: 'all 0.2s ease' }}
                    onMouseEnter={(e) => {
                      e.currentTarget.style.opacity = '0.85'
                      e.currentTarget.style.transform = 'translateY(-2px)'
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.opacity = '1'
                      e.currentTarget.style.transform = 'translateY(0)'
                    }}
                  >
                    <div className="commission-month-header">
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.125rem' }}>
                        <span className="commission-month-label">{formatMoisAnnee(mois)}</span>
                        <span style={{ fontSize: '0.75rem', color: '#999' }}>Collecté le {collectionDate}</span>
                      </div>
                      <span className="commission-month-total">
                        {items.reduce((s, c) => s + c.commission, 0).toLocaleString('fr-FR')} FCFA
                      </span>
                    </div>
                    <p className="commission-month-detail">{items.length} client(s) · Cliquez pour plus de détails</p>
                  </div>
                )
              })
          )}
        </div>
      )}

      {/* Config Tab */}
      {activeTab === 'config' && (
        <div className="commission-config">
          {/* Validation Error Alert */}
          {validationError && (
            <div style={{
              padding: '0.75rem',
              marginBottom: '1rem',
              backgroundColor: '#fee2e2',
              color: '#c00',
              borderRadius: '6px',
              border: '1px solid #fca5a5',
              fontSize: '0.9rem'
            }}>
              ⚠️ {validationError}
            </div>
          )}

          {/* Tranches List */}
          <div style={{ marginBottom: '2rem' }}>
            {[...config]
              .sort((a, b) => a.montantMin - b.montantMin)
              .map((tranche, displayIdx) => {
                const actualIdx = config.findIndex(t => t.id === tranche.id)
                const isUnsaved = isTrancheUnsaved(tranche)
                // Ensure ordre field is always correct based on sorted position
                const correctOrdre = displayIdx + 1

                return (
                  <div
                    key={tranche.id}
                    style={{
                      marginBottom: '0.75rem',
                      padding: editingIndex === actualIdx ? '0.75rem' : 0,
                      border: editingIndex === actualIdx ? '1px solid #e5e7eb' : 'none',
                      borderRadius: '8px',
                      backgroundColor: editingIndex === actualIdx ? '#fafbfc' : 'transparent'
                    }}
                  >
                    {editingIndex === actualIdx ? (
                      <TrancheEditForm
                        tranche={tranche}
                        displayIndex={displayIdx}
                        allTranches={config}
                        onSave={handleSaveTranche}
                        onCancel={() => setEditingIndex(null)}
                        hasUnsavedChanges={isUnsaved}
                      />
                    ) : (
                      <TrancheDisplayItem
                        tranche={tranche}
                        displayIndex={displayIdx}
                        onEdit={() => setEditingIndex(actualIdx)}
                        onDelete={() => handleDeleteTranche(actualIdx)}
                        hasUnsavedChanges={isUnsaved}
                      />
                    )}
                  </div>
                )
              })}
          </div>

          {/* Add Tranche Button */}
          <button
            onClick={handleAddTranche}
            style={{
              width: '100%',
              padding: '0.75rem',
              marginBottom: '1rem',
              border: '1px solid #d1d5db',
              backgroundColor: '#f9fafb',
              color: '#007AFF',
              borderRadius: '6px',
              fontSize: '0.9rem',
              fontWeight: '500',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.5rem',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#f3f4f6'
              e.currentTarget.style.borderColor = '#007AFF'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#f9fafb'
              e.currentTarget.style.borderColor = '#d1d5db'
            }}
          >
            <Plus size={18} /> Ajouter une tranche
          </button>

          {/* Save Button */}
          <button
            onClick={handleSaveConfig}
            style={{
              width: '100%',
              padding: '0.75rem',
              backgroundColor: '#007AFF',
              color: 'white',
              border: 'none',
              borderRadius: '6px',
              fontSize: '0.9rem',
              fontWeight: '600',
              cursor: 'pointer',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.backgroundColor = '#0056d4'
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.backgroundColor = '#007AFF'
            }}
          >
            Enregistrer la configuration
          </button>
        </div>
      )}

      {showCollect && (
        <CommissionPreviewModal
          onClose={() => setShowCollect(false)}
          onCollected={() => { loadCommissions(); setShowCollect(false) }}
        />
      )}

      {/* Commission details modal */}
      {selectedCommissionMonth && (
        <div className="modal-overlay" onClick={() => setSelectedCommissionMonth(null)}>
          <div className="modal" onClick={e => e.stopPropagation()} style={{ maxHeight: '80vh', overflowY: 'auto' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2>{formatMoisAnnee(selectedCommissionMonth)}</h2>
              <button
                onClick={() => setSelectedCommissionMonth(null)}
                style={{
                  backgroundColor: 'transparent',
                  border: 'none',
                  fontSize: '1.5rem',
                  cursor: 'pointer',
                  color: '#999'
                }}
              >
                ✕
              </button>
            </div>

            {commissions.filter(c => c.moisAnnee === selectedCommissionMonth).length === 0 ? (
              <p>Aucune commission pour ce mois</p>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {commissions
                  .filter(c => c.moisAnnee === selectedCommissionMonth)
                  .map(commission => {
                    // Get client name from clients list
                    return (
                      <div
                        key={commission.id}
                        style={{
                          padding: '0.75rem',
                          backgroundColor: '#fafbfc',
                          border: '1px solid #e5e7eb',
                          borderRadius: '6px',
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center'
                        }}
                      >
                        <div>
                          <p style={{ margin: '0 0 0.25rem 0', fontWeight: '500', fontSize: '0.95rem' }}>
                            {commission.label}
                          </p>
                          <p style={{ margin: 0, fontSize: '0.8rem', color: '#666' }}>
                            Solde brut: {commission.montantTotal.toLocaleString('fr-FR')} FCFA
                          </p>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <p style={{ margin: 0, fontSize: '1rem', fontWeight: '600', color: '#28a745' }}>
                            {commission.commission.toLocaleString('fr-FR')} FCFA
                          </p>
                          <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.75rem', color: '#999' }}>
                            Commission
                          </p>
                        </div>
                      </div>
                    )
                  })}

                <div style={{
                  padding: '0.75rem',
                  backgroundColor: '#f0f4f8',
                  border: '2px solid #007AFF',
                  borderRadius: '6px',
                  marginTop: '0.5rem'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontWeight: '600', color: '#333' }}>Total collecté</span>
                    <span style={{ fontSize: '1.1rem', fontWeight: '700', color: '#007AFF' }}>
                      {commissions
                        .filter(c => c.moisAnnee === selectedCommissionMonth)
                        .reduce((sum, c) => sum + c.commission, 0)
                        .toLocaleString('fr-FR')} FCFA
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

function TrancheDisplayItem({
  tranche,
  displayIndex,
  onEdit,
  onDelete,
  hasUnsavedChanges
}: {
  tranche: CommissionConfig
  displayIndex: number
  onEdit: () => void
  onDelete: () => void
  hasUnsavedChanges: boolean
}) {
  const isLast = tranche.montantMax === null

  return (
    <div
      style={{
        padding: '0.75rem',
        borderRadius: '8px',
        border: '1px solid #e5e7eb',
        backgroundColor: '#fafbfc',
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: '0.75rem',
        cursor: 'pointer',
        transition: 'all 0.2s ease'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = '#f0f4f8'
        e.currentTarget.style.borderColor = '#d1d5db'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = '#fafbfc'
        e.currentTarget.style.borderColor = '#e5e7eb'
      }}
      onClick={onEdit}
    >
      {/* Badge tranche */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '0.5rem',
        flex: 1,
        minWidth: 0
      }}>
        <div style={{
          position: 'relative',
          width: '28px',
          height: '28px',
          borderRadius: '6px',
          backgroundColor: isLast ? '#dcfce7' : '#dbeafe',
          color: isLast ? '#16a34a' : '#0284c7',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: '0.75rem',
          fontWeight: '700',
          flexShrink: 0
        }}>
          {displayIndex + 1}
          {hasUnsavedChanges && (
            <div style={{
              position: 'absolute',
              top: '-4px',
              right: '-4px',
              width: '8px',
              height: '8px',
              borderRadius: '50%',
              backgroundColor: '#ff6b6b',
              border: '2px solid white'
            }} title="Changements non enregistrés" />
          )}
        </div>

        {/* Ranges */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: '0.75rem', color: '#666', fontWeight: '500', marginBottom: '0.125rem' }}>
            {tranche.montantMin.toLocaleString('fr-FR')} – {isLast ? '∞' : tranche.montantMax?.toLocaleString('fr-FR')}
          </div>
          <div style={{ fontSize: '0.9rem', fontWeight: '600', color: '#28a745' }}>
            {tranche.montant.toLocaleString('fr-FR')} FCFA
          </div>
        </div>
      </div>

      {/* Delete button */}
      <button
        onClick={(e) => {
          e.stopPropagation()
          onDelete()
        }}
        style={{
          padding: '0.5rem',
          backgroundColor: 'transparent',
          border: 'none',
          borderRadius: '6px',
          cursor: 'pointer',
          color: '#999',
          transition: 'all 0.2s ease',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center'
        }}
        onMouseEnter={(e) => {
          e.currentTarget.style.backgroundColor = '#fee2e2'
          e.currentTarget.style.color = '#dc3545'
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.backgroundColor = 'transparent'
          e.currentTarget.style.color = '#999'
        }}
      >
        <Trash2 size={16} />
      </button>
    </div>
  )
}

function TrancheEditForm({
  tranche,
  displayIndex,
  allTranches,
  onSave,
  onCancel,
  hasUnsavedChanges
}: {
  tranche: CommissionConfig
  displayIndex: number
  allTranches: CommissionConfig[]
  onSave: (index: number, tranche: CommissionConfig) => void
  onCancel: () => void
  hasUnsavedChanges: boolean
}) {
  const [montantMin, setMontantMin] = useState(tranche.montantMin.toString())
  const [montantMax, setMontantMax] = useState(tranche.montantMax?.toString() || '')
  const [montant, setMontant] = useState(tranche.montant.toString())
  const [error, setError] = useState('')
  const actualIndex = allTranches.findIndex(t => t.id === tranche.id)

  const handleSave = () => {
    setError('')

    const min = parseInt(montantMin)
    const max = montantMax ? parseInt(montantMax) : null
    const com = parseInt(montant)

    if (isNaN(min) || min < 0) {
      setError('Montant initial invalide')
      return
    }

    if (montantMax && (isNaN(max!) || max! <= min)) {
      setError('Montant final doit être > montant initial')
      return
    }

    if (isNaN(com) || com < 0) {
      setError('Commission invalide')
      return
    }

    onSave(actualIndex, {
      ...tranche,
      montantMin: min,
      montantMax: max,
      montant: com
    })
  }

  return (
    <div style={{
      padding: '0.75rem',
      backgroundColor: '#fff',
      borderRadius: '8px',
      border: '1px solid #e5e7eb'
    }}>
      <h3 style={{ marginTop: 0, marginBottom: '0.75rem', color: '#333', fontSize: '0.95rem', fontWeight: '600', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
        Tranche {displayIndex + 1}
        {hasUnsavedChanges && (
          <span style={{
            display: 'inline-block',
            width: '6px',
            height: '6px',
            borderRadius: '50%',
            backgroundColor: '#ff6b6b'
          }} title="Changements non enregistrés" />
        )}
      </h3>

      {error && (
        <div style={{
          padding: '0.5rem 0.75rem',
          marginBottom: '0.75rem',
          backgroundColor: '#fee2e2',
          color: '#c00',
          borderRadius: '6px',
          fontSize: '0.8rem',
          border: '1px solid #fca5a5'
        }}>
          {error}
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', marginBottom: '0.75rem' }}>
        {/* De */}
        <div>
          <label style={{
            fontSize: '0.75rem',
            color: '#666',
            display: 'block',
            marginBottom: '0.375rem',
            fontWeight: '500'
          }}>
            À partir de
          </label>
          <input
            type="number"
            value={montantMin}
            onChange={(e) => setMontantMin(e.target.value)}
            min="0"
            style={{
              width: '100%',
              padding: '0.5rem',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              fontSize: '0.9rem',
              boxSizing: 'border-box',
              transition: 'border-color 0.2s ease',
              outline: 'none'
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = '#007AFF'
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = '#d1d5db'
            }}
          />
        </div>

        {/* À */}
        <div>
          <label style={{
            fontSize: '0.75rem',
            color: '#666',
            display: 'block',
            marginBottom: '0.375rem',
            fontWeight: '500'
          }}>
            Jusqu'à (vide = ∞)
          </label>
          <input
            type="number"
            value={montantMax}
            onChange={(e) => setMontantMax(e.target.value)}
            placeholder="—"
            style={{
              width: '100%',
              padding: '0.5rem',
              border: '1px solid #d1d5db',
              borderRadius: '6px',
              fontSize: '0.9rem',
              boxSizing: 'border-box',
              transition: 'border-color 0.2s ease',
              outline: 'none'
            }}
            onFocus={(e) => {
              e.currentTarget.style.borderColor = '#007AFF'
            }}
            onBlur={(e) => {
              e.currentTarget.style.borderColor = '#d1d5db'
            }}
          />
        </div>
      </div>

      {/* Commission */}
      <div style={{ marginBottom: '0.75rem' }}>
        <label style={{
          fontSize: '0.75rem',
          color: '#666',
          display: 'block',
          marginBottom: '0.375rem',
          fontWeight: '500'
        }}>
          Commission
        </label>
        <input
          type="number"
          value={montant}
          onChange={(e) => setMontant(e.target.value)}
          min="0"
          style={{
            width: '100%',
            padding: '0.5rem',
            border: '1px solid #d1d5db',
            borderRadius: '6px',
            fontSize: '0.9rem',
            boxSizing: 'border-box',
            transition: 'border-color 0.2s ease',
            outline: 'none'
          }}
          onFocus={(e) => {
            e.currentTarget.style.borderColor = '#28a745'
          }}
          onBlur={(e) => {
            e.currentTarget.style.borderColor = '#d1d5db'
          }}
        />
      </div>

      {/* Boutons */}
      <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
        <button
          onClick={onCancel}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#f3f4f6',
            color: '#666',
            border: '1px solid #e5e7eb',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: '500',
            fontSize: '0.85rem',
            transition: 'all 0.2s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#e5e7eb'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#f3f4f6'
          }}
        >
          <X size={14} style={{ display: 'inline', marginRight: '0.25rem', verticalAlign: 'middle' }} /> Annuler
        </button>
        <button
          onClick={handleSave}
          style={{
            padding: '0.5rem 1rem',
            backgroundColor: '#28a745',
            color: 'white',
            border: 'none',
            borderRadius: '6px',
            cursor: 'pointer',
            fontWeight: '500',
            fontSize: '0.85rem',
            transition: 'all 0.2s ease'
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.backgroundColor = '#218838'
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.backgroundColor = '#28a745'
          }}
        >
          <Check size={14} style={{ display: 'inline', marginRight: '0.25rem', verticalAlign: 'middle' }} /> Valider
        </button>
      </div>
    </div>
  )
}

function formatMoisAnnee(moisAnnee: string): string {
  const [year, month] = moisAnnee.split('-')
  const months = ['Janvier','Février','Mars','Avril','Mai','Juin',
                  'Juillet','Août','Septembre','Octobre','Novembre','Décembre']
  return `${months[parseInt(month) - 1]} ${year}`
}
