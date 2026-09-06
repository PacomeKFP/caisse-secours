# Releases — caisse-secours-solo

## Convention
- Tag annoté par release : `solo-vX.Y.Z` (ex. `solo-v2.0.0`).
- Le tag pointe le commit dont sont issus les APK testés.
- Message du tag (ASCII, court) : titre + 3 à 6 puces + chemins des APK.
- Les APK ne sont jamais commitées (gitignorées). Les reconstruire donne le même contenu à commit égal.

## Commandes
```bash
# 1. Web + sync + APKs
cd mobile/caisse-secours-solo
npm run build
BUILD_FLAVOR=normal npx cap sync android   # (PowerShell: $env:BUILD_FLAVOR='normal')
cd android
.\gradlew.bat assembleNormalDebug assembleNormalRelease

# 2. Tagger (adapter le message)
cd ..\..
git tag -a solo-vX.Y.Z -m "solo-vX.Y.Z - titre" -m "- point 1 : ce qui change"

# 3. Partager
git push --tags
```

## APKs par release
| Fichier | Usage |
|---|---|
| `android/app/build/outputs/apk/normal/debug/app-normal-debug.apk` | Tests internes (`adb install -r`, warning Play Protect à accepter) |
| `android/app/build/outputs/apk/normal/release/app-normal-release.apk` | Diffusion (signée keystore local, désinstaller la debug avant) |

## Historique
- `solo-v2.0.0` : V2 locale complète (seed manuel, archivage, réglages, export/import, barème officiel, release signée).
- `solo-v2.0.1` : fix soldes liste après ajout + nouveau logo.
