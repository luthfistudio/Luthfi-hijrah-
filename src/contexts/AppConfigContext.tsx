import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { useAuth } from './AuthContext';
import {
  aggregateLeaderboard,
  type AppGlobalConfig,
  applyAppThemeAndBrand,
  DEFAULT_APP_CONFIG,
  type DonorBoardEntry,
  type LeaderboardRow,
  sanitizeAppConfig,
} from '../lib/appConfig';
import { buildApiUrl, buildAuthHeaders, isApiConfiguredForCurrentPlatform } from '../lib/apiClient';
import { setCustomAdzanIntroText } from '../lib/audioEngine';
import { db } from '../lib/firebase';
import { setCustomNoticeAudioText } from '../lib/notifications';

const STORAGE_KEY = 'luthfi_hijrah_global_config';
const COLOR_MODE_KEY = 'ayo_hijrah_user_color_mode';

export type UserColorMode = 'light' | 'dark' | null;

function readCachedColorMode(): UserColorMode {
  try {
    const raw = localStorage.getItem(COLOR_MODE_KEY);
    if (raw === 'light' || raw === 'dark') return raw;
  } catch {
    // ignore storage errors
  }
  return null;
}

interface AppConfigContextValue {
  config: AppGlobalConfig;
  configLoaded: boolean;
  isDarkMode: boolean;
  toggleColorMode: () => void;
  leaderboard: LeaderboardRow[];
  totalVerifiedDonation: number;
  saveGlobalConfig: (partial: Partial<AppGlobalConfig>) => Promise<{
    savedToFirestore: boolean;
    savedToServer: boolean;
  }>;
  refreshGlobalConfig: () => Promise<void>;
  refreshLeaderboard: () => Promise<void>;
}

const AppConfigContext = createContext<AppConfigContextValue | null>(null);

function readCachedConfig(): AppGlobalConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      return sanitizeAppConfig(JSON.parse(raw) as Partial<AppGlobalConfig>);
    }
  } catch {
    // ignore corrupt cache
  }
  return { ...DEFAULT_APP_CONFIG };
}

function writeCachedConfig(cfg: AppGlobalConfig): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
  } catch {
    // ignore quota error
  }
}

function parseTimestampToIso(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string') return val;
  return '';
}

function pickNewerConfig(a: AppGlobalConfig, b: AppGlobalConfig): AppGlobalConfig {
  const ta = a.updatedAt ? Date.parse(a.updatedAt) : 0;
  const tb = b.updatedAt ? Date.parse(b.updatedAt) : 0;
  const validA = Number.isFinite(ta) ? ta : 0;
  const validB = Number.isFinite(tb) ? tb : 0;
  if (validB > validA) return b;
  if (validA > validB) return a;
  if (!a.qrisImageUrl && b.qrisImageUrl) return b;
  if (!a.danaNumber && b.danaNumber) return b;
  return a;
}

export const AppConfigProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { firebaseUser, isOwner, user } = useAuth();
  const [config, setConfig] = useState<AppGlobalConfig>(() => readCachedConfig());
  const [configLoaded, setConfigLoaded] = useState(false);
  const [userColorMode, setUserColorMode] = useState<UserColorMode>(() => readCachedColorMode());

  const [firestoreBoard, setFirestoreBoard] = useState<DonorBoardEntry[]>([]);
  const [serverBoard, setServerBoard] = useState<DonorBoardEntry[]>([]);

  const effectiveThemeId =
    userColorMode === 'dark'
      ? 'midnight'
      : userColorMode === 'light'
        ? config.themeId === 'midnight'
          ? 'emerald'
          : config.themeId
        : config.themeId;

  const isDarkMode = effectiveThemeId === 'midnight';

  const toggleColorMode = useCallback(() => {
    setUserColorMode((prev) => {
      const currentlyDark =
        prev === 'dark'
          ? true
          : prev === 'light'
            ? false
            : config.themeId === 'midnight';
      const next: UserColorMode = currentlyDark ? 'light' : 'dark';
      try {
        localStorage.setItem(COLOR_MODE_KEY, next);
      } catch {
        // ignore storage errors
      }
      return next;
    });
  }, [config.themeId]);

  // Apply theme, font, notice audio wording, document.title & meta tags whenever config or user color mode updates
  useEffect(() => {
    applyAppThemeAndBrand({ ...config, themeId: effectiveThemeId });
    setCustomAdzanIntroText(config.adzanIntroText);
    setCustomNoticeAudioText({
      brandSuffix: config.noticeBrandSuffix,
      introPrefix: config.noticeIntroPrefix,
      logoUrl: config.appLogoUrl,
    });
  }, [config, effectiveThemeId]);

  const mergeIncomingConfig = useCallback((incoming: AppGlobalConfig) => {
    setConfig((prev) => {
      const winner = pickNewerConfig(prev, incoming);
      writeCachedConfig(winner);
      return winner;
    });
  }, []);

  const refreshGlobalConfig = useCallback(async () => {
    if (!isApiConfiguredForCurrentPlatform()) return;
    try {
      const resp = await fetch(buildApiUrl('/api/app-config'), {
        credentials: 'include',
        headers: { 'X-Requested-With': 'LuthfiHijrahApp' },
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { config?: Partial<AppGlobalConfig> };
      if (data.config) {
        mergeIncomingConfig(sanitizeAppConfig(data.config));
      }
    } catch {
      // Offline / API unreachable — keep cached or Firestore config
    } finally {
      setConfigLoaded(true);
    }
  }, [mergeIncomingConfig]);

  const refreshLeaderboard = useCallback(async () => {
    if (!isApiConfiguredForCurrentPlatform()) return;
    try {
      const resp = await fetch(buildApiUrl('/api/donations/leaderboard'), {
        credentials: 'include',
        headers: { 'X-Requested-With': 'LuthfiHijrahApp' },
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { entries?: DonorBoardEntry[] };
      if (Array.isArray(data.entries)) {
        setServerBoard(data.entries);
      }
    } catch {
      // ignore offline error
    }
  }, []);

  // Real-time Cloud Firestore listener for global config
  useEffect(() => {
    let unsub: (() => void) | undefined;
    try {
      const ref = doc(db, 'appConfig', 'global');
      unsub = onSnapshot(
        ref,
        (snap) => {
          if (snap.exists()) {
            const raw = snap.data();
            const normalized = sanitizeAppConfig({
              ...(raw as Partial<AppGlobalConfig>),
              updatedAt: parseTimestampToIso(raw.updatedAt),
            });
            mergeIncomingConfig(normalized);
          }
          setConfigLoaded(true);
        },
        () => {
          setConfigLoaded(true);
        },
      );
    } catch {
      setConfigLoaded(true);
    }
    return () => {
      if (unsub) unsub();
    };
  }, [mergeIncomingConfig]);

  // Real-time Cloud Firestore listener for public Top Donors board (bounded to 100 entries)
  useEffect(() => {
    let unsub: (() => void) | undefined;
    try {
      const q = query(
        collection(db, 'donorBoard'),
        orderBy('amount', 'desc'),
        limit(100),
      );
      unsub = onSnapshot(
        q,
        (snap) => {
          const list: DonorBoardEntry[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              donorName: String(d.donorName || 'Hamba Allah').slice(0, 80),
              amount: Number(d.amount || 0),
              method: d.method === 'dana' ? 'dana' : 'qris',
              message: String(d.message || '').slice(0, 160),
              verifiedAt: parseTimestampToIso(d.verifiedAt),
            });
          });
          setFirestoreBoard(list);
        },
        () => {
          // ignore if offline or rules not deployed yet
        },
      );
    } catch {
      // ignore
    }
    return () => {
      if (unsub) unsub();
    };
  }, []);

  // Fetch Express API config & leaderboard on boot & window focus
  useEffect(() => {
    void refreshGlobalConfig();
    void refreshLeaderboard();
    const onFocus = () => {
      void refreshGlobalConfig();
      void refreshLeaderboard();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [refreshGlobalConfig, refreshLeaderboard]);

  const { leaderboard, totalVerifiedDonation } = useMemo(() => {
    const byId = new Map<string, DonorBoardEntry>();
    for (const item of firestoreBoard) {
      byId.set(item.id, item);
    }
    for (const item of serverBoard) {
      if (!byId.has(item.id)) {
        byId.set(item.id, item);
      }
    }
    const allEntries = Array.from(byId.values());
    const rows = aggregateLeaderboard(allEntries);
    const total = allEntries.reduce(
      (sum, e) => sum + (Number.isFinite(e.amount) && e.amount > 0 ? Math.round(e.amount) : 0),
      0,
    );
    return { leaderboard: rows, totalVerifiedDonation: total };
  }, [firestoreBoard, serverBoard]);

  const saveGlobalConfig = useCallback(
    async (
      partial: Partial<AppGlobalConfig>,
    ): Promise<{ savedToFirestore: boolean; savedToServer: boolean }> => {
      if (!isOwner) {
        throw new Error('Hanya Owner yang dapat mengubah pengaturan global aplikasi.');
      }
      const nextIso = new Date().toISOString();
      const merged = sanitizeAppConfig({
        ...config,
        ...partial,
        updatedAt: nextIso,
        updatedBy: firebaseUser?.uid || user?.uid || 'owner',
      });

      let savedToFirestore = false;
      let savedToServer = false;
      let lastError: string | null = null;

      if (firebaseUser) {
        try {
          const ref = doc(db, 'appConfig', 'global');
          await setDoc(ref, {
            appName: merged.appName,
            appTagline: merged.appTagline,
            appLogoUrl: merged.appLogoUrl,
            themeId: merged.themeId,
            fontId: merged.fontId,
            donationEnabled: merged.donationEnabled,
            donationTitle: merged.donationTitle,
            donationDescription: merged.donationDescription,
            donationMinAmount: merged.donationMinAmount,
            danaNumber: merged.danaNumber,
            danaAccountName: merged.danaAccountName,
            qrisImageUrl: merged.qrisImageUrl,
            qrisMerchantName: merged.qrisMerchantName,
            runningTextEnabled: merged.runningTextEnabled,
            runningText: merged.runningText,
            adzanIntroText: merged.adzanIntroText,
            noticeIntroPrefix: merged.noticeIntroPrefix,
            noticeBrandSuffix: merged.noticeBrandSuffix,
            updatedAt: serverTimestamp(),
            updatedBy: firebaseUser.uid,
          });
          savedToFirestore = true;
        } catch (err) {
          lastError =
            err instanceof Error
              ? err.message
              : 'Gagal menyimpan konfigurasi ke Cloud Firestore.';
        }
      }

      if (isApiConfiguredForCurrentPlatform()) {
        try {
          const sendConfigToServer = async (forceRefreshToken: boolean) => {
            const headers = buildAuthHeaders({
              'Content-Type': 'application/json',
            });
            if (firebaseUser) {
              headers.Authorization = `Bearer ${await firebaseUser.getIdToken(forceRefreshToken)}`;
            }
            return fetch(buildApiUrl('/api/owner/app-config'), {
              method: 'PUT',
              credentials: 'include',
              headers,
              body: JSON.stringify(merged),
            });
          };

          let resp = await sendConfigToServer(false);
          if ((resp.status === 401 || resp.status === 403) && firebaseUser) {
            resp = await sendConfigToServer(true);
          }

          if (resp.ok) {
            const data = (await resp.json()) as { config?: Partial<AppGlobalConfig> };
            if (data.config) {
              const serverSaved = sanitizeAppConfig(data.config);
              setConfig(serverSaved);
              writeCachedConfig(serverSaved);
            }
            savedToServer = true;
          } else {
            const errData = (await resp.json().catch(() => ({}))) as { error?: string };
            const rawErr = errData.error || '';
            if (/format token|algoritma token|tanda tangan token|kedaluwarsa|sesi owner/i.test(rawErr) || resp.status === 401 || resp.status === 403) {
              lastError =
                'Sesi Owner sudah berakhir atau token belum valid. Silakan klik foto profil → Keluar (Logout), lalu masuk kembali menggunakan @TOUWENGS atau Google Owner (ahmadlthfi10@gmail.com).';
            } else {
              lastError = rawErr || lastError || 'Gagal menyimpan konfigurasi ke server.';
            }
          }
        } catch (err) {
          lastError =
            err instanceof Error ? err.message : lastError || 'Server tidak dapat dihubungi.';
        }
      }

      if (!savedToFirestore && !savedToServer) {
        throw new Error(lastError || 'Gagal menyimpan pengaturan aplikasi.');
      }

      setConfig(merged);
      writeCachedConfig(merged);
      return { savedToFirestore, savedToServer };
    },
    [config, firebaseUser, isOwner, user?.uid],
  );

  return (
    <AppConfigContext.Provider
      value={{
        config,
        configLoaded,
        isDarkMode,
        toggleColorMode,
        leaderboard,
        totalVerifiedDonation,
        saveGlobalConfig,
        refreshGlobalConfig,
        refreshLeaderboard,
      }}
    >
      {children}
    </AppConfigContext.Provider>
  );
};

export function useAppConfig(): AppConfigContextValue {
  const ctx = useContext(AppConfigContext);
  if (!ctx) {
    return {
      config: DEFAULT_APP_CONFIG,
      configLoaded: false,
      isDarkMode: false,
      toggleColorMode: () => {},
      leaderboard: [],
      totalVerifiedDonation: 0,
      saveGlobalConfig: async () => ({ savedToFirestore: false, savedToServer: false }),
      refreshGlobalConfig: async () => {},
      refreshLeaderboard: async () => {},
    };
  }
  return ctx;
}
