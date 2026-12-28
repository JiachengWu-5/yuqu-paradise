import { StrictMode, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import './index.css';
import { Opening } from './games/birds/Conservation';
import './ui/theme.css';
import { App } from './App';

// Register offline PWA Service Worker on Web / iOS Safari / Mac Safari (skip inside native Capacitor WebView)
if (
  typeof window !== 'undefined' &&
  import.meta.env.PROD &&
  'serviceWorker' in navigator &&
  !Capacitor.isNativePlatform() &&
  (window.location.protocol === 'http:' || window.location.protocol === 'https:')
) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {
      // Ignore registration issues on unsupported local HTTP origins
    });
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<Opening />}>
      <App />
    </Suspense>
  </StrictMode>,
);
