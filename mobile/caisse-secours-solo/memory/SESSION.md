# Session — caisse-secours-solo

## État : V2 locale prête à tester sur device
Boot `persist → seed V1 (un tir) → initDB`. Backend unique `persist` (`cs.*` + IndexedDB si quota). Export total calibré sur Dashboard. P0 corrigés. SQLite paritaire derrière le même contrat, sync par fichier pour V2.1.

## Contrats
- `src/lib/storage-contract.ts` : `StorageProvider` unique (local aujourd'hui, SQLite demain).
- `src/lib/domain.ts` : fonctions pures (soldes, commissions, `SN`, dates, filtre export).
- `src/lib/sync.ts` : `snapshot` + `restoreLocal` via `FullExport`.
- Export : clients + config toujours, transactions + commissions filtrées par `createdAt`, `metadata{exportDate, source:mobile, version, total}`.

## Seed V1
`seed/clients_2025-08-19-1.json` (500, `SN`, tél `0`) + `seed/CaisseSecours_Transactions_2026-09-06_12h11h03.json` (13826, 0 orpheline). Servi via `/seed/*.json`, copié `dist/seed`, flag `cs.v1.seeded`.

## Commandes
`npm run dev`, `npm run build` (= `tsc --noEmit && vite build`), `npm run typecheck`.

## Risques assumés
SQLite non branché en V2 (opaque, besoin APK à chaque test). Local tient via IndexedDB auto. Migration `local → SQLite` seulement après test device + backup export vert.

## Prochaine étape
Test device du seed + perfs, puis V2.1 SQLite (bulk import IDs préservés, switch, migration).
