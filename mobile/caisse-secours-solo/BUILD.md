# Build Guide - Android Flavors

This document explains how to build the Android application with different flavors (normal and test).

## Overview

The application supports two build flavors:

1. **normal** - Production build with standard app name and icon
   - App Name: `Caisse Secours Collecte`
   - Package ID: `com.caissesecours.collecte.solo`
   - Icon: Golden/yellow piggy bank

2. **staging** - Staging/testing build with distinctive name and icon
   - App Name: `Caisse Secours STAGING`
   - Package ID: `com.caissesecours.collecte.solo.staging`
   - Icon: Gray/monochrome piggy bank

This allows you to install both versions on the same device without conflicts.

## Quick Start

### Windows (Command Prompt)

```bash
# Build normal debug (default)
build-android.bat

# Build test debug
build-android.bat staging

# Build normal release
build-android.bat normal release

# Build test release
build-android.bat staging release
```

### Mac/Linux

```bash
# Build normal debug (default)
./build-android.sh

# Build test debug
./build-android.sh staging

# Build normal release
./build-android.sh normal release

# Build test release
./build-android.sh staging release
```

## Architecture

### Build Flavors (Android Gradle)

The `android/app/build.gradle` defines two product flavors:

```gradle
flavorDimensions "version"
productFlavors {
    normal { applicationId "com.caissesecours.collecte.solo" }
    test { applicationId "com.caissesecours.collecte.solo.staging" }
}
```

### Directory Structure

Each flavor has its own resource directory:

```
android/app/src/
├── main/                    # Common resources
│   ├── res/values/strings.xml
│   └── res/mipmap-*/ic_launcher_foreground.png
├── normal/                  # Flavor-specific resources
│   └── res/
│       ├── values/strings.xml
│       ├── mipmap-hdpi/ic_launcher_foreground.png
│       ├── mipmap-xhdpi/ic_launcher_foreground.png
│       ├── mipmap-xxhdpi/ic_launcher_foreground.png
│       └── mipmap-xxxhdpi/ic_launcher_foreground.png
└── test/                    # Flavor-specific resources
    └── res/
        ├── values/strings.xml
        ├── mipmap-hdpi/ic_launcher_foreground.png
        ├── mipmap-xhdpi/ic_launcher_foreground.png
        ├── mipmap-xxhdpi/ic_launcher_foreground.png
        └── mipmap-xxxhdpi/ic_launcher_foreground.png
```

### Capacitor Configuration

The `capacitor.config.ts` reads the `BUILD_FLAVOR` environment variable to set the appropriate app name and ID:

```typescript
const flavorConfigs: Record<string, Partial<CapacitorConfig>> = {
  normal: {
    appId: 'com.caissesecours.collecte.solo',
    appName: 'Caisse Secours Collecte',
  },
  test: {
    appId: 'com.caissesecours.collecte.solo.staging',
    appName: 'Caisse Secours TEST',
  }
};
```

## Generating Icons

Icons are automatically generated in the correct sizes for all screen densities.

### Regenerate Icons

If you want to regenerate the icons (e.g., with different colors):

```bash
python generate-icons.py
```

The script creates icons in these sizes:
- hdpi: 72x72
- xhdpi: 96x96
- xxhdpi: 144x144
- xxxhdpi: 192x192

### Customizing Icons

Edit `generate-icons.py` to change the colors:

```python
if flavor == "normal":
    color_bg = (255, 200, 87)  # Golden yellow
    color_text = (70, 70, 70)  # Dark gray
    circle_color = (255, 152, 0)  # Orange
else:  # test
    color_bg = (189, 189, 189)  # Gray
    color_text = (255, 255, 255)  # White
    circle_color = (100, 100, 100)  # Dark gray
```

## Building Process

### Debug Build

Debug builds are ideal for development and testing:
- Faster compilation
- Debuggable
- Smaller APK size
- Can be installed on emulator or device

```bash
build-android.bat staging debug     # Windows
./build-android.sh staging debug    # Mac/Linux
```

### Release Build

Release builds are for distribution:
- Optimized for size and performance
- Not debuggable
- Requires signing with keystore (for Play Store)

```bash
build-android.bat normal release  # Windows
./build-android.sh normal release # Mac/Linux
```

## Output Locations

The generated APK files are located in:

```
android/app/build/outputs/apk/
├── normal/debug/app-normal-debug.apk
├── normal/release/app-normal-release.apk
├── test/debug/app-test-debug.apk
└── test/release/app-test-release.apk
```

The build script will display the exact path after successful compilation.

## Installing APKs

### Using ADB

```bash
# Install and replace existing app
adb install -r path/to/app-test-debug.apk

# Uninstall before installing (clean slate)
adb uninstall com.caissesecours.collecte.solo
adb uninstall com.caissesecours.collecte.solo.staging
adb install path/to/app.apk
```

### Manual Installation

1. Connect Android device via USB
2. Enable USB debugging in Developer Options
3. Run the build script
4. Follow the ADB install command shown in the output

## Development Workflow

### 1. Set Development Server URL

Edit `capacitor.config.ts` to set your dev server IP:

```typescript
server: {
  url: 'http://YOUR_IP:5173',  // Change to your machine IP
  cleartext: true
}
```

### 2. Build and Deploy Test Build

```bash
# Windows
npm run dev
cd mobile/caisse-secours-solo
build-android.bat staging debug

# Mac/Linux
npm run dev
cd mobile/caisse-secours-solo
./build-android.sh staging debug
```

### 3. Run on Device

```bash
adb install -r android/app/build/outputs/apk/test/debug/app-test-debug.apk
```

The app will connect to your dev server and reload on changes.

## Troubleshooting

### Build Fails with "Cannot find module"

Run `npm install` in the mobile directory:

```bash
cd mobile/caisse-secours-solo
npm install
```

### APK Not Found After Build

The build script looks for APKs in `app/build/outputs/apk/`. Make sure:

1. Build completed without errors
2. You're in the correct directory
3. The gradle build command succeeded

### App Won't Install

Common reasons:
- App already installed with same package ID
- Not enough storage on device
- Device not in developer mode

Try:
```bash
adb uninstall com.caissesecours.collecte.solo.staging
adb install -r android/app/build/outputs/apk/test/debug/app-test-debug.apk
```

### Wrong App Icon Showing

Icons are cached. To force refresh:

```bash
adb shell pm clear com.caissesecours.collecte.solo
adb shell pm clear com.caissesecours.collecte.solo.staging
```

## File Reference

- `build-android.bat` - Windows build script
- `build-android.sh` - Unix/Linux/Mac build script
- `generate-icons.py` - Icon generation script
- `capacitor.config.ts` - Capacitor configuration with flavor support
- `android/app/build.gradle` - Gradle build configuration with flavors
- `android/app/src/normal/` - Normal flavor resources
- `android/app/src/test/` - Test flavor resources

## Next Steps

1. ✅ Flavors configured in build.gradle
2. ✅ Directory structure created
3. ✅ Icons generated for both flavors
4. ✅ Build scripts ready (Windows & Unix)
5. Ready for: Testing the build process
