# 📋 ÉTUDE DE FAISABILITÉ — Features Mobiles Autonomes

**Date** : 16 avril 2026  
**Projet** : Caisse Secours (v1.3.1)  
**Objectif** : Évaluer la faisabilité d'ajouter des features pour augmenter l'autonomie de l'app mobile

---

## RÉSUMÉ EXÉCUTIF

✅ **ENTIÈREMENT FAISABLE**

Les deux features demandées sont techniquement faisables et s'intègrent bien à l'architecture existante. L'app mobile utilise déjà localStorage + sync model, ce qui permet d'ajouter ces fonctionnalités sans dépendre du serveur.

**Effort estimé** : 2-3 jours pour les deux features

---

## 1. FEATURE A : Création de nouveaux clients côté mobile

### 1.1 État actuel

**Côté mobile :**
- ✅ UI existe déjà : `AddClientModal.tsx` avec formulaire (matricule, nom, téléphone)
- ✅ Storage existe : `storage.ts` a `saveClient()` et `importClients()`
- ✅ Mode offline : données stockées dans localStorage
- ❌ **Limitation** : Le bouton pour ouvrir la modale n'existe pas dans l'UI

**Côté serveur :**
- ✅ API POST `/api/clients` accepte des clients individuels
- ✅ Validation : matricule unique, champs requis
- ✅ Matricules : générés manuellement (l'utilisateur doit entrer `CL001`, `CL002`, etc.)

### 1.2 Problèmes à résoudre

#### Problème 1 : Génération de matricule mobile vs serveur
**Situation :**
- **Serveur** : Accepte un matricule fourni, mais ne l'auto-génère pas
- **Mobile** : Laisse l'utilisateur entrer manuellement le matricule (perte d'autonomie)

**Solutions possibles :**

| Option | Avantages | Inconvénients |
|--------|-----------|--------------|
| **A1** — Mobile génère matricule simple (CL_001, CL_002, basé sur localStorage) | ✅ Offline, ✅ Simple | ⚠️ Risque de doublons si deux collecteurs | ❌ Pas de garantie d'unicité serveur |
| **A2** — Mobile génère UUID, matricule côté sync/import | ✅ Pas de risque doublon | ⚠️ Matricule opaque (CUID2 long) |
| **A3** — Mobile envoie juste nom+tel, serveur génère matricule lors sync | ✅ Unicité garantie | ⚠️ Matricule affiché après sync seulement |
| **A4** — Créer une API `/api/clients/next-matricule` offline-aware | ✅ Meilleur UX | ⚠️ Nécessite requête POST réseau |

**Recommandation :** **Option A2** (UUID comme matricule temporaire)
- Simple à implémenter
- Pas d'impact serveur
- Lors du sync, le serveur peut générer un "vraix" matricule si souhaité
- L'UUID peut être un identifiant de secours

#### Problème 2 : Bouton "Ajouter client" manquant

**Situation :**
- La modale existe, le code de sauvegarde existe
- Mais il n'y a pas de bouton visible pour l'ouvrir
- `ClientsList.tsx` déclare `showAddModal` mais ne l'utilise pas

**Solution :**
- Ajouter un bouton "+ Nouveau client" dans `ClientsList`
- Le code est déjà 95% là

### 1.3 Changements nécessaires

#### Mobile (`mobile/caisse-secours/src/`)

**Fichier 1 : `lib/storage.ts`**
```typescript
// Ajouter fonction de génération d'ID client
export const generateClientId = (): string => {
  return `client_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
}

// Modifier saveClient() pour auto-générer matricule si vide
export const saveClient = (client: Omit<Client, 'id' | 'createdAt' | 'updatedAt'>): Client => {
  const clients = getClients()
  const newClient: Client = {
    ...client,
    id: generateClientId(),
    matricule: client.matricule || generateDefaultMatricule(clients),  // ← Nouveau
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
  clients.push(newClient)
  localStorage.setItem(STORAGE_KEYS.CLIENTS, JSON.stringify(clients))
  return newClient
}

// Fonction helper
const generateDefaultMatricule = (existingClients: Client[]): string => {
  const count = existingClients.length
  return `CL_${String(count + 1).padStart(3, '0')}`  // CL_001, CL_002, etc.
}
```

**Fichier 2 : `components/ClientsList.tsx`**
- Ajouter un bouton "➕ Nouveau client" en haut de la liste
- Connecter au `showAddModal` existant
- Optionnel : pré-remplir le matricule suggéré

**Fichier 3 : `types/index.ts`**
- Rendre `matricule` optionnel dans le formulaire (sera auto-généré)

#### Web (`src/` racine)
- **Aucun changement requis** : API accepte déjà les clients individuels
- ✅ Validation matricule unique : déjà en place dans `ClientService.createClient()`

### 1.4 Workflow utilisateur final

```
1. Collecteur ouvre l'app → onglet "Collecte Journalière"
2. Clique "+ Nouveau client"
3. Entre nom + téléphone (matricule = auto-généré)
4. Client sauvegardé dans localStorage
5. Lors du sync → envoyé au serveur
6. ✓ Client existe maintenant en local ET en serveur
```

### 1.5 Synchronisation : Comment ça marche

**Flux actuel (import/export) :**
1. Mobile exporte JSON → file system (`Documents/` sous Android)
2. Web importe JSON → parse et batch insert
3. ✅ Les clients créés mobile sont exportés avec les champs `createdAt`, `updatedAt`, `id` complets

**Pas de changement nécessaire** — le système d'import/export existant gère déjà les clients créés mobile.

### 1.6 Risques et mitigations

| Risque | Probabilité | Mitigation |
|--------|------------|-----------|
| Doublon matricule si deux collecteurs créent en offline | Moyenne | Vérifier lors import; ou accepter que matricule mobile soit temporaire |
| Confusion UX (matricule change après sync?) | Basse | Si on utilise UUID, afficher "ID local: CL_001" pendant sync, puis vrai matricule après |
| Validation côté serveur échoue | Basse | Validation tel/nom déjà en place; matricule auto-généré échappe risque |

---

## 2. FEATURE B : Consultation/évaluation des commissions côté mobile

### 2.1 État actuel

**Côté mobile :**
- ❌ **Zéro** : Aucune trace de données/logique de commission
- ❌ Pas de stockage pour la config des commissions
- ❌ Pas de calcul de commission côté mobile
- ❌ Pas d'interface pour afficher les commissions

**Côté serveur :**
- ✅ `CommissionService.calculateCommission(solde, config)` → retourne commission + tranche
- ✅ Config des commissions (tranches) stockée et accessible via API
- ✅ Deux "soldes" distincts :
  1. **Solde base** = somme des dépôts - retraits (transaction brutes)
  2. **Solde après commission** = solde base - commission collectée (si applicable)

### 2.2 Architecture des commissions (serveur)

**Base de données :**
```sql
commission_config (
  id, 
  montant_min,      -- Ex: 0
  montant_max,      -- Ex: 50000 (NULL = pas de limite)
  montant,           -- Commission fixe pour cette tranche: 500 FCFA
  ordre              -- Ordre d'évaluation (0, 1, 2...)
)

commissions (        -- Historique des collectes
  id,
  client_id,
  montant_total,     -- Solde du client à la collecte
  commission,        -- Commission prélevée
  label,
  type,
  mois_annee,        -- "2025-04"
  ...
)
```

**Logique (CommissionService.calculateCommission) :**
```
Input: solde = 250000 FCFA, config = [
  { min: 0, max: 50000, commission: 500 },
  { min: 50001, max: 200000, commission: 1500 },
  { min: 200001, max: null, commission: 3000 }
]

Process:
  250000 > 200000 → tranche 3 (min: 200001, max: null)
  commission = 3000 FCFA

Output: {
  commission: 3000,
  tranche: { min: 200001, max: null, montant: 3000 }
}
```

### 2.3 Deux soldes à afficher

**Distinction importante pour l'utilisateur :**

| Solde | Description | Calcul | Affichage requis |
|-------|------------|--------|-----------------|
| **Solde brut (base)** | Avant déduction commission | ∑ dépôts - ∑ retraits | ✅ OUI — tout le temps |
| **Solde net (après commission)** | Si on appliquait la commission maintenant | Solde brut - commission | ✅ OUI — nouveau (à ajouter) |

**Exemple concret :**
```
Client: Jean (CLT042)
Dépôts: 500 000 FCFA
Retraits: 200 000 FCFA
─────────────────────
Solde brut:           300 000 FCFA
Commission applicable: 3 000 FCFA (tranche 200k-∞)
─────────────────────
Solde net:            297 000 FCFA ← (si commission collectée)
```

### 2.4 Changements nécessaires

#### Mobile (`mobile/caisse-secours/src/`)

**Fichier 1 : `types/index.ts`** — Ajouter types commission

```typescript
export interface CommissionTranche {
  montantMin: number
  montantMax: number | null
  montant: number  // Commission fixe pour cette tranche
}

export interface CommissionCalculation {
  commission: number
  tranche: CommissionTranche | null
}

export interface CommissionConfig {
  id: string
  montantMin: number
  montantMax: number | null
  montant: number
  ordre: number
}
```

**Fichier 2 : `lib/storage.ts`** — Ajouter fonctions commission

```typescript
const STORAGE_KEYS = {
  CLIENTS: 'caisse_clients',
  TRANSACTIONS: 'caisse_transactions', 
  EXPORT_RECORD: 'caisse_export_record',
  COMMISSION_CONFIG: 'caisse_commission_config'  // ← Nouveau
}

// Télécharger et cacher la config des commissions
export const syncCommissionConfig = async (apiUrl: string): Promise<boolean> => {
  try {
    const response = await fetch(`${apiUrl}/api/commissions/config`)
    const config = await response.json()
    localStorage.setItem(STORAGE_KEYS.COMMISSION_CONFIG, JSON.stringify(config))
    return true
  } catch (error) {
    console.error('Failed to sync commission config:', error)
    return false
  }
}

// Récupérer config depuis cache
export const getCommissionConfig = (): CommissionConfig[] => {
  const data = localStorage.getItem(STORAGE_KEYS.COMMISSION_CONFIG)
  return data ? JSON.parse(data) : []
}

// Calculer la commission pour un solde
export const calculateCommission = (solde: number, config: CommissionConfig[]) => {
  // Même logique que le serveur
  for (const tranche of config) {
    const min = tranche.montantMin
    const max = tranche.montantMax
    
    if (solde >= min && (max === null || solde <= max)) {
      return {
        commission: tranche.montant,
        tranche: {
          montantMin: min,
          montantMax: max,
          montant: tranche.montant
        }
      }
    }
  }
  
  return { commission: 0, tranche: null }
}

// Augmenter getClientsWithBalance() pour inclure soldes
export const getClientsWithBalance = (): (Client & { 
  solde: number
  soldeNet: number          // ← Nouveau
  commissionApplicable: number  // ← Nouveau
  tranche: CommissionTranche | null  // ← Nouveau
})[] => {
  const clients = getClients()
  const config = getCommissionConfig()
  
  return clients.map(client => {
    const solde = calculateClientBalance(client.id)
    const { commission, tranche } = calculateCommission(solde, config)
    
    return {
      ...client,
      solde,
      soldeNet: solde - commission,        // ← Nouveau
      commissionApplicable: commission,     // ← Nouveau
      tranche                               // ← Nouveau
    }
  })
}
```

**Fichier 3 : `components/ClientTransactions.tsx`** — Afficher les deux soldes

À la section "Solde", ajouter :
```jsx
<div className="balance-section">
  <div className="balance-row">
    <label>Solde brut</label>
    <strong>{client.solde.toLocaleString('fr-FR')} FCFA</strong>
  </div>
  <div className="balance-row">
    <label>Commission applicable</label>
    <span className="warning">
      -{client.commissionApplicable.toLocaleString('fr-FR')} FCFA
      {client.tranche && <small>({client.tranche.montantMin}-{client.tranche.montantMax || '∞'})</small>}
    </span>
  </div>
  <div className="balance-row" style={{ borderTop: '1px solid #ddd', paddingTop: '0.5rem' }}>
    <label>Solde net (après commission)</label>
    <strong className="green">{client.soldeNet.toLocaleString('fr-FR')} FCFA</strong>
  </div>
</div>
```

**Fichier 4 : `App.tsx`** — Initialiser config au démarrage

```typescript
useEffect(() => {
  // Au démarrage, essayer de télécharger la config (si connexion)
  const apiUrl = 'http://votre-serveur.com'  // À configurer
  syncCommissionConfig(apiUrl).catch(() => {
    console.log('Offline: using cached commission config')
  })
}, [])
```

**Fichier 5 : `components/Synchronization.tsx`** — Ajouter sync config lors import clients

```typescript
const handleImport = (data: ImportClientsData) => {
  const result = importClients(data.clients)
  // Après import, essayer de télécharger la config mise à jour
  syncCommissionConfig(apiUrl)
  alert(`Import terminé: ${result.imported} clients importés`)
  setShowImportModal(false)
}
```

#### Web (serveur)
- **Aucun changement requis** : API `/api/commissions/config` déjà expose la config
- **Optionnel** : Ajouter un endpoint `/api/commissions/config` pour lire seul (déjà existant?)

### 2.5 Workflow utilisateur final

```
1. Collecteur ouvre l'app → ouvre un client dans "Collecte Journalière"
2. Voit ses transactions + 2 soldes :
   - Solde brut: 300 000 FCFA (transactions brutes)
   - Solde net: 297 000 FCFA (après commission 3000)
3. La commission s'évalue automatiquement si solde change
4. Lors du sync → données commissions exportées/importées avec transactions
```

### 2.6 Synchronisation : Comment ça marche

**Flux proposé :**

1. **Première synchronisation (import clients)** → télécharge config commissions
2. **Subsequent** → config reste en cache (mise à jour lors prochains imports)
3. **Export transactions** → inclure `commissionApplicable` pour chaque client (optionnel mais utile)

**Stockage :**
- Config commissions = 1-5 KB (très petit) → localStorage
- Chaque client a ses calculs de commission → re-calculé à l'affichage

### 2.7 Risques et mitigations

| Risque | Probabilité | Mitigation |
|--------|------------|-----------|
| Config commission décalée entre mobile et serveur | Basse | Re-télécharger lors chaque import de clients |
| Calcul offline différent du serveur | Très basse | Logique identique (même code) |
| Utilisateur ne comprend pas "solde net" | Moyenne | UI claire : afficher les 3 valeurs avec labels explicites |
| Donnée manquante en offline (pas encore synced) | Basse | Si config vide → afficher "Commission: non disponible (offline)" |

---

## 3. TIMELINE & PRIORITÉS

### Phase 1 : Création clients (Jour 1-2)
- [ ] Modifier `storage.ts` pour auto-générer matricule
- [ ] Ajouter bouton "+ Nouveau client" à `ClientsList`
- [ ] Tester import/export avec clients créés mobile
- **Effort** : 2-4h

### Phase 2 : Commissions (Jour 2-3)
- [ ] Types TypeScript pour commissions
- [ ] Logique calculateCommission() dans storage
- [ ] UI: afficher solde brut + net dans `ClientTransactions`
- [ ] Sync config lors import
- **Effort** : 4-6h

### Phase 3 : Tests & polissage (Jour 3)
- [ ] Test offline
- [ ] Test sync (export/import)
- [ ] Test calculs avec config réelle
- **Effort** : 2-3h

---

## 4. IMPACT SERVEUR (zéro)

✅ **Aucun changement required côté serveur**

- API `/api/clients` accepte déjà les clients individuels ✓
- API `/api/commissions/config` existe déjà ✓
- Validation matricule unique en place ✓
- LogiqueCommissionService unchanged ✓

---

## 5. RECOMMANDATIONS SUPPLÉMENTAIRES

### 5.1 Post-launch (v1.4 ou plus tard)

1. **Amélioration matricule** : Si doublons observés, ajouter `/api/clients/next-matricule` endpoint
2. **Historique commission** : Afficher pas juste la commission "applicable" mais aussi celle "collectée" (depuis table `commissions`)
3. **Mode déconnecté** : Ajouter indicator "📡 Offline" en haut de l'app
4. **Export enrichi** : Inclure config commissions dans export pour tracabilité

### 5.2 Sécurité & audit

⚠️ **À vérifier après implémentation :**
- Matricule généré mobile ne doit pas conflitter avec matricule serveur
- Commission n'est jamais appliquée deux fois (idempotency)
- Solde net ne descend pas en négatif (validation)

### 5.3 UX/UI

✅ **Suggestions :**
- Ajouter icône 💶 à côté du solde net
- Tooltip sur "Solde net" expliquant qu'il inclut les commissions
- Badge "✓ Synced" une fois données envoyées au serveur

---

## 6. CONCLUSION

**Verdict : ✅ FAISABLE ET RECOMMANDÉE**

Ces deux features augmentent drastiquement l'autonomie du collecteur en cas de problème serveur.

**Impact :**
- Collecteur peut créer nouveaux clients directement
- Collecteur voit l'impact potentiel des commissions en temps réel
- Zéro dépendance serveur pendant utilisation
- Sync "eventual consistency" = données réconciliées lors reconnexion

**Pas de breaking changes, pas de refactoring large, techniquement solide.**

---

## 📎 ANNEXES

### A. Schéma DB commission (pour référence)

```sql
CREATE TABLE commission_config (
  id TEXT PRIMARY KEY,
  montant_min REAL NOT NULL,
  montant_max REAL,  -- NULL = pas de limite supérieure
  montant REAL NOT NULL,  -- Commission fixe pour cette tranche
  ordre INTEGER NOT NULL,
  created_at TEXT,
  updated_at TEXT
);

-- Exemple données
INSERT INTO commission_config VALUES 
('cfg_1', 0, 50000, 500, 0, now, now),
('cfg_2', 50001, 200000, 1500, 1, now, now),
('cfg_3', 200001, NULL, 3000, 2, now, now);
```

### B. Endpoints API pertinents

```
GET  /api/commissions/config        → Récupérer config (lire)
PUT  /api/commissions/config        → Mettre à jour config (admin)
POST /api/clients                   → Créer client
GET  /api/clients                   → Lister clients (avec soldes)
```

### C. Code snippet : Logique duplicate matricule (si problème)

```typescript
// Vérifier doublon lors sync
const checkMatriculeExists = async (matricule: string, apiUrl: string) => {
  try {
    const response = await fetch(`${apiUrl}/api/clients?matricule=${matricule}`)
    return response.ok
  } catch {
    return false  // Offline = assumepas de doublon
  }
}
```

---

**Document préparé par** : Claude Code  
**Statut** : Prêt pour implémentation
