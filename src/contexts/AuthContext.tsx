import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User as FirebaseUser,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  buildApiUrl,
  buildAuthHeaders,
  isApiConfiguredForCurrentPlatform,
  parseApiJson,
  setSessionToken,
  shouldUseFirebaseDirectAuth,
} from '../lib/apiClient';
import {
  auth,
  db,
  OWNER_EMAIL,
} from '../lib/firebase';
import { isNativeMobileApp } from '../lib/nativeAdzanScheduler';

export interface AppUser {
  uid: string;
  username?: string;
  displayName: string;
  email?: string;
  emailVerified?: boolean;
  photoURL?: string;
  whatsappNumber?: string;
  loginMethod: 'google' | 'whatsapp' | 'username';
  isOwner?: boolean;
  city?: string;
  lastReadSurah?: number;
  lastReadAyah?: number;
  lastReadSurahName?: string;
}

export interface LastReadProgress {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  updatedAt: string;
}

interface AuthContextValue {
  user: AppUser | null;
  firebaseUser: FirebaseUser | null;
  authReady: boolean;
  isOwner: boolean;
  canOpenOwnerPanel: boolean;
  isPendingOwnerSetup: boolean;
  refreshOwnerStatus: () => Promise<boolean>;
  lastRead: LastReadProgress | null;
  favoriteHadithIds: string[];
  favoriteDoaIds: string[];
  loginWithUsername: (username: string, password: string) => Promise<void>;
  claimOwnerUsername: (password: string, displayName?: string) => Promise<void>;
  registerWithUsername: (username: string, displayName: string, password: string) => Promise<void>;
  loginWithWhatsAppPassword: (phone: string, password: string) => Promise<void>;
  registerWithWhatsAppPassword: (phone: string, fullName: string, password: string) => Promise<void>;
  setWhatsAppSession: (user: AppUser, token?: string) => void;
  updateUsernameProfile: (username: string, displayName?: string) => Promise<void>;
  updateProfilePhoto: (photoDataUrl: string) => Promise<void>;
  updateWhatsAppNumber: (phone: string) => Promise<void>;
  saveLastRead: (surahNumber: number, surahName: string, ayahNumber: number) => Promise<void>;
  toggleFavoriteHadith: (id: string) => Promise<void>;
  toggleFavoriteDoa: (id: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const OFFLINE_PROFILE_KEY = 'luthfi_hijrah_offline_profile';
const LAST_READ_KEY = 'luthfi_hijrah_last_read';
const FAV_HADITH_KEY = 'luthfi_hijrah_fav_hadith';
const FAV_DOA_KEY = 'luthfi_hijrah_fav_doa';
const SYNTHETIC_EMAIL_DOMAIN = 'akun.luthfihijrah.app';

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function readCachedSignedInProfile(): AppUser | null {
  const raw = readLocalJson<Record<string, unknown> | null>(OFFLINE_PROFILE_KEY, null);
  if (!raw || typeof raw.uid !== 'string' || typeof raw.displayName !== 'string') {
    return null;
  }
  if (raw.loginMethod !== 'username' && raw.loginMethod !== 'whatsapp' && raw.loginMethod !== 'google') {
    localStorage.removeItem(OFFLINE_PROFILE_KEY);
    return null;
  }
  return {
    uid: raw.uid,
    username: typeof raw.username === 'string' ? raw.username : undefined,
    displayName: raw.displayName,
    email: typeof raw.email === 'string' ? raw.email : undefined,
    emailVerified: typeof raw.emailVerified === 'boolean' ? raw.emailVerified : undefined,
    photoURL: typeof raw.photoURL === 'string' ? raw.photoURL : undefined,
    whatsappNumber: typeof raw.whatsappNumber === 'string' ? raw.whatsappNumber : undefined,
    loginMethod: raw.loginMethod,
    isOwner: Boolean(raw.isOwner),
    city: typeof raw.city === 'string' ? raw.city : undefined,
    lastReadSurah: typeof raw.lastReadSurah === 'number' ? raw.lastReadSurah : undefined,
    lastReadAyah: typeof raw.lastReadAyah === 'number' ? raw.lastReadAyah : undefined,
    lastReadSurahName: typeof raw.lastReadSurahName === 'string' ? raw.lastReadSurahName : undefined,
  };
}

function saveOfflineProfile(profile: AppUser | null): void {
  try {
    if (!profile) {
      localStorage.removeItem(OFFLINE_PROFILE_KEY);
      return;
    }
    const safeProfile: AppUser = {
      uid: profile.uid,
      username: profile.username,
      displayName: profile.displayName,
      email: profile.email,
      emailVerified: profile.emailVerified,
      photoURL: profile.photoURL,
      whatsappNumber: profile.whatsappNumber,
      loginMethod: profile.loginMethod,
      isOwner: Boolean(profile.isOwner),
      city: profile.city,
      lastReadSurah: profile.lastReadSurah,
      lastReadAyah: profile.lastReadAyah,
      lastReadSurahName: profile.lastReadSurahName,
    };
    localStorage.setItem(OFFLINE_PROFILE_KEY, JSON.stringify(safeProfile));
  } catch {
    // ignore storage errors
  }
}

function normalizeUsernameInput(input: string): string | null {
  const cleaned = input.trim().toLowerCase();
  if (!/^[a-z0-9_]{3,32}$/.test(cleaned)) return null;
  return cleaned;
}

function normalizePhoneInput(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, '');
  if (!digits) return null;
  let cleaned = digits;
  if (cleaned.startsWith('0')) {
    cleaned = '+62' + cleaned.slice(1);
  } else if (cleaned.startsWith('62')) {
    cleaned = '+' + cleaned;
  } else if (!cleaned.startsWith('+')) {
    cleaned = '+62' + cleaned;
  }
  const justNums = cleaned.replace(/\D/g, '');
  if (justNums.length < 9 || justNums.length > 15) return null;
  return '+' + justNums;
}

function usernameToEmail(username: string): string {
  return `${username}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

function phoneToEmail(normalizedPhone: string): string {
  const digits = normalizedPhone.replace(/\D/g, '');
  return `wa_${digits}@${SYNTHETIC_EMAIL_DOMAIN}`;
}

function deriveSafeUsernameFromPhone(normalizedPhone: string): string {
  const digits = normalizedPhone.replace(/\D/g, '').slice(-10);
  return `wa_${digits}`.slice(0, 32);
}

function mapFirebaseAuthError(err: unknown, mode: 'login' | 'register'): string {
  const code = (err as { code?: string })?.code || '';
  if (code === 'auth/operation-not-allowed') {
    return 'Aktifkan dulu metode "Email/Password" di Firebase Console (Authentication → Sign-in method → Email/Password → Enable). Setelah aktif, APK ini langsung bisa Daftar & Masuk tanpa install ulang.';
  }
  if (code === 'auth/email-already-in-use') {
    return 'Akun ini sudah terdaftar. Silakan pindah ke tab Masuk.';
  }
  if (
    code === 'auth/invalid-credential' ||
    code === 'auth/wrong-password' ||
    code === 'auth/user-not-found'
  ) {
    return mode === 'login'
      ? 'Username / nomor WhatsApp atau kata sandi belum cocok. Jika ini pertama kali masuk di APK, pilih tab Daftar Akun Baru.'
      : 'Tidak dapat membuat akun dengan data tersebut.';
  }
  if (code === 'auth/weak-password') {
    return 'Kata sandi minimal 6 karakter.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Terlalu banyak percobaan. Tunggu beberapa menit lalu coba lagi.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Koneksi internet bermasalah. Pastikan HP terhubung internet saat masuk atau mendaftar pertama kali.';
  }
  if (code === 'auth/invalid-email') {
    return 'Format username atau nomor WhatsApp tidak valid.';
  }
  return err instanceof Error ? err.message : 'Gagal menghubungi layanan akun online.';
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<AppUser | null>(() => {
    if (isNativeMobileApp()) {
      return readCachedSignedInProfile();
    }
    return null;
  });
  const [authReady, setAuthReady] = useState<boolean>(() => {
    if (isNativeMobileApp() && readCachedSignedInProfile()) {
      return true;
    }
    return false;
  });

  const [lastRead, setLastRead] = useState<LastReadProgress | null>(() =>
    readLocalJson<LastReadProgress | null>(LAST_READ_KEY, null),
  );
  const [favoriteHadithIds, setFavoriteHadithIds] = useState<string[]>(() =>
    readLocalJson<string[]>(FAV_HADITH_KEY, []),
  );
  const [favoriteDoaIds, setFavoriteDoaIds] = useState<string[]>(() =>
    readLocalJson<string[]>(FAV_DOA_KEY, []),
  );

  const applyServerUser = useCallback(
    (
      serverUser: {
        uid: string;
        username?: string;
        displayName: string;
        photoURL?: string;
        phone?: string;
        loginMethod: 'username' | 'whatsapp';
        isOwner?: boolean;
        city?: string;
        lastReadSurah?: number;
        lastReadAyah?: number;
        lastReadSurahName?: string;
        favoriteHadithIds?: string[];
        favoriteDoaIds?: string[];
      },
      token?: string,
    ) => {
      if (token) {
        setSessionToken(token);
      }
      const nextUser: AppUser = {
        uid: serverUser.uid,
        username: serverUser.username,
        displayName: serverUser.displayName,
        photoURL: serverUser.photoURL,
        whatsappNumber: serverUser.phone,
        loginMethod: serverUser.loginMethod,
        isOwner: Boolean(serverUser.isOwner),
        city: serverUser.city,
        lastReadSurah: serverUser.lastReadSurah,
        lastReadAyah: serverUser.lastReadAyah,
        lastReadSurahName: serverUser.lastReadSurahName,
      };
      setUser(nextUser);
      saveOfflineProfile(nextUser);

      if (serverUser.lastReadSurah && serverUser.lastReadAyah) {
        const progress: LastReadProgress = {
          surahNumber: serverUser.lastReadSurah,
          ayahNumber: serverUser.lastReadAyah,
          surahName: serverUser.lastReadSurahName || `Surah ${serverUser.lastReadSurah}`,
          updatedAt: new Date().toISOString(),
        };
        setLastRead(progress);
        localStorage.setItem(LAST_READ_KEY, JSON.stringify(progress));
      }
      if (Array.isArray(serverUser.favoriteHadithIds)) {
        setFavoriteHadithIds(serverUser.favoriteHadithIds);
        localStorage.setItem(FAV_HADITH_KEY, JSON.stringify(serverUser.favoriteHadithIds));
      }
      if (Array.isArray(serverUser.favoriteDoaIds)) {
        setFavoriteDoaIds(serverUser.favoriteDoaIds);
        localStorage.setItem(FAV_DOA_KEY, JSON.stringify(serverUser.favoriteDoaIds));
      }
    },
    [],
  );

  const hydrateFromFirestore = useCallback(async (fbUser: FirebaseUser, defaults?: Partial<AppUser>) => {
    const email = fbUser.email || '';
    const inferredMethod: 'google' | 'whatsapp' | 'username' = defaults?.loginMethod
      ? defaults.loginMethod
      : email.startsWith('wa_') && email.endsWith(`@${SYNTHETIC_EMAIL_DOMAIN}`)
        ? 'whatsapp'
        : email.endsWith(`@${SYNTHETIC_EMAIL_DOMAIN}`)
          ? 'username'
          : 'google';

    const userRef = doc(db, 'users', fbUser.uid);
    let snapData: Record<string, unknown> | null = null;
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        snapData = snap.data() as Record<string, unknown>;
      }
    } catch {
      // Offline fallback: hydrate using Firebase Auth profile & defaults below
    }

    let isAdminDocPresent = false;
    try {
      const adminSnap = await getDoc(doc(db, 'admins', fbUser.uid));
      isAdminDocPresent = adminSnap.exists();
    } catch {
      isAdminDocPresent = false;
    }

    if (snapData) {
      const firestorePhoto =
        typeof snapData.photoURL === 'string' ? snapData.photoURL : undefined;
      const nextUser: AppUser = {
        uid: fbUser.uid,
        username:
          typeof snapData.username === 'string' ? snapData.username : defaults?.username,
        displayName: String(
          snapData.displayName || defaults?.displayName || fbUser.displayName || 'Sahabat Hijrah',
        ).slice(0, 120),
        email: email || undefined,
        emailVerified: fbUser.emailVerified,
        photoURL: firestorePhoto !== undefined ? firestorePhoto : (fbUser.photoURL || undefined),
        whatsappNumber:
          typeof snapData.whatsappNumber === 'string'
            ? snapData.whatsappNumber
            : defaults?.whatsappNumber,
        loginMethod:
          snapData.loginMethod === 'google' ||
          snapData.loginMethod === 'whatsapp' ||
          snapData.loginMethod === 'username'
            ? snapData.loginMethod
            : inferredMethod,
        isOwner: isAdminDocPresent,
        city: typeof snapData.city === 'string' ? snapData.city : undefined,
        lastReadSurah:
          typeof snapData.lastReadSurah === 'number' ? snapData.lastReadSurah : undefined,
        lastReadAyah:
          typeof snapData.lastReadAyah === 'number' ? snapData.lastReadAyah : undefined,
        lastReadSurahName:
          typeof snapData.lastReadSurahName === 'string' ? snapData.lastReadSurahName : undefined,
      };
      setUser(nextUser);
      saveOfflineProfile(nextUser);

      if (nextUser.lastReadSurah && nextUser.lastReadAyah) {
        const progress: LastReadProgress = {
          surahNumber: nextUser.lastReadSurah,
          ayahNumber: nextUser.lastReadAyah,
          surahName: nextUser.lastReadSurahName || `Surah ${nextUser.lastReadSurah}`,
          updatedAt: new Date().toISOString(),
        };
        setLastRead(progress);
        localStorage.setItem(LAST_READ_KEY, JSON.stringify(progress));
      }

      try {
        await updateDoc(userRef, {
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // ignore offline or rule mismatch on timestamp ping
      }
    } else {
      const safeUsername =
        defaults?.username ||
        (email.endsWith(`@${SYNTHETIC_EMAIL_DOMAIN}`)
          ? email.split('@')[0].slice(0, 32)
          : undefined);
      const fallbackDisplayName = String(
        defaults?.displayName || fbUser.displayName || safeUsername || 'Sahabat Hijrah',
      ).slice(0, 120);

      const nextUser: AppUser = {
        uid: fbUser.uid,
        username: safeUsername,
        displayName: fallbackDisplayName,
        email: email || undefined,
        emailVerified: fbUser.emailVerified,
        photoURL: fbUser.photoURL || undefined,
        whatsappNumber: defaults?.whatsappNumber,
        loginMethod: inferredMethod,
        isOwner: isAdminDocPresent,
      };

      try {
        await setDoc(userRef, {
          uid: fbUser.uid,
          email: email.slice(0, 160),
          displayName: fallbackDisplayName,
          ...(safeUsername && /^[a-z0-9_]{3,32}$/.test(safeUsername) ? { username: safeUsername } : {}),
          ...(defaults?.whatsappNumber ? { whatsappNumber: defaults.whatsappNumber.slice(0, 32) } : {}),
          loginMethod: inferredMethod,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        });
      } catch {
        // Profile still usable locally/offline if Firestore temporarily unreachable
      }

      setUser(nextUser);
      saveOfflineProfile(nextUser);
    }

    try {
      const favRef = doc(db, 'users', fbUser.uid, 'preferences', 'favorites');
      const favSnap = await getDoc(favRef);
      if (favSnap.exists()) {
        const favData = favSnap.data();
        const hadithList = Array.isArray(favData.favoriteHadithIds)
          ? favData.favoriteHadithIds.filter((x): x is string => typeof x === 'string').slice(0, 200)
          : [];
        const doaList = Array.isArray(favData.favoriteDoaIds)
          ? favData.favoriteDoaIds.filter((x): x is string => typeof x === 'string').slice(0, 200)
          : [];
        setFavoriteHadithIds(hadithList);
        setFavoriteDoaIds(doaList);
        localStorage.setItem(FAV_HADITH_KEY, JSON.stringify(hadithList));
        localStorage.setItem(FAV_DOA_KEY, JSON.stringify(doaList));
      }
    } catch {
      // ignore offline favorites load error
    }
  }, []);

  useEffect(() => {
    const cachedAtStart = readCachedSignedInProfile();
    const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

    const withTimeout = <T,>(promise: Promise<T>, ms: number): Promise<T> =>
      new Promise<T>((resolve, reject) => {
        const timer = window.setTimeout(() => reject(new Error('timeout')), ms);
        promise
          .then((val) => {
            window.clearTimeout(timer);
            resolve(val);
          })
          .catch((err) => {
            window.clearTimeout(timer);
            reject(err);
          });
      });

    // On native APK, if offline and already logged in once, stay immediately in offline mode
    if (isNativeMobileApp() && cachedAtStart && isOffline()) {
      setUser(cachedAtStart);
      setAuthReady(true);
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      const cached = readCachedSignedInProfile();

      // Offline on APK: never wait for Firestore/API network calls after initial login
      if (isNativeMobileApp() && cached && isOffline()) {
        setUser(cached);
        setAuthReady(true);
        return;
      }

      // Hydrate Firebase Auth session (Web owner Google session OR APK direct Firebase account)
      if (fbUser && (shouldUseFirebaseDirectAuth() || fbUser.emailVerified)) {
        try {
          await withTimeout(
            hydrateFromFirestore(fbUser, cached && cached.uid === fbUser.uid ? cached : undefined),
            isNativeMobileApp() ? 3500 : 8000,
          );
          setAuthReady(true);
          return;
        } catch {
          if (cached) {
            setUser(cached);
            setAuthReady(true);
            return;
          }
        }
      }

      // Standalone APK using Firebase direct mode: keep cached profile if offline until explicit logout
      if (shouldUseFirebaseDirectAuth()) {
        setUser(cached);
        setAuthReady(true);
        return;
      }

      // Web/PWA or APK with custom VITE_API_BASE_URL: check Express session online, fall back to cached profile offline
      if (isOffline() && cached) {
        setUser(cached);
        setAuthReady(true);
        return;
      }

      try {
        const resp = await withTimeout(
          fetch(buildApiUrl('/api/auth/session'), {
            credentials: 'include',
            headers: buildAuthHeaders(),
          }),
          isNativeMobileApp() ? 3500 : 8000,
        );
        const contentType = (resp.headers.get('content-type') || '').toLowerCase();
        if (resp.ok && contentType.includes('application/json')) {
          const data = (await resp.json()) as {
            user: Parameters<typeof applyServerUser>[0];
          };
          applyServerUser(data.user);
        } else if (!contentType.includes('application/json')) {
          setUser(cached);
        } else if (resp.status === 401 && !isNativeMobileApp()) {
          setSessionToken(null);
          setUser(null);
          saveOfflineProfile(null);
        } else {
          setUser(cached);
        }
      } catch {
        setUser(cached);
      }
      setAuthReady(true);
    });

    return unsubscribe;
  }, [applyServerUser, hydrateFromFirestore]);

  const loginWithUsername = async (username: string, password: string) => {
    const clean = normalizeUsernameInput(username);
    if (!clean) {
      throw new Error('Username harus 3–32 karakter (huruf, angka, atau garis bawah _).');
    }
    if (password.length < 6) {
      throw new Error('Kata sandi minimal 6 karakter.');
    }

    if (shouldUseFirebaseDirectAuth()) {
      try {
        const cred = await signInWithEmailAndPassword(auth, usernameToEmail(clean), password);
        await hydrateFromFirestore(cred.user, {
          username: clean,
          displayName: cred.user.displayName || clean,
          loginMethod: 'username',
        });
        return;
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err, 'login'));
      }
    }

    const resp = await fetch(buildApiUrl('/api/auth/username/login'), {
      method: 'POST',
      credentials: 'include',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ username: clean, password }),
    });
    const data = await parseApiJson<{
      error?: string;
      needsOwnerClaim?: boolean;
      token?: string;
      user?: Parameters<typeof applyServerUser>[0];
    }>(resp, 'Gagal masuk dengan username.');
    if (!resp.ok || !data.user) {
      const err = new Error(data.error || 'Gagal masuk dengan username.') as Error & {
        needsOwnerClaim?: boolean;
      };
      err.needsOwnerClaim = Boolean(data.needsOwnerClaim);
      throw err;
    }
    applyServerUser(data.user, data.token);
  };

  const claimOwnerUsername = async (password: string, displayName?: string) => {
    if (shouldUseFirebaseDirectAuth()) {
      await registerWithUsername('touwengs', displayName || 'Owner Luthfi Hijrah', password);
      return;
    }
    const resp = await fetch(buildApiUrl('/api/auth/owner/claim'), {
      method: 'POST',
      credentials: 'include',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({
        username: 'touwengs',
        displayName: displayName || 'Owner Luthfi Hijrah',
        password,
      }),
    });
    const data = await parseApiJson<{
      error?: string;
      token?: string;
      user?: Parameters<typeof applyServerUser>[0];
    }>(resp, 'Gagal mengaktifkan akun Owner TOUWENGS.');
    if (!resp.ok || !data.user) {
      throw new Error(data.error || 'Gagal mengaktifkan akun Owner TOUWENGS.');
    }
    applyServerUser(data.user, data.token);
  };

  const registerWithUsername = async (username: string, displayName: string, password: string) => {
    const clean = normalizeUsernameInput(username);
    if (!clean) {
      throw new Error('Username harus 3–32 karakter (huruf, angka, atau garis bawah _).');
    }
    const cleanDisplay = displayName.trim().slice(0, 120);
    if (!cleanDisplay) {
      throw new Error('Nama lengkap wajib diisi.');
    }
    if (password.length < 6) {
      throw new Error('Kata sandi minimal 6 karakter.');
    }

    if (shouldUseFirebaseDirectAuth()) {
      try {
        const cred = await createUserWithEmailAndPassword(auth, usernameToEmail(clean), password);
        await updateProfile(cred.user, { displayName: cleanDisplay }).catch(() => undefined);
        await hydrateFromFirestore(cred.user, {
          username: clean,
          displayName: cleanDisplay,
          loginMethod: 'username',
        });
        return;
      } catch (err) {
        throw new Error(mapFirebaseAuthError(err, 'register'));
      }
    }

    const resp = await fetch(buildApiUrl('/api/auth/username/register'), {
      method: 'POST',
      credentials: 'include',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ username: clean, displayName: cleanDisplay, password }),
    });
    const data = await parseApiJson<{
      error?: string;
      token?: string;
      user?: Parameters<typeof applyServerUser>[0];
    }>(resp, 'Gagal mendaftar username.');
    if (!resp.ok || !data.user) {
      throw new Error(data.error || 'Gagal mendaftar username.');
    }
    applyServerUser(data.user, data.token);
  };

  const loginWithWhatsAppPassword = async (phone: string, password: string) => {
    const normalized = normalizePhoneInput(phone);
    if (!normalized) {
      throw new Error('Nomor WhatsApp tidak valid. Gunakan format seperti 081234567890.');
    }
    if (password.length < 6) {
      throw new Error('Kata sandi minimal 6 karakter.');
    }
    try {
      const cred = await signInWithEmailAndPassword(auth, phoneToEmail(normalized), password);
      await hydrateFromFirestore(cred.user, {
        username: deriveSafeUsernameFromPhone(normalized),
        displayName: cred.user.displayName || 'Sahabat Hijrah',
        whatsappNumber: normalized,
        loginMethod: 'whatsapp',
      });
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err, 'login'));
    }
  };

  const registerWithWhatsAppPassword = async (
    phone: string,
    fullName: string,
    password: string,
  ) => {
    const normalized = normalizePhoneInput(phone);
    if (!normalized) {
      throw new Error('Nomor WhatsApp tidak valid. Gunakan format seperti 081234567890.');
    }
    const cleanDisplay = fullName.trim().slice(0, 120);
    if (!cleanDisplay) {
      throw new Error('Nama lengkap wajib diisi.');
    }
    if (password.length < 6) {
      throw new Error('Kata sandi minimal 6 karakter.');
    }
    try {
      const cred = await createUserWithEmailAndPassword(auth, phoneToEmail(normalized), password);
      await updateProfile(cred.user, { displayName: cleanDisplay }).catch(() => undefined);
      await hydrateFromFirestore(cred.user, {
        username: deriveSafeUsernameFromPhone(normalized),
        displayName: cleanDisplay,
        whatsappNumber: normalized,
        loginMethod: 'whatsapp',
      });
    } catch (err) {
      throw new Error(mapFirebaseAuthError(err, 'register'));
    }
  };

  const setWhatsAppSession = (waUser: AppUser, token?: string) => {
    if (token) {
      setSessionToken(token);
    }
    setUser(waUser);
    saveOfflineProfile(waUser);
  };

  const isFirebaseBackedCurrentUser = Boolean(firebaseUser && user && user.uid === firebaseUser.uid);

  const updateUsernameProfile = async (username: string, displayName?: string) => {
    const cleanUsername = normalizeUsernameInput(username);
    if (!cleanUsername) {
      throw new Error('Username harus 3–32 karakter (hanya huruf kecil, angka, dan _).');
    }
    const cleanDisplay = (displayName ?? user?.displayName ?? cleanUsername).trim().slice(0, 120);

    if (isFirebaseBackedCurrentUser && firebaseUser) {
      const userRef = doc(db, 'users', firebaseUser.uid);
      try {
        await updateDoc(userRef, {
          username: cleanUsername,
          displayName: cleanDisplay,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Keep local copy updated when offline or restricted
      }
      setUser((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, username: cleanUsername, displayName: cleanDisplay };
        saveOfflineProfile(updated);
        return updated;
      });
      return;
    }

    try {
      const resp = await fetch(buildApiUrl('/api/auth/profile'), {
        method: 'PATCH',
        credentials: 'include',
        headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ username: cleanUsername, displayName: cleanDisplay }),
      });
      const data = await parseApiJson<{
        error?: string;
        user?: Parameters<typeof applyServerUser>[0];
      }>(resp, 'Gagal memperbarui username.');
      if (!resp.ok || !data.user) {
        throw new Error(data.error || 'Gagal memperbarui username.');
      }
      applyServerUser(data.user);
    } catch (err) {
      if (isNativeMobileApp() && user) {
        const updated = { ...user, username: cleanUsername, displayName: cleanDisplay };
        setUser(updated);
        saveOfflineProfile(updated);
        return;
      }
      throw err;
    }
  };

  const updateProfilePhoto = async (photoDataUrl: string) => {
    const trimmed = photoDataUrl.trim();
    if (trimmed) {
      if (trimmed.length > 32768) {
        throw new Error('Ukuran foto terlalu besar. Gunakan foto lain (maksimal 32 KB setelah dikompres).');
      }
      const isSafeFormat =
        /^https:\/\/[^\s]+$/i.test(trimmed) ||
        /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed);
      if (!isSafeFormat) {
        throw new Error('Format foto tidak didukung. Gunakan gambar JPG, PNG, atau WebP.');
      }
    }

    if (isFirebaseBackedCurrentUser && firebaseUser) {
      const userRef = doc(db, 'users', firebaseUser.uid);
      try {
        await updateDoc(userRef, {
          photoURL: trimmed,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        throw new Error(
          err instanceof Error
            ? 'Gagal menyimpan foto ke database online. Pastikan HP terhubung internet.'
            : 'Gagal menyimpan foto profil.',
        );
      }
      setUser((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, photoURL: trimmed || undefined };
        saveOfflineProfile(updated);
        return updated;
      });
      return;
    }

    if (user && isApiConfiguredForCurrentPlatform()) {
      const resp = await fetch(buildApiUrl('/api/auth/profile'), {
        method: 'PATCH',
        credentials: 'include',
        headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ photoURL: trimmed }),
      });
      const data = await parseApiJson<{
        error?: string;
        user?: Parameters<typeof applyServerUser>[0];
      }>(resp, 'Gagal menyimpan foto profil.');
      if (!resp.ok || !data.user) {
        throw new Error(data.error || 'Gagal menyimpan foto profil.');
      }
      applyServerUser(data.user);
      return;
    }

    if (user) {
      const updated = { ...user, photoURL: trimmed || undefined };
      setUser(updated);
      saveOfflineProfile(updated);
    }
  };

  const updateWhatsAppNumber = async (phone: string) => {
    const cleaned = phone.trim().slice(0, 32);
    if (isFirebaseBackedCurrentUser && firebaseUser) {
      const userRef = doc(db, 'users', firebaseUser.uid);
      try {
        await updateDoc(userRef, {
          whatsappNumber: cleaned,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Keep local copy updated if offline
      }
      setUser((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, whatsappNumber: cleaned };
        saveOfflineProfile(updated);
        return updated;
      });
    }
  };

  const saveLastRead = async (surahNumber: number, surahName: string, ayahNumber: number) => {
    const progress: LastReadProgress = {
      surahNumber,
      surahName,
      ayahNumber,
      updatedAt: new Date().toISOString(),
    };
    setLastRead(progress);
    localStorage.setItem(LAST_READ_KEY, JSON.stringify(progress));
    setUser((prev) => {
      if (!prev) return prev;
      const updated = {
        ...prev,
        lastReadSurah: surahNumber,
        lastReadAyah: ayahNumber,
        lastReadSurahName: surahName.slice(0, 80),
      };
      saveOfflineProfile(updated);
      return updated;
    });

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return;
    }

    if (isFirebaseBackedCurrentUser && firebaseUser) {
      const userRef = doc(db, 'users', firebaseUser.uid);
      void updateDoc(userRef, {
        lastReadSurah: surahNumber,
        lastReadAyah: ayahNumber,
        lastReadSurahName: surahName.slice(0, 80),
        updatedAt: serverTimestamp(),
      }).catch(() => undefined);
    } else if (user && isApiConfiguredForCurrentPlatform()) {
      void fetch(buildApiUrl('/api/auth/profile'), {
        method: 'PATCH',
        credentials: 'include',
        headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          lastReadSurah: surahNumber,
          lastReadAyah: ayahNumber,
          lastReadSurahName: surahName.slice(0, 80),
        }),
      }).catch(() => undefined);
    }
  };

  const persistFavorites = async (nextHadiths: string[], nextDuas: string[]) => {
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      return;
    }

    if (isFirebaseBackedCurrentUser && firebaseUser) {
      const favRef = doc(db, 'users', firebaseUser.uid, 'preferences', 'favorites');
      try {
        const existingFav = await getDoc(favRef);
        if (existingFav.exists()) {
          void updateDoc(favRef, {
            favoriteHadithIds: nextHadiths.slice(0, 200),
            favoriteDoaIds: nextDuas.slice(0, 200),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        } else {
          void setDoc(favRef, {
            uid: firebaseUser.uid,
            favoriteHadithIds: nextHadiths.slice(0, 200),
            favoriteDoaIds: nextDuas.slice(0, 200),
            updatedAt: serverTimestamp(),
          }).catch(() => undefined);
        }
      } catch {
        // Offline safe: favorites already saved in localStorage
      }
      return;
    }

    if (user && isApiConfiguredForCurrentPlatform()) {
      void fetch(buildApiUrl('/api/auth/profile'), {
        method: 'PATCH',
        credentials: 'include',
        headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          favoriteHadithIds: nextHadiths.slice(0, 200),
          favoriteDoaIds: nextDuas.slice(0, 200),
        }),
      }).catch(() => undefined);
    }
  };

  const toggleFavoriteHadith = async (id: string) => {
    const next = favoriteHadithIds.includes(id)
      ? favoriteHadithIds.filter((item) => item !== id)
      : [...favoriteHadithIds, id].slice(0, 200);
    setFavoriteHadithIds(next);
    localStorage.setItem(FAV_HADITH_KEY, JSON.stringify(next));
    await persistFavorites(next, favoriteDoaIds);
  };

  const toggleFavoriteDoa = async (id: string) => {
    const next = favoriteDoaIds.includes(id)
      ? favoriteDoaIds.filter((item) => item !== id)
      : [...favoriteDoaIds, id].slice(0, 200);
    setFavoriteDoaIds(next);
    localStorage.setItem(FAV_DOA_KEY, JSON.stringify(next));
    await persistFavorites(favoriteHadithIds, next);
  };

  const logout = async () => {
    saveOfflineProfile(null);
    if (isApiConfiguredForCurrentPlatform()) {
      await fetch(buildApiUrl('/api/auth/logout'), {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders(),
      }).catch(() => undefined);
    }
    setSessionToken(null);
    if (auth.currentUser) {
      await signOut(auth).catch(() => undefined);
    }
    setUser(null);
    setFirebaseUser(null);
  };

  const isOwner = Boolean(
    (user?.loginMethod === 'google' &&
      user.email === OWNER_EMAIL &&
      user.emailVerified === true) ||
      (user?.loginMethod === 'username' &&
        user.username?.toLowerCase() === 'touwengs' &&
        user.isOwner === true) ||
      (user?.isOwner === true && Boolean(firebaseUser && user.uid === firebaseUser.uid)),
  );

  // On standalone APK, @touwengs logs in via Firebase Auth synthetic email before admins/{uid} may exist.
  // Allow opening the Owner Panel setup screen (never grants Firestore write privileges until admins/{uid} exists).
  const isPendingOwnerSetup = Boolean(
    !isOwner &&
      user &&
      (user.username?.toLowerCase() === 'touwengs' ||
        firebaseUser?.email?.toLowerCase() === `touwengs@${SYNTHETIC_EMAIL_DOMAIN}`),
  );

  const canOpenOwnerPanel = Boolean(isOwner || isPendingOwnerSetup);

  const refreshOwnerStatus = useCallback(async (): Promise<boolean> => {
    const activeFbUser = firebaseUser || auth.currentUser;
    if (!activeFbUser) return isOwner;
    try {
      const adminSnap = await getDoc(doc(db, 'admins', activeFbUser.uid));
      const exists = adminSnap.exists();
      setUser((prev) => {
        if (!prev) return prev;
        const next: AppUser = { ...prev, isOwner: exists };
        saveOfflineProfile(next);
        return next;
      });
      return exists;
    } catch {
      return isOwner;
    }
  }, [firebaseUser, isOwner]);

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        authReady,
        isOwner,
        canOpenOwnerPanel,
        isPendingOwnerSetup,
        refreshOwnerStatus,
        lastRead,
        favoriteHadithIds,
        favoriteDoaIds,
        loginWithUsername,
        claimOwnerUsername,
        registerWithUsername,
        loginWithWhatsAppPassword,
        registerWithWhatsAppPassword,
        setWhatsAppSession,
        updateUsernameProfile,
        updateProfilePhoto,
        updateWhatsAppNumber,
        saveLastRead,
        toggleFavoriteHadith,
        toggleFavoriteDoa,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth harus digunakan di dalam AuthProvider');
  return ctx;
}
