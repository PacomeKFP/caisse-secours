import type { CapacitorConfig } from '@capacitor/cli';

// Development vs Production configuration
const isDevelopment = process.env.NODE_ENV === 'development';

const config: CapacitorConfig = {
  appId: 'com.caissesecours.collecte.distributed',
  appName: 'Caisse Secours Collecte',
  webDir: 'dist',
  // Only use server URL in development, not for production APK
  ...(isDevelopment && {
    server: {
      url: 'http://10.245.121.144:5173',
      cleartext: true
    }
  })
};

export default config;
