import React, { useMemo, useState } from 'react';
import heroMosqueEmeraldImg from '../assets/images/hero_mosque_emerald_1797430664377.jpg';
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import {
  AlertTriangle,
  ArrowRight,
  BellOff,
  BellRing,
  BookMarked,
  BookOpen,
  Compass,
  GraduationCap,
  HeartHandshake,
  Languages,
  LayoutGrid,
  LocateFixed,
  MapPin,
  Moon,
  Play,
  ScrollText,
  Volume2,
} from 'lucide-react';
import { useAppConfig } from '../contexts/AppConfigContext';
import { ADZAN_TRACKS, type CityOption } from '../data/cities';
import { toQuranicSukun } from '../lib/arabicFormat';
import { type AdzanPhase } from '../lib/audioEngine';
import { AudioActionButtons } from './AudioActionButtons';
import { formatIndonesianFullDate, getHijriDate } from '../lib/hijriCalendar';
import type { ReminderSettings } from '../lib/notifications';
import { HijriCalendarPanel } from './HijriCalendarPanel';
import { HomeWidgetsBoard } from './HomeWidgetsBoard';
import { MascotSticker } from './MascotSticker';
import { ReminderSettingsPanel } from './ReminderSettingsPanel';

export type BerandaSubView = 'utama' | 'widget' | 'kalender' | 'pengingat';

interface PrayerSchedulePanelProps {
  berandaView: BerandaSubView;
  onSelectBerandaView: (view: BerandaSubView) => void;
  onNavigateTab: (tab: 'quran' | 'mengaji' | 'ibadah' | 'hadits' | 'doa') => void;
  selectedCity: CityOption;
  onSelectCity: (city: CityOption) => void;
  onDetectGps: () => void;
  gpsLoading: boolean;
  gpsError: string;
  now: Date;
  selectedTrackId: string;
  onSelectTrack: (trackId: string) => void;
  bedukEnabled: boolean;
  onToggleBeduk: (val: boolean) => void;
  autoAdzanEnabled: boolean;
  onToggleAutoAdzan: (val: boolean) => void;
  adzanNotifActive: boolean;
  adzanNotifNote: string;
  onToggleAdzanNotif: (active: boolean) => void;
  adzanPhase: AdzanPhase;
  adzanError?: string;
  adzanAutoplayBlocked?: boolean;
  onTestFullAdzan: () => void;
  onPlayAdzanNow: () => void;
  onPlayAdzanTrack: (url: string) => void;
  onStopAudio: () => void;
  reminders: ReminderSettings;
  onUpdateReminders: (next: ReminderSettings) => void;
  onOpenIbadahTool?: (tool: 'praktek' | 'tasbih' | 'kiblat' | 'kalender' | 'pengingat') => void;
  onOpenQuranSurah?: (surahNumber: number, ayahNumber?: number) => void;
  onOpenMengajiTab?: (tab: 'iqra' | 'hijaiyah' | 'tajwid' | 'pegon') => void;
}

const HIDAYAH_DALIL_LIST = [
  {
    id: 'ali-imran-8',
    label: "QS. Ali 'Imran: 8",
    title: 'Dalil Memohon Keteguhan Hidayah agar Tetap dalam Agama',
    arabic:
      'رَبَّنَا لَا تُزِغْ قُلُوبَنَا بَعْدَ إِذْ هَدَيْتَنَا وَهَبْ لَنَا مِن لَّدُنكَ رَحْمَةً ۚ إِنَّكَ أَنتَ الْوَهَّابُ',
    latin:
      'Rabbanā lā tuzigh qulūbanā ba‘da iż hadaitanā wa hab lanā mil-ladunka raḥmah, innaka antal-wahhāb.',
    meaning:
      'Ya Tuhan kami, janganlah Engkau jadikan hati kami condong kepada kesesatan sesudah Engkau beri petunjuk kepada kami, dan karuniakanlah kepada kami rahmat dari sisi-Mu; karena sesungguhnya Engkaulah Maha Pemberi (karunia).',
    source: "Al-Qur'an · Surah Ali 'Imran Ayat 8",
  },
  {
    id: 'al-fatihah-6',
    label: 'QS. Al-Fatihah: 6–7',
    title: 'Dalil Memohon Petunjuk Jalan yang Lurus Setiap Waktu',
    arabic:
      'اهْدِنَا الصِّرَاطَ الْمُسْتَقِيمَ ۝ صِرَاطَ الَّذِينَ أَنْعَمْتَ عَلَيْهِمْ غَيْرِ الْمَغْضُوبِ عَلَيْهِمْ وَلَا الضَّالِّينَ',
    latin:
      'Ihdinaṣ-ṣirāṭal-mustaqīm. Ṣirāṭallażīna an‘amta ‘alaihim ghairil-maghḍūbi ‘alaihim wa laḍ-ḍāllīn.',
    meaning:
      'Tunjukilah kami jalan yang lurus, (yaitu) jalan orang-orang yang telah Engkau anugerahkan nikmat kepada mereka; bukan (jalan) mereka yang dimurkai dan bukan (pula jalan) mereka yang sesat.',
    source: "Al-Qur'an · Surah Al-Fatihah Ayat 6–7",
  },
  {
    id: 'hr-tirmidzi-2140',
    label: 'HR. Tirmidzi: 2140',
    title: 'Doa Rasulullah SAW agar Diteguhkan Hati di Atas Agama Islam',
    arabic: 'يَا مُقَلِّبَ الْقُلُوبِ ثَبِّتْ قَلْبِي عَلَى دِينِكَ',
    latin: 'Yā muqallibal-qulūbi ṡabbit qalbī ‘alā dīnik.',
    meaning:
      'Wahai Dzat Yang membolak-balikkan hati, teguhkanlah hatiku di atas agama-Mu.',
    source: 'Hadits Riwayat Tirmidzi no. 2140 · Shahih',
  },
] as const;

function formatTime(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(date);
  } catch {
    return date.toTimeString().slice(0, 5);
  }
}

function formatCountdown(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  return [h, m, s].map((v) => String(v).padStart(2, '0')).join(':');
}

export const PrayerSchedulePanel: React.FC<PrayerSchedulePanelProps> = ({
  berandaView,
  onSelectBerandaView,
  onNavigateTab,
  selectedCity,
  onSelectCity,
  onDetectGps,
  gpsLoading,
  gpsError,
  now,
  selectedTrackId,
  onSelectTrack,
  bedukEnabled,
  onToggleBeduk,
  autoAdzanEnabled,
  onToggleAutoAdzan,
  adzanNotifActive,
  adzanNotifNote,
  onToggleAdzanNotif,
  adzanPhase,
  adzanError,
  adzanAutoplayBlocked,
  onTestFullAdzan,
  onPlayAdzanNow,
  onPlayAdzanTrack,
  onStopAudio,
  reminders,
  onUpdateReminders,
  onOpenIbadahTool,
  onOpenQuranSurah,
  onOpenMengajiTab,
}) => {
  const { config, isDarkMode, toggleColorMode } = useAppConfig();
  const [dalilIdx, setDalilIdx] = useState(0);

  const activeDalil = HIDAYAH_DALIL_LIST[dalilIdx] || HIDAYAH_DALIL_LIST[0];
  const todayHijri = useMemo(() => getHijriDate(now), [now]);
  const todayIndo = useMemo(() => formatIndonesianFullDate(now), [now]);

  const { prayers, imsyakTime, nextName, nextTime, countdownText } = useMemo(() => {
    const coords = new Coordinates(selectedCity.lat, selectedCity.lng);
    const params = CalculationMethod.Singapore();
    params.madhab = Madhab.Shafi;
    const todayTimes = new PrayerTimes(coords, now, params);
    const imsyakDate = new Date(todayTimes.fajr.getTime() - 10 * 60 * 1000);

    const list = [
      { key: 'imsyak', name: 'Imsyak', time: imsyakDate, isPrayer: false, desc: '10 mnt sblm Subuh' },
      { key: 'fajr', name: 'Subuh', time: todayTimes.fajr, isPrayer: true, desc: 'Waktu Wajib' },
      { key: 'sunrise', name: 'Terbit', time: todayTimes.sunrise, isPrayer: false, desc: 'Matahari Terbit' },
      { key: 'dhuhr', name: 'Dzuhur', time: todayTimes.dhuhr, isPrayer: true, desc: 'Waktu Wajib' },
      { key: 'asr', name: 'Ashar', time: todayTimes.asr, isPrayer: true, desc: 'Waktu Wajib' },
      { key: 'maghrib', name: 'Maghrib', time: todayTimes.maghrib, isPrayer: true, desc: 'Waktu Wajib' },
      { key: 'isha', name: 'Isya', time: todayTimes.isha, isPrayer: true, desc: 'Waktu Wajib' },
    ];

    let upcoming = list.find((p) => p.isPrayer && p.time.getTime() > now.getTime());
    if (!upcoming) {
      const tomorrow = new Date(now.getTime() + 86400000);
      const tomorrowTimes = new PrayerTimes(coords, tomorrow, params);
      upcoming = {
        key: 'fajr',
        name: 'Subuh',
        time: tomorrowTimes.fajr,
        isPrayer: true,
        desc: 'Waktu Wajib',
      };
    }

    return {
      prayers: list,
      imsyakTime: imsyakDate,
      nextName: upcoming.name,
      nextTime: upcoming.time,
      countdownText: formatCountdown(upcoming.time.getTime() - now.getTime()),
    };
  }, [now, selectedCity]);

  const activeTrack = ADZAN_TRACKS.find((t) => t.id === selectedTrackId) || ADZAN_TRACKS[0];

  if (berandaView === 'widget') {
    return (
      <HomeWidgetsBoard
        now={now}
        selectedCity={selectedCity}
        nextPrayerName={nextName}
        nextPrayerTimeFormatted={formatTime(nextTime, selectedCity.timeZone)}
        countdownText={countdownText}
        prayers={prayers.map((p) => ({
          key: p.key,
          name: p.name,
          timeFormatted: formatTime(p.time, selectedCity.timeZone),
          isPrayer: p.isPrayer,
        }))}
        onDetectGps={onDetectGps}
        gpsLoading={gpsLoading}
        onOpenIbadahTool={onOpenIbadahTool}
        onOpenQuranSurah={onOpenQuranSurah}
        onOpenPegon={() => {
          if (onOpenMengajiTab) {
            onOpenMengajiTab('pegon');
          } else {
            onNavigateTab('mengaji');
          }
        }}
      />
    );
  }

  if (berandaView === 'kalender') {
    return <HijriCalendarPanel now={now} />;
  }

  if (berandaView === 'pengingat') {
    return (
      <ReminderSettingsPanel
        settings={reminders}
        onChange={onUpdateReminders}
        onTestFullAdzan={onTestFullAdzan}
        selectedCity={selectedCity}
        onSelectCity={onSelectCity}
        onDetectGps={onDetectGps}
        gpsLoading={gpsLoading}
        selectedTrackId={selectedTrackId}
        onSelectTrack={onSelectTrack}
        bedukEnabled={bedukEnabled}
        onToggleBeduk={onToggleBeduk}
        autoAdzanEnabled={autoAdzanEnabled}
        onToggleAutoAdzan={onToggleAutoAdzan}
        onPlayAdzanTrack={onPlayAdzanTrack}
      />
    );
  }

  const featureHighlights = [
    {
      title: 'Jadwal Sholat & Adzan Otomatis',
      desc: 'Hitung mundur akurat sesuai GPS atau kota Indonesia, lengkap dengan notifikasi layar penuh, beduk pengantar, kata pengantar & 6 suara muadzin MP3.',
      actionLabel: 'Atur Suara & Jadwal',
      icon: Volume2,
      isNew: false,
      onClick: () => onSelectBerandaView('pengingat'),
    },
    {
      title: "Al-Qur'an 114 Surah & Audio Murottal",
      desc: 'Mushaf offline lengkap dengan tanda sukun Qur’an, Latin Indonesia, terjemahan, audio per ayat/full surah, mode baca lanskap & Murottal langsung di Widget.',
      actionLabel: "Buka Al-Qur'an",
      icon: BookOpen,
      isNew: true,
      onClick: () => onNavigateTab('quran'),
    },
    {
      title: 'Belajar Iqro, Tajwid & Pegon Gundul',
      desc: 'Huruf Hijaiyah bersuara, Iqro 1–6, Tajwid, serta modul lengkap Arab Pegon (5 huruf khusus, huruf gundul tanpa harakat, kata kembar & makna gandul pesantren).',
      actionLabel: 'Belajar Pegon',
      icon: GraduationCap,
      isNew: true,
      onClick: () =>
        onOpenMengajiTab ? onOpenMengajiTab('pegon') : onNavigateTab('mengaji'),
    },
    {
      title: 'Widget Pegon & Konverter Gundul',
      desc: 'Latihan baca huruf gundul dengan fitur Intip Harakat dan ubah tulisan Latin menjadi Pegon Gundul Murni, Gundul Saksi, atau Berharakat langsung di Widget.',
      actionLabel: 'Buka Widget Pegon',
      icon: Languages,
      isNew: true,
      onClick: () => onSelectBerandaView('widget'),
    },
    {
      title: '6 Widget Beranda & Layar Utama HP',
      desc: 'Widget Adzan, Kalender Hijriyah, Ayat/Hadits/Doa Harian, Kompas Kiblat Live, Widget Al-Qur’an ber-audio Murottal, dan Widget Pegon Gundul.',
      actionLabel: 'Lihat Semua Widget',
      icon: LayoutGrid,
      isNew: true,
      onClick: () => onSelectBerandaView('widget'),
    },
    {
      title: "9 Kitab Hadits Kutubut Tis'ah",
      desc: '38.102 hadits lengkap dari Shahih al-Bukhari hingga Sunan ad-Darimi beserta pencarian cepat & notifikasi hadits acak pagi dan malam.',
      actionLabel: 'Cari Hadits',
      icon: ScrollText,
      isNew: false,
      onClick: () => onNavigateTab('hadits'),
    },
    {
      title: '1.000+ Doa & Panduan Ibadah Harian',
      desc: 'Kumpulan doa harian dari Al-Qur’an & Hadits, panduan tata cara wudhu dan sholat, kompas arah Kiblat presisi, serta Tasbih Digital.',
      actionLabel: 'Lihat Doa & Ibadah',
      icon: HeartHandshake,
      isNew: false,
      onClick: () => onNavigateTab('doa'),
    },
    {
      title: 'Kalender Hijriyah & Puasa Sunnah',
      desc: 'Kalender Ummul Qura terpadu dengan tanggal Masehi, pengingat puasa Senin–Kamis, Ayyamul Bidh, serta hari besar Islam sepanjang tahun.',
      actionLabel: 'Buka Kalender',
      icon: Compass,
      isNew: false,
      onClick: () => onSelectBerandaView('kalender'),
    },
    {
      title: 'Mode Gelap / Terang & Akses Offline',
      desc: 'Semua pengguna bebas memilih Mode Gelap atau Mode Terang lewat tombol di samping nama akun. Audio tetap menyala walau layar terkunci atau pindah aplikasi.',
      actionLabel: isDarkMode ? 'Coba Mode Terang' : 'Coba Mode Gelap',
      icon: Moon,
      isNew: true,
      onClick: toggleColorMode,
    },
  ];

  return (
    <div className="space-y-6">
      {/* 1. Dalil Hidayah */}
      <section
        aria-label="Dalil Hidayah agar Tetap dalam Beragama"
        className="rounded-2xl border border-amber-500/30 bg-white p-5 space-y-3.5"
      >
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex items-start gap-3">
            <MascotSticker reaction="grateful" size="sm" alt="Reaksi bersyukur dan berdoa" />
            <div>
              <p className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-900/65">
                <BookMarked className="h-3.5 w-3.5 text-amber-700 shrink-0" />
                <span>{activeDalil.source}</span>
              </p>
              <h2 className="font-display text-lg sm:text-xl font-bold text-emerald-950">
                {activeDalil.title}
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-emerald-950/5 p-1">
              {HIDAYAH_DALIL_LIST.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDalilIdx(idx)}
                  className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    dalilIdx === idx
                      ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                      : 'text-emerald-900/75 hover:text-emerald-950'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            <AudioActionButtons
              id={`dalil-${activeDalil.id}`}
              title={activeDalil.label}
              arabic={activeDalil.arabic}
              latin={activeDalil.latin}
              meaning={activeDalil.meaning}
              compact
            />
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/20 bg-[#FBF6EA] p-4 sm:p-5 space-y-2.5">
          <p
            className="font-arabic text-2xl sm:text-3xl text-emerald-950 text-right leading-[2.85] py-1"
            lang="ar"
          >
            {toQuranicSukun(activeDalil.arabic)}
          </p>
          <p className="text-xs sm:text-sm font-semibold text-emerald-900">{activeDalil.latin}</p>
          <p className="text-xs sm:text-sm text-emerald-950/85 leading-relaxed">
            &ldquo;{activeDalil.meaning}&rdquo;
          </p>
        </div>
      </section>

      {/* 2. Jadwal Sholat & Adzan Harian */}
      <div className="relative overflow-hidden rounded-3xl border border-emerald-900/15 bg-[#033A2C] text-white shadow-sm">
        <img
          src={heroMosqueEmeraldImg}
          alt="Arsitektur masjid islami bernuansa emerald dan emas"
          referrerPolicy="no-referrer"
          className="absolute inset-0 h-full w-full object-cover opacity-35"
        />
        <div className="absolute inset-0 bg-gradient-to-r from-[#022C22]/95 via-[#033A2C]/88 to-[#022C22]/80" />

        <div className="relative grid grid-cols-1 gap-6 p-5 sm:p-7 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs text-amber-200">
              <MapPin className="h-3.5 w-3.5" />
              <span>
                {selectedCity.name}, {selectedCity.province}
              </span>
              <span aria-hidden="true">·</span>
              <span>{todayIndo}</span>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-amber-300">{todayHijri.formatted}</span>
            </div>

            <div className="flex items-center gap-3.5">
              <MascotSticker reaction="adzan" size="md" alt="Reaksi panggilan Adzan" />
              <h2 className="font-display text-3xl sm:text-4xl font-bold text-white leading-tight [text-wrap:balance]">
                Jadwal Sholat &amp; Adzan Harian
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={onDetectGps}
                disabled={gpsLoading}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LocateFixed className={`h-4 w-4 ${gpsLoading ? 'animate-spin' : ''}`} />
                <span>{gpsLoading ? 'Deteksi GPS...' : 'Lokasi GPS'}</span>
              </button>

              <button
                type="button"
                onClick={onTestFullAdzan}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-300/45 bg-emerald-950/75 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-emerald-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Volume2 className="h-4 w-4 text-amber-300" />
                <span>Tes Notice &amp; Suara Adzan</span>
              </button>

              <div
                role="tablist"
                aria-label="Status Notifikasi Adzan"
                className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-amber-300/35 bg-emerald-950/75 p-1"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={adzanNotifActive}
                  onClick={() => onToggleAdzanNotif(true)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    adzanNotifActive
                      ? 'bg-amber-400 text-emerald-950 shadow-sm'
                      : 'text-emerald-100/80 hover:text-white'
                  }`}
                >
                  <BellRing className="h-3.5 w-3.5" />
                  <span>Aktif</span>
                </button>
                <button
                  type="button"
                  role="tab"
                  aria-selected={!adzanNotifActive}
                  onClick={() => onToggleAdzanNotif(false)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    !adzanNotifActive
                      ? 'bg-emerald-800 text-white shadow-sm'
                      : 'text-emerald-100/80 hover:text-white'
                  }`}
                >
                  <BellOff className="h-3.5 w-3.5" />
                  <span>Non Aktif</span>
                </button>
              </div>
            </div>

            {adzanNotifNote && <p className="text-xs text-amber-200/90">{adzanNotifNote}</p>}
            {gpsError && <p className="text-xs text-amber-300">{gpsError}</p>}
          </div>

          {/* Countdown Card */}
          <div className="lg:col-span-5 rounded-2xl border border-amber-400/30 bg-[#02241B]/85 p-5 backdrop-blur-md">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-medium text-amber-200/85">Menuju Waktu Sholat</span>
              <span className="font-mono tabular-nums text-emerald-100/85">
                Imsyak {formatTime(imsyakTime, selectedCity.timeZone)}
              </span>
            </div>
            <div className="mt-1 flex items-baseline justify-between">
              <span className="font-display text-3xl font-bold text-white">{nextName}</span>
              <span className="font-mono text-lg font-semibold tabular-nums text-amber-300">
                {formatTime(nextTime, selectedCity.timeZone)}
              </span>
            </div>
            <div className="mt-4 border-t border-amber-400/20 pt-3.5">
              <p className="text-[11px] text-emerald-100/70">Hitung mundur adzan ({activeTrack.name})</p>
              <p className="mt-1 font-mono text-3xl sm:text-4xl font-bold tracking-wider tabular-nums text-amber-300">
                {countdownText}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Mobile Autoplay Fallback / Audio Error Banner */}
      {(adzanError || adzanAutoplayBlocked) && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-amber-500/50 bg-amber-50 px-5 py-4 text-emerald-950">
          <div className="flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
            <div className="text-xs sm:text-sm space-y-0.5">
              <p className="font-semibold">
                {adzanError || 'Browser HP menahan pemutaran otomatis suara Adzan.'}
              </p>
              <p className="text-emerald-900/75">
                Ketuk tombol di samping untuk memutar kumandang {activeTrack.name} sekarang.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onPlayAdzanNow}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#044E3B] px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="h-4 w-4" />
            <span>Putar Suara Adzan Sekarang</span>
          </button>
        </div>
      )}

      {/* Live Audio Phase Notice */}
      {adzanPhase !== 'idle' && (
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-emerald-700/30 bg-emerald-50 px-5 py-4 text-emerald-950">
          <div className="flex items-center gap-3">
            <Volume2 className="h-5 w-5 text-emerald-800 shrink-0" />
            <div className="text-sm">
              <p className="font-semibold">
                {adzanPhase === 'beduk' && 'Memukul Beduk Peringatan Masuk Waktu Sholat...'}
                {adzanPhase === 'voice' &&
                  `"Kita akan mendengarkan kumandang adzan dari aplikasi ${config.appName.toUpperCase()}"`}
                {adzanPhase === 'adzan' && `Mengumandangkan ${activeTrack.name}...`}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onStopAudio}
            className="self-start sm:self-auto min-h-[40px] rounded-xl bg-emerald-900 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-800 cursor-pointer"
          >
            Hentikan Suara
          </button>
        </div>
      )}

      {/* 3. 7 Prayer & Imsyak Times Grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {prayers.map((p) => {
          const isNext = p.isPrayer && p.name === nextName;
          const isImsyak = p.key === 'imsyak';
          return (
            <div
              key={p.key}
              className={`rounded-2xl border p-4 transition-colors ${
                isNext
                  ? 'border-amber-500 bg-[#044E3B] text-white shadow-sm'
                  : isImsyak
                    ? 'border-amber-500/40 bg-[#FBF6EA] text-emerald-950'
                    : 'border-emerald-900/10 bg-white text-emerald-950'
              }`}
            >
              <p
                className={`text-xs font-medium ${
                  isNext ? 'text-amber-200' : isImsyak ? 'text-amber-800' : 'text-emerald-900/65'
                }`}
              >
                {p.name}
              </p>
              <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums">
                {formatTime(p.time, selectedCity.timeZone)}
              </p>
              <p
                className={`mt-1 text-[11px] ${
                  isNext ? 'text-emerald-100/85' : 'text-emerald-900/55'
                }`}
              >
                {isNext ? 'Berikutnya' : p.desc}
              </p>
            </div>
          );
        })}
      </div>

      {/* 4. Pengenalan Aplikasi & Fiturnya */}
      <section
        aria-label={`Pengenalan Aplikasi ${config.appName} dan Fiturnya`}
        className="rounded-3xl border border-emerald-900/10 bg-white p-6 sm:p-8 space-y-6"
      >
        <div className="max-w-3xl space-y-2">
          <p className="text-xs font-medium text-amber-700">
            Tentang Aplikasi · Web, PWA Offline &amp; APK Android
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-emerald-950 [text-wrap:balance]">
            Mengenal {config.appName} &amp; Fitur Lengkapnya
          </h2>
          <p className="text-sm text-emerald-900/80 leading-relaxed">
            {config.appName} dirancang sebagai pendamping ibadah harian yang bersih, ringan, dan siap
            dipakai kapan saja—baik langsung dari browser, mode offline setelah di-install ke layar
            utama, maupun APK Android—untuk membantu menjaga sholat tepat waktu, tilawah
            Al-Qur&apos;an, belajar mengaji, serta mengamalkan sunnah Rasulullah SAW.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {featureHighlights.map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.title}
                type="button"
                onClick={item.onClick}
                className="group flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-[#FAFBF9] p-5 text-left hover:border-amber-500/60 hover:bg-emerald-50/45 transition-colors cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#044E3B] text-amber-200">
                      <Icon className="h-5 w-5" />
                    </div>
                    {item.isNew && (
                      <span className="rounded-md bg-amber-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 border border-amber-400/40">
                        Baru
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base font-bold text-emerald-950">{item.title}</h3>
                    <p className="text-xs text-emerald-900/75 leading-relaxed">{item.desc}</p>
                  </div>
                </div>

                <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-amber-800 group-hover:text-emerald-950 transition-colors">
                  <span>{item.actionLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
