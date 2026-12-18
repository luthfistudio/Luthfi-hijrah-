import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.luthfihijrah.app',
  appName: 'Luthfi Hijrah',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'https',
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#044E3B',
      sound: 'adzan_alarm.mp3',
      presentationOptions: ['badge', 'sound', 'banner', 'list'],
    },
  },
};

export default config;
