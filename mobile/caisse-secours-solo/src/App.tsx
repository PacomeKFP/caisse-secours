import { useState, useEffect } from 'react'
import { Toaster } from 'sonner'
import { ArrowUp } from 'lucide-react'
import ClientsList from './components/ClientsList'
import ClientTransactions from './components/ClientTransactions'
import AddTransactionModal from './components/AddTransactionModal'
import BottomNavigation from './components/BottomNavigation'
import Dashboard from './components/Dashboard'
import CommissionPage from './components/CommissionPage'
import SettingsPage from './components/SettingsPage'
import type { Client, TabType } from './types'
import { getClients, getTransactions, importSeedClients, importSeedTransactions, saveTransaction, initDB } from './lib/storage'
import { initPersist } from './lib/persist'
import { useScrollState } from './hooks/useScroll'
import './App.css'

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard')
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [showTransactionModal, setShowTransactionModal] = useState(false)
  const [transactionClient, setTransactionClient] = useState<Client | null>(null)
  const [dbReady, setDbReady] = useState(false)
  const [bootLabel, setBootLabel] = useState('Initialisation de l\'application...')
  const { y } = useScrollState()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [activeTab, selectedClient])

  useEffect(() => {
    const boot = async () => {
      try {
        await initPersist()
        setBootLabel('Préparation de la base locale...')
        await initDB()
        const [clients, transactions] = await Promise.all([getClients(), getTransactions()])
        if (clients.length === 0 && transactions.length === 0) {
          setBootLabel('Chargement des données de référence...')
          try {
            await importSeedClients()
            await importSeedTransactions()
          } catch (seedError) {
            console.error('Seed failed:', seedError)
          }
        }
      } catch (error) {
        console.error('Boot failed:', error)
      } finally {
        setDbReady(true)
      }
    }
    boot()
  }, [])

  const handleSaveTransaction = async (transactionData: {
    type: 'depot' | 'retrait'
    montant: number
    description?: string
    sourceDestination: string
  }) => {
    if (!transactionClient) return
    try {
      await saveTransaction({ ...transactionData, clientId: transactionClient.id })
      setShowTransactionModal(false)
      setTransactionClient(null)
    } catch (error) {
      console.error('Failed to save transaction:', error)
    }
  }

  if (!dbReady) {
    return (
      <div className="app" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh' }}>
        <p style={{ fontSize: '16px', color: '#666' }}>{bootLabel}</p>
      </div>
    )
  }

  return (
    <div className="app">
      <Toaster position="top-center" richColors closeButton theme="light" />
      {selectedClient ? (
        <ClientTransactions client={selectedClient} onBack={() => setSelectedClient(null)} />
      ) : activeTab === 'dashboard' ? (
        <Dashboard />
      ) : activeTab === 'clients' ? (
        <ClientsList onSelectClient={setSelectedClient} onAddTransaction={(client) => {
          setTransactionClient(client)
          setShowTransactionModal(true)
        }} />
      ) : activeTab === 'commissions' ? (
        <CommissionPage />
      ) : (
        <SettingsPage />
      )}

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

      {!selectedClient && <BottomNavigation activeTab={activeTab} onTabChange={setActiveTab} />}

      <button
        type="button"
        className={`to-top${y > 600 ? ' visible' : ''}`}
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        aria-label="Retour en haut"
        tabIndex={y > 600 ? 0 : -1}
      >
        <ArrowUp size={20} aria-hidden />
      </button>
    </div>
  )
}
