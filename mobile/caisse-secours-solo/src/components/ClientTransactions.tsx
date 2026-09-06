import { useState, useEffect } from 'react'
import { Trash2, Edit2, ArrowUpDown } from 'lucide-react'
import type { Client, Transaction } from '../types'
import { getTransactions, saveTransaction, calculateClientBalances, updateTransaction, deleteTransaction } from '../lib/storage'
import AddTransactionModal from './AddTransactionModal'

interface ClientTransactionsProps {
  client: Client
  onBack: () => void
}

type FilterType = 'all' | 'depot' | 'retrait' | 'commission'
type SortType = 'date-desc' | 'date-asc' | 'montant-desc' | 'montant-asc'

export default function ClientTransactions({ client, onBack }: ClientTransactionsProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [filter, setFilter] = useState<FilterType>('all')
  const [sort, setSort] = useState<SortType>('date-desc')
  const [showAddModal, setShowAddModal] = useState(false)
  const [soldeBrut, setSoldeBrut] = useState(0)
  const [soldeNet, setSoldeNet] = useState(0)
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)
  const [deletingTransactionId, setDeletingTransactionId] = useState<string | null>(null)
  const [error, setError] = useState<string>('')
  const [expandedTransactionId, setExpandedTransactionId] = useState<string | null>(null)

  const sortTransactions = (txs: Transaction[], sortType: SortType): Transaction[] => {
    const sorted = [...txs]
    switch (sortType) {
      case 'date-desc':
        return sorted.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      case 'date-asc':
        return sorted.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      case 'montant-desc':
        return sorted.sort((a, b) => b.montant - a.montant)
      case 'montant-asc':
        return sorted.sort((a, b) => a.montant - b.montant)
      default:
        return sorted
    }
  }

  useEffect(() => {
    calculateClientBalances(client.id)
      .then(b => {
        setSoldeBrut(b.soldeBrut)
        setSoldeNet(b.soldeNet)
      })
      .catch(err => {
        console.error('Failed to calculate balances:', err)
      })
  }, [client.id])

  useEffect(() => {
    getTransactions(client.id)
      .then(allTransactions => {
        let filtered = allTransactions
        if (filter === 'all') {
          filtered = allTransactions
        } else if (filter === 'commission') {
          filtered = allTransactions.filter(t => t.sourceDestination === 'COMMISSION_SYSTEM')
        } else {
          filtered = allTransactions.filter(t => t.type === filter)
        }
        setTransactions(sortTransactions(filtered, sort))
      })
      .catch(err => {
        console.error('Failed to load transactions:', err)
      })
  }, [client.id, filter, sort])

  const handleAddTransaction = async (transactionData: {
    type: 'depot' | 'retrait'
    montant: number
    description?: string
    sourceDestination: string
  }) => {
    try {
      setError('')
      await saveTransaction({
        ...transactionData,
        clientId: client.id
      })

      // Refresh transactions with proper filtering and sorting
      getTransactions(client.id)
        .then(allTransactions => {
          let filtered = allTransactions
          if (filter === 'all') {
            filtered = allTransactions
          } else if (filter === 'commission') {
            filtered = allTransactions.filter(t => t.sourceDestination === 'COMMISSION_SYSTEM')
          } else {
            filtered = allTransactions.filter(t => t.type === filter)
          }
          setTransactions(sortTransactions(filtered, sort))
        })
        .catch(err => {
          console.error('Failed to refresh transactions:', err)
        })

      // Recalculate balances
      calculateClientBalances(client.id)
        .then(b => {
          setSoldeBrut(b.soldeBrut)
          setSoldeNet(b.soldeNet)
        })
        .catch(err => {
          console.error('Failed to recalculate balances:', err)
        })

      setShowAddModal(false)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors de l\'ajout de la transaction'
      setError(message)
      console.error('Failed to add transaction:', err)
    }
  }

  const handleEditTransaction = (transaction: Transaction) => {
    setEditingTransaction(transaction)
    setError('')
  }

  const handleSaveEditedTransaction = async (updatedData: {
    type: 'depot' | 'retrait'
    montant: number
    description?: string
    sourceDestination: string
  }) => {
    if (!editingTransaction) return

    try {
      setError('')
      await updateTransaction(editingTransaction.id, {
        type: updatedData.type,
        montant: updatedData.montant,
        description: updatedData.description,
        sourceDestination: updatedData.sourceDestination
      })

      // Refresh transactions and balances
      getTransactions(client.id)
        .then(allTransactions => {
          let filtered = allTransactions
          if (filter === 'all') {
            filtered = allTransactions
          } else if (filter === 'commission') {
            filtered = allTransactions.filter(t => t.sourceDestination === 'COMMISSION_SYSTEM')
          } else {
            filtered = allTransactions.filter(t => t.type === filter)
          }
          setTransactions(sortTransactions(filtered, sort))
        })
        .catch(err => {
          console.error('Failed to refresh transactions after edit:', err)
        })

      calculateClientBalances(client.id)
        .then(b => {
          setSoldeBrut(b.soldeBrut)
          setSoldeNet(b.soldeNet)
        })
        .catch(err => {
          console.error('Failed to recalculate balances after edit:', err)
        })

      setEditingTransaction(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors de la modification'
      setError(message)
      console.error('Failed to save edited transaction:', err)
    }
  }

  const handleDeleteTransaction = async (transactionId: string) => {
    try {
      setError('')
      await deleteTransaction(transactionId)

      // Refresh transactions and balances
      getTransactions(client.id)
        .then(allTransactions => {
          let filtered = allTransactions
          if (filter === 'all') {
            filtered = allTransactions
          } else if (filter === 'commission') {
            filtered = allTransactions.filter(t => t.sourceDestination === 'COMMISSION_SYSTEM')
          } else {
            filtered = allTransactions.filter(t => t.type === filter)
          }
          setTransactions(sortTransactions(filtered, sort))
        })
        .catch(err => {
          console.error('Failed to refresh transactions after delete:', err)
        })

      calculateClientBalances(client.id)
        .then(b => {
          setSoldeBrut(b.soldeBrut)
          setSoldeNet(b.soldeNet)
        })
        .catch(err => {
          console.error('Failed to recalculate balances after delete:', err)
        })

      setDeletingTransactionId(null)
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Erreur lors de la suppression'
      setError(message)
      console.error('Failed to delete transaction:', err)
      setDeletingTransactionId(null)
    }
  }

  const formatAmount = (amount: number, type: 'depot' | 'retrait') => {
    const formatted = amount.toLocaleString('fr-FR')
    return type === 'depot' ? `+${formatted} FCFA` : `-${formatted} FCFA`
  }

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    })
  }

  const filters: { id: FilterType; label: string }[] = [
    { id: 'all', label: 'Tout' },
    { id: 'depot', label: 'Dépôts' },
    { id: 'retrait', label: 'Retraits' },
    { id: 'commission', label: 'Commissions' },
  ]

  return (
    <>
      <div className="header">
        <button className="back-btn" onClick={onBack}>←</button>
        <div>
          <h1>{client.nom}</h1>
          <p className="solde-header-line">
            Brut : <strong style={{ color: soldeBrut >= 0 ? '#28a745' : '#dc3545' }}>
              {soldeBrut.toLocaleString('fr-FR')} FCFA
            </strong>
            {soldeNet !== soldeBrut && (
              <> &nbsp;·&nbsp; Net : <strong style={{ color: '#6c757d' }}>
                {soldeNet.toLocaleString('fr-FR')} FCFA
              </strong></>
            )}
          </p>
        </div>
      </div>

      <div className="content">
        {error && (
          <div style={{
            padding: '0.75rem',
            marginBottom: '1rem',
            backgroundColor: '#fee2e2',
            color: '#c00',
            borderRadius: '6px',
            border: '1px solid #fca5a5',
            fontSize: '0.9rem'
          }}>
            ⚠️ {error}
          </div>
        )}

        <div className="filter-pills">
          {filters.map(f => (
            <button
              key={f.id}
              className={`pill ${filter === f.id ? 'active' : ''} ${f.id === 'commission' ? 'commission-pill' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', marginBottom: '1.5rem', alignItems: 'center' }}>
          <span style={{ fontSize: '0.85rem', color: '#666', fontWeight: '500' }}>Tri:</span>
          <button
            onClick={() => setSort(sort === 'date-desc' ? 'date-asc' : 'date-desc')}
            className={`pill ${sort.startsWith('date') ? 'active' : ''}`}
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            title={sort === 'date-desc' ? 'Plus récent d\'abord' : 'Plus ancien d\'abord'}
          >
            <ArrowUpDown size={14} />
            Date {sort === 'date-desc' ? '↓' : '↑'}
          </button>
          <button
            onClick={() => setSort(sort === 'montant-desc' ? 'montant-asc' : 'montant-desc')}
            className={`pill ${sort.startsWith('montant') ? 'active' : ''}`}
            style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            title={sort === 'montant-desc' ? 'Plus élevé d\'abord' : 'Plus bas d\'abord'}
          >
            <ArrowUpDown size={14} />
            Montant {sort === 'montant-desc' ? '↓' : '↑'}
          </button>
        </div>

        {transactions.length === 0 ? (
          <div className="empty-state">
            <h3>Aucune transaction</h3>
            <p>
              {filter === 'all'
                ? `Ajoutez la première transaction pour ${client.nom}`
                : 'Aucune transaction dans cette catégorie'}
            </p>
          </div>
        ) : (
          <div>
            <h2 style={{ marginBottom: '1rem', fontSize: '1.1rem' }}>
              Transactions ({transactions.length})
            </h2>
            {transactions.map(transaction => {
              const isCommission = transaction.sourceDestination === 'COMMISSION_SYSTEM'
              const isDeleting = deletingTransactionId === transaction.id
              const isExpanded = expandedTransactionId === transaction.id

              return (
                <div key={transaction.id} className="transaction-item" style={{
                  width: '100%',
                  marginBottom: '1rem',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: isExpanded ? 'flex-start' : 'center',
                  gap: '0.75rem',
                  flexWrap: isExpanded ? 'wrap' : 'nowrap',
                  cursor: 'pointer',
                  paddingBottom: isExpanded ? '0.75rem' : 0,
                  borderBottom: isExpanded ? '1px solid #e5e7eb' : 'none',
                  transition: 'all 0.2s ease'
                }}
                onClick={() => !isDeleting && !editingTransaction && setExpandedTransactionId(isExpanded ? null : transaction.id)}
                >
                  {/* Compact view (always visible) */}
                  <div style={{ width: '100%', flex: 1, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start' }}>
                      <h4 style={{
                        fontSize: '1.1rem',
                        fontWeight: 'bold',
                        margin: 0,
                        color: transaction.type === 'depot' ? '#28a745' : (isCommission ? '#6f42c1' : '#dc3545')
                      }}>
                        {formatAmount(transaction.montant, transaction.type)}
                      </h4>
                      <p style={{ fontSize: '0.8rem', color: '#999', margin: '0.25rem 0 0 0' }}>
                        {formatDate(transaction.createdAt)}
                      </p>
                    </div>

                    {/* Collapse/expand indicator */}
                    <div style={{ fontSize: '1.2rem', color: '#ccc', marginLeft: 'auto', paddingRight: '0.5rem' }}>
                      {isExpanded ? '▼' : '▶'}
                    </div>
                  </div>

                  {/* Expanded details (only show when expanded) */}
                  {isExpanded && (
                    <div style={{ width: '100%', paddingTop: '0.75rem', paddingBottom: 0, borderTop: '1px solid #e5e7eb', marginTop: 0 }}>
                      {!isCommission && (
                        <p style={{ fontSize: '0.8rem', color: '#999', margin: '0.5rem 0 0 0' }}>
                          <strong>Source/Destination:</strong> {transaction.sourceDestination}
                        </p>
                      )}
                      {transaction.description && (
                        <p style={{ fontSize: '0.8rem', color: '#999', fontStyle: 'italic', margin: '0.5rem 0 0 0' }}>
                          <strong>Description:</strong> {transaction.description}
                        </p>
                      )}
                      {isCommission && (
                        <p style={{ fontSize: '0.8rem', color: '#6f42c1', margin: '0.5rem 0 0 0' }}>
                          <span className="badge-commission" style={{ fontSize: '0.75rem' }}>Commission</span>
                        </p>
                      )}
                    </div>
                  )}

                  {/* Action buttons */}
                  {isDeleting ? (
                    <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexShrink: 0 }}>
                      <button
                        onClick={() => handleDeleteTransaction(transaction.id)}
                        style={{
                          padding: '0.4rem 0.75rem',
                          backgroundColor: '#dc3545',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          fontWeight: '500'
                        }}
                      >
                        Confirmer
                      </button>
                      <button
                        onClick={() => setDeletingTransactionId(null)}
                        style={{
                          padding: '0.4rem 0.75rem',
                          backgroundColor: '#6c757d',
                          color: 'white',
                          border: 'none',
                          borderRadius: '4px',
                          fontSize: '0.8rem',
                          cursor: 'pointer'
                        }}
                      >
                        Annuler
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', gap: '0.5rem', flexShrink: 0 }}>
                      <button
                        onClick={(event) => { event.stopPropagation(); handleEditTransaction(transaction) }}
                        title="Modifier"
                        style={{
                          padding: '0.4rem',
                          backgroundColor: '#f3f4f6',
                          color: '#007AFF',
                          border: '1px solid #e5e7eb',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <Edit2 size={16} />
                      </button>
                      <button
                        onClick={(event) => { event.stopPropagation(); setDeletingTransactionId(transaction.id) }}
                        title="Supprimer"
                        style={{
                          padding: '0.4rem',
                          backgroundColor: '#fee2e2',
                          color: '#dc3545',
                          border: '1px solid #fca5a5',
                          borderRadius: '4px',
                          cursor: 'pointer',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center'
                        }}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </div>

      <div style={{ position: 'fixed', bottom: '2rem', left: '50%', transform: 'translateX(-50%)' }}>
        <button
          onClick={() => setShowAddModal(true)}
          style={{
            backgroundColor: '#007AFF',
            color: 'white',
            border: 'none',
            borderRadius: '25px',
            padding: '0.75rem 1.5rem',
            fontSize: '1rem',
            fontWeight: '600',
            boxShadow: '0 4px 12px rgba(0, 122, 255, 0.3)'
          }}
        >
          Nouvelle transaction
        </button>
      </div>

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
    </>
  )
}
