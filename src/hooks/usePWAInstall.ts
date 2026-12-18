import { useCallback, useEffect, useState } from 'react';
import { isNativeMobileApp } from '../lib/nativeAdzanScheduler';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface ApkReleaseInfo {
  configured: boolean;
  available: boolean;
  mode?: 'github' | 'custom';
  repo?: string;
  downloadUrl?: string;
  releaseUrl?: string;
  actionsUrl?: string;
  releasesUrl?: string;
  fileName?: string;
  sizeBytes?: number;
  updatedAt?: string;
  reason?: 'not_configured' | 'release_not_found' | 'github_error';
}

const PWA_HIDDEN_STORAGE_KEY = 'luthfi_hijrah_pwa_hidden_v2';
const APK_DOWNLOADED_STORAGE_KEY = 'luthfi_hijrah_apk_downloaded_v1';
const INSTALL_STATE_EVENT = 'luthfi-hijrah-install-state-changed';

function isStandaloneWeb(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (window.navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function readFlag(key: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string, val: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (val) {
      localStorage.setItem(key, '1');
    } else {
      localStorage.removeItem(key);
    }
  } catch {
    // ignore storage errors
  }
}

function emitInstallStateChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(INSTALL_STATE_EVENT));
  }
}

let cachedReleasePromise: Promise<ApkReleaseInfo | null> | null = null;
let cachedReleaseSnapshot: ApkReleaseInfo | null = null;

export async function fetchApkReleaseInfo(forceRefresh = false): Promise<ApkReleaseInfo | null> {
  if (typeof window === 'undefined' || isNativeMobileApp()) {
    return null;
  }
  if (!forceRefresh && cachedReleaseSnapshot) {
    return cachedReleaseSnapshot;
  }
  if (!forceRefresh && cachedReleasePromise) {
    return cachedReleasePromise;
  }

  const reqUrl = forceRefresh ? '/api/app/apk-release?refresh=1' : '/api/app/apk-release';
  cachedReleasePromise = fetch(reqUrl, { credentials: 'include' })
    .then(async (resp) => {
      if (!resp.ok) return null;
      const data = (await resp.json()) as ApkReleaseInfo;
      cachedReleaseSnapshot = data;
      return data;
    })
    .catch(() => null)
    .finally(() => {
      cachedReleasePromise = null;
    });

  return cachedReleasePromise;
}

export function triggerDirectApkDownload(url: string, fileName = 'Luthfi-Hijrah-Android.apk'): void {
  if (typeof document === 'undefined') return;
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function usePWAInstall() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [pwaHidden, setPwaHidden] = useState<boolean>(
    () => isNativeMobileApp() || isStandaloneWeb() || readFlag(PWA_HIDDEN_STORAGE_KEY),
  );
  const [apkDownloaded, setApkDownloaded] = useState<boolean>(
    () => isNativeMobileApp() || readFlag(APK_DOWNLOADED_STORAGE_KEY),
  );
  const [apkRelease, setApkRelease] = useState<ApkReleaseInfo | null>(cachedReleaseSnapshot);
  const [isIOS, setIsIOS] = useState(false);

  const syncFlagsFromStorage = useCallback(() => {
    const native = isNativeMobileApp();
    setPwaHidden(native || isStandaloneWeb() || readFlag(PWA_HIDDEN_STORAGE_KEY));
    setApkDownloaded(native || readFlag(APK_DOWNLOADED_STORAGE_KEY));
    if (cachedReleaseSnapshot) {
      setApkRelease(cachedReleaseSnapshot);
    }
  }, []);

  const markInstalled = useCallback(() => {
    writeFlag(PWA_HIDDEN_STORAGE_KEY, true);
    setPwaHidden(true);
    setDeferredPrompt(null);
    emitInstallStateChange();
  }, []);

  const markApkDownloaded = useCallback(() => {
    writeFlag(APK_DOWNLOADED_STORAGE_KEY, true);
    setApkDownloaded(true);
    emitInstallStateChange();
  }, []);

  const resetDownloadAvailability = useCallback(() => {
    writeFlag(PWA_HIDDEN_STORAGE_KEY, false);
    writeFlag(APK_DOWNLOADED_STORAGE_KEY, false);
    setPwaHidden(isNativeMobileApp() || isStandaloneWeb());
    setApkDownloaded(isNativeMobileApp());
    emitInstallStateChange();
  }, []);

  const refreshApkRelease = useCallback(async () => {
    const next = await fetchApkReleaseInfo(true);
    setApkRelease(next);
    emitInstallStateChange();
    return next;
  }, []);

  useEffect(() => {
    let active = true;
    void fetchApkReleaseInfo(false).then((info) => {
      if (active && info) {
        setApkRelease(info);
      }
    });

    const userAgent = window.navigator.userAgent.toLowerCase();
    setIsIOS(/iphone|ipad|ipod/.test(userAgent));

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      if (!isNativeMobileApp()) {
        writeFlag(PWA_HIDDEN_STORAGE_KEY, false);
        setPwaHidden(false);
      }
    };

    const handleAppInstalled = () => {
      markInstalled();
    };

    const handleStateSync = () => {
      syncFlagsFromStorage();
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);
    window.addEventListener(INSTALL_STATE_EVENT, handleStateSync);

    return () => {
      active = false;
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
      window.removeEventListener(INSTALL_STATE_EVENT, handleStateSync);
    };
  }, [markInstalled, syncFlagsFromStorage]);

  const install = async (): Promise<boolean> => {
    if (!deferredPrompt) return false;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      markInstalled();
      return true;
    }
    return false;
  };

  const downloadApk = (): boolean => {
    if (!apkRelease?.available || !apkRelease.downloadUrl) {
      return false;
    }
    triggerDirectApkDownload(
      apkRelease.downloadUrl,
      apkRelease.fileName || 'Luthfi-Hijrah-Android.apk',
    );
    markApkDownloaded();
    return true;
  };

  const canDownloadApk = Boolean(
    !isNativeMobileApp() && !isIOS && apkRelease?.available && apkRelease.downloadUrl,
  );

  // If public Android APK is available, prioritize APK download & hide once downloaded.
  // Otherwise, fall back to PWA web install & hide once installed/hidden.
  const isInstalled = isNativeMobileApp()
    ? true
    : canDownloadApk
      ? apkDownloaded
      : pwaHidden;

  return {
    isInstallable: !!deferredPrompt,
    isInstalled,
    isIOS,
    canDownloadApk,
    apkRelease,
    apkDownloaded,
    install,
    downloadApk,
    markInstalled,
    markApkDownloaded,
    resetDownloadAvailability,
    refreshApkRelease,
  };
}

export function useOnlineStatus(): boolean {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  return isOnline;
}
