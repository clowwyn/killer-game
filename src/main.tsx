import { Capacitor } from '@capacitor/core';
import { createRoot } from 'react-dom/client';
import App from '@/App';
import '@/index.css';

const root = document.getElementById('root');
if (!root) throw new Error('Root element #root not found');

// Register the PWA service worker for web builds only. Inside the Android app the
// same files are already bundled locally, so a service worker would only risk stale
// assets after an app update.
if (import.meta.env.PROD && 'serviceWorker' in navigator && !Capacitor.isNativePlatform()) {
  window.addEventListener('load', () => {
    const base = import.meta.env.BASE_URL;
    navigator.serviceWorker.register(`${base}sw.js`, { scope: base }).catch(() => {
      // Offline support is progressive; the app still works without it.
    });
  });
}

createRoot(root).render(<App />);
