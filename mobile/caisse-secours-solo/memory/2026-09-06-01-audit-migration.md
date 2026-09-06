# 2026-09-06 — 01 Audit pré-migration V1 → Solo V2

## Demandé
- Vérifier faisabilité : injecter données V1 (`seed/`) au premier lancement, puis base locale propre.
- Export total calibré depuis l'accueil (clients + transactions + commissions + config).
- Rester sur localStorage pour l'instant, tenir ~50 Mo (3–5 ans).
- KISS prod : code minimal, sans commentaires, commits atomiques. Signaler glitchs vs erreurs fonctionnelles.

## Constaté
- `seed/` : `clients_2025-08-19-1.json` (~149 Ko, 500 clients `SNxxx`, tél `"0"` partout, dates `JJ/MM/AAAA HH:mm:ss`, champs parasites `totalDepots/solde: "0 FCFA"`) + `CaisseSecours_Transactions_2026-09-06_12h11h03.json` (~3,9 Mo, ~13 826 tx `depot/retrait`, sources `Hg/Epj/Tp/Frp/Recette journalière`, ISO, 0 `COMMISSION_SYSTEM`, 0 orpheline, IDs uniques). Encodage à normaliser (`Recette journali��re`, `�%pargne`).
- Préparations existantes (agent précédent, inabouties) : `vite.config.ts:seedStaticPlugin` sert `/seed/*.json` et copie `dist/seed` ; `src/lib/seed.ts:seedV1IfNeeded` (jamais appelée) ; `src/lib/persist.ts` (cache mémoire + IndexedDB fallback, jamais appelé) ; `src/lib/storage-constants.ts` (clés `cs.*`, jamais utilisé par le stockage actif) ; `src/lib/fileExport.ts` (jamais appelé) ; `src/lib/seeders/data.ts` vide + `storage.ts:initalizeTrashData` à supprimer.
- Stockage actif `storage-localStorage.ts` : clés legacy `clients/transactions/commissionConfig`, `JSON.parse` complet à chaque lecture, `getClientsWithBalance` en N scans (~7 M itérations avec le seed), `generateMatricule` dernier-inséré → casse la séquence `SN`, `AddTransactionModal` écrase `sourceDestination`, `CommissionPage:157 setSaveError` crash, `index.css` en conflit avec `App.css`, `Toaster` non global.
- Export actuel : `exportAllData` = clients + transactions seulement, sans filtre, sans commissions/config/metadata ; `ExportModal/ImportModal` orphelins, count non filtré, validation `data.clients` fausse.

## Décisions proposées (à valider)
- Cible stockage : `persist` (`cs.*` + IndexedDB auto si quota) comme seul backend ; `storage-localStorage` refactoré dessus ; SQLite mis en pause (dossier à part, pas supprimé tout de suite).
- Seed : un seul tir au premier boot (`cs.v1.seeded`), `fetch /seed/*.json` → map → `persistSet` → `persistForget` RAM ; migration `clients→cs.*` incluse ; fichiers `seed/` conservés dans le repo, non relus ensuite.
- Export : `exportAllData({from,to})` → `{clients, transactions filtrées, commissions filtrées, commissionConfig, metadata}` + UI sur Dashboard (section Sauvegarde : preset Aujourd'hui/7j/30j/Tout + fichier daté + partage natif si dispo).
- Qualité : `tsc --noEmit` dans `build`, suppression code mort, `sonner` au lieu d'`alert`, pas de commentaires, tests vitest ciblés (soldes, tranches, seed mapping).
- `memory/` doit être versionné : retirer `memory/` du `.gitignore` solo (actuellement ignoré donc journal perdu).

## Fait (ce round)
- Audit seed + stockage + export + bugs P0/visuels.
- Créé `memory/README.md` + ce journal. Aucun code métier modifié.

## À tester / suite proposée
1. Commit atomique 0 : `memory/` versionné (gitignore) + journal.
2. Commit 1 : seed bootstrap + `App.tsx` init avec écran progression + flag.
3. Commit 2 : `persist` comme backend unique + suppression `initalizeTrashData/seeders`.
4. Commit 3 : export total calibré sur Dashboard.
5. Commit 4 : crash P0 + glitchs (setSaveError, sourceDestination, Toaster, nav, FAB).
6. Commit 5 : `tsc` + lint + tests ciblés, vérif volume/perf.
