import { Archive, ArchiveRestore, ChevronRight, Plus } from 'lucide-react'
import type { ClientWithBalance } from '../types'
import { avatarHue, initials, relativeDate } from '../lib/domain'
import { formatMoney } from '../lib/format'

interface ClientRowProps {
  client: ClientWithBalance
  onSelect: () => void
  onAddTransaction: () => void
  onArchive: () => void
}

export default function ClientRow({ client, onSelect, onAddTransaction, onArchive }: ClientRowProps) {
  const hue = avatarHue(client.nom)
  return (
    <article className={`group-row${client.archived ? ' dimmed' : ''}`} onClick={onSelect}>
      <div className="row-main">
        <span className="avatar" style={{ background: `hsl(${hue} 45% 92%)`, color: `hsl(${hue} 55% 28%)` }} aria-hidden>
          {initials(client.nom)}
        </span>
        <div className="row-text">
          <p className="row-title">{client.nom}</p>
          <p className="row-sub">
            <span className="mono">{client.matricule}</span> · {client.telephone} · {relativeDate(client.lastActivityAt)}
          </p>
        </div>
        <div className="row-trailing">
          <span className={`row-amount${client.soldeNet < 0 ? ' down' : ' up'}`}>
            {formatMoney(client.soldeNet)}
          </span>
          <ChevronRight size={18} className="row-chevron" aria-hidden />
        </div>
      </div>
      <div className="row-actions" onClick={event => event.stopPropagation()}>
        {!client.archived && (
          <button type="button" className="text-btn" onClick={onAddTransaction}>
            <Plus size={16} aria-hidden /> Opération
          </button>
        )}
        <button
          type="button"
          className="text-btn plain"
          onClick={onArchive}
          aria-label={client.archived ? `Restaurer ${client.nom}` : `Archiver ${client.nom}`}
        >
          {client.archived ? <ArchiveRestore size={17} aria-hidden /> : <Archive size={17} aria-hidden />}
          {client.archived ? 'Restaurer' : 'Archiver'}
        </button>
      </div>
    </article>
  )
}
