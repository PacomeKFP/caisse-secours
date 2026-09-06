import { useState, useEffect, useRef, type ReactNode } from 'react'
import { Archive, ChevronDown, Database, RefreshCw, Save } from 'lucide-react'
import { toast } from 'sonner'
import { getClients, getInsights, getSettings, getTransactions, clearAllData, importBackup, importSeedClients, importSeedTransactions, saveSettings, runAutoArchive } from '../lib/storage'
import ExportSection from './ExportSection'

type SectionId = 'backup' | 'sync' | 'archive' | 'data'

export default function SettingsPage() {
  const [open, setOpen] = useState<SectionId | null>('backup')
  const [delay, setDelay] = useState(3)
  const [archived, setArchived] = useState(0)
  const [actives, setActives] = useState(0)
  const [transactions30, setTransactions30] = useState(0)
  const [clientCount, setClientCount] = useState(0)
  const [transactionCount, setTransactionCount] = useState(0)
  const [busy, setBusy] = useState(false)
  const [syncing, setSyncing] = useState<'clients' | 'transactions' | 'file' | null>(null)
  const [confirmingWipe, setConfirmingWipe] = useState(false)
  const fileRef = useRef<HTMLInputElement>(null)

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

  const toggle = (id: SectionId) => setOpen(open === id ? null : id)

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

  return (
    <div className="sync-page">
      <div className="sync-header">
        <h1>Réglages</h1>
        <p>Sauvegarde, synchronisation, archivage</p>
      </div>

      <Section
        id="backup"
        tint="#e3f2ec"
        color="#0a5c48"
        icon={<Save size={18} aria-hidden />}
        title="Sauvegarde"
        hint="Clients, transactions, commissions et barème dans un seul fichier daté."
        open={open}
        onToggle={toggle}
      >
        <ExportSection />
      </Section>

      <Section
        id="sync"
        tint="#e8effd"
        color="#175cd3"
        icon={<RefreshCw size={18} aria-hidden />}
        title="Synchronisation"
        hint="Recharge les données de référence. Ce qui existe déjà est ignoré, sans doublon."
        open={open}
        onToggle={toggle}
      >
        <div className="setting-row">
          <span>Clients en base</span>
          <strong>{clientCount}</strong>
        </div>
        <div className="setting-row">
          <span>Transactions en base</span>
          <strong>{transactionCount}</strong>
        </div>
        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          hidden
          aria-hidden={syncing !== 'file'}
          onChange={event => {
            const file = event.target.files?.[0]
            if (file) importFile(file)
          }}
        />
        <button type="button" className="btn" onClick={() => fileRef.current?.click()} disabled={syncing !== null} style={{ width: '100%', marginTop: '0.75rem' }}>
          {syncing === 'file' ? 'Import…' : 'Importer un fichier…'}
        </button>
        <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
          <button type="button" className="btn btn-secondary" onClick={() => syncSeed('clients')} disabled={syncing !== null} style={{ flex: 1 }}>
            {syncing === 'clients' ? 'Import…' : 'Clients démo'}
          </button>
          <button type="button" className="btn btn-secondary" onClick={() => syncSeed('transactions')} disabled={syncing !== null} style={{ flex: 1 }}>
            {syncing === 'transactions' ? 'Import…' : 'Transactions démo'}
          </button>
        </div>
      </Section>

      <Section
        id="archive"
        tint="#faf3e3"
        color="#93370d"
        icon={<Archive size={18} aria-hidden />}
        title="Archivage"
        hint="Les clients sans activité depuis le délai sont rangés. Une nouvelle opération les réactive."
        open={open}
        onToggle={toggle}
      >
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
      </Section>

      <Section
        id="data"
        tint="#f2f4f7"
        color="#344054"
        icon={<Database size={18} aria-hidden />}
        title="Données"
        hint="Activité récente sur cet appareil."
        open={open}
        onToggle={toggle}
      >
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
          <strong>{__APP_VERSION__}</strong>
        </div>
        <button
          type="button"
          className={confirmingWipe ? 'btn-danger' : 'btn btn-secondary'}
          onClick={wipeAll}
          style={{ width: '100%', marginTop: '0.75rem' }}
        >
          {confirmingWipe ? 'Confirmer : tout effacer' : 'Tout effacer…'}
        </button>
        {confirmingWipe && (
          <p className="helper" style={{ marginTop: '0.6rem', marginBottom: 0 }}>
            Supprime clients, transactions, commissions et réglages de cet appareil. Ensuite, importez votre fichier de référence.
          </p>
        )}
      </Section>
    </div>
  )
}

interface SectionProps {
  id: SectionId
  tint: string
  color: string
  icon: ReactNode
  title: string
  hint: string
  open: SectionId | null
  onToggle: (id: SectionId) => void
  children: ReactNode
}

function Section({ id, tint, color, icon, title, hint, open, onToggle, children }: SectionProps) {
  const expanded = open === id
  return (
    <div className="card accordion" style={{ cursor: 'default' }}>
      <button
        type="button"
        className="accordion-head"
        aria-expanded={expanded}
        onClick={() => onToggle(id)}
      >
        <span className="accordion-title">
          <span className="soft-check" style={{ background: tint, color }} aria-hidden>{icon}</span>
          {title}
        </span>
        <ChevronDown size={20} aria-hidden className={`accordion-chevron${expanded ? ' open' : ''}`} />
      </button>
      {expanded && (
        <div className="accordion-body">
          <p className="helper">{hint}</p>
          {children}
        </div>
      )}
    </div>
  )
}
