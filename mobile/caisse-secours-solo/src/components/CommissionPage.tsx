import { useState } from 'react'
import { isDefaultCommissionConfig } from '../lib/domain'
import { useBackHandler } from '../hooks/useBackHandler'
import { useCommissionAdmin } from '../hooks/useCommissionAdmin'
import CommissionPreviewModal from './CommissionPreviewModal'
import CommissionHistory from './CommissionHistory'
import CommissionConfigPanel from './CommissionConfigPanel'
import CommissionMonthDetail from './CommissionMonthDetail'

export default function CommissionPage() {
  const [activeTab, setActiveTab] = useState<'history' | 'config'>('history')
  const [showCollect, setShowCollect] = useState(false)
  const [collectMonth, setCollectMonth] = useState<string | null>(null)
  const [selectedCommissionMonth, setSelectedCommissionMonth] = useState<string | null>(null)
  const admin = useCommissionAdmin()

  useBackHandler(selectedCommissionMonth !== null, () => setSelectedCommissionMonth(null))

  const openCollect = (mois: string | null) => {
    setCollectMonth(mois)
    setShowCollect(true)
  }

  const selectedItems = selectedCommissionMonth
    ? admin.commissions.filter(item => item.moisAnnee === selectedCommissionMonth)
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
          grouped={admin.grouped}
          totals={admin.totals}
          pending={admin.pending}
          onCollect={openCollect}
          onSelectMonth={setSelectedCommissionMonth}
        />
      ) : (
        <CommissionConfigPanel
          config={admin.config}
          validationError={admin.validationError}
          editingIndex={admin.editingIndex}
          isTrancheUnsaved={admin.isTrancheUnsaved}
          onEdit={admin.setEditingIndex}
          onCancelEdit={() => admin.setEditingIndex(null)}
          onSaveTranche={admin.handleSaveTranche}
          onDelete={admin.handleDeleteTranche}
          onAdd={admin.handleAddTranche}
          showReset={!isDefaultCommissionConfig(admin.config) && admin.editingIndex === null}
          confirmingReset={admin.confirmingReset}
          onReset={admin.handleResetConfig}
          onSave={admin.handleSaveConfig}
        />
      )}

      {showCollect && (
        <CommissionPreviewModal
          initialMonth={collectMonth}
          onClose={() => setShowCollect(false)}
          onCollected={() => {
            admin.reloadAll()
            setShowCollect(false)
          }}
        />
      )}

      {selectedCommissionMonth && (
        <CommissionMonthDetail
          moisAnnee={selectedCommissionMonth}
          commissions={selectedItems}
          names={admin.names}
          total={admin.totals[selectedCommissionMonth] ?? 0}
          onClose={() => setSelectedCommissionMonth(null)}
        />
      )}
    </div>
  )
}
