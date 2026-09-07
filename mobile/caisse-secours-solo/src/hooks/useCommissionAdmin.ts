import { useState, useEffect, useMemo } from 'react'
import { toast } from 'sonner'
import { getClients, getCommissions, getCommissionConfig, getMonthStatus, saveCommissionConfig, generateId } from '../lib/storage'
import { validateCommissionConfig } from '../lib/domain'
import { createDefaultCommissionConfig } from '../lib/storage-constants'
import type { Commission, CommissionConfig } from '../types'
import type { MonthStatus } from '../lib/storage-contract'

export function useCommissionAdmin() {
  const [commissions, setCommissions] = useState<Commission[]>([])
  const [names, setNames] = useState<Record<string, { nom: string; matricule: string }>>({})
  const [config, setConfig] = useState<CommissionConfig[]>([])
  const [savedConfig, setSavedConfig] = useState<CommissionConfig[]>([])
  const [status, setStatus] = useState<MonthStatus[]>([])
  const [editingIndex, setEditingIndex] = useState<number | null>(null)
  const [confirmingReset, setConfirmingReset] = useState(false)
  const [validationError, setValidationError] = useState<string>('')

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
    setConfirmingReset(false)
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
    setConfirmingReset(false)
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
    if (!confirmingReset) {
      setConfirmingReset(true)
      return
    }
    setConfirmingReset(false)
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

  return {
    commissions,
    names,
    config,
    editingIndex,
    setEditingIndex,
    confirmingReset,
    validationError,
    grouped,
    totals,
    pending,
    reloadAll,
    isTrancheUnsaved,
    handleAddTranche,
    handleDeleteTranche,
    handleSaveTranche,
    handleResetConfig,
    handleSaveConfig,
  }
}
