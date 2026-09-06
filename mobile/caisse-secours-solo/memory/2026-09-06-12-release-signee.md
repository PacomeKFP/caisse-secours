# 2026-09-06 — 12 Release signée locale

## Demandé
Release installable sans se casser la tête, sans store.

## Fait
- `2cb2047` `signingConfigs.release` lue depuis `android/keystore.properties` (ignoré, avec `caisse-secours.jks` alias `caisse`, RSA-2048, 10000 jours). Sans ce fichier, pas de signature.
- `app-normal-release.apk` (23,3 Mo), signature v2 vérifiée à notre certificat. Mots de passe remis en chat uniquement.
- Rappel : debug et release ont des signatures différentes → désinstaller l'une avant l'autre (données effacées, réimporter le fichier de référence).

## Limite honnête
Play Protect affichera quand même « développeur inconnu » en sideload (seul le Play Store l'enlève). « Plus de détails → Installer quand même », une seule fois.
