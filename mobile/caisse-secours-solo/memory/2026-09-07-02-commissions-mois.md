# 2026-09-07 — 02 Commissions sur dépôts du mois

## Demandé
Calcul sur dépôts du mois (retraits non déduits), marquage par transaction via commissionId, immuabilité du mois collecté uniquement, collecte tardive sans effet sur les autres mois, juillet collectable après août, lignes commission sans boutons, build.

## Fait
- `480da58` preview par sommes de dépôts non marqués, collecte qui marque dépôts+retraits du mois et crée la ligne système auto-référencée, verrou à la transaction, lignes verrouillées en lecture seule, SQLite aligné (colonne commission_id, mêmes règles).
- Backfill au boot : anciennes collectes re-marquent leurs mois pour garder l'immuabilité.
- APK debug (25 Mo) + release (23,7 Mo) reconstruites avec sync.
