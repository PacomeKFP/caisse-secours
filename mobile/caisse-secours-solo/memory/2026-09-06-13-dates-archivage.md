# 2026-09-06 — 13 Dates et archivage

## Diagnostic
Les clients importés gardaient `createdAt` en `19/08/2025…`, illisible par `new Date` → `Invalid Date` : archivage auto jamais déclenché pour eux, « Invalid Date » affiché. Le délai était bon, les dates non.

## Fait
- `f56ae1e` `.keys/` local ignoré avec mots de passe keystore.
- `c4a5753` normalisation ISO à l'import, migration du stocké au boot avant l'auto-archive, `isStale` et `relativeDate` blindés, référence régénérée en ISO (500 clients, 13826 tx, 0 invalide).
