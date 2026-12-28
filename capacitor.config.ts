import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.doudizhu.cardgame',
  appName: '羽趣乐园',
  webDir: 'dist',
  android: {
    backgroundColor: '#153f3c',
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#153f3c',
      overlaysWebView: true,
    },
  },
};

export default config;
