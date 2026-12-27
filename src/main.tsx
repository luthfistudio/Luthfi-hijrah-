import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { Capacitor } from '@capacitor/core';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthProvider } from './contexts/AuthContext';
import { AppConfigProvider } from './contexts/AppConfigContext';
import './index.css';

function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

async function cleanupNativeServiceWorker(): Promise<void> {
  try {
    const hadController =
      'serviceWorker' in navigator && Boolean(navigator.serviceWorker.controller);
    let unregisteredAny = false;

    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      for (const reg of registrations) {
        const ok = await reg.unregister();
        if (ok) unregisteredAny = true;
      }
    }

    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
    }

    const reloadFlag = 'luthfi_hijrah_sw_cleaned_once';
    if ((hadController || unregisteredAny) && !sessionStorage.getItem(reloadFlag)) {
      sessionStorage.setItem(reloadFlag, '1');
      window.location.reload();
    }
  } catch {
    // Safely ignore if WebView restricts SW or Cache Storage APIs
  }
}

if (isNativeApp()) {
  void cleanupNativeServiceWorker();
} else {
  try {
    registerSW({ immediate: true });
  } catch {
    // Ignore SW registration failure on unsupported browsers
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  try {
    createRoot(rootEl).render(
      <StrictMode>
        <ErrorBoundary>
          <AuthProvider>
            <AppConfigProvider>
              <App />
            </AppConfigProvider>
          </AuthProvider>
        </ErrorBoundary>
      </StrictMode>,
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    rootEl.setAttribute('data-lh-error', '1');
    rootEl.textContent = `Gagal memulai aplikasi: ${msg}`;
  }
}

