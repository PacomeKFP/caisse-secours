# Caisse Secours - Structure du Projet

## 🏗️ Architecture Monorepo

```
caisse-secours/
├── web/                    # Application web (Next.js)
│   ├── src/               # Code source
│   │   ├── app/          # Pages et API routes
│   │   ├── components/   # Composants React
│   │   ├── lib/          # Logique métier
│   │   └── types/        # Types TypeScript
│   ├── package.json
│   ├── next.config.js
│   └── tsconfig.json
│
├── mobile/                 # Application mobile (React + Capacitor)
│   ├── src/               # Code source
│   │   ├── components/   # Composants React
│   │   ├── lib/          # SQLite storage, utilitaires
│   │   ├── types/        # Types TypeScript
│   │   ├── App.tsx       # App principale
│   │   └── main.tsx      # Point d'entrée
│   ├── android/          # Configuration Android
│   ├── package.json
│   ├── vite.config.ts
│   └── capacitor.config.ts
│
├── shared/                 # Dossier partagé (types, utilitaires futurs)
├── docs/                  # Documentation
├── .github/               # Actions et workflows
└── package.json           # Configuration root (workspaces)
```

## 🔄 Branches Git

### `main` ⭐ (BRANCHE PRINCIPALE)
- **Statut:** Production-ready
- **Contenu:** 
  - Monorepo complet (web/ + mobile/)
  - SQLite migration complète pour mobile
  - Toutes les phases de développement (0-3)
- **À utiliser:** Pour tous les nouveaux développements
- **Commits:** 19 commits de restructuration

### `master` 🔐 (SAUVEGARDE)
- **Statut:** Archive/Sauvegarde
- **Contenu:** Ancienne version monolithique
- **Ne pas modifier:** Gardé comme référence historique

## 🧹 Nettoyage Effectué

### ✂️ Supprimé
- `src/` à la racine (dupliqué avec web/src/)
- `node_modules/` (tous les workspaces)
- Caches: `.next/`, `.vite/`, `.gradle/`
- 500+ dossiers vides
- Fichiers inutiles:
  - RELEASE_NOTES_v*.md
  - UPDATE_SYSTEM.md
  - Ancienne documentation

### ✅ Conservé
- Code source (web/src/, mobile/src/)
- Configuration (package.json, tsconfig, etc.)
- Base de données: `database.db`, `_database.db`
- Git history complet
- Documentation essentielle (CLAUDE.md, README.md)

## 📊 Taille du Projet

**Avant:** ~500MB (avec node_modules)  
**Après:** 20MB (code source pur)  
**Réduction:** 96% ↓

## 🚀 Démarrage Rapide

### Installation
```bash
npm install                # Install all workspaces
```

### Développement
```bash
npm run dev:web           # Web dev server (localhost:3000)
npm run dev:mobile        # Mobile dev (Vite)
```

### Build
```bash
npm run build:web         # Build web pour production
npm run build:mobile      # Build web pour mobile
npx cap sync android      # Sync avec Android
npx cap open android      # Open in Android Studio
```

## 💾 Bases de Données

- **database.db** (144KB) - Base de données web/mobile avec données réelles
- **_database.db** (56KB) - Backup de données
- **microfinance.db** - Fichier vide (hérité)

## 📱 Technologies

### Web (Next.js)
- Next.js 15
- React 19
- Drizzle ORM + SQLite
- Tailwind CSS
- TypeScript

### Mobile (React + Capacitor)
- React 19
- Capacitor 8.1.0
- SQLite (@capacitor-community/sqlite)
- Vite
- TypeScript

## ⚙️ Configuration

Chaque workspace a sa configuration indépendante:
- **package.json** - Dépendances locales
- **tsconfig.json** - Configuration TypeScript
- **vite.config.ts** / **next.config.js** - Build config

## 🔗 Workspace Configuration

Root `package.json` définit:
```json
{
  "workspaces": ["web", "mobile"]
}
```

## 📝 Notes

- **Ne pas modifier `master`** - C'est une sauvegarde
- **Utiliser `main`** pour tout nouveau développement
- **Chaque workspace est indépendant** - Peut être développé/déployé séparément
- **SQLite pour offline** - Mobile app support mode hors-ligne complet

## 🗂️ Fichiers Importants

- **CLAUDE.md** - Instructions pour les agents Claude
- **README.md** - Documentation générale
- **package.json** (root) - Configuration monorepo
- **.env** - Variables d'environnement
- **.gitignore** - Fichiers ignorés par Git

---

**Dernière mise à jour:** 2026-04-16  
**Status:** Clean, Production-Ready ✅
