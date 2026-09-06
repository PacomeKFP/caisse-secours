import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { getClients, getInsights, getSettings, getTransactions, importSeedClients, importSeedTransactions, saveSettings, runAutoArchive } from '../lib/storage'
import ExportSection from './ExportSection'

export default function SettingsPage() {
  const [delay, setDelay] = useState(3)
  const [archived, setArchived] = useState(0)
  const [actives, setActives] = useState(0)
  const [transactions30, setTransactions30] = useState(0)
  const [clientCount, setClientCount] = useState(0)
  const [transactionCount, setTransactionCount] = useState(0)
  const [busy, setBusy] = useState(false)
  const [syncing, setSyncing] = useState<'clients' | 'transactions' | null>(null)

  const refresh = () => {
    getSettings().then(settings => setDelay(settings.archiveDelayMonths)).catch(() => {})
    getInsights()
      .then(insights => {
        setArchived(insights.archives)
        setActives(insights.actifs30)
        setTransactions30(insights.transactions30)
      })
      .catch(() => {})
    getClients().then(clients => setClientCount(clients.length)).catch(() => {})
    getTransactions().then(transactions => setTransactionCount(transactions.length)).catch(() => {})
  }

  useEffect(refresh, [])

  const changeDelay = async (next: number) => {
    const clamped = Math.min(12, Math.max(1, next))
    setDelay(clamped)
    try {
      await saveSettings({ archiveDelayMonths: clamped })
    } catch {
      toast.error('Réglage non enregistré')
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

  return (
    <div className="sync-page">
      <div className="sync-header">
        <h1>Réglages</h1>
        <p>Sauvegarde, archivage et données</p>
      </div>

      <p className="section-title">Sauvegarde</p>
      <ExportSection />

      <p className="section-title">Synchronisation</p>
      <div className="card" style={{ cursor: 'default' }}>
        <p>Données embarquées dans l'application. L'import ne crée aucun doublon.</p>
        <div className="setting-row">
          <span>Clients en base</span>
          <strong>{clientCount}</strong>
        </div>
        <div className="setting-row">
          <span>Transactions en base</span>
          <strong>{transactionCount}</strong>
        </div>
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.75rem' }}>
          <button type="button" className="btn btn-secondary" onClick={() => syncSeed('clients')} disabled={syncing !== null} style={{ flex: 1 }}>
            {syncing === 'clients' ? 'Import…' : 'Importer clients'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => syncSeed('transactions')} disabled={syncing !== null} style={{ flex: 1 }}>
            {syncing === 'transactions' ? 'Import…' : 'Importer transactions'}
          </button>
        </div>
      </div>

      <p className="section-title">Archivage automatique</p>
      <div className="card" style={{ cursor: 'default' }}>
        <p>Les clients sans activité depuis ce délai sont archivés. Une nouvelle transaction les réactive.</p>
        <div className="setting-row">
          <span>Délai d'inactivité</span>
          <div className="stepper">
            <button type="button" onClick={() => changeDelay(delay - 1)} aria-label="Réduire le délai">−</button>
            <strong>{delay} mois</strong>
            <button type="button" onClick={() => changeDelay(delay + 1)} aria-label="Augmenter le délai">+</button>
          </div>
        </div>
        <div className="setting-row">
          <span>Clients archivés</span>
          <strong>{archived}</strong>
        </div>
        <button type="button" className="btn btn-secondary" onClick={archiveNow} disabled={busy} style={{ width: '100%', marginTop: '0.75rem' }}>
          {busy ? 'Archivage…' : 'Archiver maintenant'}
        </button>
      </div>

      <p className="section-title">Données</p>
      <div className="card" style={{ cursor: 'default' }}>
        <div className="setting-row">
          <span>Clients actifs (30 j)</span>
          <strong>{actives}</strong>
        </div>
        <div className="setting-row">
          <span>Transactions (30 j)</span>
          <strong>{transactions30}</strong>
        </div>
        <div className="setting-row">
          <span>Version</span>
          <strong>2.0</strong>
        </div>
      </div>
    </div>
  )
}
