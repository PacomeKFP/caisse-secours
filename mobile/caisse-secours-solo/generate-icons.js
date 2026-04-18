#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PUBLIC_DIR = path.join(__dirname, 'public');
const MAIN_RES_DIR = path.join(__dirname, 'android/app/src/main/res');
const STAGING_RES_DIR = path.join(__dirname, 'android/app/src/staging/res');

// Android icon sizes for different densities
const densities = [
  { name: 'ldpi', size: 36 },
  { name: 'mdpi', size: 48 },
  { name: 'hdpi', size: 72 },
  { name: 'xhdpi', size: 96 },
  { name: 'xxhdpi', size: 144 },
  { name: 'xxxhdpi', size: 192 },
];

async function generateIcons() {
  try {
    console.log('🎨 Generating app icons...\n');

    // Read SVG files
    const colorSvg = fs.readFileSync(path.join(PUBLIC_DIR, 'app-icon-color.svg'));
    const stagingSvg = fs.readFileSync(path.join(PUBLIC_DIR, 'app-icon-staging.svg'));

    // Generate color icons for main flavor (release)
    console.log('📱 Generating color icons (main/release flavor)...');

    // Favicon
    await sharp(colorSvg)
      .resize(32, 32, { fit: 'contain', background: { r: 245, g: 158, b: 11 } })
      .png()
      .toFile(path.join(PUBLIC_DIR, 'favicon-32x32.png'));
    console.log('  ✓ favicon-32x32.png');

    // App icons for different Android densities in src/main/res
    for (const density of densities) {
      const dirPath = path.join(MAIN_RES_DIR, `mipmap-${density.name}`);
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }

      await sharp(colorSvg)
        .resize(density.size, density.size, { fit: 'contain', background: { r: 245, g: 158, b: 11 } })
        .png()
        .toFile(path.join(dirPath, 'ic_launcher.png'));
      console.log(`  ✓ src/main/res/mipmap-${density.name}/ic_launcher.png (${density.size}x${density.size})`);
    }

    // Generate staging (monocrome) icons in src/staging/res
    console.log('\n⚫ Generating monocrome icons (staging flavor)...');

    for (const density of densities) {
      const stagingDirPath = path.join(STAGING_RES_DIR, `mipmap-${density.name}`);
      if (!fs.existsSync(stagingDirPath)) {
        fs.mkdirSync(stagingDirPath, { recursive: true });
      }

      await sharp(stagingSvg)
        .resize(density.size, density.size, { fit: 'contain', background: { r: 107, g: 114, b: 128 } })
        .png()
        .toFile(path.join(stagingDirPath, 'ic_launcher.png'));
      console.log(`  ✓ src/staging/res/mipmap-${density.name}/ic_launcher.png (${density.size}x${density.size})`);
    }

    console.log('\n✅ Icon generation completed!\n');
    console.log('📝 Next steps:');
    console.log('   1. Run: npm run build');
    console.log('   2. Run: npx cap sync android');
    console.log('   3. Build APK: ./build-android.bat staging debug\n');

  } catch (error) {
    console.error('❌ Error generating icons:', error.message);
    process.exit(1);
  }
}

generateIcons();
