import { useState, useEffect } from 'react'
import { Toaster, toast } from 'sonner'
import { ArrowUp } from 'lucide-react'
import { Capacitor } from '@capacitor/core'
import { App as CapApp } from '@capacitor/app'
import ClientsList from './components/ClientsList'
import ClientTransactions from './components/ClientTransactions'
import AddTransactionModal from './components/AddTransactionModal'
import BottomNavigation from './components/BottomNavigation'
import Dashboard from './components/Dashboard'
import CommissionPage from './components/CommissionPage'
import SettingsPage from './components/SettingsPage'
import type { Client, TabType } from './types'
import { saveTransaction, initDB } from './lib/storage'
import { initPersist } from './lib/persist'
import { useScrollState } from './hooks/useScroll'
import { runBackHandlers } from './hooks/useBackHandler'
import './App.css'

export default function App() {
  const [activeTab, setActiveTab] = useState<TabType>('dashboard')
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)
  const [showTransactionModal, setShowTransactionModal] = useState(false)
  const [transactionClient, setTransactionClient] = useState<Client | null>(null)
  const [dbReady, setDbReady] = useState(false)
  const [bootFailed, setBootFailed] = useState(false)
  const [bootLabel, setBootLabel] = useState('Initialisation de l\'application...')
  const [clientsTick, setClientsTick] = useState(0)
  const { y } = useScrollState()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [activeTab, selectedClient])

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return
    const listener = CapApp.addListener('backButton', () => {
      if (runBackHandlers()) return
      if (showTransactionModal) {
        setShowTransactionModal(false)
        setTransactionClient(null)
        return
      }
      if (selectedClient) {
        setSelectedClient(null)
        return
      }
      if (activeTab !== 'dashboard') {
        setActiveTab('dashboard')
        return
      }
      CapApp.minimizeApp()
    })
    return () => {
      listener.then(sub => sub.remove()).catch(() => {})
    }
  }, [showTransactionModal, selectedClient, activeTab])

  useEffect(() => {
    const boot = async () => {
      try {
        await initPersist()
        setBootLabel('Préparation de la base locale...')
        await initDB()
        setDbReady(true)
      } catch (error) {
        console.error('Boot failed:', error)
        setBootFailed(true)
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
      setClientsTick(tick => tick + 1)
    } catch (error) {
      console.error('Failed to save transaction:', error)
      toast.error(error instanceof Error ? error.message : 'Enregistrement impossible')
    }
  }

  if (!dbReady) {
    return (
      <div className="app boot-screen">
        {bootFailed ? (
          <>
            <p>Stockage indisponible. Vérifiez l’espace libre puis réessayez.</p>
            <button type="button" className="btn" onClick={() => window.location.reload()}>Réessayer</button>
          </>
        ) : (
          <p>{bootLabel}</p>
        )}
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
        <ClientsList
          refreshTick={clientsTick}
          onSelectClient={setSelectedClient}
          onAddTransaction={(client) => {
            setTransactionClient(client)
            setShowTransactionModal(true)
          }}
        />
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
