import type { CapacitorConfig } from '@capacitor/cli';

// Development vs Production configuration
const isDevelopment = process.env.NODE_ENV === 'development';

// Build flavor configuration (set via build scripts)
const buildFlavor = process.env.BUILD_FLAVOR || 'normal';

// Configuration per flavor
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

const flavorConfig = flavorConfigs[buildFlavor] || flavorConfigs.normal;

const config: CapacitorConfig = {
  webDir: 'dist',
  // Only use server URL in development, not for production APK
  ...(isDevelopment && {
    server: {
      url: 'http://10.245.121.144:5173',
      cleartext: true
    }
  }),
  ...flavorConfig
};

export default config;
