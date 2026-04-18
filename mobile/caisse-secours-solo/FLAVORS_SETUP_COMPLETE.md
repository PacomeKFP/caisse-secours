# ✅ Android Build Flavors Setup - Complete

## Implementation Summary

The Android build system has been successfully configured with two build flavors (normal and staging). This allows you to build and install both versions on the same device without conflicts.

## What Was Implemented

### 1. ✅ Gradle Flavor Configuration
**File:** `android/app/build.gradle`

Added flavor dimensions and product flavors:
```gradle
flavorDimensions "version"
productFlavors {
    normal {
        dimension "version"
        applicationId "com.caissesecours.collecte.solo"
    }
    staging {
        dimension "version"
        applicationId "com.caissesecours.collecte.solo.staging"
    }
}
```

### 2. ✅ Directory Structure
Created flavor-specific resource directories:

```
android/app/src/
├── main/
│   └── res/values/strings.xml (default strings)
├── normal/
│   └── res/
│       ├── values/strings.xml (Normal flavor strings)
│       └── mipmap-*/ic_launcher_foreground.png (Golden icons)
└── staging/
    └── res/
        ├── values/strings.xml (Staging flavor strings)
        └── mipmap-*/ic_launcher_foreground.png (Gray icons)
```

**Icon sizes generated:**
- hdpi: 72x72
- xhdpi: 96x96
- xxhdpi: 144x144
- xxxhdpi: 192x192

### 3. ✅ Flavor-Specific Resources

**Normal Flavor:**
- App Name: `Caisse Secours Collecte`
- Package ID: `com.caissesecours.collecte.solo`
- Icon: Golden/yellow piggy bank 🐷

**Staging Flavor:**
- App Name: `Caisse Secours STAGING`
- Package ID: `com.caissesecours.collecte.solo.staging`
- Icon: Gray/monochrome piggy bank 🐷

### 4. ✅ Capacitor Configuration
**File:** `capacitor.config.ts`

Updated to read `BUILD_FLAVOR` environment variable:
```typescript
const flavorConfigs: Record<string, Partial<CapacitorConfig>> = {
  normal: {
    appId: 'com.caissesecours.collecte.solo',
    appName: 'Caisse Secours Collecte',
  },
  staging: {
    appId: 'com.caissesecours.collecte.solo.staging',
    appName: 'Caisse Secours STAGING',
  }
};
```

### 5. ✅ Build Scripts

#### Windows: `build-android.bat`
```bash
# Usage examples
build-android.bat                    # normal debug (default)
build-android.bat staging            # staging debug
build-android.bat normal release     # normal release
build-android.bat staging release    # staging release
```

#### Unix/Mac/Linux: `build-android.sh`
```bash
# Usage examples
./build-android.sh                   # normal debug (default)
./build-android.sh staging           # staging debug
./build-android.sh normal release    # normal release
./build-android.sh staging release   # staging release
```

Both scripts:
- Validate inputs (flavor and build type)
- Set the `BUILD_FLAVOR` environment variable
- Run the appropriate Gradle command
- Display the APK output location
- Provide installation instructions

### 6. ✅ Icon Generation
**File:** `generate-icons.py`

Python script that generates flavor-specific icons in all required sizes:
- Creates golden icons for the normal flavor
- Creates gray icons for the staging flavor
- Can be regenerated anytime with: `python generate-icons.py`

### 7. ✅ Documentation
**File:** `BUILD.md`

Comprehensive build guide including:
- Overview of flavors and their purposes
- Quick start instructions
- Architecture explanation
- Icon customization guide
- Development workflow
- Troubleshooting tips
- File reference

## Key Files

| File | Purpose |
|------|---------|
| `android/app/build.gradle` | Gradle flavor configuration |
| `capacitor.config.ts` | Capacitor config with flavor support |
| `build-android.bat` | Windows build script |
| `build-android.sh` | Unix build script |
| `generate-icons.py` | Icon generation script |
| `BUILD.md` | Detailed build documentation |
| `android/app/src/normal/res/` | Normal flavor resources |
| `android/app/src/staging/res/` | Staging flavor resources |

## Next Steps

### Option 1: Test the Build
```bash
cd mobile/caisse-secours-solo
./build-android.sh staging debug       # Unix/Mac
# or
build-android.bat staging debug        # Windows
```

This will generate: `android/app/build/outputs/apk/staging/debug/app-staging-debug.apk`

### Option 2: Install Both Versions
```bash
# Install staging version
adb install -r android/app/build/outputs/apk/staging/debug/app-staging-debug.apk

# Install normal version
adb install -r android/app/build/outputs/apk/normal/debug/app-normal-debug.apk
```

Both can coexist on the device with different app IDs and icons.

### Option 3: Create Release Builds
```bash
# Staging release
./build-android.sh staging release

# Normal release
./build-android.sh normal release
```

## Important Notes

1. **Flavor Name:** Changed from "test" to "staging" because Gradle doesn't allow flavor names starting with "test"

2. **Environment Variable:** The build scripts set `BUILD_FLAVOR` before calling Gradle, which is read by `capacitor.config.ts`

3. **Icon Customization:** Edit `generate-icons.py` to change colors/appearance, then run:
   ```bash
   python generate-icons.py
   ```

4. **Version Control:** The `android/app/src/normal/` and `android/app/src/staging/` directories should be committed to version control.

5. **BuildTypes:** Both `debug` and `release` build types are configured and work with both flavors (normal and staging).

## Testing Checklist

- [ ] Build staging debug APK
- [ ] Build normal debug APK
- [ ] Install staging version on device
- [ ] Verify app name shows "Caisse Secours STAGING"
- [ ] Verify icon shows gray piggy bank
- [ ] Install normal version on device
- [ ] Verify app name shows "Caisse Secours Collecte"
- [ ] Verify icon shows golden piggy bank
- [ ] Verify both can run simultaneously
- [ ] Test debug and release builds
- [ ] Test uninstall and reinstall
- [ ] Verify data is isolated between flavors

## Troubleshooting Commands

```bash
# List installed packages
adb shell pm list packages | grep caissesecours

# Uninstall both versions
adb uninstall com.caissesecours.collecte.solo
adb uninstall com.caissesecours.collecte.solo.staging

# Clear app data
adb shell pm clear com.caissesecours.collecte.solo
adb shell pm clear com.caissesecours.collecte.solo.staging

# View APK output directory
ls -la android/app/build/outputs/apk/
```

## Summary

✅ **All components are configured and ready for testing!**

The build system is now flexible enough to:
- Build production (normal) and staging versions with one command
- Have distinct app names and icons for easy identification
- Install both versions on the same device
- Use different package IDs to prevent conflicts
- Support debug and release builds
- Automatically configure Capacitor based on flavor

Refer to `BUILD.md` for detailed usage instructions and troubleshooting.
