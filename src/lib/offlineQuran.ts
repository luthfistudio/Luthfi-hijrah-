export interface QuranAyah {
  nomorAyat: number;
  teksArab: string;
  teksLatin: string;
  teksIndonesia: string;
  audio?: string;
}

const DB_NAME = 'luthfi_hijrah_quran_db';
const STORE_NAME = 'surahs';
const DB_VERSION = 1;
const LS_PREFIX = 'luthfi_quran_surah_v1_';

function openQuranDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  return new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export async function getSurahOffline(surahNumber: number): Promise<QuranAyah[] | null> {
  const db = await openQuranDb();
  if (db) {
    try {
      const res = await new Promise<QuranAyah[] | null>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).get(String(surahNumber));
        req.onsuccess = () => {
          resolve(Array.isArray(req.result) ? (req.result as QuranAyah[]) : null);
        };
        req.onerror = () => resolve(null);
      });
      if (res && res.length > 0) return res;
    } catch {
      // fallback below
    }
  }

  try {
    const raw = localStorage.getItem(`${LS_PREFIX}${surahNumber}`);
    if (raw) {
      const parsed = JSON.parse(raw) as QuranAyah[];
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}

export async function saveSurahOffline(surahNumber: number, ayahs: QuranAyah[]): Promise<void> {
  if (!Array.isArray(ayahs) || ayahs.length === 0) return;
  const db = await openQuranDb();
  if (db) {
    try {
      await new Promise<void>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        tx.objectStore(STORE_NAME).put(ayahs, String(surahNumber));
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
      });
    } catch {
      // ignore idb write issue
    }
  }

  // Keep small surahs mirrored or rely on IDB for larger sets without blowing quota
  try {
    if (ayahs.length <= 45) {
      localStorage.setItem(`${LS_PREFIX}${surahNumber}`, JSON.stringify(ayahs));
    }
  } catch {
    // ignore quota exceeded
  }
}

export async function getCachedSurahNumbers(): Promise<number[]> {
  const nums = new Set<number>();
  const db = await openQuranDb();
  if (db) {
    try {
      const keys = await new Promise<IDBValidKey[]>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const req = tx.objectStore(STORE_NAME).getAllKeys();
        req.onsuccess = () => resolve(req.result || []);
        req.onerror = () => resolve([]);
      });
      for (const k of keys) {
        const n = Number(k);
        if (Number.isInteger(n) && n >= 1 && n <= 114) nums.add(n);
      }
    } catch {
      // ignore
    }
  }

  try {
    for (let i = 1; i <= 114; i += 1) {
      if (localStorage.getItem(`${LS_PREFIX}${i}`)) nums.add(i);
    }
  } catch {
    // ignore
  }

  return Array.from(nums).sort((a, b) => a - b);
}

export async function fetchSurahFromNetwork(surahNumber: number): Promise<QuranAyah[] | null> {
  try {
    const resp = await fetch(`https://equran.id/api/v2/surat/${surahNumber}`);
    if (resp.ok) {
      const json = (await resp.json()) as {
        data?: {
          ayat?: Array<{
            nomorAyat: number;
            teksArab: string;
            teksLatin: string;
            teksIndonesia: string;
            audio?: Record<string, string>;
          }>;
        };
      };
      const list = (json.data?.ayat || []).map((a) => ({
        nomorAyat: a.nomorAyat,
        teksArab: a.teksArab,
        teksLatin: a.teksLatin,
        teksIndonesia: a.teksIndonesia,
        audio: a.audio?.['05'] || a.audio?.['01'] || '',
      }));
      if (list.length > 0) return list;
    }
  } catch {
    // fallback next
  }

  try {
    const fbResp = await fetch(
      `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,en.transliteration,id.indonesian`,
    );
    if (fbResp.ok) {
      const fbJson = (await fbResp.json()) as {
        data?: Array<{ ayahs: Array<{ numberInSurah: number; text: string }> }>;
      };
      const ar = fbJson.data?.[0]?.ayahs || [];
      const lat = fbJson.data?.[1]?.ayahs || [];
      const idn = fbJson.data?.[2]?.ayahs || [];
      const list: QuranAyah[] = ar.map((item, idx) => ({
        nomorAyat: item.numberInSurah,
        teksArab: item.text,
        teksLatin: lat[idx]?.text || '',
        teksIndonesia: idn[idx]?.text || '',
      }));
      if (list.length > 0) return list;
    }
  } catch {
    // ignore
  }

  return null;
}

let seededCore = false;
export async function seedCoreSurahsOffline(): Promise<number[]> {
  if (!seededCore) {
    try {
      const resp = await fetch('/data/quran-core.json');
      if (resp.ok) {
        const coreData = (await resp.json()) as Record<string, QuranAyah[]>;
        await Promise.all(
          Object.entries(coreData).map(([key, ayahs]) =>
            saveSurahOffline(Number(key), ayahs),
          ),
        );
      }
      seededCore = true;
    } catch {
      // ignore if fetch failed
    }
  }
  return getCachedSurahNumbers();
}

let autoCachingInProgress = false;
export async function backgroundAutoCacheAllSurahs(): Promise<void> {
  if (autoCachingInProgress) return;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return;
  autoCachingInProgress = true;
  try {
    await seedCoreSurahsOffline();
    const existing = new Set(await getCachedSurahNumbers());
    if (existing.size >= 114) return;

    const missing: number[] = [];
    for (let i = 1; i <= 114; i += 1) {
      if (!existing.has(i)) missing.push(i);
    }

    const batchSize = 3;
    for (let i = 0; i < missing.length; i += batchSize) {
      if (typeof navigator !== 'undefined' && navigator.onLine === false) break;
      const batch = missing.slice(i, i + batchSize);
      await Promise.all(
        batch.map(async (num) => {
          const list = await fetchSurahFromNetwork(num);
          if (list && list.length > 0) {
            await saveSurahOffline(num, list);
            existing.add(num);
          }
        }),
      );
      if (typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('lh-quran-cached-updated'));
      }
    }
  } catch {
    // Silent background cache; user can retry anytime in Al-Qur'an tab
  } finally {
    autoCachingInProgress = false;
  }
}
