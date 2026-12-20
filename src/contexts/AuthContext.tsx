import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User as FirebaseUser,
} from 'firebase/auth';
import {
  doc,
  getDoc,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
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
  loginMethod: 'google' | 'whatsapp' | 'username' | 'local';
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
  lastRead: LastReadProgress | null;
  favoriteHadithIds: string[];
  favoriteDoaIds: string[];
  signInWithGoogle: () => Promise<void>;
  loginWithUsername: (username: string, password: string) => Promise<void>;
  claimOwnerUsername: (password: string, displayName?: string) => Promise<void>;
  registerWithUsername: (username: string, displayName: string, password: string) => Promise<void>;
  continueAsLocalUser: (displayName?: string) => void;
  setWhatsAppSession: (user: AppUser) => void;
  updateUsernameProfile: (username: string, displayName?: string) => Promise<void>;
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
const CSRF_HEADER = { 'X-Requested-With': 'LuthfiHijrahApp' };
const BACKEND_UNAVAILABLE_MSG =
  'Server akun online tidak tersedia di aplikasi Android offline. Gunakan tombol "Masuk Langsung di HP (Offline)" untuk langsung mengakses seluruh fitur ibadah.';

async function parseApiJson<T>(resp: Response, fallbackMsg: string): Promise<T> {
  const contentType = (resp.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    throw new Error(BACKEND_UNAVAILABLE_MSG);
  }
  try {
    return (await resp.json()) as T;
  } catch {
    throw new Error(fallbackMsg);
  }
}

function createLocalUid(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `local_${crypto.randomUUID()}`;
    }
  } catch {
    // fallback below
  }
  return `local_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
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
      isOwner: profile.loginMethod === 'local' ? false : profile.isOwner,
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

function deriveSafeUsername(seed: string, fallbackUid: string): string {
  const cleaned = seed
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  if (cleaned.length >= 3) return cleaned;
  return `user_${fallbackUid.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10)}`;
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [user, setUser] = useState<AppUser | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [lastRead, setLastRead] = useState<LastReadProgress | null>(() =>
    readLocalJson<LastReadProgress | null>(LAST_READ_KEY, null),
  );
  const [favoriteHadithIds, setFavoriteHadithIds] = useState<string[]>(() =>
    readLocalJson<string[]>(FAV_HADITH_KEY, []),
  );
  const [favoriteDoaIds, setFavoriteDoaIds] = useState<string[]>(() =>
    readLocalJson<string[]>(FAV_DOA_KEY, []),
  );

  const applyServerUser = useCallback((serverUser: {
    uid: string;
    username?: string;
    displayName: string;
    phone?: string;
    loginMethod: 'username' | 'whatsapp';
    isOwner?: boolean;
    city?: string;
    lastReadSurah?: number;
    lastReadAyah?: number;
    lastReadSurahName?: string;
    favoriteHadithIds?: string[];
    favoriteDoaIds?: string[];
  }) => {
    const nextUser: AppUser = {
      uid: serverUser.uid,
      username: serverUser.username,
      displayName: serverUser.displayName,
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
  }, []);

  const syncGoogleProfile = useCallback(async (fbUser: FirebaseUser) => {
    const userRef = doc(db, 'users', fbUser.uid);
    let existingSnap;
    try {
      existingSnap = await getDoc(userRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}`);
    }

    const displayName = (fbUser.displayName || fbUser.email?.split('@')[0] || 'Sahabat Hijrah').slice(0, 120);
    const email = (fbUser.email || '').slice(0, 160);
    const photoURL = (fbUser.photoURL || '').slice(0, 512);
    const suggestedUsername = deriveSafeUsername(email.split('@')[0] || displayName, fbUser.uid);

    if (existingSnap && existingSnap.exists()) {
      const data = existingSnap.data();
      const resolvedUsername =
        typeof data.username === 'string' && /^[a-z0-9_]{3,32}$/.test(data.username)
          ? data.username
          : suggestedUsername;

      try {
        await updateDoc(userRef, {
          displayName,
          username: resolvedUsername,
          photoURL,
          lastLoginAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${fbUser.uid}`);
      }

      if (typeof data.lastReadSurah === 'number' && typeof data.lastReadAyah === 'number') {
        const progress: LastReadProgress = {
          surahNumber: data.lastReadSurah,
          ayahNumber: data.lastReadAyah,
          surahName: String(data.lastReadSurahName || `Surah ${data.lastReadSurah}`),
          updatedAt: new Date().toISOString(),
        };
        setLastRead(progress);
        localStorage.setItem(LAST_READ_KEY, JSON.stringify(progress));
      }

      const nextUser: AppUser = {
        uid: fbUser.uid,
        username: resolvedUsername,
        displayName,
        email,
        emailVerified: fbUser.emailVerified,
        photoURL,
        whatsappNumber: typeof data.whatsappNumber === 'string' ? data.whatsappNumber : undefined,
        loginMethod: 'google',
        city: typeof data.city === 'string' ? data.city : undefined,
        lastReadSurah: typeof data.lastReadSurah === 'number' ? data.lastReadSurah : undefined,
        lastReadAyah: typeof data.lastReadAyah === 'number' ? data.lastReadAyah : undefined,
        lastReadSurahName: typeof data.lastReadSurahName === 'string' ? data.lastReadSurahName : undefined,
      };
      setUser(nextUser);
      saveOfflineProfile(nextUser);
    } else {
      try {
        await setDoc(userRef, {
          uid: fbUser.uid,
          email,
          displayName,
          username: suggestedUsername,
          photoURL,
          loginMethod: 'google',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
          lastLoginAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `users/${fbUser.uid}`);
      }

      const nextUser: AppUser = {
        uid: fbUser.uid,
        username: suggestedUsername,
        displayName,
        email,
        emailVerified: fbUser.emailVerified,
        photoURL,
        loginMethod: 'google',
      };
      setUser(nextUser);
      saveOfflineProfile(nextUser);
    }

    const favRef = doc(db, 'users', fbUser.uid, 'preferences', 'favorites');
    try {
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
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `users/${fbUser.uid}/preferences/favorites`);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      if (fbUser && fbUser.emailVerified) {
        try {
          await syncGoogleProfile(fbUser);
        } catch (err) {
          console.error(err);
          const cached = readLocalJson<AppUser | null>(OFFLINE_PROFILE_KEY, null);
          if (cached) setUser(cached);
        }
        setAuthReady(true);
        return;
      }

      if (isNativeMobileApp()) {
        const cached = readLocalJson<AppUser | null>(OFFLINE_PROFILE_KEY, null);
        if (cached && cached.loginMethod === 'local') {
          setUser({ ...cached, isOwner: false });
        } else {
          setUser(cached);
        }
        setAuthReady(true);
        return;
      }

      try {
        const resp = await fetch('/api/auth/session', { credentials: 'include' });
        const contentType = (resp.headers.get('content-type') || '').toLowerCase();
        if (resp.ok && contentType.includes('application/json')) {
          const data = (await resp.json()) as {
            user: {
              uid: string;
              username?: string;
              displayName: string;
              phone?: string;
              loginMethod: 'username' | 'whatsapp';
              isOwner?: boolean;
              city?: string;
              lastReadSurah?: number;
              lastReadAyah?: number;
              lastReadSurahName?: string;
              favoriteHadithIds?: string[];
              favoriteDoaIds?: string[];
            };
          };
          applyServerUser(data.user);
        } else if (!contentType.includes('application/json')) {
          const cached = readLocalJson<AppUser | null>(OFFLINE_PROFILE_KEY, null);
          setUser(cached ? (cached.loginMethod === 'local' ? { ...cached, isOwner: false } : cached) : null);
        } else {
          const cached = readLocalJson<AppUser | null>(OFFLINE_PROFILE_KEY, null);
          if (cached && cached.loginMethod === 'local') {
            setUser({ ...cached, isOwner: false });
          } else {
            setUser(null);
            saveOfflineProfile(null);
          }
        }
      } catch {
        // Offline PWA fallback: keep signed-in profile cached locally until explicit logout
        const cached = readLocalJson<AppUser | null>(OFFLINE_PROFILE_KEY, null);
        setUser(cached ? (cached.loginMethod === 'local' ? { ...cached, isOwner: false } : cached) : null);
      }
      setAuthReady(true);
    });

    return unsubscribe;
  }, [applyServerUser, syncGoogleProfile]);

  const signInWithGoogle = async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        await syncGoogleProfile(result.user);
      }
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/unauthorized-domain' || code === 'auth/operation-not-supported-in-this-environment') {
        throw new Error(
          'Login Google tidak dapat dibuka di dalam APK offline. Silakan gunakan tombol "Masuk Langsung di HP (Offline)" agar bisa langsung memakai seluruh fitur ibadah.',
        );
      }
      if (code === 'auth/popup-blocked') {
        throw new Error('Pop-up Google diblokir browser. Izinkan pop-up atau gunakan metode masuk lain.');
      }
      if (code === 'auth/popup-closed-by-user') {
        throw new Error('Jendela login Google ditutup sebelum selesai.');
      }
      if (code === 'auth/network-request-failed') {
        throw new Error('Koneksi internet bermasalah. Gunakan mode offline di HP bila sedang tanpa internet.');
      }
      throw err;
    }
  };

  const loginWithUsername = async (username: string, password: string) => {
    if (isNativeMobileApp()) {
      throw new Error(BACKEND_UNAVAILABLE_MSG);
    }
    const resp = await fetch('/api/auth/username/login', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...CSRF_HEADER,
      },
      body: JSON.stringify({ username: username.trim().toLowerCase(), password }),
    });
    const data = await parseApiJson<{
      error?: string;
      needsOwnerClaim?: boolean;
      user?: Parameters<typeof applyServerUser>[0];
    }>(resp, 'Gagal masuk dengan username.');
    if (!resp.ok || !data.user) {
      const err = new Error(data.error || 'Gagal masuk dengan username.') as Error & {
        needsOwnerClaim?: boolean;
      };
      err.needsOwnerClaim = Boolean(data.needsOwnerClaim);
      throw err;
    }
    applyServerUser(data.user);
  };

  const claimOwnerUsername = async (password: string, displayName?: string) => {
    if (isNativeMobileApp()) {
      throw new Error(BACKEND_UNAVAILABLE_MSG);
    }
    const resp = await fetch('/api/auth/owner/claim', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...CSRF_HEADER,
      },
      body: JSON.stringify({
        username: 'touwengs',
        displayName: displayName || 'Owner Luthfi Hijrah',
        password,
      }),
    });
    const data = await parseApiJson<{
      error?: string;
      user?: Parameters<typeof applyServerUser>[0];
    }>(resp, 'Gagal mengaktifkan akun Owner TOUWENGS.');
    if (!resp.ok || !data.user) {
      throw new Error(data.error || 'Gagal mengaktifkan akun Owner TOUWENGS.');
    }
    applyServerUser(data.user);
  };

  const registerWithUsername = async (username: string, displayName: string, password: string) => {
    if (isNativeMobileApp()) {
      throw new Error(BACKEND_UNAVAILABLE_MSG);
    }
    const resp = await fetch('/api/auth/username/register', {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...CSRF_HEADER,
      },
      body: JSON.stringify({ username: username.trim().toLowerCase(), displayName, password }),
    });
    const data = await parseApiJson<{
      error?: string;
      user?: Parameters<typeof applyServerUser>[0];
    }>(resp, 'Gagal mendaftar username.');
    if (!resp.ok || !data.user) {
      throw new Error(data.error || 'Gagal mendaftar username.');
    }
    applyServerUser(data.user);
  };

  const continueAsLocalUser = (rawName?: string) => {
    const cleanedName = (rawName || '').trim().slice(0, 60) || 'Sahabat Hijrah';
    const uid = createLocalUid();
    const localUsername = deriveSafeUsername(cleanedName, uid);
    const localUser: AppUser = {
      uid,
      username: localUsername,
      displayName: cleanedName,
      loginMethod: 'local',
      isOwner: false,
    };
    setUser(localUser);
    saveOfflineProfile(localUser);
  };

  const setWhatsAppSession = (waUser: AppUser) => {
    setUser(waUser);
    saveOfflineProfile(waUser);
  };

  const updateUsernameProfile = async (username: string, displayName?: string) => {
    const cleanUsername = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,32}$/.test(cleanUsername)) {
      throw new Error('Username harus 3–32 karakter (hanya huruf kecil, angka, dan _).');
    }
    const cleanDisplay = (displayName ?? user?.displayName ?? cleanUsername).trim().slice(0, 120);

    if (firebaseUser && user?.loginMethod === 'google') {
      const userRef = doc(db, 'users', firebaseUser.uid);
      try {
        await updateDoc(userRef, {
          username: cleanUsername,
          displayName: cleanDisplay,
          updatedAt: serverTimestamp(),
        });
        setUser((prev) => {
          if (!prev) return prev;
          const updated = { ...prev, username: cleanUsername, displayName: cleanDisplay };
          saveOfflineProfile(updated);
          return updated;
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
      return;
    }

    if (user?.loginMethod === 'local' || isNativeMobileApp()) {
      setUser((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, username: cleanUsername, displayName: cleanDisplay, isOwner: false };
        saveOfflineProfile(updated);
        return updated;
      });
      return;
    }

    const resp = await fetch('/api/auth/profile', {
      method: 'PATCH',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
        ...CSRF_HEADER,
      },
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
  };

  const updateWhatsAppNumber = async (phone: string) => {
    const cleaned = phone.trim().slice(0, 32);
    if (firebaseUser && user?.loginMethod === 'google') {
      const userRef = doc(db, 'users', firebaseUser.uid);
      try {
        await updateDoc(userRef, {
          whatsappNumber: cleaned,
          updatedAt: serverTimestamp(),
        });
        setUser((prev) => {
          if (!prev) return prev;
          const updated = { ...prev, whatsappNumber: cleaned };
          saveOfflineProfile(updated);
          return updated;
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
      return;
    }
    if (user?.loginMethod === 'local') {
      setUser((prev) => {
        if (!prev) return prev;
        const updated = { ...prev, whatsappNumber: cleaned, isOwner: false };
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

    if (firebaseUser && user?.loginMethod === 'google') {
      const userRef = doc(db, 'users', firebaseUser.uid);
      try {
        await updateDoc(userRef, {
          lastReadSurah: surahNumber,
          lastReadAyah: ayahNumber,
          lastReadSurahName: surahName.slice(0, 80),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${firebaseUser.uid}`);
      }
    } else if (user && user.loginMethod !== 'local' && !isNativeMobileApp()) {
      await fetch('/api/auth/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...CSRF_HEADER,
        },
        body: JSON.stringify({
          lastReadSurah: surahNumber,
          lastReadAyah: ayahNumber,
          lastReadSurahName: surahName.slice(0, 80),
        }),
      }).catch(() => undefined);
    }
  };

  const persistFavorites = async (nextHadiths: string[], nextDuas: string[]) => {
    if (firebaseUser && user?.loginMethod === 'google') {
      const favRef = doc(db, 'users', firebaseUser.uid, 'preferences', 'favorites');
      try {
        const existingFav = await getDoc(favRef);
        if (existingFav.exists()) {
          await updateDoc(favRef, {
            favoriteHadithIds: nextHadiths.slice(0, 200),
            favoriteDoaIds: nextDuas.slice(0, 200),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(favRef, {
            uid: firebaseUser.uid,
            favoriteHadithIds: nextHadiths.slice(0, 200),
            favoriteDoaIds: nextDuas.slice(0, 200),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `users/${firebaseUser.uid}/preferences/favorites`);
      }
      return;
    }

    if (user && user.loginMethod !== 'local' && !isNativeMobileApp()) {
      await fetch('/api/auth/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          ...CSRF_HEADER,
        },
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
    if (!isNativeMobileApp()) {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
        headers: CSRF_HEADER,
      }).catch(() => undefined);
    }
    if (auth.currentUser) {
      await signOut(auth);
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
        user.isOwner === true),
  );

  return (
    <AuthContext.Provider
      value={{
        user,
        firebaseUser,
        authReady,
        isOwner,
        lastRead,
        favoriteHadithIds,
        favoriteDoaIds,
        signInWithGoogle,
        loginWithUsername,
        claimOwnerUsername,
        registerWithUsername,
        continueAsLocalUser,
        setWhatsAppSession,
        updateUsernameProfile,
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
