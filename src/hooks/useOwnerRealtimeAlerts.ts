import { useCallback, useEffect, useRef, useState } from 'react';
import { LocalNotifications } from '@capacitor/local-notifications';
import {
  collection,
  limit,
  onSnapshot,
  orderBy,
  query,
  Timestamp,
} from 'firebase/firestore';
import { useAppConfig } from '../contexts/AppConfigContext';
import { useAuth } from '../contexts/AuthContext';
import { buildApiUrl, buildAuthHeaders, isApiConfiguredForCurrentPlatform } from '../lib/apiClient';
import { formatRupiah } from '../lib/appConfig';
import { db } from '../lib/firebase';
import {
  getNativeNotificationPermission,
  isNativeMobileApp,
} from '../lib/nativeAdzanScheduler';
import {
  dispatchIslamicNotification,
  requestBrowserNotificationPermission,
} from '../lib/notifications';

export type OwnerAlertTargetTab = 'donasi' | 'pengguna';

export interface OwnerAlertItem {
  id: string;
  kind: 'login' | 'donation';
  title: string;
  body: string;
  createdAt: string;
  targetTab: OwnerAlertTargetTab;
  read?: boolean;
}

export interface OwnerAlertPrefs {
  notifyLogin: boolean;
  notifyDonation: boolean;
}

export interface OwnerRealtimeAlertsState {
  prefs: OwnerAlertPrefs;
  updatePrefs: (next: Partial<OwnerAlertPrefs>) => void;
  recentAlerts: OwnerAlertItem[];
  unreadCount: number;
  markAllRead: () => void;
  clearAlerts: () => void;
  activeToast: OwnerAlertItem | null;
  dismissToast: () => void;
  permission: NotificationPermission | 'unsupported';
  requestPermission: () => Promise<NotificationPermission | 'unsupported'>;
  sendTestAlert: (kind?: 'login' | 'donation') => Promise<boolean>;
}

const PREFS_KEY = 'luthfi_hijrah_owner_alert_prefs';
const HISTORY_KEY = 'luthfi_hijrah_owner_alert_history';
const SEEN_DONATIONS_KEY = 'luthfi_hijrah_owner_seen_donations';
const LOGIN_COOLDOWN_MS = 30_000;
const MAX_HISTORY = 20;

const DEFAULT_PREFS: OwnerAlertPrefs = {
  notifyLogin: true,
  notifyDonation: true,
};

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function toEpochMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'string' && val) {
    const ms = Date.parse(val);
    return Number.isFinite(ms) ? ms : 0;
  }
  return 0;
}

export function useOwnerRealtimeAlerts(options: {
  enabled: boolean;
  onNavigateOwner: (tab: OwnerAlertTargetTab) => void;
}): OwnerRealtimeAlertsState {
  const { enabled, onNavigateOwner } = options;
  const { firebaseUser, user } = useAuth();
  const { config } = useAppConfig();

  const [prefs, setPrefs] = useState<OwnerAlertPrefs>(() => ({
    ...DEFAULT_PREFS,
    ...readJson<Partial<OwnerAlertPrefs>>(PREFS_KEY, {}),
  }));
  const [recentAlerts, setRecentAlerts] = useState<OwnerAlertItem[]>(() =>
    readJson<OwnerAlertItem[]>(HISTORY_KEY, []).slice(0, MAX_HISTORY),
  );
  const [activeToast, setActiveToast] = useState<OwnerAlertItem | null>(null);
  const [permission, setPermission] = useState<NotificationPermission | 'unsupported'>(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;
  const onNavigateRef = useRef(onNavigateOwner);
  onNavigateRef.current = onNavigateOwner;
  const appNameRef = useRef(config.appName);
  appNameRef.current = config.appName;

  const toastTimerRef = useRef<number | null>(null);
  const seenDonationsRef = useRef<Set<string>>(
    new Set(readJson<string[]>(SEEN_DONATIONS_KEY, []).slice(-200)),
  );
  const userLastLoginRef = useRef<Map<string, number>>(new Map());
  const userLastAlertAtRef = useRef<Map<string, number>>(new Map());
  const initialUsersReadyRef = useRef(false);
  const initialDonationsReadyRef = useRef(false);

  const persistSeenDonations = useCallback(() => {
    const arr = Array.from(seenDonationsRef.current).slice(-200);
    writeJson(SEEN_DONATIONS_KEY, arr);
  }, []);

  const refreshPermission = useCallback(async () => {
    if (isNativeMobileApp()) {
      const nativePerm = await getNativeNotificationPermission();
      setPermission(nativePerm === 'default' ? 'default' : nativePerm);
      return nativePerm;
    }
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPermission('unsupported');
      return 'unsupported' as const;
    }
    setPermission(Notification.permission);
    return Notification.permission;
  }, []);

  useEffect(() => {
    if (!enabled) return;
    void refreshPermission();
  }, [enabled, refreshPermission]);

  const requestPermission = useCallback(async () => {
    const res = await requestBrowserNotificationPermission();
    setPermission(res);
    return res;
  }, []);

  const updatePrefs = useCallback((next: Partial<OwnerAlertPrefs>) => {
    setPrefs((prev) => {
      const merged = { ...prev, ...next };
      writeJson(PREFS_KEY, merged);
      return merged;
    });
  }, []);

  const markAllRead = useCallback(() => {
    setRecentAlerts((prev) => {
      const updated = prev.map((a) => ({ ...a, read: true }));
      writeJson(HISTORY_KEY, updated);
      return updated;
    });
  }, []);

  const clearAlerts = useCallback(() => {
    setRecentAlerts([]);
    writeJson(HISTORY_KEY, []);
  }, []);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setActiveToast(null);
  }, []);

  const emitAlert = useCallback(
    async (item: Omit<OwnerAlertItem, 'read'>) => {
      const entry: OwnerAlertItem = { ...item, read: false };
      setRecentAlerts((prev) => {
        const next = [entry, ...prev.filter((a) => a.id !== entry.id)].slice(0, MAX_HISTORY);
        writeJson(HISTORY_KEY, next);
        return next;
      });
      setActiveToast(entry);
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
      toastTimerRef.current = window.setTimeout(() => {
        setActiveToast((curr) => (curr?.id === entry.id ? null : curr));
      }, 9000);

      await dispatchIslamicNotification(entry.title, entry.body, `owner-alert-${entry.kind}-${entry.id}`, {
        channel: 'owner',
        reaction: entry.kind === 'donation' ? 'grateful' : 'salam',
        extra: { targetTab: entry.targetTab },
      });
    },
    [],
  );

  const sendTestAlert = useCallback(
    async (kind: 'login' | 'donation' = 'donation') => {
      const perm = await requestPermission();
      const nowIso = new Date().toISOString();
      const testItem: Omit<OwnerAlertItem, 'read'> =
        kind === 'donation'
          ? {
              id: `test_don_${Date.now()}`,
              kind: 'donation',
              title: `Uji Notice Donasi · ${appNameRef.current}`,
              body: `Contoh: Hamba Allah transfer ${formatRupiah(50000)} via QRIS & telah mengirim bukti transfer.`,
              createdAt: nowIso,
              targetTab: 'donasi',
            }
          : {
              id: `test_login_${Date.now()}`,
              kind: 'login',
              title: `Uji Notice Login · ${appNameRef.current}`,
              body: 'Contoh: Ahmad baru masuk ke aplikasi menggunakan Google / WhatsApp.',
              createdAt: nowIso,
              targetTab: 'pengguna',
            };
      await emitAlert(testItem);
      return perm === 'granted' || isNativeMobileApp();
    },
    [emitAlert, requestPermission],
  );

  // Route taps from Android Local Notification banner straight into Panel Owner
  useEffect(() => {
    if (!enabled || !isNativeMobileApp()) return;
    let removeFn: (() => void) | undefined;
    try {
      void LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
        const extra = (event?.notification?.extra || {}) as { targetTab?: string };
        if (extra.targetTab === 'donasi' || extra.targetTab === 'pengguna') {
          onNavigateRef.current(extra.targetTab);
        }
      }).then((handle) => {
        removeFn = () => {
          void handle.remove();
        };
      });
    } catch {
      // ignore if unsupported
    }
    return () => {
      if (removeFn) removeFn();
    };
  }, [enabled]);

  // Real-time Cloud Firestore listeners (bounded to latest 15 docs each for quota safety)
  useEffect(() => {
    if (!enabled || !firebaseUser) return;
    initialUsersReadyRef.current = false;
    initialDonationsReadyRef.current = false;
    userLastLoginRef.current.clear();

    const ownerUid = firebaseUser.uid;
    let unsubUsers: (() => void) | undefined;
    let unsubDonations: (() => void) | undefined;

    try {
      const usersQuery = query(
        collection(db, 'users'),
        orderBy('lastLoginAt', 'desc'),
        limit(15),
      );
      unsubUsers = onSnapshot(
        usersQuery,
        (snap) => {
          if (!initialUsersReadyRef.current) {
            snap.forEach((docSnap) => {
              const d = docSnap.data();
              const uid = String(d.uid || docSnap.id);
              userLastLoginRef.current.set(uid, toEpochMs(d.lastLoginAt));
            });
            initialUsersReadyRef.current = true;
            return;
          }

          if (!prefsRef.current.notifyLogin) {
            snap.forEach((docSnap) => {
              const d = docSnap.data();
              userLastLoginRef.current.set(String(d.uid || docSnap.id), toEpochMs(d.lastLoginAt));
            });
            return;
          }

          const nowMs = Date.now();
          snap.docChanges().forEach((change) => {
            if (change.type !== 'added' && change.type !== 'modified') return;
            const d = change.doc.data();
            const uid = String(d.uid || change.doc.id);
            if (uid === ownerUid) return;

            const nextLoginMs = toEpochMs(d.lastLoginAt);
            const prevLoginMs = userLastLoginRef.current.get(uid) || 0;
            userLastLoginRef.current.set(uid, Math.max(prevLoginMs, nextLoginMs));

            const isNewUser = prevLoginMs === 0;
            const isFreshLogin = nextLoginMs > prevLoginMs + 5000;
            if (!isNewUser && !isFreshLogin) return;

            const lastPinged = userLastAlertAtRef.current.get(uid) || 0;
            if (nowMs - lastPinged < LOGIN_COOLDOWN_MS) return;
            userLastAlertAtRef.current.set(uid, nowMs);

            const name = String(d.displayName || d.username || 'Jamaah').slice(0, 60);
            const method =
              d.loginMethod === 'whatsapp'
                ? 'WhatsApp'
                : d.loginMethod === 'username'
                  ? 'Username'
                  : 'Google';
            const contact =
              d.loginMethod === 'whatsapp' && typeof d.whatsappNumber === 'string'
                ? d.whatsappNumber
                : d.loginMethod === 'username' && typeof d.username === 'string'
                  ? `@${d.username}`
                  : typeof d.email === 'string'
                    ? d.email
                    : '';

            void emitAlert({
              id: `login_${uid}_${nextLoginMs || nowMs}`,
              kind: 'login',
              title: isNewUser
                ? `Jamaah Baru Daftar · ${appNameRef.current}`
                : `Jamaah Login · ${appNameRef.current}`,
              body: `${name}${contact ? ` (${contact})` : ''} baru masuk via ${method}.`,
              createdAt: new Date().toISOString(),
              targetTab: 'pengguna',
            });
          });
        },
        () => {
          // ignore if offline or admins/{uid} not yet active
        },
      );
    } catch {
      // ignore setup errors
    }

    try {
      const donationsQuery = query(
        collection(db, 'donations'),
        orderBy('createdAt', 'desc'),
        limit(15),
      );
      unsubDonations = onSnapshot(
        donationsQuery,
        (snap) => {
          if (!initialDonationsReadyRef.current) {
            snap.forEach((docSnap) => {
              seenDonationsRef.current.add(docSnap.id);
            });
            persistSeenDonations();
            initialDonationsReadyRef.current = true;
            return;
          }

          snap.docChanges().forEach((change) => {
            if (change.type !== 'added' && change.type !== 'modified') return;
            const docId = change.doc.id;
            if (seenDonationsRef.current.has(docId)) return;
            const d = change.doc.data();
            const proof = typeof d.proofImageUrl === 'string' ? d.proofImageUrl : '';
            if (proof.length < 10) return;

            seenDonationsRef.current.add(docId);
            persistSeenDonations();

            if (!prefsRef.current.notifyDonation) return;
            const donorName = String(d.donorName || 'Hamba Allah').slice(0, 60);
            const amount = Number(d.amount || 0);
            const method = d.method === 'dana' ? 'DANA' : 'QRIS';
            const note = typeof d.message === 'string' && d.message.trim()
              ? ` Doa: "${d.message.trim().slice(0, 70)}"`
              : '';

            void emitAlert({
              id: `don_${docId}`,
              kind: 'donation',
              title: `Donasi Masuk ${formatRupiah(amount)}!`,
              body: `${donorName} transfer via ${method} & telah mengirim bukti transfer.${note}`,
              createdAt: new Date().toISOString(),
              targetTab: 'donasi',
            });
          });
        },
        () => {
          // ignore if offline or admins/{uid} not yet active
        },
      );
    } catch {
      // ignore setup errors
    }

    return () => {
      if (unsubUsers) unsubUsers();
      if (unsubDonations) unsubDonations();
    };
  }, [emitAlert, enabled, firebaseUser, persistSeenDonations]);

  // Fallback Express API polling ONLY when Owner uses @touwengs web session (no firebaseUser)
  useEffect(() => {
    if (!enabled || firebaseUser || !isApiConfiguredForCurrentPlatform()) return;
    let active = true;
    let baselineDone = false;
    const seenApiUsers = new Map<string, number>();
    const ownerUid = user?.uid || '';

    const pollOnce = async () => {
      try {
        const headers = buildAuthHeaders();
        const [donResp, usrResp] = await Promise.all([
          fetch(buildApiUrl('/api/owner/donations'), { credentials: 'include', headers }),
          fetch(buildApiUrl('/api/owner/whatsapp-users'), { credentials: 'include', headers }),
        ]);

        if (!active) return;

        if (donResp.ok) {
          const data = (await donResp.json()) as {
            donations?: Array<{
              id: string;
              donorName: string;
              amount: number;
              method: string;
              message?: string;
              proofImageUrl?: string;
            }>;
          };
          const list = data.donations || [];
          if (!baselineDone) {
            for (const d of list) seenDonationsRef.current.add(d.id);
            persistSeenDonations();
          } else if (prefsRef.current.notifyDonation) {
            for (const d of list) {
              if (seenDonationsRef.current.has(d.id)) continue;
              if (!d.proofImageUrl || d.proofImageUrl.length < 10) continue;
              seenDonationsRef.current.add(d.id);
              persistSeenDonations();
              void emitAlert({
                id: `don_${d.id}`,
                kind: 'donation',
                title: `Donasi Masuk ${formatRupiah(d.amount)}!`,
                body: `${d.donorName} transfer via ${d.method === 'dana' ? 'DANA' : 'QRIS'} & telah mengirim bukti transfer.`,
                createdAt: new Date().toISOString(),
                targetTab: 'donasi',
              });
            }
          }
        }

        if (usrResp.ok) {
          const data = (await usrResp.json()) as {
            users?: Array<{
              uid: string;
              displayName: string;
              username?: string;
              phone?: string;
              loginMethod?: string;
              lastLoginAt: string;
            }>;
          };
          const list = data.users || [];
          if (!baselineDone) {
            for (const u of list) seenApiUsers.set(u.uid, toEpochMs(u.lastLoginAt));
          } else if (prefsRef.current.notifyLogin) {
            const nowMs = Date.now();
            for (const u of list) {
              if (u.uid === ownerUid) continue;
              const nextMs = toEpochMs(u.lastLoginAt);
              const prevMs = seenApiUsers.get(u.uid) || 0;
              seenApiUsers.set(u.uid, Math.max(prevMs, nextMs));
              if (prevMs !== 0 && nextMs <= prevMs + 5000) continue;
              const lastPing = userLastAlertAtRef.current.get(u.uid) || 0;
              if (nowMs - lastPing < LOGIN_COOLDOWN_MS) continue;
              userLastAlertAtRef.current.set(u.uid, nowMs);
              void emitAlert({
                id: `login_${u.uid}_${nextMs || nowMs}`,
                kind: 'login',
                title: prevMs === 0
                  ? `Jamaah Baru Daftar · ${appNameRef.current}`
                  : `Jamaah Login · ${appNameRef.current}`,
                body: `${u.displayName}${u.username ? ` (@${u.username})` : u.phone ? ` (${u.phone})` : ''} baru masuk.`,
                createdAt: new Date().toISOString(),
                targetTab: 'pengguna',
              });
            }
          }
        }

        baselineDone = true;
      } catch {
        // ignore offline polling errors
      }
    };

    void pollOnce();
    const timer = window.setInterval(() => {
      void pollOnce();
    }, 25_000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [emitAlert, enabled, firebaseUser, persistSeenDonations, user?.uid]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const unreadCount = recentAlerts.filter((a) => !a.read).length;

  return {
    prefs,
    updatePrefs,
    recentAlerts,
    unreadCount,
    markAllRead,
    clearAlerts,
    activeToast,
    dismissToast,
    permission,
    requestPermission,
    sendTestAlert,
  };
}
