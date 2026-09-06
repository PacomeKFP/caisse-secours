#!/usr/bin/env node

import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const PUBLIC_DIR = path.join(__dirname, 'public');
const MAIN_RES_DIR = path.join(__dirname, 'android/app/src/main/res');
const NORMAL_RES_DIR = path.join(__dirname, 'android/app/src/normal/res');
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

const GREEN = { r: 14, g: 122, b: 95 };

async function render(svg, size, background) {
  return sharp(svg).resize(size, size, { fit: 'contain', background }).png().toBuffer();
}

async function writePng(dirPath, name, buffer) {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
  fs.writeFileSync(path.join(dirPath, name), buffer);
}

async function generateIcons() {
  try {
    console.log('Generating app icons...\n');

    const fullSvg = fs.readFileSync(path.join(PUBLIC_DIR, 'logo-caisse-secours.svg'));
    const foregroundSvg = fs.readFileSync(path.join(PUBLIC_DIR, 'app-icon-foreground.svg'));
    const stagingSvg = fs.readFileSync(path.join(PUBLIC_DIR, 'app-icon-staging.svg'));

    await sharp(fullSvg)
      .resize(32, 32, { fit: 'contain', background: GREEN })
      .png()
      .toFile(path.join(PUBLIC_DIR, 'favicon-32x32.png'));
    console.log('  favicon-32x32.png');

    console.log('Main flavor (legacy, round, foreground)...');
    for (const density of densities) {
      const dirPath = path.join(MAIN_RES_DIR, `mipmap-${density.name}`);
      const full = await render(fullSvg, density.size, GREEN);
      await writePng(dirPath, 'ic_launcher.png', full);
      if (density.name !== 'ldpi') {
        await writePng(dirPath, 'ic_launcher_round.png', full);
        await writePng(dirPath, 'ic_launcher_foreground.png', await render(foregroundSvg, density.size, { r: 0, g: 0, b: 0, alpha: 0 }));
      }
      console.log(`  mipmap-${density.name} (${density.size}x${density.size})`);
    }

    console.log('Normal flavor (foreground override)...');
    for (const density of densities) {
      if (density.name === 'ldpi') continue;
      const buffer = await render(foregroundSvg, density.size, { r: 0, g: 0, b: 0, alpha: 0 });
      await writePng(path.join(NORMAL_RES_DIR, `mipmap-${density.name}`), 'ic_launcher_foreground.png', buffer);
      console.log(`  normal/mipmap-${density.name}`);
    }

    console.log('Staging flavor (monochrome, unchanged design)...');
    for (const density of densities) {
      const buffer = await sharp(stagingSvg)
        .resize(density.size, density.size, { fit: 'contain', background: { r: 107, g: 114, b: 128 } })
        .png()
        .toBuffer();
      await writePng(path.join(STAGING_RES_DIR, `mipmap-${density.name}`), 'ic_launcher.png', buffer);
    }
    console.log('  staging done');

    console.log('\nIcon generation completed!');
    console.log('Next steps:');
    console.log('   1. Run: npm run build');
    console.log('   2. Run: npx cap sync android');
    console.log('   3. Build APKs\n');
  } catch (error) {
    console.error('Error generating icons:', error.message);
    process.exit(1);
  }
}

generateIcons();
