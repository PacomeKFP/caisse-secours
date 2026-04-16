import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.caissesecours.collecte',
  appName: 'Caisse Secours Collecte',
  webDir: 'dist',
  server: {
    url: 'http://10.245.121.144:5173',
    cleartext: true
  }
};

export default config;
