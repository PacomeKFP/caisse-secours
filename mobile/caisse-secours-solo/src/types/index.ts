export interface Client {
  id: string
  matricule: string
  nom: string
  telephone: string
  archived?: boolean
  archivedAt?: string | null
  createdAt: string
  updatedAt: string
}

export interface Transaction {
  id: string
  clientId: string
  type: 'depot' | 'retrait'
  montant: number
  description?: string
  sourceDestination: string
  commissionCollected?: boolean
  commissionId?: string | null
  createdAt: string
  updatedAt: string
}

// Types pour la navigation
export type TabType = 'dashboard' | 'clients' | 'commissions' | 'settings'

export interface AppSettings {
  archiveDelayMonths: number
}

export interface CommissionConfig extends Record<string, unknown> {
  id: string
  montantMin: number
  montantMax: number | null   // null = illimité (dernière tranche)
  montant: number             // montant fixe de commission
  ordre: number
}

export interface Commission {
  id: string
  clientId: string
  montantTotal: number        // dépôts du mois au moment du calcul
  commission: number          // montant prélevé
  label: string               // ex: "Commission 2025-01"
  type: string                // "mensuelle"
  moisAnnee: string           // "YYYY-MM"
  createdAt: string
  updatedAt: string
}

export interface ClientWithBalance extends Client {
  soldeBrut: number           // dépôts - retraits normaux (sans COMMISSION_SYSTEM)
  soldeNet: number            // dépôts - tous retraits (commissions comprises)
  totalDepots: number
  totalRetraits: number
  totalCommissions: number
  lastActivityAt: string | null
}

export interface CommissionPreview {
  client: Client
  depotsMois: number
  commission: number
  tranche: CommissionConfig
}
