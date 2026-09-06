# 2026-09-06 — 16 Collecte des archivés et verrou

## Demandé
Archivés prélevés pour leurs mois actifs. Verrou au mois géré, pas au mois de saisie.

## Fait
- `a7c2580` preview inclut un archivé s'il a des dépôts sur le mois (local + SQLite).
- `134484a` verrou : table commissions fait foi (mois géré), lignes système intouchables, repli héritage si table vide, modale des mois corrigée du même bug (une collecte tardive marquait le mois de saisie comme collecté).
