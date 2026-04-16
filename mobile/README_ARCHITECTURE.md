# Architecture Mobile - Caisse Secours

## 📱 Deux versions : Distributed vs Solo

Ce dossier contient deux implémentations mobiles indépendantes avec le même codebase.

### **caisse-secours-distributed/** 🔄
**Version synchronisée avec l'app web centrale**

- Fonctionne comme un noeud dans une architecture distribuée
- Données stockées localement (SQLite) en mode offline-first
- **Synchronisation manuelle** avec le serveur web (export/import)
- Idéal pour : organisations avec une structure centrale (Caisse Secours HQ)
- Accès : `cd caisse-secours-distributed && npm install && npm run dev`

**Flux de données :**
```
Mobile (SQLite) → Offline-first
                → [Optionnel] Sync manuelle avec serveur web
```

### **caisse-secours-solo/** 🏝️
**Version complètement autonome**

- Fonctionne 100% en standalone
- Zéro dépendance avec l'app web
- Données locales uniquement
- Pas de synchronisation avec le serveur
- Idéal pour : petites équipes/ONGs autonomes sans infrastructure centrale
- Accès : `cd caisse-secours-solo && npm install && npm run dev`

**Flux de données :**
```
Mobile (SQLite) → Standalone
                → Pas de sync possible
```

---

## 🔄 Différences clés

| Aspect | Distributed | Solo |
|--------|---|---|
| **Synchronisation** | Oui (manuelle) | Non |
| **Dépendance serveur** | Oui (optionnelle) | Non |
| **Format export** | Compatible web | Auto-contenu |
| **Cas d'usage** | Organisation structure | Équipe autonome |
| **Partage données** | Avec serveur | Intra-appareil |

---

## 🚀 Démarrage

### Distributed (Synchronisé)
```bash
cd caisse-secours-distributed
npm install
npm run dev          # Développement
npm run build        # Build Android
npx cap sync android # Sync avec Android
```

### Solo (Standalone)
```bash
cd caisse-secours-solo
npm install
npm run dev          # Développement
npm run build        # Build Android
npx cap sync android # Sync avec Android
```

---

## 📊 Structure de données compatible

Les deux versions exportent les données dans un format standardisé pour permettre migration :

```json
{
  "version": "1.0",
  "exportDate": "2026-04-16T...",
  "clients": [...],
  "transactions": [...],
  "commissions": [...]
}
```

**Tu peux exporter depuis `solo` et importer dans `distributed`**, et inversement.

---

## 🔧 Maintenance

- **Corrections UI/UX** : À faire dans les deux dossiers
- **Nouvelles features** : Développer dans `solo` d'abord, puis porter vers `distributed`
- **Sync de code** : Script de synchronisation manuelle possible plus tard

---

## 📝 Notes

- Chaque version a son `package.json`, `node_modules`, et `android/` indépendant
- Les deux partagent la même structure `src/`, mais peuvent diverger au fil du temps
- Format de données volontairement compatible pour migration future
