# Session journal — caisse-secours-solo (2026-09-06)

## Objectif
Prod localStorage + seed v1 + export daté + correctifs crash/UI, puis APK, puis SQLite calqué.

## Décisions
- Seed: fichiers dans `seed/`, servis via `/seed/*.json` (copie dist au build). Premier boot → persist, puis relâche la RAM. Flag `cs.v1.seeded`.
- Dates clients v1 `dd/MM/yyyy HH:mm:ss` → ISO au seed.
- IDs: conservés tels quels ; `generateId` inchangé (`random.toString(36)+Date.now().toString(36)`).
- Commissions v1: pas de `COMMISSION_SYSTEM` dans le dump → tableau `commissions` vide au seed.
- Persist: cache mémoire + localStorage ; si quota → IndexedDB (10–15 Mo).
- Tranches défaut: 6 paliers localStorage (partagées SQLite).
- Export: clients + config toujours ; tx/commissions filtrés par intervalle `createdAt`.
- Solde négatif: non touché.
- PLAN_FEATURES.md: ignoré.

## Commits prévus
1. gitignore memory
2. seed bootstrap + vite copy
3. persist + localStorage
4. export UI
5. crash/glitchs
6. sqlite align
7. APK (artifact gitignoré)
