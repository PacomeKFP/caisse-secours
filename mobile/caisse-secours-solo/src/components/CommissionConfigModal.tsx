import { useState, useEffect } from 'react'
import { Trash2, Plus } from 'lucide-react'
import { getCommissionConfig, saveCommissionConfig, generateId } from '../lib/storage'
import type { CommissionConfig } from '../types'

interface Props { onClose: () => void }

export default function CommissionConfigModal({ onClose }: Props) {
  const [config, setConfig] = useState<CommissionConfig[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    getCommissionConfig().then(c => { setConfig(c); setLoading(false) })
  }, [])

  const handleAdd = () => {
    const lastMax = config[config.length - 1]?.montantMax ?? 0
    setConfig([...config, {
      id: generateId(),
      montantMin: lastMax ? lastMax + 1 : 0,
      montantMax: null,
      montant: 0,
      ordre: config.length + 1
    }])
  }

  const handleRemove = (idx: number) => {
    setConfig(
      config.filter((_, i) => i !== idx).map((c, i) => ({ ...c, ordre: i + 1 }))
    )
  }

  const handleChange = (idx: number, field: keyof CommissionConfig, value: string | number | null) => {
    setConfig(config.map((c, i) => i === idx ? { ...c, [field]: value } : c))
  }

  const handleSave = async () => {
    setSaving(true)
    try {
      await saveCommissionConfig(config)
      onClose()
    } finally {
      setSaving(false)
    }
  }

  if (loading) return null

  return (
    <div className="modal-overlay">
      <div className="modal commission-config-modal">
        <h2>Configuration des commissions</h2>
        <div className="config-tranches">
          {config.map((tranche, idx) => (
            <div key={tranche.id} className="tranche-row">
              <div className="tranche-fields">
                <div className="form-group">
                  <label>De (FCFA)</label>
                  <input
                    type="number"
                    value={tranche.montantMin}
                    onChange={e => handleChange(idx, 'montantMin', Number(e.target.value))}
                  />
                </div>
                <div className="form-group">
                  <label>À (FCFA)</label>
                  <input
                    type="number"
                    placeholder="Illimité"
                    value={tranche.montantMax ?? ''}
                    onChange={e => handleChange(idx, 'montantMax', e.target.value ? Number(e.target.value) : null)}
                  />
                </div>
                <div className="form-group">
                  <label>Commission (FCFA)</label>
                  <input
                    type="number"
                    value={tranche.montant}
                    onChange={e => handleChange(idx, 'montant', Number(e.target.value))}
                  />
                </div>
              </div>
              <button className="btn-remove-tranche" onClick={() => handleRemove(idx)}>
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
        <button className="btn-add-tranche" onClick={handleAdd}>
          <Plus size={16} /> Ajouter une tranche
        </button>
        <div className="form-actions">
          <button className="btn btn-secondary" onClick={onClose}>Annuler</button>
          <button className="btn" onClick={handleSave} disabled={saving}>
            {saving ? 'Enregistrement...' : 'Enregistrer'}
          </button>
        </div>
      </div>
    </div>
  )
}
