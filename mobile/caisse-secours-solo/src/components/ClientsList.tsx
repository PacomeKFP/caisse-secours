import { useState, useEffect } from 'react'
import type { Client } from '../types'
import { getClientsWithBalance, saveClient } from '../lib/storage'
import AddClientModal from './AddClientModal'

interface ClientsListProps {
  onSelectClient: (client: Client) => void
  onAddTransaction: (client: Client) => void
}

export default function ClientsList({ onSelectClient, onAddTransaction }: ClientsListProps) {
  const [clients, setClients] = useState<(Client & { solde: number })[]>([])
  const [searchTerm, setSearchTerm] = useState('')
  const [showAddModal, setShowAddModal] = useState(false)

  useEffect(() => {
    getClientsWithBalance().then(setClients)
  }, [])

  const handleAddClient = async (clientData: { matricule: string; nom: string; telephone: string }) => {
    await saveClient(clientData)
    const updatedClients = await getClientsWithBalance()
    setClients(updatedClients)
    setShowAddModal(false)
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
        <h1>Collecte Journalière</h1>
        <p>Gérer la collecte journalière</p>
      </div>

      <div className="clients-container">
        <div className="search-box">
          <input
            type="text"
            placeholder="Rechercher..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        {filteredClients.length === 0 ? (
          <div className="empty-state">
            <h3>{searchTerm ? 'Aucun client trouvé' : 'Aucun client'}</h3>
            <p>{searchTerm ? 'Aucun client ne correspond à votre recherche' : 'Importez des clients pour commencer'}</p>
          </div>
        ) : (
          <div>
            <h2 className="clients-header">Clients ({filteredClients.length})</h2>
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

      {showAddModal && (
        <AddClientModal
          onSave={handleAddClient}
          onClose={() => setShowAddModal(false)}
        />
      )}
    </div>
  )
}

// Client Card Component - Responsive layout
interface ClientCardProps {
  client: Client & { solde: number }
  onSelect: () => void
  onAddTransaction: () => void
}

function ClientCard({ client, onSelect, onAddTransaction }: ClientCardProps) {
  const isPositive = client.solde >= 0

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

        <div className={`balance-badge ${isPositive ? 'positive' : 'negative'}`}>
          {client.solde.toLocaleString('fr-FR')} FCFA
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