import { useState, useEffect, useCallback } from 'react'
import { ArrowDownLeft, ArrowLeft, ArrowUpDown, ArrowUpRight, Percent } from 'lucide-react'
import { toast } from 'sonner'
import type { Client, Transaction } from '../types'
import { getTransactions, saveTransaction, calculateClientBalances, updateTransaction, deleteTransaction } from '../lib/storage'
import { useScrollState } from '../hooks/useScroll'
import { useBackHandler } from '../hooks/useBackHandler'
import AddTransactionModal from './AddTransactionModal'

interface ClientTransactionsProps {
  client: Client
  onBack: () => void
}

type FilterType = 'all' | 'depot' | 'retrait' | 'commission'
type SortType = 'date-desc' | 'date-asc' | 'montant-desc' | 'montant-asc'

type TransactionInput = {
  type: 'depot' | 'retrait'
  montant: number
  description?: string
  sourceDestination: string
}

function applyFilter(all: Transaction[], filter: FilterType): Transaction[] {
  if (filter === 'all') return all
  if (filter === 'commission') return all.filter(transaction => transaction.sourceDestination === 'COMMISSION_SYSTEM')
  if (filter === 'depot') return all.filter(transaction => transaction.type === 'depot')
  return all.filter(transaction => transaction.type === 'retrait' && transaction.sourceDestination !== 'COMMISSION_SYSTEM')
}

function applySort(list: Transaction[], sort: SortType): Transaction[] {
  const sorted = [...list]
  if (sort === 'date-asc') return sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  if (sort === 'montant-desc') return sorted.sort((a, b) => b.montant - a.montant)
  if (sort === 'montant-asc') return sorted.sort((a, b) => a.montant - b.montant)
  return sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

function formatSigned(amount: number, type: 'depot' | 'retrait'): string {
  const formatted = amount.toLocaleString('fr-FR')
  return type === 'depot' ? `+${formatted}` : `−${formatted}`
}

function formatDateTime(iso: string): string {
  return new Date(iso).toLocaleDateString('fr-FR', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

const filters: Array<{ id: FilterType; label: string }> = [
  { id: 'all', label: 'Tout' },
  { id: 'depot', label: 'Dépôts' },
  { id: 'retrait', label: 'Retraits' },
  { id: 'commission', label: 'Commissions' },
]

export default function ClientTransactions({ client, onBack }: ClientTransactionsProps) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [filter, setFilter] = useState<FilterType>('all')
  const [sort, setSort] = useState<SortType>('date-desc')
  const [showAddModal, setShowAddModal] = useState(false)
  const [soldeBrut, setSoldeBrut] = useState(0)
  const [soldeNet, setSoldeNet] = useState(0)
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)
  const [deletingTransactionId, setDeletingTransactionId] = useState<string | null>(null)
  const [expandedTransactionId, setExpandedTransactionId] = useState<string | null>(null)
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

  const reload = useCallback(async () => {
    const [all, balances] = await Promise.all([
      getTransactions(client.id),
      calculateClientBalances(client.id),
    ])
    setTransactions(applySort(applyFilter(all, filter), sort))
    setSoldeBrut(balances.soldeBrut)
    setSoldeNet(balances.soldeNet)
  }, [client.id, filter, sort])

  useEffect(() => {
    reload().catch(error => console.error('Failed to load transactions:', error))
  }, [reload])

  const handleAddTransaction = async (input: TransactionInput) => {
    try {
      await saveTransaction({ ...input, clientId: client.id })
      setShowAddModal(false)
      await reload()
      toast.success('Transaction enregistrée')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Erreur lors de l'ajout")
    }
  }

  const handleSaveEditedTransaction = async (input: TransactionInput) => {
    if (!editingTransaction) return
    try {
      await updateTransaction(editingTransaction.id, input)
      setEditingTransaction(null)
      await reload()
      toast.success('Transaction modifiée')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Modification impossible')
    }
  }

  const handleDeleteTransaction = async (transactionId: string) => {
    try {
      await deleteTransaction(transactionId)
      setDeletingTransactionId(null)
      await reload()
      toast.success('Transaction supprimée')
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Suppression impossible')
      setDeletingTransactionId(null)
    }
  }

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

interface RowProps {
  transaction: Transaction
  expanded: boolean
  confirming: boolean
  onToggle: () => void
  onEdit: () => void
  onAskDelete: () => void
  onCancelDelete: () => void
  onConfirmDelete: () => void
}

function TransactionRow({ transaction, expanded, confirming, onToggle, onEdit, onAskDelete, onCancelDelete, onConfirmDelete }: RowProps) {
  const isCommission = transaction.sourceDestination === 'COMMISSION_SYSTEM'
  const locked = Boolean(transaction.commissionId)
  const kind = isCommission ? 'commission' : transaction.type
  const Icon = isCommission ? Percent : transaction.type === 'depot' ? ArrowDownLeft : ArrowUpRight
  return (
    <article className="group-row" onClick={confirming ? undefined : onToggle}>
      <div className="row-main">
        <span className={`soft-check ${kind}`} aria-hidden>
          <Icon size={19} />
        </span>
        <div className="row-text">
          <p className={`row-amount ${kind}`}>{formatSigned(transaction.montant, transaction.type)} <small>FCFA</small></p>
          <p className="row-sub">
            {formatDateTime(transaction.createdAt)}
            {!isCommission && <> · {transaction.sourceDestination}</>}
            {isCommission && <> · Commission</>}
            {locked && !isCommission && <> · Verrouillée</>}
          </p>
        </div>
      </div>
      {expanded && (
        <div className="row-details" onClick={event => event.stopPropagation()}>
          {transaction.description && <p className="tx-desc">{transaction.description}</p>}
          {locked ? (
            <p className="row-sub">Mois collecté — lecture seule.</p>
          ) : confirming ? (
            <div className="row-actions" style={{ borderTop: 'none', marginTop: '0.5rem', paddingTop: 0 }}>
              <span className="row-sub" style={{ alignSelf: 'center' }}>Supprimer ?</span>
              <button type="button" className="text-btn danger" onClick={onConfirmDelete}>Confirmer</button>
              <button type="button" className="text-btn plain" onClick={onCancelDelete}>Annuler</button>
            </div>
          ) : (
            <div className="row-actions" style={{ borderTop: 'none', marginTop: '0.5rem', paddingTop: 0 }}>
              <button type="button" className="text-btn" onClick={onEdit}>Modifier</button>
              <button type="button" className="text-btn danger" onClick={onAskDelete}>Supprimer</button>
            </div>
          )}
        </div>
      )}
    </article>
  )
}
