import { useState, useEffect } from 'react'
import { Archive, ArchiveRestore, Plus, ChevronRight } from 'lucide-react'
import { toast } from 'sonner'
import type { ClientWithBalance } from '../types'
import { archiveClient, getClientsWithBalance, saveClient, unarchiveClient } from '../lib/storage'
import { avatarHue, initials, relativeDate } from '../lib/domain'
import AddClientModal from './AddClientModal'

interface ClientsListProps {
  onSelectClient: (client: ClientWithBalance) => void
  onAddTransaction: (client: ClientWithBalance) => void
}

type Segment = 'active' | 'archived'

export default function ClientsList({ onSelectClient, onAddTransaction }: ClientsListProps) {
  const [clients, setClients] = useState<ClientWithBalance[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [segment, setSegment] = useState<Segment>('active')
  const [showAddModal, setShowAddModal] = useState(false)

  const refresh = () => getClientsWithBalance().then(setClients).catch(error => console.error('Failed to load clients:', error))

  useEffect(() => {
    refresh()
  }, [])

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
          <p>{searchTerm ? 'Aucun client ne correspond à votre recherche' : segment === 'active' ? 'Appuyez sur + pour créer un client' : "Les clients inactifs apparaissent ici"}</p>
        </div>
      ) : (
        visible.map(client => (
          <ClientCard
            key={client.id}
            client={client}
            onSelect={() => onSelectClient(client)}
            onAddTransaction={() => onAddTransaction(client)}
            onArchive={() => handleArchive(client)}
          />
        ))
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

interface ClientCardProps {
  client: ClientWithBalance
  onSelect: () => void
  onAddTransaction: () => void
  onArchive: () => void
}

function ClientCard({ client, onSelect, onAddTransaction, onArchive }: ClientCardProps) {
  const hue = avatarHue(client.nom)
  return (
    <article className={`card client-card${client.archived ? ' is-archived' : ''}`} onClick={onSelect}>
      <div className="client-top">
        <span className="avatar" style={{ background: `hsl(${hue} 45% 92%)`, color: `hsl(${hue} 55% 28%)` }}>
          {initials(client.nom)}
        </span>
        <div className="client-title">
          <h3 className="client-name">{client.nom}</h3>
          <div className="client-tags">
            <span className="client-matricule">{client.matricule}</span>
            {client.archived && <span className="archived-badge">Archivé</span>}
          </div>
        </div>
        <ChevronRight size={18} className="client-chevron" aria-hidden />
      </div>

      <div className="client-meta">
        <span>{client.telephone}</span>
        <span aria-hidden>·</span>
        <span className={client.archived ? '' : 'activity'}>{relativeDate(client.lastActivityAt)}</span>
      </div>

      <div className="client-balance">
        <div>
          <p className="balance-label">Solde net</p>
          <p className={`balance-value${client.soldeNet < 0 ? ' negative' : ''}`}>
            {client.soldeNet.toLocaleString('fr-FR')} FCFA
          </p>
          {client.totalCommissions > 0 && (
            <p className="solde-brut">Brut : {client.soldeBrut.toLocaleString('fr-FR')} FCFA</p>
          )}
        </div>
        <div className="client-actions" onClick={event => event.stopPropagation()}>
          <button
            type="button"
            className="icon-btn"
            onClick={onArchive}
            title={client.archived ? 'Restaurer' : 'Archiver'}
            aria-label={client.archived ? `Restaurer ${client.nom}` : `Archiver ${client.nom}`}
          >
            {client.archived ? <ArchiveRestore size={18} /> : <Archive size={18} />}
          </button>
          {!client.archived && (
            <button type="button" className="btn-transaction inline" onClick={onAddTransaction}>
              <Plus size={16} aria-hidden /> Transaction
            </button>
          )}
        </div>
      </div>
    </article>
  )
}
