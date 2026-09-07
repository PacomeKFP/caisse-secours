import { ArrowLeft, ArrowUpDown } from 'lucide-react'
import type { Client } from '../types'
import { useScrollState } from '../hooks/useScroll'
import { useBackHandler } from '../hooks/useBackHandler'
import { useClientTransactions, type TransactionFilter } from '../hooks/useClientTransactions'
import AddTransactionModal from './AddTransactionModal'
import TransactionRow from './TransactionRow'

interface ClientTransactionsProps {
  client: Client
  onBack: () => void
}

const filters: Array<{ id: TransactionFilter; label: string }> = [
  { id: 'all', label: 'Tout' },
  { id: 'depot', label: 'Dépôts' },
  { id: 'retrait', label: 'Retraits' },
  { id: 'commission', label: 'Commissions' },
]

export default function ClientTransactions({ client, onBack }: ClientTransactionsProps) {
  const {
    transactions,
    filter,
    setFilter,
    sort,
    setSort,
    showAddModal,
    setShowAddModal,
    soldeBrut,
    soldeNet,
    editingTransaction,
    setEditingTransaction,
    deletingTransactionId,
    setDeletingTransactionId,
    expandedTransactionId,
    setExpandedTransactionId,
    handleAddTransaction,
    handleSaveEditedTransaction,
    handleDeleteTransaction,
  } = useClientTransactions(client.id)
  const { descending } = useScrollState()

  useBackHandler(
    showAddModal || editingTransaction !== null || deletingTransactionId !== null || expandedTransactionId !== null,
    () => {
      if (deletingTransactionId) setDeletingTransactionId(null)
      else if (editingTransaction) setEditingTransaction(null)
      else if (showAddModal) setShowAddModal(false)
      else setExpandedTransactionId(null)
    },
  )

  return (
    <div className="detail-page">
      <div className="header detail-header">
        <button className="back-btn" onClick={onBack} aria-label="Retour aux clients">
          <ArrowLeft size={22} />
        </button>
        <div className="detail-title">
          <h1>{client.nom}</h1>
          <p>
            <span className="client-matricule">{client.matricule}</span>
            <span className={`balance-value inline${soldeNet < 0 ? ' negative' : ''}`}>{soldeNet.toLocaleString('fr-FR')} FCFA</span>
          </p>
          {soldeNet !== soldeBrut && (
            <p className="solde-brut">Brut : {soldeBrut.toLocaleString('fr-FR')} FCFA</p>
          )}
        </div>
      </div>

      <div className="content">
        <div className="filter-pills" role="tablist" aria-label="Filtrer les transactions">
          {filters.map(item => (
            <button
              key={item.id}
              role="tab"
              aria-selected={filter === item.id}
              className={`pill${filter === item.id ? ' active' : ''}${item.id === 'commission' ? ' commission-pill' : ''}`}
              onClick={() => setFilter(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="sort-row">
          <span>Tri</span>
          <button
            onClick={() => setSort(sort === 'date-desc' ? 'date-asc' : 'date-desc')}
            className={`pill${sort.startsWith('date') ? ' active' : ''}`}
            aria-pressed={sort.startsWith('date')}
          >
            <ArrowUpDown size={14} aria-hidden /> Date {sort === 'date-desc' ? '↓' : '↑'}
          </button>
          <button
            onClick={() => setSort(sort === 'montant-desc' ? 'montant-asc' : 'montant-desc')}
            className={`pill${sort.startsWith('montant') ? ' active' : ''}`}
            aria-pressed={sort.startsWith('montant')}
          >
            <ArrowUpDown size={14} aria-hidden /> Montant {sort === 'montant-desc' ? '↓' : '↑'}
          </button>
        </div>

        {transactions.length === 0 ? (
          <div className="empty-state">
            <h3>Aucune transaction</h3>
            <p>{filter === 'all' ? `Ajoutez la première transaction pour ${client.nom}` : 'Aucune transaction dans cette catégorie'}</p>
          </div>
        ) : (
          <>
            <h2 className="clients-header">Transactions<span className="count-badge">{transactions.length}</span></h2>
            <div className="group">
              {transactions.map(transaction => (
                <TransactionRow
                  key={transaction.id}
                  transaction={transaction}
                  expanded={expandedTransactionId === transaction.id}
                  confirming={deletingTransactionId === transaction.id}
                  onToggle={() => setExpandedTransactionId(expandedTransactionId === transaction.id ? null : transaction.id)}
                  onEdit={() => setEditingTransaction(transaction)}
                  onAskDelete={() => setDeletingTransactionId(transaction.id)}
                  onCancelDelete={() => setDeletingTransactionId(null)}
                  onConfirmDelete={() => handleDeleteTransaction(transaction.id)}
                />
              ))}
            </div>
          </>
        )}
      </div>

      <button
        className={`fab-cta${descending && !showAddModal && !editingTransaction ? ' mini' : ''}`}
        onClick={() => setShowAddModal(true)}
        aria-label="Nouvelle transaction"
      >
        {descending && !showAddModal && !editingTransaction ? '+' : '+ Nouvelle transaction'}
      </button>

      {showAddModal && (
        <AddTransactionModal
          clientName={client.nom}
          onSave={handleAddTransaction}
          onClose={() => setShowAddModal(false)}
        />
      )}

      {editingTransaction && (
        <AddTransactionModal
          clientName={client.nom}
          onSave={handleSaveEditedTransaction}
          onClose={() => setEditingTransaction(null)}
          editingTransaction={editingTransaction}
        />
      )}
    </div>
  )
}
