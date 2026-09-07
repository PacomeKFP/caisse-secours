import { ArrowDownLeft, ArrowUpRight, Percent } from 'lucide-react'
import type { Transaction } from '../types'

interface TransactionRowProps {
  transaction: Transaction
  expanded: boolean
  confirming: boolean
  onToggle: () => void
  onEdit: () => void
  onAskDelete: () => void
  onCancelDelete: () => void
  onConfirmDelete: () => void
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

export default function TransactionRow({
  transaction,
  expanded,
  confirming,
  onToggle,
  onEdit,
  onAskDelete,
  onCancelDelete,
  onConfirmDelete,
}: TransactionRowProps) {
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
            <div className="row-actions row-actions-flat">
              <span className="row-sub row-confirm-label">Supprimer ?</span>
              <button type="button" className="text-btn danger" onClick={onConfirmDelete}>Confirmer</button>
              <button type="button" className="text-btn plain" onClick={onCancelDelete}>Annuler</button>
            </div>
          ) : (
            <div className="row-actions row-actions-flat">
              <button type="button" className="text-btn" onClick={onEdit}>Modifier</button>
              <button type="button" className="text-btn danger" onClick={onAskDelete}>Supprimer</button>
            </div>
          )}
        </div>
      )}
    </article>
  )
}
