import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import { generateMatricule } from '../lib/storage'

interface AddClientModalProps {
  onSave: (client: { matricule: string; nom: string; telephone: string }) => void | Promise<void>
  onClose: () => void
}

export default function AddClientModal({ onSave, onClose }: AddClientModalProps) {
  const [matricule, setMatricule] = useState('')
  const [nom, setNom] = useState('')
  const [telephone, setTelephone] = useState('')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    generateMatricule().then(setMatricule).catch(() => setMatricule('SN001'))
  }, [])

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (saving) return

    if (!matricule.trim() || !nom.trim() || !telephone.trim()) {
      toast.error('Tous les champs sont requis')
      return
    }

    setSaving(true)
    try {
      await onSave({
        matricule: matricule.trim(),
        nom: nom.trim(),
        telephone: telephone.trim()
      })
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={e => e.stopPropagation()}>
        <div className="modal-handle" />
        <h2>Nouveau client</h2>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="new-client-matricule">Matricule</label>
            <input
              id="new-client-matricule"
              type="text"
              value={matricule}
              onChange={e => setMatricule(e.target.value)}
              placeholder="Ex: CLT001"
              autoFocus
            />
          </div>

          <div className="form-group">
            <label htmlFor="new-client-nom">Nom complet</label>
            <input
              id="new-client-nom"
              type="text"
              value={nom}
              onChange={e => setNom(e.target.value)}
              placeholder="Ex: Jean Dupont"
            />
          </div>

          <div className="form-group">
            <label htmlFor="new-client-tel">Téléphone</label>
            <input
              id="new-client-tel"
              type="tel"
              value={telephone}
              onChange={e => setTelephone(e.target.value)}
              placeholder="Ex: +225 01 02 03 04 05"
            />
          </div>

          <div className="form-actions">
            <button type="button" className="btn btn-secondary" onClick={onClose} disabled={saving}>
              Annuler
            </button>
            <button type="submit" className="btn" disabled={saving}>
              {saving ? 'Enregistrement…' : 'Enregistrer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
