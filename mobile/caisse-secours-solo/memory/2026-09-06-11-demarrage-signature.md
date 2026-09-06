# 2026-09-06 — 11 Démarrage vide et signature

## Demandé
Plus de données auto au démarrage, fichier manuel à charger. Problèmes d'install release + warning Play Protect en debug.

## Fait
- `b36883a` boot sans seed, aide du wipe corrigée, `seed/CaisseSecours_Reference_2026-09-06.json` (500 clients, 13826 tx, barème officiel, réglages) à transférer sur le téléphone puis Réglages → Importer un fichier.
- Diagnostic signature : release sans `signingConfig` → APK non signé → « Application non installée ». Debug signé debug → installable, warning Play Protect normal pour développeur inconnu.

## Recommandation install
Debug + « Installer quand même » pour les tests internes. Release signée (keystore à générer, à garder précieusement) si diffusion. Play Store Internal Testing pour zéro warning.
