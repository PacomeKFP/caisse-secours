# 2026-09-06 — 04 Archivage, Réglages, refonte cartes et insights

## Demandé
Archivage auto (3 mois, configurable) + manuel, page Réglages (sauvegarde déplacée), meilleures cartes clients et lignes transactions, mobile-first (boutons masqués par le menu, dropdowns), code allégé, insights accueil significatifs.

## Fait
- `9c487f7` socle : `Client.archived/archivedAt`, `lastActivityAt`, `AppSettings{archiveDelayMonths}`, auto-archive au boot, réactivation par activité, archivés exclus des commissions, export/sync avec settings, SQLite aligné (colonnes + table settings).
- `e59a7d4` Réglages : nav 4 onglets, sauvegarde déplacée, stepper délai 1–12 mois, bouton archiver maintenant, synthèse données.
- `81ec5e7` cartes : avatar initiales teinté, matricule pastille, activité relative, solde tabulaire, actions archiver/restaurer + transaction, segments Actifs/Archivés. Transactions : pastille icône, montant signé, détails repliables, `reload` unique (498 → ~330 lignes).
- `27a236f` mobile : overlay z-2000 au-dessus de la nav, actions sticky en bas de modale, selects dessinés, délai tactile supprimé.
- `fd76a5b` insights en un appel : graphe 7 jours CSS pur, dépôts/retraits 30 j, ticket moyen, nouveaux, top collecteur.
- `02c9176` allègement : 3 modales orphelines + API/types legacy supprimés (−463 lignes).

## Tests
- `npm run build` vert à chaque commit (`tsc --noEmit` inclus).
- À tester sur device : boot + auto-archive sur seed réel, export depuis Réglages, archivage manuel, formulaire avec clavier ouvert.

## Suite
- CommissionPage : encore des styles inline, à aligner sur les tokens.
- `getTodayStats/getTotalClientsBalances/getActiveClientsCount/getTotalCommissionsThisMonth` devenus quasi inutilisés (Dashboard et Réglages passent par `insights`) : à retirer de la façade quand CommissionPage/Dashboard n'en dépendent plus.
