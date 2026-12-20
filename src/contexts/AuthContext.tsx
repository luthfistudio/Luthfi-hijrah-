import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User as FirebaseUser } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';
import {
  buildApiUrl,
  buildAuthHeaders,
  isApiConfiguredForCurrentPlatform,
  parseApiJson,
  setSessionToken,
} from '../lib/apiClient';
import {
  auth,
  db,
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
  lastRead: LastReadProgress | null;
  favoriteHadithIds: string[];
  favoriteDoaIds: string[];
  loginWithUsername: (username: string, password: string) => Promise<void>;
  claimOwnerUsername: (password: string, displayName?: string) => Promise<void>;
  registerWithUsername: (username: string, displayName: string, password: string) => Promise<void>;
  setWhatsAppSession: (user: AppUser, token?: string) => void;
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
  // Drop legacy guest-offline entries so users must authenticate online at least once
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

  const applyServerUser = useCallback(
    (
      serverUser: {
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

  const hydrateExistingGoogleSession = useCallback(async (fbUser: FirebaseUser) => {
    const userRef = doc(db, 'users', fbUser.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const nextUser: AppUser = {
      uid: fbUser.uid,
      username: typeof data.username === 'string' ? data.username : undefined,
      displayName: String(data.displayName || fbUser.displayName || 'Sahabat Hijrah').slice(0, 120),
      email: fbUser.email || undefined,
      emailVerified: fbUser.emailVerified,
      photoURL: fbUser.photoURL || undefined,
      whatsappNumber: typeof data.whatsappNumber === 'string' ? data.whatsappNumber : undefined,
      loginMethod: 'google',
      city: typeof data.city === 'string' ? data.city : undefined,
      lastReadSurah: typeof data.lastReadSurah === 'number' ? data.lastReadSurah : undefined,
      lastReadAyah: typeof data.lastReadAyah === 'number' ? data.lastReadAyah : undefined,
      lastReadSurahName: typeof data.lastReadSurahName === 'string' ? data.lastReadSurahName : undefined,
    };
    setUser(nextUser);
    saveOfflineProfile(nextUser);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      setFirebaseUser(fbUser);
      const cached = readCachedSignedInProfile();

      // Keep existing verified Firebase Owner session alive if already signed in on Web
      if (fbUser && fbUser.emailVerified && !isNativeMobileApp()) {
        try {
          await hydrateExistingGoogleSession(fbUser);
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

      // On native APK without configured public API URL, keep previously online-verified account cached offline
      if (isNativeMobileApp() && !isApiConfiguredForCurrentPlatform()) {
        setUser(cached);
        setAuthReady(true);
        return;
      }

      // Try refreshing session online; if offline or server unreachable, stay signed in with cached profile
      try {
        const resp = await fetch(buildApiUrl('/api/auth/session'), {
          credentials: 'include',
          headers: buildAuthHeaders(),
        });
        const contentType = (resp.headers.get('content-type') || '').toLowerCase();
        if (resp.ok && contentType.includes('application/json')) {
          const data = (await resp.json()) as {
            user: Parameters<typeof applyServerUser>[0];
          };
          applyServerUser(data.user);
        } else if (!contentType.includes('application/json')) {
          // Proxy HTML or offline fallback: preserve cached online-authenticated profile
          setUser(cached);
        } else if (resp.status === 401 && !isNativeMobileApp()) {
          setSessionToken(null);
          setUser(null);
          saveOfflineProfile(null);
        } else {
          // In native APK, keep cached profile when reopening offline (token lives in memory only)
          setUser(cached);
        }
      } catch {
        // Offline mode after login: keep previously authenticated profile active until explicit logout
        setUser(cached);
      }
      setAuthReady(true);
    });

    return unsubscribe;
  }, [applyServerUser, hydrateExistingGoogleSession]);

  const loginWithUsername = async (username: string, password: string) => {
    const resp = await fetch(buildApiUrl('/api/auth/username/login'), {
      method: 'POST',
      credentials: 'include',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ username: username.trim().toLowerCase(), password }),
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
    const resp = await fetch(buildApiUrl('/api/auth/username/register'), {
      method: 'POST',
      credentials: 'include',
      headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ username: username.trim().toLowerCase(), displayName, password }),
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

  const setWhatsAppSession = (waUser: AppUser, token?: string) => {
    if (token) {
      setSessionToken(token);
    }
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
      // If offline inside native app, still update local profile copy so user isn't blocked
      if (isNativeMobileApp() && user) {
        const updated = { ...user, username: cleanUsername, displayName: cleanDisplay };
        setUser(updated);
        saveOfflineProfile(updated);
        return;
      }
      throw err;
    }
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
    } else if (user && isApiConfiguredForCurrentPlatform()) {
      await fetch(buildApiUrl('/api/auth/profile'), {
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

    if (user && isApiConfiguredForCurrentPlatform()) {
      await fetch(buildApiUrl('/api/auth/profile'), {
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
        loginWithUsername,
        claimOwnerUsername,
        registerWithUsername,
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
