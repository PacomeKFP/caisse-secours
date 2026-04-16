import { useState, useEffect } from 'react'
import { Settings, DollarSign } from 'lucide-react'
import { getCommissions } from '../lib/storage'
import type { Commission } from '../types'
import CommissionConfigModal from './CommissionConfigModal'
import CommissionPreviewModal from './CommissionPreviewModal'

export default function CommissionPage() {
  const [commissions, setCommissions] = useState<Commission[]>([])
  const [showConfig, setShowConfig] = useState(false)
  const [showCollect, setShowCollect] = useState(false)

  const loadCommissions = () => {
    getCommissions().then(setCommissions)
  }

  useEffect(() => {
    loadCommissions()
  }, [])

  // Grouper par mois_annee
  const grouped = commissions.reduce((acc, c) => {
    if (!acc[c.moisAnnee]) acc[c.moisAnnee] = []
    acc[c.moisAnnee].push(c)
    return acc
  }, {} as Record<string, Commission[]>)

  return (
    <div className="sync-page">
      <div className="sync-header">
        <h1>Commissions</h1>
        <p>Gestion et collecte des commissions</p>
      </div>

      <div className="commission-actions">
        <button className="sync-card" onClick={() => setShowConfig(true)}>
          <Settings className="sync-icon" size={24} color="#007AFF" />
          <div className="sync-content">
            <h3>Configurer les tranches</h3>
            <p>Définir les plages de commission</p>
          </div>
        </button>

        <button className="sync-card commission-collect-btn" onClick={() => setShowCollect(true)}>
          <DollarSign className="sync-icon" size={24} color="#28a745" />
          <div className="sync-content">
            <h3>Collecter ce mois</h3>
            <p>Prélever les commissions mensuelles</p>
          </div>
        </button>
      </div>

      <div className="commission-history">
        <h2 className="clients-header">Historique</h2>
        {Object.keys(grouped).length === 0 ? (
          <div className="empty-state">
            <h3>Aucune collecte</h3>
            <p>Les collectes mensuelles apparaîtront ici</p>
          </div>
        ) : (
          Object.entries(grouped)
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([mois, items]) => (
              <div key={mois} className="commission-month-card">
                <div className="commission-month-header">
                  <span className="commission-month-label">{formatMoisAnnee(mois)}</span>
                  <span className="commission-month-total">
                    {items.reduce((s, c) => s + c.commission, 0).toLocaleString('fr-FR')} FCFA
                  </span>
                </div>
                <p className="commission-month-detail">{items.length} client(s)</p>
              </div>
            ))
        )}
      </div>

      {showConfig && <CommissionConfigModal onClose={() => setShowConfig(false)} />}
      {showCollect && (
        <CommissionPreviewModal
          onClose={() => setShowCollect(false)}
          onCollected={() => { loadCommissions(); setShowCollect(false) }}
        />
      )}
    </div>
  )
}

function formatMoisAnnee(moisAnnee: string): string {
  const [year, month] = moisAnnee.split('-')
  const months = ['Janvier','Février','Mars','Avril','Mai','Juin',
                  'Juillet','Août','Septembre','Octobre','Novembre','Décembre']
  return `${months[parseInt(month) - 1]} ${year}`
}
