import { useState, useEffect } from 'react'
import type { Client, Transaction } from '../types'
import { getTransactions, saveTransaction, calculateClientBalances } from '../lib/storage'
import AddTransactionModal from './AddTransactionModal'

interface ClientTransactionsProps {
  client: Client
  onBack: () => void
}

type FilterType = 'all' | 'depot' | 'retrait' | 'commission'

export default function ClientTransactions({ client, onBack }: ClientTransactionsProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [filter, setFilter] = useState<FilterType>('all')
  const [showAddModal, setShowAddModal] = useState(false)
  const [soldeBrut, setSoldeBrut] = useState(0)
  const [soldeNet, setSoldeNet] = useState(0)

  useEffect(() => {
    calculateClientBalances(client.id).then(b => {
      setSoldeBrut(b.soldeBrut)
      setSoldeNet(b.soldeNet)
    })
  }, [client.id])

  useEffect(() => {
    getTransactions(client.id).then(allTransactions => {
      if (filter === 'all') {
        setTransactions(allTransactions)
      } else if (filter === 'commission') {
        setTransactions(allTransactions.filter(t => t.sourceDestination === 'COMMISSION_SYSTEM'))
      } else {
        setTransactions(allTransactions.filter(t => t.type === filter))
      }
    })
  }, [client.id, filter])

  const handleAddTransaction = async (transactionData: {
    type: 'depot' | 'retrait'
    montant: number
    description?: string
    sourceDestination: string
  }) => {
    const newTransaction = await saveTransaction({
      ...transactionData,
      clientId: client.id
    })
    // Refresh transactions with proper filtering
    getTransactions(client.id).then(allTransactions => {
      if (filter === 'all') {
        setTransactions(allTransactions)
      } else if (filter === 'commission') {
        setTransactions(allTransactions.filter(t => t.sourceDestination === 'COMMISSION_SYSTEM'))
      } else {
        setTransactions(allTransactions.filter(t => t.type === filter))
      }
    })
    // Recalculate balances
    calculateClientBalances(client.id).then(b => {
      setSoldeBrut(b.soldeBrut)
      setSoldeNet(b.soldeNet)
    })
    setShowAddModal(false)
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
              return (
                <div key={transaction.id} className="transaction-item" style={{ width: '100%', marginBottom: '1rem' }}>
                  <div style={{ width: '100%' }}>
                    <h4 style={{
                      fontSize: '1.1rem',
                      fontWeight: 'bold',
                      margin: '0 0 0.25rem 0',
                      color: transaction.type === 'depot' ? '#28a745' : (isCommission ? '#6f42c1' : '#dc3545')
                    }}>
                      {formatAmount(transaction.montant, transaction.type)}
                      {isCommission && <span className="badge-commission">Commission</span>}
                    </h4>
                    <p style={{ fontSize: '0.9rem', color: '#666', margin: '0 0 0.5rem 0' }}>
                      {formatDate(transaction.createdAt)}
                    </p>
                    {!isCommission && (
                      <p style={{ fontSize: '0.8rem', color: '#999', margin: 0 }}>
                        {transaction.sourceDestination}
                      </p>
                    )}
                    {transaction.description && (
                      <p style={{ fontSize: '0.8rem', color: '#999', fontStyle: 'italic', margin: '0.25rem 0 0 0' }}>
                        {transaction.description}
                      </p>
                    )}
                  </div>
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
    </>
  )
}
