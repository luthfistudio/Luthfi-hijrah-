import { isNativeMobileApp } from './nativeAdzanScheduler';

let inMemorySessionToken: string | null = null;

export function getSessionToken(): string | null {
  return inMemorySessionToken;
}

export function setSessionToken(token: string | null | undefined): void {
  inMemorySessionToken = typeof token === 'string' && token.trim() ? token.trim() : null;
}

export function getApiBaseUrl(): string {
  const configured = (import.meta.env.VITE_API_BASE_URL || '').trim().replace(/\/+$/, '');
  if (configured) {
    return configured;
  }
  return '';
}

export function isApiConfiguredForCurrentPlatform(): boolean {
  if (!isNativeMobileApp()) return true;
  return Boolean(getApiBaseUrl());
}

/**
 * When running inside the standalone Android APK without a separate public Express
 * backend URL (`VITE_API_BASE_URL`), authenticate directly against Firebase Auth
 * and sync user data with Cloud Firestore over HTTPS.
 */
export function shouldUseFirebaseDirectAuth(): boolean {
  return isNativeMobileApp() && !isApiConfiguredForCurrentPlatform();
}

export function buildApiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  if (!isNativeMobileApp()) {
    return normalizedPath;
  }
  const base = getApiBaseUrl();
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

export function buildAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'LuthfiHijrahApp',
    ...(extra || {}),
  };
  if (inMemorySessionToken && !headers.Authorization) {
    headers.Authorization = `Bearer ${inMemorySessionToken}`;
  }
  return headers;
}

export const SERVER_NOT_CONFIGURED_MSG =
  'Alamat server akun online (VITE_API_BASE_URL) belum dihubungkan pada build APK ini. Publikasikan server aplikasi ke domain publik lalu atur VITE_API_BASE_URL di GitHub Variables/Secrets sebelum membangun ulang APK.';

export const SERVER_UNREACHABLE_HTML_MSG =
  'Server akun tidak dapat diakses langsung dari APK (respons bukan JSON). Pastikan URL VITE_API_BASE_URL mengarah ke server publik yang aktif tanpa pengalihan halaman login.';

export async function parseApiJson<T>(resp: Response, fallbackMsg: string): Promise<T> {
  const contentType = (resp.headers.get('content-type') || '').toLowerCase();
  if (!contentType.includes('application/json')) {
    if (isNativeMobileApp() && !getApiBaseUrl()) {
      throw new Error(SERVER_NOT_CONFIGURED_MSG);
    }
    throw new Error(SERVER_UNREACHABLE_HTML_MSG);
  }
  try {
    return (await resp.json()) as T;
  } catch {
    throw new Error(fallbackMsg);
  }
}
