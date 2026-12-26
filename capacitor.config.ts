import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.doudizhu.cardgame',
  appName: '欢乐斗地主',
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
