import { useState, useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { getClients, getInsights, getSettings, getTransactions, clearAllData, importBackup, importSeedClients, importSeedTransactions, saveSettings, runAutoArchive } from '../lib/storage'

export type SettingsSectionId = 'backup' | 'sync' | 'archive' | 'data'
export type SyncKind = 'clients' | 'transactions' | 'file'

export function useSettingsPage() {
  const [open, setOpen] = useState<SettingsSectionId | null>('backup')
  const [delay, setDelay] = useState(3)
  const [archived, setArchived] = useState(0)
  const [actives, setActives] = useState(0)
  const [transactions30, setTransactions30] = useState(0)
  const [clientCount, setClientCount] = useState(0)
  const [transactionCount, setTransactionCount] = useState(0)
  const [busy, setBusy] = useState(false)
  const [syncing, setSyncing] = useState<SyncKind | null>(null)
  const [confirmingWipe, setConfirmingWipe] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

  const refresh = () => {
    getSettings().then((settings) => setDelay(settings.archiveDelayMonths)).catch(() => {})
    getInsights()
      .then((insights) => {
        setArchived(insights.archives)
        setActives(insights.actifs30)
        setTransactions30(insights.transactions30)
      })
      .catch(() => {})
    getClients().then((clients) => setClientCount(clients.length)).catch(() => {})
    getTransactions().then((transactions) => setTransactionCount(transactions.length)).catch(() => {})
  }

  useEffect(refresh, [])

  const toggle = (id: SettingsSectionId) => setOpen(open === id ? null : id)

  const changeDelay = async (next: number) => {
    const clamped = Math.min(12, Math.max(1, next))
    setDelay(clamped)
    try {
      await saveSettings({ archiveDelayMonths: clamped })
    } catch {
      toast.error('Réglage non enregistré')
      getSettings().then((settings) => setDelay(settings.archiveDelayMonths)).catch(() => {})
    }
  }

  const archiveNow = async () => {
    setBusy(true)
    try {
      const count = await runAutoArchive()
      toast.success(count === 0 ? 'Aucun client à archiver' : `${count} client${count > 1 ? 's' : ''} archivé${count > 1 ? 's' : ''}`)
      refresh()
    } catch {
      toast.error('Archivage impossible')
    } finally {
      setBusy(false)
    }
  }

  const syncSeed = async (kind: 'clients' | 'transactions') => {
    setSyncing(kind)
    try {
      const result = kind === 'clients' ? await importSeedClients() : await importSeedTransactions()
      if (result.errors.length > 0) toast.error(result.errors[0])
      else if (result.imported === 0) toast.success('Déjà à jour, rien à importer')
      else toast.success(`${result.imported} ${kind === 'clients' ? 'client' : 'transaction'}${result.imported > 1 ? 's' : ''} importé${result.imported > 1 ? 's' : ''}`)
      refresh()
    } catch {
      toast.error('Synchronisation impossible')
    } finally {
      setSyncing(null)
    }
  }

  const importFile = async (file: File) => {
    setSyncing('file')
    try {
      const data = JSON.parse(await file.text())
      const result = await importBackup(data)
      if (result.errors.length > 0) toast.error(result.errors[0])
      else if (result.imported === 0) toast.success('Déjà à jour, rien à importer')
      else toast.success(`${result.imported} élément${result.imported > 1 ? 's' : ''} importé${result.imported > 1 ? 's' : ''}`)
      refresh()
    } catch {
      toast.error('Fichier illisible ou format non reconnu')
    } finally {
      setSyncing(null)
      if (fileRef.current) fileRef.current.value = ''
    }
  }

  const wipeAll = async () => {
    if (!confirmingWipe) {
      setConfirmingWipe(true)
      return
    }
    try {
      await clearAllData()
    } finally {
      window.location.reload()
    }
  }

  return {
    open,
    toggle,
    delay,
    archived,
    actives,
    transactions30,
    clientCount,
    transactionCount,
    busy,
    syncing,
    confirmingWipe,
    fileRef,
    changeDelay,
    archiveNow,
    syncSeed,
    importFile,
    wipeAll,
  }
}
