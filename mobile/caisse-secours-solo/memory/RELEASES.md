# Releases — caisse-secours-solo

## Version
Source unique : `package.json` → `version` (ex. `2.1.0`).
- Android `versionName` = version, `versionCode` = majeur×10000 + mineur×100 + patch.
- Version affichée dans Réglages → Données (injectée au build).
- Pour releaser : bumper `package.json`, builder, tagger `solo-vX.Y.Z`.

## Build
```bash
cd mobile/caisse-secours-solo
build-android.bat                 # normal debug
build-android.bat normal release  # release signée
```
Le script enchaîne : web build (typecheck inclus) → `cap sync` → Gradle → copie en `releases/CaisseSecours-vX.Y.Z-{flavor}-{build}.apk` (ignoré git).

```bash
git push --tags
```

## APKs par release
| Fichier | Usage |
|---|---|
| `releases/CaisseSecours-vX.Y.Z-normal-debug.apk` | Tests internes (`adb install -r`, warning Play Protect à accepter) |
| `releases/CaisseSecours-vX.Y.Z-normal-release.apk` | Diffusion (signée keystore local, désinstaller la debug avant) |

## Historique
- `solo-v2.0.0` : V2 locale complète (seed manuel, archivage, réglages, export/import, barème officiel, release signée).
- `solo-v2.0.1` : fix soldes liste après ajout + nouveau logo.
- `solo-v2.1.0` : commissions aux dépôts avec verrou, parcours clarifié, dropdown périodes, bouton retour, version 2.1.0.
- `solo-v2.0.1` : fix soldes liste après ajout + nouveau logo.
