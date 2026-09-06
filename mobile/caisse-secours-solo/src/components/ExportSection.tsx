import { useState } from 'react'
import { toast } from 'sonner'
import { exportAllData } from '../lib/storage'
import { exportToDocuments } from '../lib/fileExport'

type Preset = 'today' | 'week' | 'month' | 'all'

const presets: Array<{ id: Preset; label: string }> = [
  { id: 'today', label: "Aujourd'hui" },
  { id: 'week', label: '7 jours' },
  { id: 'month', label: '30 jours' },
  { id: 'all', label: 'Tout' },
]

function presetRange(preset: Preset): { from?: string; to?: string } {
  if (preset === 'all') return {}
  const to = new Date()
  const from = new Date()
  if (preset === 'today') from.setHours(0, 0, 0, 0)
  if (preset === 'week') from.setDate(to.getDate() - 7)
  if (preset === 'month') from.setDate(to.getDate() - 30)
  return { from: from.toISOString(), to: to.toISOString() }
}

export default function ExportSection() {
  const [preset, setPreset] = useState<Preset>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [busy, setBusy] = useState(false)

  const runExport = async () => {
    setBusy(true)
    try {
      const range = preset === 'all' && (from || to)
        ? { from: from ? new Date(from).toISOString() : undefined, to: to ? new Date(`${to}T23:59:59.999Z`).toISOString() : undefined }
        : presetRange(preset)
      const payload = await exportAllData(range)
      const stamp = new Date().toISOString().split('T')[0]
      const result = await exportToDocuments(payload as unknown as Record<string, unknown>, `CaisseSecours_Export_${stamp}.json`)
      if (!result.success) throw new Error(result.error || 'Export impossible')
      toast.success(`Exporté : ${payload.clients.length} clients, ${payload.transactions.length} transactions, ${payload.commissions.length} commissions`, {
        description: result.path,
      })
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Export impossible')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="card" style={{ cursor: 'default' }}>
      <h3>Sauvegarde complète</h3>
      <p>Clients et barème toujours inclus. Transactions et commissions filtrées par dates.</p>
      <div className="segmented" role="tablist" aria-label="Période d'export">
        {presets.map(item => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={preset === item.id}
            className={preset === item.id ? 'active' : ''}
            onClick={() => setPreset(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      {preset === 'all' && (
        <div className="export-dates">
          <input type="date" value={from} onChange={event => setFrom(event.target.value)} aria-label="Du" />
          <input type="date" value={to} onChange={event => setTo(event.target.value)} aria-label="Au" />
        </div>
      )}
      <button type="button" className="btn" onClick={runExport} disabled={busy} style={{ width: '100%' }}>
        {busy ? 'Export en cours…' : 'Exporter toutes les données'}
      </button>
    </div>
  )
}
