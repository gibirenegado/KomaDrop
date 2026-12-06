import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.komadrop.app',
  appName: 'KomaDrop',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_komadrop',
      iconColor: '#8B5CF6',
      sound: 'default',
    },
  },
};

export default config;
