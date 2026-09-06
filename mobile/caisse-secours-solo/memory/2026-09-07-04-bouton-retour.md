# 2026-09-07 — 04 Bouton retour système

## Demandé
Bouton back du téléphone = retour classique.

## Fait
- `783651b` plugin `@capacitor/app`, pile de handlers (`hooks/useBackHandler.ts`) : confirmation et modales d'abord, puis fiche client, puis retour à l'accueil, puis réduction de l'app. Dans la modale de collecte, retour revient à la sélection du mois.
- APK debug (25,1 Mo) + release (23,7 Mo) reconstruites.
