import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.doudizhu.cardgame',
  appName: '轻弈游乐厅',
  webDir: 'dist',
  android: {
    backgroundColor: '#0a291b',
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#0a291b',
      overlaysWebView: true,
    },
  },
};

export default config;
