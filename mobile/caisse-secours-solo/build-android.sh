#!/bin/bash

# Android Build Script with Flavor and Build Type Support
# Usage: ./build-android.sh [flavor] [buildType] [--clean]
# Defaults: flavor=normal, buildType=debug
# Examples:
#   ./build-android.sh                          - builds normal debug
#   ./build-android.sh staging                  - builds staging debug
#   ./build-android.sh normal release           - builds normal release
#   ./build-android.sh staging release          - builds staging release
#   ./build-android.sh normal debug --clean     - clean then build normal debug
#   ./build-android.sh --clean                  - clean then build normal debug

# Set defaults
FLAVOR="normal"
BUILD_TYPE="debug"
CLEAN_BUILD=0

# Parse arguments
for arg in "$@"; do
    if [[ "$arg" == "--clean" ]]; then
        CLEAN_BUILD=1
    elif [[ "$arg" =~ ^(normal|staging)$ ]]; then
        FLAVOR="$arg"
    elif [[ "$arg" =~ ^(debug|release)$ ]]; then
        BUILD_TYPE="$arg"
    fi
done

# Validate inputs
if [[ ! "$FLAVOR" =~ ^(normal|staging)$ ]]; then
    echo "Error: Invalid flavor '$FLAVOR'. Must be 'normal' or 'staging'"
    exit 1
fi

if [[ ! "$BUILD_TYPE" =~ ^(debug|release)$ ]]; then
    echo "Error: Invalid buildType '$BUILD_TYPE'. Must be 'debug' or 'release'"
    exit 1
fi

# Convert to proper case for Gradle
FLAVOR_GRADLE="$(tr '[:lower:]' '[:upper:]' <<< ${FLAVOR:0:1})${FLAVOR:1}"
BUILD_TYPE_GRADLE="$(tr '[:lower:]' '[:upper:]' <<< ${BUILD_TYPE:0:1})${BUILD_TYPE:1}"

echo "============================================================"
echo "Building Android APK"
echo "Flavor:    $FLAVOR ($FLAVOR_GRADLE)"
echo "BuildType: $BUILD_TYPE ($BUILD_TYPE_GRADLE)"
echo "============================================================"

# Change to android directory
if [ ! -d "android" ]; then
    echo "Error: android directory not found"
    exit 1
fi

cd android || exit 1

# Make gradlew executable
chmod +x gradlew

# Run clean if requested
if [ $CLEAN_BUILD -eq 1 ]; then
    echo ""
    echo "Running: ./gradlew clean"
    echo ""
    ./gradlew clean

    if [ $? -ne 0 ]; then
        echo ""
        echo "Error: Clean failed"
        exit 1
    fi
    echo ""
fi

# Run Gradle build with flavor environment variable
echo ""
echo "Running: BUILD_FLAVOR=$FLAVOR ./gradlew assemble${FLAVOR_GRADLE}${BUILD_TYPE_GRADLE}"
echo ""

BUILD_FLAVOR=$FLAVOR ./gradlew assemble${FLAVOR_GRADLE}${BUILD_TYPE_GRADLE}

if [ $? -ne 0 ]; then
    echo ""
    echo "Error: Build failed"
    exit 1
fi

# Display output path
echo ""
echo "============================================================"
echo "Build completed successfully!"
echo "============================================================"

# Find and display APK path
APK_PATH=$(find app/build/outputs/apk -name "*${FLAVOR}*${BUILD_TYPE}.apk" 2>/dev/null | head -1)

if [ -n "$APK_PATH" ]; then
    echo "APK Location: $APK_PATH"
    echo ""
    echo "Install with:"
    echo "  adb install -r \"$APK_PATH\""
else
    echo "APK file not found in expected location"
    echo "Check app/build/outputs/apk/ for the generated APK"
fi
