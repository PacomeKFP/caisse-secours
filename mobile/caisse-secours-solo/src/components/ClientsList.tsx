import { useState, useEffect } from 'react'
import { toast } from 'sonner'
import type { ClientWithBalance } from '../types'
import { getClientsWithBalance, saveClient } from '../lib/storage'
import AddClientModal from './AddClientModal'

interface ClientsListProps {
  onSelectClient: (client: ClientWithBalance) => void
  onAddTransaction: (client: ClientWithBalance) => void
}

export default function ClientsList({ onSelectClient, onAddTransaction }: ClientsListProps) {
  const [clients, setClients] = useState<ClientWithBalance[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)

  useEffect(() => {
    getClientsWithBalance()
      .then(setClients)
      .catch(error => {
        console.error('Failed to load clients:', error)
        // toast.error already called in storage layer, so just catch here for logging
      })
  }, [])

  const handleAddClient = async (clientData: { matricule: string; nom: string; telephone: string }) => {
    try {
      await saveClient(clientData)
      const updatedClients = await getClientsWithBalance()
      setClients(updatedClients)
      setShowAddModal(false)
      toast.success('Client ajouté avec succès')
    } catch (error) {
      console.error('Failed to add client:', error)
      // toast.error already called in storage layer, but we add success feedback here
    }
  }

  const filteredClients = clients.filter(client => {
    const searchLower = searchTerm.toLowerCase()
    return client.nom.toLowerCase().includes(searchLower) ||
      client.matricule.toLowerCase().includes(searchLower) ||
      client.telephone.includes(searchTerm)
  })

  return (
    <div className="sync-page">
      <div className="sync-header">
        <h1>Clients</h1>
        <p>Collecte journalière · soldes en temps réel</p>
      </div>

      <div className="clients-container">
        <div className="search-box">
          <input
            type="search"
            placeholder="Nom, matricule, téléphone…"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
            aria-label="Rechercher un client"
          />
        </div>

        {filteredClients.length === 0 ? (
          <div className="empty-state">
            <h3>{searchTerm ? 'Aucun client trouvé' : 'Aucun client'}</h3>
            <p>{searchTerm ? 'Aucun client ne correspond à votre recherche' : 'Appuyez sur + pour créer un client'}</p>
          </div>
        ) : (
          <div>
            <h2 className="clients-header">Clients<span className="count-badge">{filteredClients.length}</span></h2>
            {filteredClients.map(client => (
              <ClientCard
                key={client.id}
                client={client}
                onSelect={() => onSelectClient(client)}
                onAddTransaction={() => onAddTransaction(client)}
              />
            ))}
          </div>
        )}
      </div>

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

// Client Card Component
interface ClientCardProps {
  client: ClientWithBalance
  onSelect: () => void
  onAddTransaction: () => void
}

function ClientCard({ client, onSelect, onAddTransaction }: ClientCardProps) {
  return (
    <div className="card client-card" onClick={onSelect}>
      <div className="client-header">
        <h3 className="client-name">{client.nom}</h3>
      </div>

      <div className="client-info">
        <div className="client-details">
          <p className="client-phone">{client.telephone}</p>
          <p className="client-matricule">{client.matricule}</p>
        </div>

        <div className="solde-container">
          <span className={`solde-net ${client.soldeNet >= 0 ? '' : 'negative'}`}>
            {client.soldeNet.toLocaleString('fr-FR')} FCFA
          </span>
          {client.totalCommissions > 0 && (
            <span className="solde-brut">
              Brut : {client.soldeBrut.toLocaleString('fr-FR')} FCFA
            </span>
          )}
        </div>
      </div>

      <button
        onClick={(e) => {
          e.stopPropagation()
          onAddTransaction()
        }}
        className="btn-transaction"
      >
        Nouvelle transaction
      </button>
    </div>
  )
}
