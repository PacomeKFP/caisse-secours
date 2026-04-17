import { useState, useEffect } from 'react'
import ClientsList from './components/ClientsList'
import ClientTransactions from './components/ClientTransactions'
import AddTransactionModal from './components/AddTransactionModal'
import BottomNavigation from './components/BottomNavigation'
import Dashboard from './components/Dashboard'
import CommissionPage from './components/CommissionPage'
import type { Client, TabType } from './types'
import { saveTransaction, initDB, waitForDB } from './lib/storage'
import './App.css'

function App() {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard')
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [showTransactionModal, setShowTransactionModal] = useState(false)
  const [transactionClient, setTransactionClient] = useState<Client | null>(null)
  const [dbReady, setDbReady] = useState(false)

  // Initialize database on app startup
  useEffect(() => {
    const initializeApp = async () => {
      try {
        console.log('[App] Starting database initialization...')
        const startTime = Date.now()

        await initDB()
        console.log('[App] initDB() completed in', Date.now() - startTime, 'ms')

        await waitForDB()
        console.log('[App] Database is ready, elapsed:', Date.now() - startTime, 'ms')

        setDbReady(true)
      } catch (err) {
        console.error('Failed to initialize database:', err)
        console.warn('[App] Proceeding with empty data anyway')
        setDbReady(true) // Still mark as ready to show UI with empty data
      }
    }
    initializeApp()
  }, [])

  const handleAddTransaction = (client: Client) => {
    setTransactionClient(client)
    setShowTransactionModal(true)
  }

  const handleSaveTransaction = (transactionData: {
    type: 'depot' | 'retrait'
    montant: number
    description?: string
    sourceDestination: string
  }) => {
    if (transactionClient) {
      saveTransaction({
        ...transactionData,
        clientId: transactionClient.id
      })
      setShowTransactionModal(false)
      setTransactionClient(null)
    }
  }

  const renderContent = () => {
    if (selectedClient) {
      return (
        <ClientTransactions
          client={selectedClient}
          onBack={() => setSelectedClient(null)}
        />
      )
    }

    switch (activeTab) {
      case 'dashboard':
        return <Dashboard />
      case 'clients':
        return (
          <ClientsList
            onSelectClient={setSelectedClient}
            onAddTransaction={handleAddTransaction}
          />
        )
      case 'commissions':
        return <CommissionPage />
      default:
        return <Dashboard />
    }
  }

  if (!dbReady) {
    return (
      <div className="app" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <div style={{ textAlign: 'center' }}>
          <p style={{ fontSize: '16px', color: '#666' }}>Initialisation de l'application...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="app">
      {renderContent()}

      {showTransactionModal && transactionClient && (
        <AddTransactionModal
          clientName={transactionClient.nom}
          onSave={handleSaveTransaction}
          onClose={() => {
            setShowTransactionModal(false)
            setTransactionClient(null)
          }}
        />
      )}

      {!selectedClient && (
        <BottomNavigation
          activeTab={activeTab}
          onTabChange={setActiveTab}
        />
      )}
    </div>
  )
}

export default App
