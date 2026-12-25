import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Coordinates, Qibla } from 'adhan';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Copy,
  Download,
  Languages,
  Maximize2,
  Minimize2,
  Pin,
  RefreshCw,
  ScrollText,
  Smartphone,
  Type,
  Volume2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import type { CityOption } from '../data/cities';
import { QURAN_SURAHS } from '../data/quranMeta';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { toQuranicSukun } from '../lib/arabicFormat';
import { speakArabicLesson } from '../lib/audioEngine';
import {
  speakIndonesianMeaningAudio,
  stopIndonesianMeaningAudio,
} from '../lib/meaningAudio';
import {
  getDailyInspirationBundle,
  getLocalDateKey,
  type DailyInspirationBundle,
  type DailyWidgetContentKind,
} from '../lib/dailyWidgetContent';
import {
  formatIndonesianFullDate,
  getDaySpecialNotes,
  getHijriDate,
} from '../lib/hijriCalendar';
import {
  getNativeWidgetStatus,
  pinNativeAndroidWidget,
  type NativeWidgetKind,
  type NativeWidgetStatus,
} from '../lib/nativeWidgetBridge';
import {
  fetchSurahFromNetwork,
  getCachedSurahNumbers,
  getSurahOffline,
  saveSurahOffline,
  type QuranAyah,
} from '../lib/offlineQuran';
import { MascotSticker } from './MascotSticker';

export interface WidgetPrayerEntry {
  key: string;
  name: string;
  timeFormatted: string;
  isPrayer: boolean;
}

interface HomeWidgetsBoardProps {
  now: Date;
  selectedCity: CityOption;
  nextPrayerName: string;
  nextPrayerTimeFormatted: string;
  countdownText: string;
  prayers: WidgetPrayerEntry[];
  onDetectGps: () => void;
  gpsLoading: boolean;
  onOpenIbadahTool?: (tool: 'praktek' | 'tasbih' | 'kiblat' | 'kalender' | 'pengingat') => void;
  onOpenQuranSurah?: (surahNumber: number, ayahNumber?: number) => void;
}

const QUICK_SURAH_SHORTCUTS = [
  { number: 1, label: 'Al-Fatihah' },
  { number: 36, label: 'Yasin' },
  { number: 18, label: 'Al-Kahfi' },
  { number: 67, label: 'Al-Mulk' },
  { number: 56, label: "Al-Waqi'ah" },
] as const;

const DEFAULT_QURAN_PREVIEW = {
  surahNumber: 1,
  surahName: 'Al-Fatihah',
  ayahNumber: 1,
  arabic: 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ',
  translation: 'Dengan nama Allah Yang Maha Pengasih lagi Maha Penyayang.',
};

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function unwrapAngle(prev: number, next: number): number {
  const delta = ((normalizeDeg(next) - normalizeDeg(prev) + 540) % 360) - 180;
  return prev + delta;
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  const screenAngle = window.screen?.orientation?.angle;
  if (typeof screenAngle === 'number' && !Number.isNaN(screenAngle)) {
    return screenAngle;
  }
  const legacyAngle = (window as Window & { orientation?: number }).orientation;
  if (typeof legacyAngle === 'number' && !Number.isNaN(legacyAngle)) {
    return legacyAngle;
  }
  return 0;
}

function toArabicDigits(num: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num)
    .split('')
    .map((d) => digits[Number(d)] ?? d)
    .join('');
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getCardinalLabel(deg: number): string {
  const dirs = [
    'Utara',
    'Timur Laut',
    'Timur',
    'Tenggara',
    'Selatan',
    'Barat Daya',
    'Barat',
    'Barat Laut',
  ];
  return dirs[Math.round(normalizeDeg(deg) / 45) % 8];
}

export const HomeWidgetsBoard: React.FC<HomeWidgetsBoardProps> = ({
  now,
  selectedCity,
  nextPrayerName,
  nextPrayerTimeFormatted,
  countdownText,
  prayers,
  onDetectGps,
  gpsLoading,
  onOpenIbadahTool,
  onOpenQuranSurah,
}) => {
  const { lastRead, saveLastRead } = useAuth();
  const dateKey = getLocalDateKey(now);
  const [shuffleSalt, setShuffleSalt] = useState(0);
  const [bundle, setBundle] = useState<DailyInspirationBundle | null>(null);
  const [activeKind, setActiveKind] = useState<DailyWidgetContentKind>('ayat');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showHomescreenGuide, setShowHomescreenGuide] = useState(false);
  const [sensorHeading, setSensorHeading] = useState<number | null>(null);
  const [cachedSurahCount, setCachedSurahCount] = useState<number>(0);
  const [quranPreview, setQuranPreview] = useState(DEFAULT_QURAN_PREVIEW);
  const [widgetStatus, setWidgetStatus] = useState<NativeWidgetStatus>({
    isNativeAndroid: false,
    supported: false,
    canPin: false,
  });
  const [pinFeedback, setPinFeedback] = useState<string>('');
  const { apkRelease, downloadApk } = usePWAInstall();

  // Full-Screen Al-Qur'an Reader directly inside the Widget
  const [widgetReaderOpen, setWidgetReaderOpen] = useState(false);
  const [widgetSurahNum, setWidgetSurahNum] = useState<number>(lastRead?.surahNumber || 1);
  const [widgetSurahAyahs, setWidgetSurahAyahs] = useState<QuranAyah[]>([]);
  const [widgetAyahsLoading, setWidgetAyahsLoading] = useState(false);
  const [widgetAyahsError, setWidgetAyahsError] = useState('');
  const [widgetShowMeaning, setWidgetShowMeaning] = useState(true);
  const [speakingAyahKey, setSpeakingAyahKey] = useState<string | null>(null);
  const [readerSurahNum, setReaderSurahNum] = useState<number>(lastRead?.surahNumber || 1);
  const [readerAyahs, setReaderAyahs] = useState<QuranAyah[]>([]);
  const [readerLoading, setReaderLoading] = useState(false);
  const [readerError, setReaderError] = useState('');
  const [readerShowLatin, setReaderShowLatin] = useState(false);
  const [readerShowMeaning, setReaderShowMeaning] = useState(true);
  const [readerFontScale, setReaderFontScale] = useState<'normal' | 'large' | 'xlarge'>('large');
  const readerScrollRef = useRef<HTMLDivElement | null>(null);
  const widgetInlineScrollRef = useRef<HTMLDivElement | null>(null);

  const hasAbsoluteRef = useRef<boolean>(false);
  const smoothedHeadingRef = useRef<number | null>(null);

  useEffect(() => {
    let active = true;
    void getNativeWidgetStatus().then((status) => {
      if (active) setWidgetStatus(status);
    });
    const refreshCachedCount = () => {
      void getCachedSurahNumbers().then((list) => {
        if (active) setCachedSurahCount(list.length);
      });
    };
    refreshCachedCount();
    window.addEventListener('lh-quran-cached-updated', refreshCachedCount);
    return () => {
      active = false;
      window.removeEventListener('lh-quran-cached-updated', refreshCachedCount);
    };
  }, []);

  const loadInlineWidgetSurah = useCallback(async (surahNum: number) => {
    const safeNum = Math.max(1, Math.min(114, surahNum));
    setWidgetSurahNum(safeNum);
    setWidgetAyahsError('');
    setWidgetAyahsLoading(true);
    try {
      let list = await getSurahOffline(safeNum);
      if (!list || list.length === 0) {
        list = await fetchSurahFromNetwork(safeNum);
        if (list && list.length > 0) {
          await saveSurahOffline(safeNum, list);
        }
      }
      if (list && list.length > 0) {
        setWidgetSurahAyahs(list);
        widgetInlineScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
      } else {
        setWidgetSurahAyahs([]);
        setWidgetAyahsError('Surah ini belum tersimpan offline. Hubungkan internet lalu coba lagi.');
      }
    } catch {
      setWidgetSurahAyahs([]);
      setWidgetAyahsError('Mode offline aktif dan surah ini belum tersimpan di perangkat.');
    } finally {
      setWidgetAyahsLoading(false);
    }
  }, []);

  const handleToggleSpeakMeaning = useCallback(
    async (key: string, translation: string) => {
      if (speakingAyahKey === key) {
        stopIndonesianMeaningAudio();
        setSpeakingAyahKey(null);
        return;
      }
      setSpeakingAyahKey(key);
      await speakIndonesianMeaningAudio(translation);
      setSpeakingAyahKey((prev) => (prev === key ? null : prev));
    },
    [speakingAyahKey],
  );

  useEffect(() => {
    return () => {
      stopIndonesianMeaningAudio();
    };
  }, []);

  useEffect(() => {
    let active = true;
    const surahNumber = lastRead?.surahNumber || 1;
    const ayahNumber = lastRead?.ayahNumber || 1;
    const meta = QURAN_SURAHS.find((s) => s.number === surahNumber);
    const surahName = lastRead?.surahName || meta?.nameLatin || 'Al-Fatihah';

    setWidgetSurahNum(surahNumber);
    void getSurahOffline(surahNumber).then((ayahs) => {
      if (!active) return;
      if (ayahs && ayahs.length > 0) {
        setWidgetSurahAyahs(ayahs);
        setWidgetAyahsError('');
      } else {
        void loadInlineWidgetSurah(surahNumber);
      }
      const found = ayahs?.find((a) => a.nomorAyat === ayahNumber) || ayahs?.[0];
      if (found) {
        setQuranPreview({
          surahNumber,
          surahName,
          ayahNumber: found.nomorAyat || ayahNumber,
          arabic: found.teksArab,
          translation: found.teksIndonesia,
        });
      } else {
        setQuranPreview({
          surahNumber,
          surahName,
          ayahNumber,
          arabic: surahNumber === 1 ? DEFAULT_QURAN_PREVIEW.arabic : '',
          translation:
            surahNumber === 1
              ? DEFAULT_QURAN_PREVIEW.translation
              : `Lanjutkan tilawah QS. ${surahName} mulai ayat ${ayahNumber}.`,
        });
      }
    });

    return () => {
      active = false;
    };
  }, [lastRead?.ayahNumber, lastRead?.surahName, lastRead?.surahNumber, loadInlineWidgetSurah]);

  const loadWidgetReaderSurah = useCallback(async (surahNum: number, scrollToAyah?: number) => {
    setReaderSurahNum(surahNum);
    setReaderError('');
    setReaderLoading(true);
    try {
      let list = await getSurahOffline(surahNum);
      if (!list || list.length === 0) {
        list = await fetchSurahFromNetwork(surahNum);
        if (list && list.length > 0) {
          await saveSurahOffline(surahNum, list);
        }
      }
      if (list && list.length > 0) {
        setReaderAyahs(list);
        if (scrollToAyah) {
          window.setTimeout(() => {
            const el = document.getElementById(`widget-ayah-${scrollToAyah}`);
            el?.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }, 120);
        } else {
          readerScrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
        }
      } else {
        setReaderAyahs([]);
        setReaderError('Surah ini belum tersimpan offline. Hubungkan internet lalu coba lagi.');
      }
    } catch {
      setReaderAyahs([]);
      setReaderError('Mode offline aktif dan surah ini belum tersimpan di perangkat.');
    } finally {
      setReaderLoading(false);
    }
  }, []);

  const openFullScreenWidgetReader = useCallback(
    (surahNum?: number, ayahNum?: number) => {
      const targetSurah = surahNum || widgetSurahNum || quranPreview.surahNumber || 1;
      const targetAyah =
        ayahNum ||
        (surahNum ? 1 : targetSurah === quranPreview.surahNumber ? quranPreview.ayahNumber : 1);
      setWidgetReaderOpen(true);
      void loadWidgetReaderSurah(targetSurah, targetAyah);
    },
    [loadWidgetReaderSurah, quranPreview.ayahNumber, quranPreview.surahNumber, widgetSurahNum],
  );

  useEffect(() => {
    if (!widgetReaderOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setWidgetReaderOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [widgetReaderOpen]);

  const handlePinWidget = async (kind: NativeWidgetKind, label: string) => {
    setPinFeedback('');
    const result = await pinNativeAndroidWidget(kind);
    if (result.requested) {
      setPinFeedback(
        `Dialog pemasangan widget "${label}" dibuka oleh sistem Android. Ketuk Tambah untuk meletakkannya di layar utama.`,
      );
      return;
    }
    setShowHomescreenGuide(true);
    if (result.reason === 'not_native_apk') {
      setPinFeedback(
        'Anda sedang membuka versi Web/Browser (PWA). Pasang file APK Android Luthfi Hijrah terlebih dahulu agar widget bisa ditambahkan ke layar utama HP.',
      );
    } else if (result.reason === 'plugin_missing') {
      setPinFeedback(
        'APK yang terpasang belum memuat modul widget terbaru. Unduh dan instal ulang APK terbaru dari GitHub Releases.',
      );
    } else {
      setPinFeedback(
        'Peluncur HP Anda tidak mengizinkan pemasangan otomatis. Silakan tekan lama layar utama HP → Widget → cari "Luthfi Hijrah".',
      );
    }
  };

  // Auto-update daily inspiration when dateKey rolls over or user shuffles
  useEffect(() => {
    let cancelled = false;
    void getDailyInspirationBundle(dateKey, shuffleSalt).then((data) => {
      if (cancelled) return;
      setBundle(data);
      if (shuffleSalt === 0) {
        setActiveKind(data.featuredKind);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [dateKey, shuffleSalt]);

  // Listen to compass orientation with absolute-heading guard & smoothing
  useEffect(() => {
    const applyHeading = (rawHeading: number, isAbsolute: boolean) => {
      if (!isAbsolute && hasAbsoluteRef.current) return;
      if (isAbsolute) hasAbsoluteRef.current = true;
      const adjusted = normalizeDeg(rawHeading + getScreenOrientationAngle());
      const prev = smoothedHeadingRef.current;
      const next =
        prev === null
          ? adjusted
          : prev + (((adjusted - normalizeDeg(prev) + 540) % 360) - 180) * 0.25;
      smoothedHeadingRef.current = next;
      setSensorHeading(normalizeDeg(next));
    };

    const handleAbsolute = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        applyHeading(webkitHeading, true);
      } else if (typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        applyHeading(360 - event.alpha, true);
      }
    };

    const handleRelative = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        applyHeading(webkitHeading, true);
      } else if (event.absolute === true && typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        applyHeading(360 - event.alpha, true);
      } else if (!hasAbsoluteRef.current && typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        applyHeading(360 - event.alpha, false);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleAbsolute as EventListener, true);
    window.addEventListener('deviceorientation', handleRelative, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handleAbsolute as EventListener, true);
      window.removeEventListener('deviceorientation', handleRelative, true);
    };
  }, []);

  const todayHijri = useMemo(() => getHijriDate(now), [now]);
  const todayIndo = useMemo(() => formatIndonesianFullDate(now), [now]);
  const todayNotes = useMemo(
    () => getDaySpecialNotes(now, todayHijri),
    [now, todayHijri],
  );

  const qiblaBearing = useMemo(() => {
    const coords = new Coordinates(selectedCity.lat, selectedCity.lng);
    return normalizeDeg(Qibla(coords));
  }, [selectedCity.lat, selectedCity.lng]);

  const kaabaDistanceKm = useMemo(
    () => haversineKm(selectedCity.lat, selectedCity.lng, KAABA_LAT, KAABA_LNG),
    [selectedCity.lat, selectedCity.lng],
  );

  const wajibPrayers = useMemo(
    () => prayers.filter((p) => p.isPrayer),
    [prayers],
  );

  const activeHeading = sensorHeading !== null ? sensorHeading : 0;
  const relativeAngle = ((qiblaBearing - activeHeading + 540) % 360) - 180;
  const isAligned = sensorHeading !== null && Math.abs(relativeAngle) <= 6;

  const dialRotationRef = useRef<number>(-activeHeading);
  dialRotationRef.current = unwrapAngle(dialRotationRef.current, -activeHeading);
  const arrowRotationRef = useRef<number>(qiblaBearing - activeHeading);
  arrowRotationRef.current = unwrapAngle(arrowRotationRef.current, qiblaBearing - activeHeading);

  const handleCopyContent = async () => {
    if (!bundle) return;
    let payload = '';
    if (activeKind === 'ayat') {
      payload = `${bundle.ayat.arabic}\n${bundle.ayat.latin}\n"${bundle.ayat.translation}"\n(QS. ${bundle.ayat.surahName}: ${bundle.ayat.ayahNumber})`;
    } else if (activeKind === 'hadith') {
      payload = `"${bundle.hadith.translation}"\n(${bundle.hadith.narrator} · ${bundle.hadith.book})`;
    } else {
      payload = `${bundle.doa.title}\n${bundle.doa.arabic}\n${bundle.doa.latin}\n"${bundle.doa.translation}"\n(${bundle.doa.source})`;
    }
    try {
      await navigator.clipboard.writeText(payload);
      setCopiedId(activeKind);
      window.setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleListenContent = () => {
    if (!bundle) return;
    if (activeKind === 'ayat') {
      speakArabicLesson(bundle.ayat.arabic, bundle.ayat.latin || bundle.ayat.translation);
    } else if (activeKind === 'doa') {
      speakArabicLesson(bundle.doa.arabic, bundle.doa.latin || bundle.doa.translation);
    } else {
      speakArabicLesson('', bundle.hadith.translation);
    }
  };

  const activeReaderSurah = useMemo(
    () => QURAN_SURAHS.find((s) => s.number === readerSurahNum) || QURAN_SURAHS[0],
    [readerSurahNum],
  );
  const readerArabicClass =
    readerFontScale === 'xlarge'
      ? 'text-3xl sm:text-4xl leading-[2.9]'
      : readerFontScale === 'large'
        ? 'text-2xl sm:text-3xl leading-[2.7]'
        : 'text-xl sm:text-2xl leading-[2.55]';

  return (
    <section aria-label="Widget Layar Utama Otomatis Luthfi Hijrah" className="space-y-4">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-bold text-emerald-950">
            Widget Luthfi Hijrah
          </h2>
          <p className="text-xs text-emerald-900/65">
            Otomatis diperbarui setiap hari · Adzan, Kalender, Ayat/Hadits/Doa, Kiblat &amp; Al-Qur&apos;an Full Layar
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowHomescreenGuide((v) => !v)}
          className="inline-flex min-h-[40px] items-center gap-2 self-start sm:self-auto rounded-xl border border-emerald-900/15 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <Smartphone className="h-4 w-4 text-amber-700" />
          <span>{showHomescreenGuide ? 'Tutup Panduan Widget HP' : 'Pasang di Layar Utama HP'}</span>
        </button>
      </div>

      {showHomescreenGuide && (
        <div className="rounded-2xl border border-amber-500/35 bg-[#FBF6EA] p-4 sm:p-5 text-xs text-emerald-950 space-y-3 leading-relaxed">
          <p className="font-bold text-sm text-emerald-950">
            {widgetStatus.isNativeAndroid
              ? widgetStatus.supported
                ? 'Pasang 5 Widget Luthfi Hijrah ke Layar Utama HP'
                : 'Pembaruan APK Diperlukan untuk Widget Layar Utama'
              : 'Anda Membuka Versi Web / PWA (Bukan APK Android)'}
          </p>

          {!widgetStatus.isNativeAndroid ? (
            <div className="space-y-2 text-emerald-900/85">
              <p>
                Saat ini Anda membuka Luthfi Hijrah melalui <strong>browser / Web PWA</strong>. Pada Android, aplikasi web tidak dapat memunculkan widget di daftar widget HP — Anda perlu memasang versi <strong>APK Android</strong>.
              </p>
              {apkRelease?.available && apkRelease.downloadUrl ? (
                <button
                  type="button"
                  onClick={() => downloadApk()}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#044E3B] px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download APK Android ({apkRelease.fileName || 'Luthfi-Hijrah-Android.apk'})</span>
                </button>
              ) : (
                <p className="text-emerald-900/75">
                  Silakan bangun &amp; unduh APK Android dari GitHub Actions (atau tautkan repo GitHub di menu Database Owner), lalu instal file <strong>.apk</strong> tersebut di HP Anda.
                </p>
              )}
            </div>
          ) : !widgetStatus.supported ? (
            <div className="space-y-2 text-emerald-900/85">
              <p>
                APK yang terpasang di HP Anda belum menyertakan modul widget layar utama terbaru. Unduh dan instal APK build terbaru dari GitHub Releases lalu buka kembali menu ini.
              </p>
            </div>
          ) : (
            <div className="space-y-3 text-emerald-900/85">
              <p>
                Ketuk salah satu tombol di bawah untuk memasang widget langsung ke layar utama HP, atau tekan lama layar utama HP → <strong>Widget</strong> → cari <strong>Luthfi Hijrah</strong>:
              </p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { kind: 'adzan', label: 'Pasang Widget Adzan' },
                    { kind: 'calendar', label: 'Pasang Widget Kalender' },
                    { kind: 'daily', label: 'Pasang Ayat/Hadits/Doa' },
                    { kind: 'qibla', label: 'Pasang Widget Kiblat' },
                    { kind: 'quran', label: "Pasang Widget Al-Qur'an" },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.kind}
                    type="button"
                    onClick={() => void handlePinWidget(item.kind, item.label)}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#044E3B] px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer"
                  >
                    <Pin className="h-3.5 w-3.5" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
              <p className="text-[11px] text-emerald-900/65">
                Catatan untuk HP OPPO/Realme/Xiaomi/Vivo: jika nama <strong>Luthfi Hijrah</strong> belum tampil di daftar widget setelah instal APK baru, tutup lalu buka ulang layar utama atau cari kata kunci <em>Adzan / Luthfi</em> di kotak pencarian widget HP.
              </p>
            </div>
          )}
        </div>
      )}

      {pinFeedback && (
        <div className="rounded-xl border border-amber-500/35 bg-white px-4 py-3 text-xs font-medium text-emerald-950">
          {pinFeedback}
        </div>
      )}

      {/* 5 Live Auto-Updating Branded Widgets Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Widget 1: Jadwal Adzan */}
        <article className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-[#033A2C] p-5 text-white">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-start gap-2.5 min-w-0">
                <MascotSticker reaction="adzan" size="sm" alt="Reaksi Adzan Luthfi Hijrah" />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-amber-300 truncate">
                    Luthfi Hijrah · Jadwal Adzan · {selectedCity.name}
                  </p>
                  <div className="mt-0.5 flex items-baseline gap-2.5">
                    <h3 className="font-display text-2xl font-bold text-white truncate">
                      {nextPrayerName}
                    </h3>
                    <span className="font-mono text-lg font-semibold tabular-nums text-amber-300">
                      {nextPrayerTimeFormatted}
                    </span>
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[10px] text-emerald-100/70">Hitung mundur</p>
                <p className="font-mono text-xl font-bold tabular-nums text-amber-300">
                  {countdownText}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-1.5 border-t border-amber-400/20 pt-3">
              {wajibPrayers.map((p) => {
                const isNext = p.name === nextPrayerName;
                return (
                  <div
                    key={p.key}
                    className={`rounded-xl px-1.5 py-2 text-center ${
                      isNext ? 'bg-amber-400 text-emerald-950' : 'bg-emerald-950/55 text-emerald-50'
                    }`}
                  >
                    <p
                      className={`text-[10px] font-medium truncate ${
                        isNext ? 'text-emerald-950' : 'text-emerald-100/75'
                      }`}
                    >
                      {p.name}
                    </p>
                    <p className="mt-0.5 font-mono text-xs font-bold tabular-nums">
                      {p.timeFormatted}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-amber-400/15 pt-3 text-xs">
            <span className="text-[11px] font-semibold tracking-wide text-amber-200/80 truncate">
              Luthfi Hijrah
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handlePinWidget('adzan', 'Jadwal Adzan')}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-amber-300/35 bg-emerald-950/60 px-2.5 py-1.5 text-xs font-semibold text-amber-200 hover:bg-emerald-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pin className="h-3 w-3" />
                <span>Pasang</span>
              </button>
              <button
                type="button"
                onClick={onDetectGps}
                disabled={gpsLoading}
                className="min-h-[36px] rounded-lg border border-amber-300/35 bg-emerald-950/60 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-emerald-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {gpsLoading ? 'Mencari GPS...' : 'Perbarui GPS'}
              </button>
            </div>
          </div>
        </article>

        {/* Widget 2: Kalender Hijriyah & Masehi */}
        <article className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-5 text-emerald-950">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-amber-700">
                  Luthfi Hijrah · Kalender Hijriyah
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-emerald-950">
                  {todayHijri.formatted}
                </h3>
                <p className="text-xs font-medium text-emerald-900/75 mt-0.5">{todayIndo}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <MascotSticker
                  reaction={
                    todayNotes.some((n) => /raya|idul|maulid/i.test(n.label))
                      ? 'happy'
                      : todayNotes.some((n) => /puasa|jumat|ramadhan/i.test(n.label))
                        ? 'spirit'
                        : 'salam'
                  }
                  size="sm"
                  alt="Reaksi Kalender Hijriyah"
                />
                <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[#044E3B] text-amber-200">
                  <span className="font-mono text-lg font-bold tabular-nums leading-none">
                    {todayHijri.day}
                  </span>
                  <span className="text-[9px] font-medium leading-tight mt-0.5">
                    {todayHijri.monthName.slice(0, 4)}
                  </span>
                </div>
              </div>
            </div>

            <div className="border-t border-emerald-900/10 pt-3 text-xs text-emerald-900/80">
              {todayNotes.length > 0 ? (
                <p className="font-medium text-emerald-950">
                  Catatan hari ini: {todayNotes.map((n) => n.label).join(' · ')}
                </p>
              ) : (
                <p className="text-emerald-900/70">
                  Hari biasa · Jaga sholat tepat waktu, dzikir pagi-petang, dan tilawah harian.
                </p>
              )}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-900/10 pt-3 text-xs">
            <span className="text-[11px] font-semibold tracking-wide text-amber-800/80">
              Luthfi Hijrah · Ummul Qura
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handlePinWidget('calendar', 'Kalender Hijriyah')}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pin className="h-3 w-3" />
                <span>Pasang</span>
              </button>
              {onOpenIbadahTool && (
                <button
                  type="button"
                  onClick={() => onOpenIbadahTool('kalender')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-900 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CalendarDays className="h-3.5 w-3.5" />
                  <span>Buka Kalender</span>
                </button>
              )}
            </div>
          </div>
        </article>

        {/* Widget 3: Random Ayat Al-Qur'an / Hadits / Doa (Update Tiap Hari) */}
        <article className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-5 text-emerald-950">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900">
                <MascotSticker
                  reaction={
                    activeKind === 'doa' ? 'doa' : activeKind === 'hadith' ? 'grateful' : 'quran'
                  }
                  size="xs"
                />
                <div className="flex items-center gap-1.5">
                  <ScrollText className="h-4 w-4 text-amber-700" />
                  <span>Luthfi Hijrah · Inspirasi · {dateKey}</span>
                </div>
              </div>

              {/* Functional Segmented Selector */}
              <div className="inline-flex items-center gap-1 rounded-xl bg-emerald-950/5 p-1">
                {(
                  [
                    { id: 'ayat', label: 'Ayat' },
                    { id: 'hadith', label: 'Hadits' },
                    { id: 'doa', label: 'Doa' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveKind(tab.id)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      activeKind === tab.id
                        ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                        : 'text-emerald-900/75 hover:text-emerald-950'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {!bundle ? (
              <p className="text-xs text-emerald-900/60 py-4">Memuat bacaan harian...</p>
            ) : activeKind === 'ayat' ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-amber-800">
                  QS. {bundle.ayat.surahName} · Ayat {bundle.ayat.ayahNumber}
                </p>
                <p
                  className="font-arabic text-xl sm:text-2xl text-emerald-950 text-right leading-[2.5] bg-[#FBF6EA] rounded-xl px-3.5 py-2.5"
                  lang="ar"
                >
                  {toQuranicSukun(bundle.ayat.arabic)}
                </p>
                {bundle.ayat.latin && (
                  <p className="text-xs font-medium text-emerald-900/80 line-clamp-2">
                    {bundle.ayat.latin}
                  </p>
                )}
                <p className="text-xs text-emerald-950/85 leading-relaxed line-clamp-3">
                  &ldquo;{bundle.ayat.translation}&rdquo;
                </p>
              </div>
            ) : activeKind === 'hadith' ? (
              <div className="space-y-2">
                <p className="text-xs font-medium text-amber-800">
                  {bundle.hadith.book} · {bundle.hadith.narrator}
                </p>
                <div className="rounded-xl bg-[#FBF6EA] px-3.5 py-3">
                  <p className="text-xs sm:text-sm text-emerald-950 leading-relaxed line-clamp-5">
                    &ldquo;{bundle.hadith.translation}&rdquo;
                  </p>
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <p className="text-xs font-medium text-amber-800">
                  {bundle.doa.title} · {bundle.doa.source}
                </p>
                <p
                  className="font-arabic text-xl sm:text-2xl text-emerald-950 text-right leading-[2.5] bg-[#FBF6EA] rounded-xl px-3.5 py-2.5"
                  lang="ar"
                >
                  {toQuranicSukun(bundle.doa.arabic)}
                </p>
                {bundle.doa.latin && (
                  <p className="text-xs font-medium text-emerald-900/80 line-clamp-2">
                    {bundle.doa.latin}
                  </p>
                )}
                <p className="text-xs text-emerald-950/85 leading-relaxed line-clamp-3">
                  &ldquo;{bundle.doa.translation}&rdquo;
                </p>
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-900/10 pt-3">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleListenContent}
                disabled={!bundle}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                <Volume2 className="h-3.5 w-3.5" />
                <span>Dengar</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyContent()}
                disabled={!bundle}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                {copiedId === activeKind ? (
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedId === activeKind ? 'Tersalin' : 'Salin'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handlePinWidget('daily', 'Ayat / Hadits / Doa Harian')}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pin className="h-3 w-3" />
                <span>Pasang</span>
              </button>
              <button
                type="button"
                onClick={() => setShuffleSalt((s) => s + 1)}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-900 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Acak Baru</span>
              </button>
            </div>
          </div>
        </article>

        {/* Widget 4: Kompas Kiblat Mini (Separated True-North Dial + Direct Qibla Arrow) */}
        <article className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-5 text-emerald-950">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] font-medium text-amber-700">
                Luthfi Hijrah · Arah Kiblat · {selectedCity.name}
              </p>
              <div className="flex items-baseline gap-2">
                <h3 className="font-mono text-3xl font-bold tabular-nums text-emerald-950">
                  {qiblaBearing.toFixed(1)}°
                </h3>
                <span className="text-xs font-semibold text-emerald-900/75">
                  {getCardinalLabel(qiblaBearing)}
                </span>
              </div>
              <p className="text-xs text-emerald-900/70 font-mono tabular-nums">
                Jarak ke Ka&apos;bah: {Math.round(kaabaDistanceKm).toLocaleString('id-ID')} km
              </p>
              <div className="flex items-center gap-2 pt-0.5">
                <MascotSticker
                  reaction={
                    sensorHeading === null ? 'salam' : isAligned ? 'thumbsup' : 'thinking'
                  }
                  size="xs"
                />
                <p className="text-[11px] text-emerald-900/65">
                  {sensorHeading !== null
                    ? isAligned
                      ? 'Ponsel tepat menghadap Kiblat'
                      : `Putar ${Math.abs(Math.round(relativeAngle))}° ke ${relativeAngle > 0 ? 'kanan' : 'kiri'}`
                    : 'Jarum emas menunjuk arah Ka’bah'}
                </p>
              </div>
            </div>

            {/* Dual-Layer Live SVG Compass (zero nested-transform arrow glitches) */}
            <div className="relative h-24 w-24 shrink-0">
              <svg
                viewBox="0 0 120 120"
                className="absolute inset-0 h-full w-full transition-transform duration-150 ease-out"
                style={{
                  transform: `rotate(${dialRotationRef.current}deg)`,
                  transformOrigin: '50% 50%',
                }}
              >
                <circle
                  cx="60"
                  cy="60"
                  r="54"
                  fill="#033A2C"
                  stroke={isAligned ? '#34D399' : '#D4AF37'}
                  strokeWidth={isAligned ? '3' : '2'}
                />
                <polygon points="60,8 56,14 64,14" fill="#F87171" />
                <text x="60" y="24" textAnchor="middle" fill="#FCA5A5" fontSize="9" fontWeight="700">
                  U
                </text>
                <text x="103" y="63" textAnchor="middle" fill="#D1FAE5" fontSize="8" fontWeight="600">
                  T
                </text>
                <text x="60" y="108" textAnchor="middle" fill="#D1FAE5" fontSize="8" fontWeight="600">
                  S
                </text>
                <text x="17" y="63" textAnchor="middle" fill="#D1FAE5" fontSize="8" fontWeight="600">
                  B
                </text>
              </svg>

              <svg
                viewBox="0 0 120 120"
                className="absolute inset-0 h-full w-full pointer-events-none transition-transform duration-150 ease-out"
                style={{
                  transform: `rotate(${arrowRotationRef.current}deg)`,
                  transformOrigin: '50% 50%',
                }}
                aria-label={`Panah Kiblat ${qiblaBearing.toFixed(1)} derajat`}
              >
                <line
                  x1="60"
                  y1="60"
                  x2="60"
                  y2="25"
                  stroke={isAligned ? '#34D399' : '#FBBF24'}
                  strokeWidth="2.8"
                  strokeLinecap="round"
                />
                <polygon
                  points="60,15 53,28 67,28"
                  fill={isAligned ? '#34D399' : '#FBBF24'}
                />
                <circle cx="60" cy="60" r="5" fill={isAligned ? '#34D399' : '#FBBF24'} />
              </svg>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-900/10 pt-3 text-xs">
            <span className="text-[11px] font-semibold tracking-wide text-amber-800/80">
              Luthfi Hijrah · 21.42° LU, 39.83° BT
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => void handlePinWidget('qibla', 'Arah Kiblat')}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Pin className="h-3 w-3" />
                <span>Pasang</span>
              </button>
              {onOpenIbadahTool && (
                <button
                  type="button"
                  onClick={() => onOpenIbadahTool('kiblat')}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-900 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Compass className="h-3.5 w-3.5" />
                  <span>Buka Kompas</span>
                </button>
              )}
            </div>
          </div>
        </article>

        {/* Widget 5: Al-Qur'an Full-Ayat Scrollable Widget */}
        {(() => {
          const activeWidgetSurah =
            QURAN_SURAHS.find((s) => s.number === widgetSurahNum) || QURAN_SURAHS[0];
          return (
            <article className="flex flex-col justify-between rounded-2xl border border-amber-500/35 bg-[#033A2C] p-4 sm:p-5 text-white md:col-span-2">
              <div className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <MascotSticker reaction="quran" size="sm" alt="Reaksi mengaji Al-Qur'an" />
                    <div className="min-w-0">
                      <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>Luthfi Hijrah · Widget Al-Qur&apos;an · Semua Ayat</span>
                      </p>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Pilih Surah di Widget Al-Qur'an"
                        value={widgetSurahNum}
                        onChange={(e) => void loadInlineWidgetSurah(Number(e.target.value))}
                        className="rounded-xl border border-amber-300/35 bg-emerald-950/75 px-3 py-1.5 font-display text-lg font-bold text-white focus:outline-none cursor-pointer"
                      >
                        {QURAN_SURAHS.map((s) => (
                          <option key={s.number} value={s.number} className="bg-white text-emerald-950">
                            {s.number}. {s.nameLatin} ({s.ayatCount} Ayat)
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => setWidgetShowMeaning((v) => !v)}
                        className={`inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                          widgetShowMeaning
                            ? 'bg-amber-400 text-emerald-950'
                            : 'border border-amber-300/30 bg-emerald-950/60 text-amber-100'
                        }`}
                      >
                        <Languages className="h-3.5 w-3.5" />
                        <span>Arti</span>
                      </button>
                    </div>
                    <p className="mt-1 text-xs text-emerald-100/75">
                      Surah {activeWidgetSurah.number}/114 · {activeWidgetSurah.ayatCount} Ayat ditampilkan penuh · {cachedSurahCount}/114 offline
                    </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => void handlePinWidget('quran', "Al-Qur'an")}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-300/35 bg-emerald-950/60 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-emerald-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Pin className="h-3.5 w-3.5" />
                      <span>Pasang</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openFullScreenWidgetReader(activeWidgetSurah.number)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-emerald-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Maximize2 className="h-3.5 w-3.5" />
                      <span>Baca Full Layar</span>
                    </button>
                    {onOpenQuranSurah && (
                      <button
                        type="button"
                        onClick={() =>
                          onOpenQuranSurah(activeWidgetSurah.number, lastRead?.surahNumber === activeWidgetSurah.number ? lastRead.ayahNumber : 1)
                        }
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-300/35 bg-emerald-900/75 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        <span>Tab Murottal</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* All Ayahs Scrollable Mushaf Box right inside the widget */}
                <div
                  ref={widgetInlineScrollRef}
                  className="max-h-[430px] overflow-y-auto overscroll-contain rounded-xl border border-amber-400/25 bg-[#022C22]/90 px-3.5 py-3 space-y-3"
                >
                  {activeWidgetSurah.number !== 1 && activeWidgetSurah.number !== 9 && (
                    <p
                      dir="rtl"
                      lang="ar"
                      className="text-center font-arabic text-2xl text-amber-200 leading-[2.4] border-b border-amber-400/20 pb-2"
                    >
                      {toQuranicSukun('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ')}
                    </p>
                  )}

                  {widgetAyahsLoading ? (
                    <p className="py-10 text-center text-xs text-emerald-100/75">
                      Memuat seluruh ayat QS. {activeWidgetSurah.nameLatin}...
                    </p>
                  ) : widgetAyahsError ? (
                    <p className="py-6 text-center text-xs text-amber-200">{widgetAyahsError}</p>
                  ) : widgetSurahAyahs.length === 0 ? (
                    <p className="py-6 text-center text-xs text-emerald-100/75">
                      Belum ada ayat termuat. Ketuk &ldquo;Baca Full Layar&rdquo; untuk memuat surah.
                    </p>
                  ) : (
                    <div className="divide-y divide-amber-400/15">
                      {widgetSurahAyahs.map((ayah) => {
                        const isMarked =
                          lastRead?.surahNumber === activeWidgetSurah.number &&
                          lastRead?.ayahNumber === ayah.nomorAyat;
                        const speakKey = `inline-${activeWidgetSurah.number}-${ayah.nomorAyat}`;
                        const isSpeakingThis = speakingAyahKey === speakKey;
                        return (
                          <div
                            key={ayah.nomorAyat}
                            className={`py-3 space-y-2 ${
                              isMarked ? 'rounded-lg bg-emerald-900/55 px-2.5 -mx-1' : ''
                            }`}
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-mono text-[11px] font-semibold text-amber-300">
                                Ayat {ayah.nomorAyat}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleToggleSpeakMeaning(speakKey, ayah.teksIndonesia)
                                  }
                                  className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                                    isSpeakingThis
                                      ? 'bg-amber-400 text-emerald-950'
                                      : 'border border-amber-300/25 bg-emerald-950/60 text-amber-100 hover:bg-emerald-900'
                                  }`}
                                  title="Dengar arti ayat"
                                >
                                  <Volume2 className="h-3 w-3" />
                                  <span>{isSpeakingThis ? 'Henti' : 'Arti'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void saveLastRead(
                                      activeWidgetSurah.number,
                                      activeWidgetSurah.nameLatin,
                                      ayah.nomorAyat,
                                    )
                                  }
                                  className={`inline-flex min-h-[28px] items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold cursor-pointer ${
                                    isMarked
                                      ? 'bg-amber-400 text-emerald-950'
                                      : 'border border-amber-300/25 bg-emerald-950/60 text-emerald-100 hover:bg-emerald-900'
                                  }`}
                                >
                                  {isMarked ? (
                                    <BookmarkCheck className="h-3 w-3" />
                                  ) : (
                                    <Bookmark className="h-3 w-3" />
                                  )}
                                  <span>{isMarked ? 'Ditandai' : 'Tandai'}</span>
                                </button>
                              </div>
                            </div>

                            <p
                              dir="rtl"
                              lang="ar"
                              className="font-arabic text-xl sm:text-2xl text-amber-50 text-right leading-[2.45]"
                            >
                              {toQuranicSukun(ayah.teksArab)}{' '}
                              <span className="mx-1 inline-flex h-6 min-w-[1.6rem] items-center justify-center rounded-full border border-amber-400/50 bg-emerald-950 px-1 align-middle font-arabic text-xs font-bold leading-none text-amber-200">
                                ﴿{toArabicDigits(ayah.nomorAyat)}﴾
                              </span>
                            </p>

                            {widgetShowMeaning && (
                              <p className="text-xs text-emerald-50/85 leading-relaxed">
                                {ayah.teksIndonesia}
                              </p>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-amber-400/20 pt-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    disabled={activeWidgetSurah.number <= 1}
                    onClick={() => void loadInlineWidgetSurah(activeWidgetSurah.number - 1)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-amber-300/30 bg-emerald-950/65 px-2.5 py-1 text-[11px] font-semibold text-amber-100 disabled:opacity-40 cursor-pointer"
                  >
                    <ChevronLeft className="h-3.5 w-3.5" />
                    <span>Surah</span>
                  </button>
                  <button
                    type="button"
                    disabled={activeWidgetSurah.number >= 114}
                    onClick={() => void loadInlineWidgetSurah(activeWidgetSurah.number + 1)}
                    className="inline-flex min-h-[32px] items-center gap-1 rounded-lg border border-amber-300/30 bg-emerald-950/65 px-2.5 py-1 text-[11px] font-semibold text-amber-100 disabled:opacity-40 cursor-pointer"
                  >
                    <span>Surah</span>
                    <ChevronRight className="h-3.5 w-3.5" />
                  </button>
                  {QUICK_SURAH_SHORTCUTS.map((item) => (
                    <button
                      key={item.number}
                      type="button"
                      onClick={() => void loadInlineWidgetSurah(item.number)}
                      className={`min-h-[32px] rounded-lg px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeWidgetSurah.number === item.number
                          ? 'bg-amber-400 text-emerald-950'
                          : 'border border-amber-300/25 bg-emerald-950/65 text-amber-100 hover:bg-amber-400 hover:text-emerald-950'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
                <span className="text-[11px] font-semibold tracking-wide text-amber-200/80">
                  Luthfi Hijrah · Offline Siap
                </span>
              </div>
            </article>
          );
        })()}
      </div>

      {/* Full-Screen Interactive Al-Qur'an Reader Overlay Launched Straight from Widget */}
      {widgetReaderOpen && (
        <div
          className="fixed inset-0 z-[9999] flex flex-col bg-[#FCF9F0] text-emerald-950 overflow-hidden"
          role="dialog"
          aria-modal="true"
          aria-label={`Baca Al-Qur'an Full Layar QS. ${activeReaderSurah.nameLatin}`}
        >
          {/* Compact Top Reader Header */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-500/35 bg-[#033A2C] px-4 py-2.5 text-white shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setWidgetReaderOpen(false)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-amber-400/40 bg-emerald-950/65 px-3 text-xs font-semibold text-amber-200 hover:bg-emerald-900 cursor-pointer shrink-0"
              >
                <Minimize2 className="h-4 w-4" />
                <span>Tutup</span>
              </button>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold text-amber-300 truncate">
                  Luthfi Hijrah · Widget Al-Qur&apos;an Full Layar
                </p>
                <select
                  aria-label="Pilih Surah Al-Qur'an"
                  value={readerSurahNum}
                  onChange={(e) => void loadWidgetReaderSurah(Number(e.target.value), 1)}
                  className="bg-transparent font-display text-lg font-bold text-white focus:outline-none cursor-pointer"
                >
                  {QURAN_SURAHS.map((s) => (
                    <option key={s.number} value={s.number} className="text-emerald-950 bg-white">
                      {s.number}. {s.nameLatin} ({s.ayatCount} Ayat)
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setReaderShowLatin((v) => !v)}
                className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold cursor-pointer ${
                  readerShowLatin ? 'bg-amber-400 text-emerald-950' : 'bg-emerald-950/65 text-emerald-100'
                }`}
              >
                <Type className="h-3.5 w-3.5" />
                <span>Latin</span>
              </button>
              <button
                type="button"
                onClick={() => setReaderShowMeaning((v) => !v)}
                className={`inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold cursor-pointer ${
                  readerShowMeaning ? 'bg-amber-400 text-emerald-950' : 'bg-emerald-950/65 text-emerald-100'
                }`}
              >
                <Languages className="h-3.5 w-3.5" />
                <span>Arti</span>
              </button>
              {(['normal', 'large', 'xlarge'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => setReaderFontScale(sz)}
                  className={`h-8 rounded-lg px-2 text-xs font-semibold cursor-pointer ${
                    readerFontScale === sz ? 'bg-white text-emerald-950' : 'bg-emerald-950/65 text-emerald-100'
                  }`}
                >
                  {sz === 'normal' ? 'A-' : sz === 'large' ? 'A' : 'A+'}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Full-Screen Mushaf Body */}
          <div
            ref={readerScrollRef}
            className="flex-1 min-h-0 overflow-y-auto overscroll-contain px-4 py-6 sm:px-8"
          >
            <div className="mx-auto max-w-4xl space-y-5">
              <div className="rounded-2xl border border-amber-600/40 bg-[#044E3B] px-5 py-4 text-center text-white">
                <p className="font-arabic text-3xl text-amber-200 leading-normal" lang="ar">
                  {toQuranicSukun(`سُورَةُ ${activeReaderSurah.nameArabic}`)}
                </p>
                <p className="mt-1 text-xs text-emerald-100/85">
                  QS. {activeReaderSurah.nameLatin} · {activeReaderSurah.arti} ·{' '}
                  {activeReaderSurah.ayatCount} Ayat ({activeReaderSurah.revelationType})
                </p>
              </div>

              {activeReaderSurah.number !== 1 && activeReaderSurah.number !== 9 && (
                <p className="text-center font-arabic text-2xl sm:text-3xl text-emerald-950 leading-[2.6]" lang="ar">
                  {toQuranicSukun('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ')}
                </p>
              )}

              {readerLoading && (
                <p className="py-12 text-center text-sm text-emerald-900/70">
                  Memuat Surah {activeReaderSurah.nameLatin}...
                </p>
              )}

              {!readerLoading && readerError && (
                <p className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center text-sm text-red-800">
                  {readerError}
                </p>
              )}

              {!readerLoading && !readerError && readerAyahs.length > 0 && (
                <div className="divide-y divide-amber-700/20 rounded-2xl border border-amber-600/30 bg-white px-4 py-2 sm:px-7">
                  {readerAyahs.map((ayah) => {
                    const isMarked =
                      lastRead?.surahNumber === activeReaderSurah.number &&
                      lastRead?.ayahNumber === ayah.nomorAyat;
                    return (
                      <article
                        key={ayah.nomorAyat}
                        id={`widget-ayah-${ayah.nomorAyat}`}
                        className={`py-5 ${isMarked ? 'bg-amber-50/70 -mx-2 px-3 rounded-xl' : ''}`}
                      >
                        <div className="flex items-center justify-between gap-2 mb-3">
                          <span className="font-mono text-xs font-bold text-emerald-900">
                            Ayat {ayah.nomorAyat}
                          </span>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void handleToggleSpeakMeaning(
                                  `reader-${activeReaderSurah.number}-${ayah.nomorAyat}`,
                                  ayah.teksIndonesia,
                                )
                              }
                              className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                speakingAyahKey === `reader-${activeReaderSurah.number}-${ayah.nomorAyat}`
                                  ? 'bg-amber-400 text-emerald-950'
                                  : 'border border-emerald-900/15 bg-[#FCF9F0] text-emerald-900 hover:bg-amber-50'
                              }`}
                            >
                              <Volume2 className="h-3.5 w-3.5" />
                              <span>
                                {speakingAyahKey === `reader-${activeReaderSurah.number}-${ayah.nomorAyat}`
                                  ? 'Henti'
                                  : 'Arti'}
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                void saveLastRead(
                                  activeReaderSurah.number,
                                  activeReaderSurah.nameLatin,
                                  ayah.nomorAyat,
                                )
                              }
                              className={`inline-flex min-h-[32px] items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold cursor-pointer ${
                                isMarked
                                  ? 'bg-[#044E3B] text-amber-200'
                                  : 'border border-emerald-900/15 bg-[#FCF9F0] text-emerald-900 hover:bg-emerald-50'
                              }`}
                            >
                              {isMarked ? (
                                <>
                                  <BookmarkCheck className="h-3.5 w-3.5" />
                                  <span>Ditandai</span>
                                </>
                              ) : (
                                <>
                                  <Bookmark className="h-3.5 w-3.5" />
                                  <span>Tandai</span>
                                </>
                              )}
                            </button>
                          </div>
                        </div>

                        <p
                          dir="rtl"
                          lang="ar"
                          className={`font-arabic text-right text-emerald-950 ${readerArabicClass}`}
                        >
                          {toQuranicSukun(ayah.teksArab)}{' '}
                          <span className="mx-1 inline-flex h-7 min-w-[1.8rem] items-center justify-center rounded-full border border-amber-700/50 bg-amber-100/70 px-1.5 align-middle font-arabic text-sm font-bold leading-none text-emerald-950">
                            ﴿{toArabicDigits(ayah.nomorAyat)}﴾
                          </span>
                        </p>

                        {readerShowLatin && ayah.teksLatin && (
                          <p className="mt-3 text-sm font-medium text-amber-800 leading-relaxed">
                            {ayah.teksLatin}
                          </p>
                        )}
                        {readerShowMeaning && (
                          <p className="mt-2 text-sm text-emerald-950/90 leading-relaxed">
                            {ayah.teksIndonesia}
                          </p>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}

              {/* Bottom Surah Navigation */}
              <div className="flex items-center justify-between gap-2 pb-6">
                <button
                  type="button"
                  disabled={readerSurahNum <= 1}
                  onClick={() => void loadWidgetReaderSurah(readerSurahNum - 1, 1)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-950 disabled:opacity-40 cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                  <span>Sebelumnya</span>
                </button>
                <span className="text-[11px] font-semibold text-amber-800">
                  Luthfi Hijrah
                </span>
                <button
                  type="button"
                  disabled={readerSurahNum >= 114}
                  onClick={() => void loadWidgetReaderSurah(readerSurahNum + 1, 1)}
                  className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-[#044E3B] px-3.5 py-2 text-xs font-semibold text-amber-100 disabled:opacity-40 cursor-pointer"
                >
                  <span>Berikutnya</span>
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
