# 2026-09-06 — 05 Périodes, sync manuelle, mois collectables

## Demandé
Scroll horizontal et nav instable, helpers Réglages, accueil par périodes sans top collecteur, mois à collecter basés sur l'historique, seed via bouton Sync, accordéon Réglages, graphes lisibles.

## Fait
- `0642db2` fix scroll : `100vw` causait le défilement latéral dès qu'un scroll vertical existait (et décalait la nav fixe). Garde-fous `overflow-x: clip`, bas de page uniformes 7.5rem, hero et tableau de preview qui ne débordent plus.
- `5c2d851` mois collectables : `monthStatus` couvre de la plus vieille transaction au mois courant avec statut collecté (table commissions + lignes legacy). La modale ne liste que les mois en attente et rappelle les collectes. Helpers mois factorisés (`monthLabel/nextMonth/currentMonth`).
- `dcf19c5` sync manuelle : fini l'auto-seed au boot (démarrage instantané, base vierge possible). Réglages → Importer clients / Importer transactions, idempotents, avec comptes en base. Migration des anciennes clés conservée.
- `89c6ec4` accordéon Réglages : une section ouverte à la fois, aide d'une phrase par section.
- `1d51ac5` accueil par périodes 1J/7J/30J/3M : collecté, sorties, net, clients collectés (distincts), nouveaux, transactions, graphe de dépôts par buckets lisibles (tranches 6h, jours, 3 jours, semaines selon la période), commissions théoriques du jour + statut des mois couverts. Top collecteur retiré (contrat allégé).

## Tests
- `npm run build` vert à chaque commit (`tsc --noEmit` inclus).
- À tester sur device : scroll sur petit écran 320px, import seed depuis Réglages, collecte d'un mois ancien, changement de période.

## Suite
- CommissionPage : styles inline à aligner sur les tokens.
- `getTodayStats/getTotalClientsBalances/getActiveClientsCount` : ne servent presque plus (vérifier usages restants avant retrait).
