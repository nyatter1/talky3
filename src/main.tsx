import {createRoot} from 'react-dom/client';
import {registerSW} from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

if (import.meta.env.PROD) {
  registerSW({immediate: true});
} else if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then(async (registrations) => {
      if (registrations.length === 0) return;
      const hadController = Boolean(navigator.serviceWorker.controller);
      await Promise.all(registrations.map((reg) => reg.unregister()));
      if ('caches' in window) {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((k) => k.includes('workbox') || k.includes('app-chunks'))
            .map((k) => caches.delete(k)),
        );
      }
      if (hadController && !sessionStorage.getItem('talky_dev_sw_purged')) {
        sessionStorage.setItem('talky_dev_sw_purged', '1');
        window.location.reload();
      }
    })
    .catch(() => {
      // Ignore SW cleanup errors in restricted contexts
    });
}

createRoot(document.getElementById('root')!).render(<App />);
