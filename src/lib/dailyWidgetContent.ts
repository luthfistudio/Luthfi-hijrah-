import { QURAN_SURAHS } from '../data/quranMeta';
import { toQuranicSukun } from './arabicFormat';
import { getRandomHadithNoticeSample, type NoticeHadithSample } from './notifications';

export type DailyWidgetContentKind = 'ayat' | 'hadith' | 'doa';

export interface DailyAyatSample {
  id: string;
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  arabic: string;
  latin: string;
  translation: string;
  audio?: string;
}

export interface DailyDoaSample {
  id: string;
  title: string;
  category: string;
  source: string;
  arabic: string;
  latin: string;
  translation: string;
}

export interface DailyInspirationBundle {
  dateKey: string;
  featuredKind: DailyWidgetContentKind;
  ayat: DailyAyatSample;
  hadith: NoticeHadithSample;
  doa: DailyDoaSample;
}

interface RawQuranAyah {
  nomorAyat: number;
  teksArab: string;
  teksLatin: string;
  teksIndonesia: string;
  audio?: string;
}

interface RawDoaItem {
  id: string;
  title: string;
  category: string;
  source: string;
  arabic: string;
  latin: string;
  translation: string;
}

const FALLBACK_AYAT_POOL: DailyAyatSample[] = [
  {
    id: 'quran-2-286',
    surahNumber: 2,
    surahName: 'Al-Baqarah',
    ayahNumber: 286,
    arabic: toQuranicSukun('لَا يُكَلِّفُ اللّٰهُ نَفْسًا اِلَّا وُسْعَهَا'),
    latin: 'Lā yukallifullāhu nafsan illā wus‘ahā.',
    translation: 'Allah tidak membebani seseorang, kecuali menurut kesanggupannya.',
  },
  {
    id: 'quran-94-5',
    surahNumber: 94,
    surahName: 'Al-Insyirah',
    ayahNumber: 5,
    arabic: toQuranicSukun('فَاِنَّ مَعَ الْعُسْرِ يُسْرًاۙ'),
    latin: 'Fa inna ma‘al-‘usri yusrā(n).',
    translation: 'Maka, sesungguhnya beserta kesulitan ada kemudahan.',
  },
  {
    id: 'quran-13-28',
    surahNumber: 13,
    surahName: "Ar-Ra'd",
    ayahNumber: 28,
    arabic: toQuranicSukun('اَلَا بِذِكْرِ اللّٰهِ تَطْمَىِٕنُّ الْقُلُوْبُ ۗ'),
    latin: 'Alā biżikrillāhi taṭma’innul-qulūb(u).',
    translation: 'Ingatlah, hanya dengan mengingat Allah hati menjadi tenteram.',
  },
  {
    id: 'quran-65-3',
    surahNumber: 65,
    surahName: 'Ath-Thalaq',
    ayahNumber: 3,
    arabic: toQuranicSukun('وَمَنْ يَّتَوَكَّلْ عَلَى اللّٰهِ فَهُوَ حَسْبُهٗ ۗ'),
    latin: 'Wa may yatawakkal ‘alallāhi fa huwa ḥasbuh(ū).',
    translation: 'Siapa yang bertawakal kepada Allah, niscaya Allah akan mencukupkan (keperluan)-nya.',
  },
];

const FALLBACK_DOA_POOL: DailyDoaSample[] = [
  {
    id: 'doa-sapu-jagat',
    title: 'Doa Kebaikan Dunia & Akhirat',
    category: "Doa Al-Qur'an",
    source: 'QS. Al-Baqarah: 201',
    arabic: toQuranicSukun('رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ'),
    latin: 'Rabbanā ātinā fid-dunyā ḥasanatan wa fil-ākhirati ḥasanatan wa qinā ‘ażāban-nār.',
    translation:
      'Ya Tuhan kami, berilah kami kebaikan di dunia dan kebaikan di akhirat, serta lindungilah kami dari siksa neraka.',
  },
  {
    id: 'doa-keteguhan-hati',
    title: 'Doa Keteguhan Hidayah',
    category: "Doa Al-Qur'an",
    source: 'QS. Ali Imran: 8',
    arabic: toQuranicSukun('رَبَّنَا لَا تُزِغْ قُلُوْبَنَا بَعْدَ اِذْ هَدَيْتَنَا وَهَبْ لَنَا مِنْ لَّدُنْكَ رَحْمَةً'),
    latin: 'Rabbanā lā tuzigh qulūbanā ba‘da iż hadaitanā wa hab lanā mil-ladunka raḥmah.',
    translation:
      'Ya Tuhan kami, janganlah Engkau jadikan hati kami condong kepada kesesatan sesudah Engkau beri petunjuk kepada kami.',
  },
  {
    id: 'doa-ilmu-rezeki',
    title: 'Doa Ilmu, Rezeki Halal & Amal Diterima',
    category: 'Dzikir Pagi & Petang',
    source: 'HR. Ibnu Majah No. 925',
    arabic: toQuranicSukun('اَللّٰهُمَّ اِنِّيْ اَسْاَلُكَ عِلْمًا نَافِعًا وَّرِزْقًا طَيِّبًا وَّعَمَلًا مُّتَقَبَّلًا'),
    latin: 'Allāhumma innī as-aluka ‘ilman nāfi‘an wa rizqan ṭayyiban wa ‘amalan mutaqabbalan.',
    translation:
      'Ya Allah, aku memohon kepada-Mu ilmu yang bermanfaat, rezeki yang baik (halal), dan amal yang diterima.',
  },
];

let quranAyatCache: DailyAyatSample[] | null = null;
let hadithPoolCache: NoticeHadithSample[] | null = null;
let doaPoolCache: DailyDoaSample[] | null = null;

function hashDateSeed(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function getLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

async function loadQuranAyatPool(): Promise<DailyAyatSample[]> {
  if (quranAyatCache && quranAyatCache.length > 0) return quranAyatCache;
  try {
    const resp = await fetch('/data/quran-core.json');
    if (resp.ok) {
      const json = (await resp.json()) as Record<string, RawQuranAyah[]>;
      const list: DailyAyatSample[] = [];
      for (const [surahStr, ayahs] of Object.entries(json)) {
        const surahNumber = Number.parseInt(surahStr, 10);
        const meta = QURAN_SURAHS.find((s) => s.number === surahNumber);
        const surahName = meta?.nameLatin || `Surah ${surahNumber}`;
        for (const a of ayahs || []) {
          if (a.teksArab && a.teksIndonesia && a.teksIndonesia.length <= 280) {
            list.push({
              id: `quran-${surahNumber}-${a.nomorAyat}`,
              surahNumber,
              surahName,
              ayahNumber: a.nomorAyat,
              arabic: toQuranicSukun(a.teksArab),
              latin: a.teksLatin || '',
              translation: a.teksIndonesia,
              audio: a.audio,
            });
          }
        }
      }
      if (list.length > 0) {
        quranAyatCache = list;
        return list;
      }
    }
  } catch {
    // use fallback below
  }
  return FALLBACK_AYAT_POOL;
}

async function loadHadithPool(): Promise<NoticeHadithSample[]> {
  if (hadithPoolCache && hadithPoolCache.length > 0) return hadithPoolCache;
  try {
    const resp = await fetch('/data/hadith-notice-pool.json');
    if (resp.ok) {
      const parsed = (await resp.json()) as NoticeHadithSample[];
      const valid = parsed.filter((x) => x && x.translation && x.narrator && x.book);
      if (valid.length > 0) {
        hadithPoolCache = valid;
        return valid;
      }
    }
  } catch {
    // fallback below
  }
  const single = await getRandomHadithNoticeSample();
  return [single];
}

async function loadDoaPool(): Promise<DailyDoaSample[]> {
  if (doaPoolCache && doaPoolCache.length > 0) return doaPoolCache;
  try {
    const resp = await fetch('/data/doa-1000.json');
    if (resp.ok) {
      const parsed = (await resp.json()) as RawDoaItem[];
      const concise = parsed.filter(
        (d) =>
          d &&
          d.title &&
          d.translation &&
          d.arabic &&
          d.translation.length <= 290,
      );
      const source = concise.length > 0 ? concise : parsed;
      const mapped: DailyDoaSample[] = source.map((d) => ({
        id: d.id,
        title: d.title,
        category: d.category,
        source: d.source,
        arabic: toQuranicSukun(d.arabic),
        latin: d.latin || '',
        translation: d.translation,
      }));
      if (mapped.length > 0) {
        doaPoolCache = mapped;
        return mapped;
      }
    }
  } catch {
    // fallback below
  }
  return FALLBACK_DOA_POOL;
}

const DAILY_STORAGE_KEY = 'luthfi_hijrah_daily_widget_v1';

export async function getDailyInspirationBundle(
  dateKey: string,
  shuffleSalt = 0,
): Promise<DailyInspirationBundle> {
  // Check localStorage cache when shuffleSalt === 0 for instant zero-flash load on the same date
  if (shuffleSalt === 0) {
    try {
      const raw = localStorage.getItem(DAILY_STORAGE_KEY);
      if (raw) {
        const saved = JSON.parse(raw) as DailyInspirationBundle;
        if (saved && saved.dateKey === dateKey && saved.ayat && saved.hadith && saved.doa) {
          return {
            ...saved,
            ayat: { ...saved.ayat, arabic: toQuranicSukun(saved.ayat.arabic) },
            doa: { ...saved.doa, arabic: toQuranicSukun(saved.doa.arabic) },
          };
        }
      }
    } catch {
      // ignore storage errors
    }
  }

  const [ayats, hadiths, doas] = await Promise.all([
    loadQuranAyatPool(),
    loadHadithPool(),
    loadDoaPool(),
  ]);

  const saltTag = shuffleSalt > 0 ? `-shuffle-${shuffleSalt}-${Date.now()}` : '';
  const ayatSeed = hashDateSeed(`ayat-${dateKey}${saltTag}`);
  const hadithSeed = hashDateSeed(`hadith-${dateKey}${saltTag}`);
  const doaSeed = hashDateSeed(`doa-${dateKey}${saltTag}`);
  const kindSeed = hashDateSeed(`kind-${dateKey}`);
  const kinds: DailyWidgetContentKind[] = ['ayat', 'hadith', 'doa'];

  const bundle: DailyInspirationBundle = {
    dateKey,
    featuredKind: kinds[kindSeed % kinds.length],
    ayat: ayats[ayatSeed % ayats.length] || FALLBACK_AYAT_POOL[0],
    hadith: hadiths[hadithSeed % hadiths.length],
    doa: doas[doaSeed % doas.length] || FALLBACK_DOA_POOL[0],
  };

  if (shuffleSalt === 0) {
    try {
      localStorage.setItem(DAILY_STORAGE_KEY, JSON.stringify(bundle));
    } catch {
      // ignore quota error
    }
  }

  return bundle;
}
