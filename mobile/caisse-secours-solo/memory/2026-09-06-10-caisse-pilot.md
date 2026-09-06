# 2026-09-06 — 10 Caisse Pilot (side app Vercel, NON commité)

## Demandé
Mini-app Vercel séparée : commissions dues par client/mois, notes + encaissé/reste par mois, interface épurée mobile, mot de passe obligatoire, données chiffrées asymétrique, clés remises en chat.

## Fait (projet D:/clients/caisse-pilot, hors repo)
- `tools/build-data.mjs` : snapshot depuis le seed (soldes fin de mois → barème officiel), 231 clients avec dus, total ~2,98 M FCFA, 08/2025 → 09/2026.
- Chiffrement hybride : AES-256-GCM (payload) + RSA-OAEP-2048/SHA-256 (clé) + clé privée enveloppée par mot de passe (PBKDF2-SHA-256 600k). `public/data.json` (139 Ko) seul déployé. Roundtrip auto-testé OK.
- App statique sans dépendances : lock → fetch data.json après mot de passe → déchiffrement WebCrypto → hero, recherche, filtre mois, fiches avec encaissé + commentaires (localStorage navigateur), export notes.
- Déployé : https://caisse-pilot.vercel.app (prod, Ready). `.keys/` exclu via `.vercelignore`, vérifié absent (404). data.json servi (chiffré seul).
- Clés (mot de passe + PEM privée) remises en chat uniquement, jamais commitées.

## Limites annoncées
Notes locales par navigateur, snapshot statique, mot de passe ~80 bits + KDF comme unique garde web.
