import { useCallback, useEffect, useState } from 'react';

function detectStandalone() {
  if (typeof window === 'undefined') return false;
  return Boolean(
    window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true
  );
}

export default function usePwaInstall() {
  const [canNativePrompt, setCanNativePrompt] = useState(() =>
    Boolean(typeof window !== 'undefined' && window.__trustvaultDeferredInstallPrompt)
  );
  const [isInstalled, setIsInstalled] = useState(detectStandalone);
  const [installGuideOpen, setInstallGuideOpen] = useState(false);

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isIos = /iphone|ipad|ipod/i.test(ua);
  const isAndroid = /android/i.test(ua);
  const isSecure = typeof window !== 'undefined' ? Boolean(window.isSecureContext) : true;

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;

    if (window.__trustvaultDeferredInstallPrompt) {
      setCanNativePrompt(true);
    }

    const syncPrompt = () => {
      setCanNativePrompt(Boolean(window.__trustvaultDeferredInstallPrompt));
    };

    const handleBeforeInstall = (e) => {
      e.preventDefault();
      window.__trustvaultDeferredInstallPrompt = e;
      setCanNativePrompt(true);
    };

    const handleAppInstalled = () => {
      window.__trustvaultDeferredInstallPrompt = null;
      setCanNativePrompt(false);
      setIsInstalled(true);
      setInstallGuideOpen(false);
    };

    const standaloneQuery = window.matchMedia?.('(display-mode: standalone)');
    const handleDisplayChange = (e) => {
      if (e.matches) {
        setIsInstalled(true);
      }
    };

    window.addEventListener('trustvault-install-ready', syncPrompt);
    window.addEventListener('trustvault-app-installed', handleAppInstalled);
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);
    standaloneQuery?.addEventListener?.('change', handleDisplayChange);

    return () => {
      window.removeEventListener('trustvault-install-ready', syncPrompt);
      window.removeEventListener('trustvault-app-installed', handleAppInstalled);
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      standaloneQuery?.removeEventListener?.('change', handleDisplayChange);
    };
  }, []);

  const promptInstall = useCallback(async () => {
    const deferred =
      typeof window !== 'undefined' ? window.__trustvaultDeferredInstallPrompt : null;

    if (deferred && typeof deferred.prompt === 'function') {
      try {
        await deferred.prompt();
        const choice = await deferred.userChoice;
        window.__trustvaultDeferredInstallPrompt = null;
        setCanNativePrompt(false);
        if (choice?.outcome === 'accepted') {
          setIsInstalled(true);
          setInstallGuideOpen(false);
          return 'accepted';
        }
        return 'dismissed';
      } catch {
        setInstallGuideOpen(true);
        return 'guide';
      }
    }

    setInstallGuideOpen(true);
    return 'guide';
  }, []);

  return {
    isInstalled,
    canNativePrompt,
    isIos,
    isAndroid,
    isSecure,
    installGuideOpen,
    openInstallGuide: () => setInstallGuideOpen(true),
    closeInstallGuide: () => setInstallGuideOpen(false),
    promptInstall,
  };
}
