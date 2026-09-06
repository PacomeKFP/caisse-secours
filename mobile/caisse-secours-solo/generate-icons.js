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

const splashTargets = [
  { dir: 'drawable', w: 480, h: 320 },
  { dir: 'drawable-land-mdpi', w: 480, h: 320 },
  { dir: 'drawable-land-hdpi', w: 800, h: 480 },
  { dir: 'drawable-land-xhdpi', w: 1280, h: 720 },
  { dir: 'drawable-land-xxhdpi', w: 1600, h: 960 },
  { dir: 'drawable-land-xxxhdpi', w: 1920, h: 1280 },
  { dir: 'drawable-port-mdpi', w: 320, h: 480 },
  { dir: 'drawable-port-hdpi', w: 480, h: 800 },
  { dir: 'drawable-port-xhdpi', w: 720, h: 1280 },
  { dir: 'drawable-port-xxhdpi', w: 960, h: 1600 },
  { dir: 'drawable-port-xxxhdpi', w: 1280, h: 1920 },
];

function splashSvg(w, h) {
  const scale = (Math.min(w, h) * 0.42) / 512;
  const tx = ((w - 512 * scale) / 2).toFixed(1);
  const ty = ((h - 512 * scale) / 2).toFixed(1);
  return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#12a37e"/>
      <stop offset="1" stop-color="#0b3d31"/>
    </linearGradient>
  </defs>
  <rect width="${w}" height="${h}" fill="url(#bg)"/>
  <g transform="translate(${tx},${ty}) scale(${scale.toFixed(4)})">
    <polygon points="96,244 216,142 336,244" fill="#ffffff"/>
    <rect x="122" y="236" width="188" height="156" rx="12" fill="#ffffff"/>
    <rect x="196" y="312" width="40" height="80" rx="8" fill="#0b3d31"/>
    <rect x="292" y="292" width="136" height="108" rx="18" fill="#e3f2ec"/>
    <circle cx="360" cy="346" r="26" fill="#0e7a5f"/>
    <circle cx="360" cy="346" r="16" fill="none" stroke="#e3f2ec" stroke-width="6"/>
    <circle cx="360" cy="346" r="5" fill="#e3f2ec"/>
    <rect x="304" y="400" width="26" height="14" rx="5" fill="#0b3d31"/>
    <rect x="390" y="400" width="26" height="14" rx="5" fill="#0b3d31"/>
  </g>
</svg>`);
}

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

    console.log('Splash screens (logo maison + coffre)...');
    for (const target of splashTargets) {
      const buffer = await sharp(splashSvg(target.w, target.h)).png().toBuffer();
      await writePng(path.join(MAIN_RES_DIR, target.dir), 'splash.png', buffer);
      console.log(`  ${target.dir}/splash.png (${target.w}x${target.h})`);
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
