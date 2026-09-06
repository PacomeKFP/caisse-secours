# 2026-09-06 — 07 Import fichier et anti-débordement

## Demandé
Import depuis un fichier physique du téléphone (pas les démos). Éléments d'accueil qui débordent. Barème redonné (vérifié identique, rien à changer).

## Fait
- `b2a2518` `importBackup` : accepte sauvegarde complète, `{clients}`, `{transactions}` ou tableau brut, avec détection de forme, validation des lignes (orphelins et montants rejetés), fusion sans doublon, reprise du barème et des réglages si présents. Erreurs plafonnées. Anciennes stats mono-usage retirées du contrat et de la façade.
- `29a3eb7` bouton « Importer un fichier… » avec sélecteur natif, résumé en toast, boutons démo conservés en secondaire. Hero, montants, graphe et segmented contenus (clamp, ellipsis, labels réduits).

## Tests
- `npm run build` vert à chaque commit (`tsc --noEmit` inclus).
- À tester sur téléphone : import d'un export réel, import d'un JSON invalide, accueil 3M sur 320px.

## Suite
- Export d'un mois seul depuis les commissions (complément naturel de l'import).
- Batcher l'écriture des gros imports si un téléphone rame (plusieurs `persistSet`).
