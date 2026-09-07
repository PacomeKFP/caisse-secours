import { useState, useEffect, useCallback } from 'react'
import { toast } from 'sonner'
import type { Transaction } from '../types'
import { getTransactions, saveTransaction, calculateClientBalances, updateTransaction, deleteTransaction } from '../lib/storage'

export type TransactionFilter = 'all' | 'depot' | 'retrait' | 'commission'
export type TransactionSort = 'date-desc' | 'date-asc' | 'montant-desc' | 'montant-asc'

export interface TransactionInput {
  type: 'depot' | 'retrait'
  montant: number
  description?: string
  sourceDestination: string
}

function applyFilter(all: Transaction[], filter: TransactionFilter): Transaction[] {
  if (filter === 'all') return all
  if (filter === 'commission') return all.filter((t) => t.sourceDestination === 'COMMISSION_SYSTEM')
  if (filter === 'depot') return all.filter((t) => t.type === 'depot')
  return all.filter((t) => t.type === 'retrait' && t.sourceDestination !== 'COMMISSION_SYSTEM')
}

function applySort(list: Transaction[], sort: TransactionSort): Transaction[] {
  const sorted = [...list]
  if (sort === 'date-asc') return sorted.sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  if (sort === 'montant-desc') return sorted.sort((a, b) => b.montant - a.montant)
  if (sort === 'montant-asc') return sorted.sort((a, b) => a.montant - b.montant)
  return sorted.sort((a, b) => b.createdAt.localeCompare(a.createdAt))
}

export function useClientTransactions(clientId: string) {
  const [transactions, setTransactions] = useState<Transaction[]>([])
  const [filter, setFilter] = useState<TransactionFilter>('all')
  const [sort, setSort] = useState<TransactionSort>('date-desc')
  const [showAddModal, setShowAddModal] = useState(false)
  const [soldeBrut, setSoldeBrut] = useState(0)
  const [soldeNet, setSoldeNet] = useState(0)
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null)
  const [deletingTransactionId, setDeletingTransactionId] = useState<string | null>(null)
  const [expandedTransactionId, setExpandedTransactionId] = useState<string | null>(null)

  const reload = useCallback(async () => {
    const [all, balances] = await Promise.all([
      getTransactions(clientId),
      calculateClientBalances(clientId),
    ])
    setTransactions(applySort(applyFilter(all, filter), sort))
    setSoldeBrut(balances.soldeBrut)
    setSoldeNet(balances.soldeNet)
  }, [clientId, filter, sort])

  useEffect(() => {
    reload().catch((error) => console.error('Failed to load transactions:', error))
  }, [reload])

  const handleAddTransaction = async (input: TransactionInput) => {
    try {
      await saveTransaction({ ...input, clientId })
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

  return {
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
  }
}
