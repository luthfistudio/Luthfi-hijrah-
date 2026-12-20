import React, { useEffect, useMemo, useState } from 'react';
import { Coordinates, Qibla } from 'adhan';
import {
  BookOpen,
  CalendarDays,
  Check,
  Compass,
  Copy,
  Download,
  Pin,
  RefreshCw,
  ScrollText,
  Smartphone,
  Volume2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import type { CityOption } from '../data/cities';
import { QURAN_SURAHS } from '../data/quranMeta';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { toQuranicSukun } from '../lib/arabicFormat';
import { speakArabicLesson } from '../lib/audioEngine';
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
import { getCachedSurahNumbers, getSurahOffline } from '../lib/offlineQuran';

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
  return dirs[Math.round(deg / 45) % 8];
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
  const { lastRead } = useAuth();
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

  useEffect(() => {
    let active = true;
    const surahNumber = lastRead?.surahNumber || 1;
    const ayahNumber = lastRead?.ayahNumber || 1;
    const meta = QURAN_SURAHS.find((s) => s.number === surahNumber);
    const surahName = lastRead?.surahName || meta?.nameLatin || 'Al-Fatihah';

    void getSurahOffline(surahNumber).then((ayahs) => {
      if (!active) return;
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
  }, [lastRead?.ayahNumber, lastRead?.surahName, lastRead?.surahNumber]);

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

  // Listen to compass orientation on mobile when granted
  useEffect(() => {
    const handleOrientation = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        setSensorHeading(webkitHeading);
      } else if (typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        setSensorHeading((360 - event.alpha) % 360);
      }
    };
    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
      window.removeEventListener('deviceorientation', handleOrientation, true);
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
    return Qibla(coords);
  }, [selectedCity.lat, selectedCity.lng]);

  const kaabaDistanceKm = useMemo(
    () => haversineKm(selectedCity.lat, selectedCity.lng, KAABA_LAT, KAABA_LNG),
    [selectedCity.lat, selectedCity.lng],
  );

  const wajibPrayers = useMemo(
    () => prayers.filter((p) => p.isPrayer),
    [prayers],
  );

  const compassDialRotation = sensorHeading !== null ? -sensorHeading : 0;
  const relativeAngle =
    sensorHeading !== null ? ((qiblaBearing - sensorHeading + 540) % 360) - 180 : null;
  const isAligned = relativeAngle !== null && Math.abs(relativeAngle) <= 6;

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

  return (
    <section aria-label="Widget Layar Utama Otomatis" className="space-y-4">
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
        <div>
          <h2 className="font-display text-2xl font-bold text-emerald-950">
            Widget Layar Utama
          </h2>
          <p className="text-xs text-emerald-900/65">
            Otomatis diperbarui setiap hari · Adzan, Kalender, Ayat/Hadits/Doa, Kiblat &amp; Al-Qur&apos;an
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
                ? "Pasang 5 Widget Luthfi Hijrah ke Layar Utama HP"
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

      {/* 5 Live Auto-Updating Widgets Grid */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Widget 1: Jadwal Adzan */}
        <article className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-[#033A2C] p-5 text-white">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-amber-300">
                  Widget Jadwal Adzan · {selectedCity.name}
                </p>
                <div className="mt-1 flex items-baseline gap-2.5">
                  <h3 className="font-display text-2xl font-bold text-white truncate">
                    {nextPrayerName}
                  </h3>
                  <span className="font-mono text-lg font-semibold tabular-nums text-amber-300">
                    {nextPrayerTimeFormatted}
                  </span>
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
            <span className="text-[11px] text-emerald-100/75 truncate">
              Update otomatis sesuai koordinat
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
                  Widget Kalender · Update Harian
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-emerald-950">
                  {todayHijri.formatted}
                </h3>
                <p className="text-xs font-medium text-emerald-900/75 mt-0.5">{todayIndo}</p>
              </div>
              <div className="flex h-12 w-12 shrink-0 flex-col items-center justify-center rounded-xl bg-[#044E3B] text-amber-200">
                <span className="font-mono text-lg font-bold tabular-nums leading-none">
                  {todayHijri.day}
                </span>
                <span className="text-[9px] font-medium leading-tight mt-0.5">
                  {todayHijri.monthName.slice(0, 4)}
                </span>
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
            <span className="text-[11px] text-emerald-900/60">Kalender Ummul Qura</span>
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
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-900">
                <ScrollText className="h-4 w-4 text-amber-700" />
                <span>Inspirasi Harian · {dateKey}</span>
              </div>

              {/* Functional Segmented Selector */}
              <div className="inline-flex items-center gap-1 rounded-xl bg-emerald-950/5 p-1">
                {(
                  [
                    { id: 'ayat', label: "Ayat" },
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

        {/* Widget 4: Kompas Kiblat Mini */}
        <article className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-5 text-emerald-950">
          <div className="flex items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <p className="text-[11px] font-medium text-amber-700">
                Widget Arah Kiblat · {selectedCity.name}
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
              <p className="text-[11px] text-emerald-900/65">
                {sensorHeading !== null
                  ? isAligned
                    ? 'Ponsel tepat menghadap Kiblat'
                    : `Putar ${Math.abs(Math.round(relativeAngle || 0))}° menuju ikon Ka'bah`
                  : 'Arah jarum emas menunjukkan arah Ka’bah'}
              </p>
            </div>

            {/* Compact Live SVG Compass */}
            <div className="relative h-24 w-24 shrink-0">
              <svg
                viewBox="0 0 120 120"
                className="h-full w-full transition-transform duration-200 ease-out"
                style={{ transform: `rotate(${compassDialRotation}deg)` }}
                aria-label={`Kompas Kiblat ${qiblaBearing.toFixed(1)} derajat`}
              >
                <circle cx="60" cy="60" r="54" fill="#033A2C" stroke="#D4AF37" strokeWidth="2" />
                <text x="60" y="18" textAnchor="middle" fill="#FCD34D" fontSize="9" fontWeight="700">
                  U
                </text>
                <text x="103" y="63" textAnchor="middle" fill="#D1FAE5" fontSize="8" fontWeight="600">
                  T
                </text>
                <text x="60" y="109" textAnchor="middle" fill="#D1FAE5" fontSize="8" fontWeight="600">
                  S
                </text>
                <text x="17" y="63" textAnchor="middle" fill="#D1FAE5" fontSize="8" fontWeight="600">
                  B
                </text>
                <g transform={`rotate(${qiblaBearing} 60 60)`}>
                  <line
                    x1="60"
                    y1="60"
                    x2="60"
                    y2="24"
                    stroke="#FBBF24"
                    strokeWidth="2.5"
                    strokeLinecap="round"
                  />
                  <polygon points="60,17 54,28 66,28" fill="#FBBF24" />
                </g>
                <circle cx="60" cy="60" r="5" fill="#FBBF24" />
              </svg>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-900/10 pt-3 text-xs">
            <span className="text-[11px] text-emerald-900/60">21.4225° LU · 39.8262° BT</span>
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

        {/* Widget 5: Al-Qur'an & Terakhir Dibaca */}
        <article className="flex flex-col justify-between rounded-2xl border border-amber-500/35 bg-[#033A2C] p-5 text-white md:col-span-2">
          <div className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-medium text-amber-300">
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Widget Al-Qur&apos;an · Terakhir Dibaca</span>
                </p>
                <h3 className="mt-1 font-display text-2xl font-bold text-white">
                  QS. {quranPreview.surahName} · Ayat {quranPreview.ayahNumber}
                </h3>
                <p className="mt-0.5 text-xs text-emerald-100/75">
                  Surah {quranPreview.surahNumber} dari 114 · {cachedSurahCount}/114 Surah tersimpan offline
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => void handlePinWidget('quran', "Al-Qur'an")}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-300/35 bg-emerald-950/60 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-emerald-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Pin className="h-3.5 w-3.5" />
                  <span>Pasang</span>
                </button>
                {onOpenQuranSurah && (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenQuranSurah(quranPreview.surahNumber, quranPreview.ayahNumber)
                    }
                    className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-emerald-950 hover:bg-amber-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    <span>Lanjut Baca</span>
                  </button>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-amber-400/25 bg-[#022C22]/85 px-4 py-3.5 space-y-2">
              {quranPreview.arabic && (
                <p
                  className="font-arabic text-xl sm:text-2xl text-amber-100 text-right leading-[2.4] line-clamp-2"
                  lang="ar"
                >
                  {toQuranicSukun(quranPreview.arabic)}
                </p>
              )}
              <p className="text-xs sm:text-sm text-emerald-50/90 leading-relaxed line-clamp-2">
                &ldquo;{quranPreview.translation}&rdquo;
              </p>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-amber-400/20 pt-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-emerald-100/70 mr-1">
                Pintasan Surah:
              </span>
              {QUICK_SURAH_SHORTCUTS.map((item) => (
                <button
                  key={item.number}
                  type="button"
                  onClick={() => onOpenQuranSurah?.(item.number, 1)}
                  className="min-h-[32px] rounded-lg border border-amber-300/25 bg-emerald-950/65 px-2.5 py-1 text-[11px] font-semibold text-amber-100 hover:bg-amber-400 hover:text-emerald-950 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-emerald-100/65">
              Tersinkron ke layar utama HP
            </span>
          </div>
        </article>
      </div>
    </section>
  );
};
