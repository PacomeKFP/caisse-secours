import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import type { ClientWithBalance } from '../types'
import { archiveClient, getClientsWithBalance, saveClient, unarchiveClient } from '../lib/storage'
import { useBackHandler } from '../hooks/useBackHandler'
import AddClientModal from './AddClientModal'
import ClientRow from './ClientRow'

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

  const refresh = () => getClientsWithBalance()
    .then(setClients)
    .catch(error => {
      console.error('Failed to load clients:', error)
      toast.error('Chargement des clients impossible')
    })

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
