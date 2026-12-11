import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

if (typeof window !== 'undefined') {
  // Capture early install prompt before React mounts
  window.__trustvaultDeferredInstallPrompt = null;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    window.__trustvaultDeferredInstallPrompt = event;
    window.dispatchEvent(new Event('trustvault-install-ready'));
  });
  window.addEventListener('appinstalled', () => {
    window.__trustvaultDeferredInstallPrompt = null;
    window.dispatchEvent(new Event('trustvault-app-installed'));
  });

  if ('serviceWorker' in navigator && window.isSecureContext) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Optional when disabled by browser privacy policy
      });
    });
  }
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
