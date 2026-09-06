import { useState, useEffect } from 'react'
import { Archive, ArchiveRestore, ChevronRight, Plus } from 'lucide-react'
import { toast } from 'sonner'
import type { ClientWithBalance } from '../types'
import { archiveClient, getClientsWithBalance, saveClient, unarchiveClient } from '../lib/storage'
import { avatarHue, initials, relativeDate } from '../lib/domain'
import { useBackHandler } from '../hooks/useBackHandler'
import AddClientModal from './AddClientModal'

interface ClientsListProps {
  refreshTick: number
  onSelectClient: (client: ClientWithBalance) => void
  onAddTransaction: (client: ClientWithBalance) => void
}

type Segment = 'active' | 'archived'

export default function ClientsList({ refreshTick, onSelectClient, onAddTransaction }: ClientsListProps) {
  const [clients, setClients] = useState<ClientWithBalance[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [segment, setSegment] = useState<Segment>('active')
  const [showAddModal, setShowAddModal] = useState(false)

  useBackHandler(showAddModal, () => setShowAddModal(false))

  const refresh = () => getClientsWithBalance().then(setClients).catch(error => console.error('Failed to load clients:', error))

  useEffect(() => {
    refresh()
  }, [refreshTick])

  const handleAddClient = async (clientData: { matricule: string; nom: string; telephone: string }) => {
    try {
      await saveClient(clientData)
      await refresh()
      setShowAddModal(false)
      toast.success('Client ajouté avec succès')
    } catch (error) {
      console.error('Failed to add client:', error)
      toast.error('Ajout impossible')
    }
  }

  const handleArchive = async (client: ClientWithBalance) => {
    try {
      if (client.archived) await unarchiveClient(client.id)
      else await archiveClient(client.id)
      await refresh()
      toast.success(client.archived ? 'Client restauré' : 'Client archivé')
    } catch {
      toast.error('Opération impossible')
    }
  }

  const search = searchTerm.toLowerCase()
  const matching = clients.filter(client =>
    client.nom.toLowerCase().includes(search) ||
    client.matricule.toLowerCase().includes(search) ||
    client.telephone.includes(searchTerm),
  )
  const actives = matching.filter(client => !client.archived)
  const archived = matching.filter(client => client.archived)
  const visible = segment === 'active' ? actives : archived

  return (
    <div className="sync-page">
      <div className="sync-header">
        <h1>Clients</h1>
        <p>Collecte journalière · soldes en temps réel</p>
      </div>

      <div className="search-box">
        <input
          type="search"
          placeholder="Nom, matricule, téléphone…"
          value={searchTerm}
          onChange={event => setSearchTerm(event.target.value)}
          className="search-input"
          aria-label="Rechercher un client"
        />
      </div>

      <div className="segmented" role="tablist" aria-label="Filtrer les clients">
        <button type="button" role="tab" aria-selected={segment === 'active'} className={segment === 'active' ? 'active' : ''} onClick={() => setSegment('active')}>
          Actifs · {actives.length}
        </button>
        <button type="button" role="tab" aria-selected={segment === 'archived'} className={segment === 'archived' ? 'active' : ''} onClick={() => setSegment('archived')}>
          Archivés · {archived.length}
        </button>
      </div>

      {visible.length === 0 ? (
        <div className="empty-state">
          <h3>{searchTerm ? 'Aucun client trouvé' : segment === 'active' ? 'Aucun client actif' : 'Aucun client archivé'}</h3>
          <p>{searchTerm ? 'Aucun client ne correspond à votre recherche' : segment === 'active' ? 'Appuyez sur + pour créer un client' : "Les clients inactifs apparaîtront ici"}</p>
        </div>
      ) : (
        <div className="group">
          {visible.map(client => (
            <ClientRow
              key={client.id}
              client={client}
              onSelect={() => onSelectClient(client)}
              onAddTransaction={() => onAddTransaction(client)}
              onArchive={() => handleArchive(client)}
            />
          ))}
        </div>
      )}

      <button className="fab" onClick={() => setShowAddModal(true)} aria-label="Ajouter un client">+</button>

      {showAddModal && (
        <AddClientModal
          onSave={handleAddClient}
          onClose={() => setShowAddModal(false)}
        />
      )}
    </div>
  )
}

interface ClientRowProps {
  client: ClientWithBalance
  onSelect: () => void
  onAddTransaction: () => void
  onArchive: () => void
}

function ClientRow({ client, onSelect, onAddTransaction, onArchive }: ClientRowProps) {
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
            {client.soldeNet.toLocaleString('fr-FR')} <small>FCFA</small>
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
