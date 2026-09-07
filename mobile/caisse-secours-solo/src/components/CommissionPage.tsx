import { useState, useEffect, useMemo } from 'react'
import { toast } from 'sonner'
import { getClients, getCommissions, getCommissionConfig, getMonthStatus, saveCommissionConfig, generateId } from '../lib/storage'
import { validateCommissionConfig, isDefaultCommissionConfig } from '../lib/domain'
import { createDefaultCommissionConfig } from '../lib/storage-constants'
import type { Commission, CommissionConfig } from '../types'
import type { MonthStatus } from '../lib/storage-contract'
import { useBackHandler } from '../hooks/useBackHandler'
import CommissionPreviewModal from './CommissionPreviewModal'
import CommissionHistory from './CommissionHistory'
import CommissionConfigPanel from './CommissionConfigPanel'
import CommissionMonthDetail from './CommissionMonthDetail'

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

  const reloadAll = () => {
    getCommissions().then(setCommissions).catch(error => console.error('Failed to load commissions:', error))
    getClients()
      .then(clients => {
        const table: Record<string, { nom: string; matricule: string }> = {}
        for (const client of clients) table[client.id] = { nom: client.nom, matricule: client.matricule }
        setNames(table)
      })
      .catch(error => console.error('Failed to load client names:', error))
    getCommissionConfig()
      .then(cfg => {
        setConfig(cfg)
        setSavedConfig(cfg)
      })
      .catch(error => console.error('Failed to load commission config:', error))
    getMonthStatus().then(setStatus).catch(() => toast.error('Historique des collectes illisible'))
  }

  useEffect(reloadAll, [])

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

  const pending = useMemo(() => status.filter(month => month.pending), [status])

  const openCollect = (mois: string | null) => {
    setCollectMonth(mois)
    setShowCollect(true)
  }

  const selectedItems = selectedCommissionMonth
    ? commissions.filter(item => item.moisAnnee === selectedCommissionMonth)
    : []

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

      {activeTab === 'history' ? (
        <CommissionHistory
          grouped={grouped}
          totals={totals}
          pending={pending}
          onCollect={openCollect}
          onSelectMonth={setSelectedCommissionMonth}
        />
      ) : (
        <CommissionConfigPanel
          config={config}
          validationError={validationError}
          editingIndex={editingIndex}
          isTrancheUnsaved={isTrancheUnsaved}
          onEdit={setEditingIndex}
          onCancelEdit={() => setEditingIndex(null)}
          onSaveTranche={handleSaveTranche}
          onDelete={handleDeleteTranche}
          onAdd={handleAddTranche}
          showReset={!isDefaultCommissionConfig(config) && editingIndex === null}
          onReset={handleResetConfig}
          onSave={handleSaveConfig}
        />
      )}

      {showCollect && (
        <CommissionPreviewModal
          initialMonth={collectMonth}
          onClose={() => setShowCollect(false)}
          onCollected={() => {
            reloadAll()
            setShowCollect(false)
          }}
        />
      )}

      {selectedCommissionMonth && (
        <CommissionMonthDetail
          moisAnnee={selectedCommissionMonth}
          commissions={selectedItems}
          names={names}
          total={totals[selectedCommissionMonth] ?? 0}
          onClose={() => setSelectedCommissionMonth(null)}
        />
      )}
    </div>
  )
}
