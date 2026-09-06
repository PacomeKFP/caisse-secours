import { Home, Users, Percent, Settings } from 'lucide-react'
import type { TabType } from '../types'
import { useScrollState } from '../hooks/useScroll'

interface BottomNavigationProps {
  activeTab: TabType
  onTabChange: (tab: TabType) => void
}

export default function BottomNavigation({ activeTab, onTabChange }: BottomNavigationProps) {
  const { descending } = useScrollState()
  const tabs = [
    { id: 'dashboard' as TabType, label: 'Accueil', icon: Home },
    { id: 'clients' as TabType, label: 'Clients', icon: Users },
    { id: 'commissions' as TabType, label: 'Commis.', icon: Percent },
    { id: 'settings' as TabType, label: 'Réglages', icon: Settings },
  ]

  return (
    <nav className={`bottom-nav${descending ? ' hidden' : ''}`}>
      {tabs.map(tab => {
        const Icon = tab.icon
        const isActive = activeTab === tab.id

        return (
          <button
            key={tab.id}
            className={`nav-item ${isActive ? 'active' : ''}`}
            onClick={() => onTabChange(tab.id)}
          >
            <Icon size={24} />
            <span className="nav-label">{tab.label}</span>
          </button>
        )
      })}
    </nav>
  )
}
