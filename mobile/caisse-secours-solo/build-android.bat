@echo off
REM Android Build Script with Flavor and Build Type Support
REM Usage: build-android.bat [flavor] [buildType] [--clean]
REM Defaults: flavor=normal, buildType=debug
REM Examples:
REM   build-android.bat                          - builds normal debug
REM   build-android.bat staging                  - builds staging debug
REM   build-android.bat normal release           - builds normal release
REM   build-android.bat staging release          - builds staging release
REM   build-android.bat normal debug --clean     - clean then build normal debug
REM   build-android.bat --clean                  - clean then build normal debug
REM
REM Full chain: web build -^> cap sync -^> gradle -^> versioned APK in releases/

setlocal enabledelayedexpansion

REM Set defaults
set FLAVOR=normal
set BUILD_TYPE=debug
set CLEAN_BUILD=0

REM Parse arguments
if not "%1"=="" (
    if /i "%1"=="--clean" (
        set CLEAN_BUILD=1
    ) else (
        set FLAVOR=%1
    )
)
if not "%2"=="" (
    if /i "%2"=="--clean" (
        set CLEAN_BUILD=1
    ) else (
        set BUILD_TYPE=%2
    )
)
if not "%3"=="" (
    if /i "%3"=="--clean" (
        set CLEAN_BUILD=1
    )
)

REM Validate inputs
if /i not "%FLAVOR%"=="normal" if /i not "%FLAVOR%"=="staging" (
    echo Error: Invalid flavor "%FLAVOR%". Must be 'normal' or 'staging'
    exit /b 1
)

if /i not "%BUILD_TYPE%"=="debug" if /i not "%BUILD_TYPE%"=="release" (
    echo Error: Invalid buildType "%BUILD_TYPE%". Must be 'debug' or 'release'
    exit /b 1
)

REM Normalize case (APK paths and names are lowercase)
if /i "%FLAVOR%"=="normal" set FLAVOR=normal
if /i "%FLAVOR%"=="staging" set FLAVOR=staging
if /i "%BUILD_TYPE%"=="debug" set BUILD_TYPE=debug
if /i "%BUILD_TYPE%"=="release" set BUILD_TYPE=release

REM Convert to proper case for Gradle
if /i "%FLAVOR%"=="normal" set FLAVOR_GRADLE=Normal
if /i "%FLAVOR%"=="staging" set FLAVOR_GRADLE=Staging

if /i "%BUILD_TYPE%"=="debug" set BUILD_TYPE_GRADLE=Debug
if /i "%BUILD_TYPE%"=="release" set BUILD_TYPE_GRADLE=Release

REM Read app version (single source of truth: package.json)
for /f "delims=" %%v in ('node -p "require('./package.json').version"') do set APP_VERSION=%%v
if "%APP_VERSION%"=="" (
    echo Error: Could not read version from package.json
    exit /b 1
)

echo ============================================================
echo Building Android APK
echo App:      CaisseSecours v%APP_VERSION%
echo Flavor:   %FLAVOR% (%FLAVOR_GRADLE%)
echo BuildType: %BUILD_TYPE% (%BUILD_TYPE_GRADLE%)
echo ============================================================

REM Set environment variable for Capacitor config
set BUILD_FLAVOR=%FLAVOR%

REM Web build (typecheck included)
echo.
echo Running: npm run build
echo.
call npm run build

if errorlevel 1 (
    echo.
    echo Error: Web build failed
    exit /b 1
)

REM Capacitor sync
echo.
echo Running: npx cap sync android
echo.
call npx cap sync android

if errorlevel 1 (
    echo.
    echo Error: Capacitor sync failed
    exit /b 1
)

REM Change to android directory
cd android || (
    echo Error: android directory not found
    exit /b 1
)

REM Run clean if requested
if %CLEAN_BUILD%==1 (
    echo.
    echo Running: gradlew.bat clean
    echo.
    call gradlew.bat clean

    if errorlevel 1 (
        echo.
        echo Error: Clean failed
        exit /b 1
    )
    echo.
)

REM Run Gradle build
echo.
echo Running: gradlew.bat assemble%FLAVOR_GRADLE%%BUILD_TYPE_GRADLE%
echo.

call gradlew.bat assemble%FLAVOR_GRADLE%%BUILD_TYPE_GRADLE%

if errorlevel 1 (
    echo.
    echo Error: Build failed
    exit /b 1
)

REM Copy APK with versioned name
echo.
echo ============================================================
echo Build completed successfully!
echo ============================================================

if not exist "..\releases" mkdir "..\releases"
for /r "app\build\outputs\apk" %%f in (*%FLAVOR%*%BUILD_TYPE%.apk) do (
    copy "%%f" "..\releases\CaisseSecours-v%APP_VERSION%-%FLAVOR%-%BUILD_TYPE%.apk"
    echo APK Location: ..\releases\CaisseSecours-v%APP_VERSION%-%FLAVOR%-%BUILD_TYPE%.apk
    echo.
    echo Install with:
    echo   adb install -r "..\releases\CaisseSecours-v%APP_VERSION%-%FLAVOR%-%BUILD_TYPE%.apk"
)

endlocal
