import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import {
  Bell,
  BookMarked,
  BookOpen,
  CalendarDays,
  Compass,
  GraduationCap,
  HandHeart,
  HeartHandshake,
  LayoutGrid,
  Moon,
  ScrollText,
  ShieldCheck,
  Sparkles,
  Sun,
  User,
  Wallet,
  X,
} from 'lucide-react';
import { AppBrandLogo } from './components/AppBrandLogo';
import { AuthGate } from './components/AuthGate';
import { AuthModal } from './components/AuthModal';
import { CreatorCopyright } from './components/CreatorCopyright';
import { DonationPanel } from './components/DonationPanel';
import { HadithDoaPanel } from './components/HadithDoaPanel';
import { HijriCalendarPanel } from './components/HijriCalendarPanel';
import { KisahNabiPanel } from './components/KisahNabiPanel';
import { MengajiPanel, type MengajiTab } from './components/MengajiPanel';
import { OwnerPanel, type OwnerTab } from './components/OwnerPanel';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';
import { PraktekIbadahPanel } from './components/PraktekIbadahPanel';
import { PrayerSchedulePanel, type BerandaSubView } from './components/PrayerSchedulePanel';
import { QiblaCompassPanel } from './components/QiblaCompassPanel';
import { QuranReaderPanel, type QuranJumpTarget } from './components/QuranReaderPanel';
import { ReminderSettingsPanel } from './components/ReminderSettingsPanel';
import { RunningTextBar } from './components/RunningTextBar';
import { SplashLoader } from './components/SplashLoader';
import { TasbihPanel } from './components/TasbihPanel';
import { useAppConfig } from './contexts/AppConfigContext';
import { useAuth } from './contexts/AuthContext';
import { useOwnerRealtimeAlerts } from './hooks/useOwnerRealtimeAlerts';
import { ADZAN_TRACKS, CITIES, type CityOption } from './data/cities';
import {
  getAdzanIntroText,
  initMobileAudioUnlockListener,
  isAudioContextActive,
  playAdzanNowOnly,
  speakNoticeAnnouncement,
  stopAdzanSequence,
  triggerFullAdzanSequence,
  unlockMobileAudio,
  type AdzanPhase,
} from './lib/audioEngine';
import {
  buildUpcomingReminderEntries,
  ensureNativeNotificationPermission,
  isNativeMobileApp,
  syncNativeAdzanSchedule,
} from './lib/nativeAdzanScheduler';
import {
  isNativeAndroidApp,
  stopNativeAdzanPlayback,
  syncAdzanAlarmToNative,
  syncCityToNativeWidgets,
  syncQuranLastReadToNativeWidgets,
  syncRemindersToNative,
  testNativeAdzanPlayback,
} from './lib/nativeWidgetBridge';
import {
  DEFAULT_REMINDER_SETTINGS,
  dispatchIslamicNotification,
  dispatchRandomHadithNotification,
  requestBrowserNotificationPermission,
  type ReminderSettings,
} from './lib/notifications';
import { backgroundAutoCacheAllSurahs, getSurahOffline } from './lib/offlineQuran';

type TopSection = 'sholat' | 'quran' | 'mengaji' | 'ibadah' | 'nabi' | 'hadits' | 'doa' | 'donasi' | 'owner';
type IbadahSubTool = 'praktek' | 'tasbih' | 'kiblat' | 'kalender' | 'pengingat';

const CITY_STORAGE_KEY = 'luthfi_hijrah_city';
const TRACK_STORAGE_KEY = 'luthfi_hijrah_adzan_track';
const BEDUK_STORAGE_KEY = 'luthfi_hijrah_beduk_enabled';
const AUTO_ADZAN_KEY = 'luthfi_hijrah_auto_adzan';
const REMINDER_STORAGE_KEY = 'luthfi_hijrah_reminders';
const BATTERY_SAVER_KEY = 'luthfi_hijrah_battery_saver';

function formatHHMM(date: Date, timeZone: string): string {
  try {
    return new Intl.DateTimeFormat('en-GB', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
      timeZone,
    }).format(date);
  } catch {
    return date.toTimeString().slice(0, 5);
  }
}

export default function App() {
  const { user, authReady, isOwner, canOpenOwnerPanel, lastRead } = useAuth();
  const { config, isDarkMode, toggleColorMode } = useAppConfig();
  const [showSplash, setShowSplash] = useState(true);
  const [section, setSection] = useState<TopSection>('sholat');
  const [ownerTab, setOwnerTab] = useState<OwnerTab>('tampilan');
  const [berandaView, setBerandaView] = useState<BerandaSubView>('utama');
  const [ibadahTool, setIbadahTool] = useState<IbadahSubTool>('praktek');
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [quranJumpTarget, setQuranJumpTarget] = useState<QuranJumpTarget | null>(null);
  const [mengajiTarget, setMengajiTarget] = useState<{ tab: MengajiTab; seq: number }>({
    tab: 'iqra',
    seq: 0,
  });

  const handleNavigateOwnerAlert = useCallback((target: 'donasi' | 'pengguna') => {
    setOwnerTab(target);
    setSection('owner');
  }, []);

  const ownerAlerts = useOwnerRealtimeAlerts({
    enabled: Boolean(authReady && isOwner),
    onNavigateOwner: handleNavigateOwnerAlert,
  });

  const [now, setNow] = useState<Date>(() => new Date());
  const [selectedCity, setSelectedCity] = useState<CityOption>(() => {
    try {
      const saved = localStorage.getItem(CITY_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as CityOption;
    } catch {
      // ignore
    }
    return CITIES[0];
  });

  const [gpsLoading, setGpsLoading] = useState(false);
  const [gpsError, setGpsError] = useState('');

  const [selectedTrackId, setSelectedTrackId] = useState<string>(() => {
    try {
      return localStorage.getItem(TRACK_STORAGE_KEY) || ADZAN_TRACKS[0].id;
    } catch {
      return ADZAN_TRACKS[0].id;
    }
  });
  const [bedukEnabled, setBedukEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(BEDUK_STORAGE_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [autoAdzanEnabled, setAutoAdzanEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(AUTO_ADZAN_KEY) !== 'false';
    } catch {
      return true;
    }
  });
  const [adzanPhase, setAdzanPhase] = useState<AdzanPhase>('idle');
  const [adzanError, setAdzanError] = useState('');
  const [adzanAutoplayBlocked, setAdzanAutoplayBlocked] = useState(false);

  const [reminders, setReminders] = useState<ReminderSettings>(() => {
    try {
      const saved = localStorage.getItem(REMINDER_STORAGE_KEY);
      if (saved) {
        return { ...DEFAULT_REMINDER_SETTINGS, ...(JSON.parse(saved) as Partial<ReminderSettings>) };
      }
    } catch {
      // ignore
    }
    return DEFAULT_REMINDER_SETTINGS;
  });

  const [batterySaver, setBatterySaver] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(BATTERY_SAVER_KEY);
      if (saved !== null) return saved === 'true';
    } catch {
      // ignore
    }
    return isNativeMobileApp();
  });

  const [adzanNotifNote, setAdzanNotifNote] = useState('');
  const [isCompactLandscape, setIsCompactLandscape] = useState(false);
  const firedEventsRef = useRef<Set<string>>(new Set());
  const nativeAdzanAlarmActiveRef = useRef(false);
  const nativeReminderAlarmActiveRef = useRef(false);
  const handleSplashComplete = useCallback(() => setShowSplash(false), []);

  useEffect(() => {
    document.documentElement.classList.toggle('battery-saver', batterySaver);
  }, [batterySaver]);

  // Always jump back to top when switching main tabs or sub-tabs
  useEffect(() => {
    const scrollTop = () => {
      try {
        window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
      } catch {
        window.scrollTo(0, 0);
      }
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
    };
    scrollTop();
    const rafId = window.requestAnimationFrame(scrollTop);
    return () => window.cancelAnimationFrame(rafId);
  }, [section, berandaView, ibadahTool]);

  const handleToggleBatterySaver = useCallback((val: boolean) => {
    setBatterySaver(val);
    try {
      localStorage.setItem(BATTERY_SAVER_KEY, String(val));
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(orientation: landscape) and (max-height: 540px)');
    const sync = () => setIsCompactLandscape(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const activeTrack = ADZAN_TRACKS.find((t) => t.id === selectedTrackId) || ADZAN_TRACKS[0];

  // Install global mobile audio unlock listener on first user interaction
  useEffect(() => {
    const cleanup = initMobileAudioUnlockListener();
    return cleanup;
  }, []);

  // Tick every second normally, or every 15 seconds in Battery Saver mode
  useEffect(() => {
    const intervalMs = batterySaver ? 15000 : 1000;
    const id = window.setInterval(() => setNow(new Date()), intervalMs);
    return () => window.clearInterval(id);
  }, [batterySaver]);

  // Sync native Android/iOS background Adzan & prayer alarms when packaged with Capacitor
  useEffect(() => {
    let active = true;
    const syncAll = async () => {
      const enabled = autoAdzanEnabled || reminders.adzanAlert;
      let nativeSynced = false;
      let nativeRemindersSynced = false;

      if (isNativeAndroidApp()) {
        const coords = new Coordinates(selectedCity.lat, selectedCity.lng);
        const params = CalculationMethod.Singapore();
        params.madhab = Madhab.Shafi;
        const nowMs = Date.now();
        const alarms: Array<{ label: string; atMs: number }> = [];
        for (let dayOffset = 0; dayOffset < 3; dayOffset += 1) {
          const day = new Date(nowMs + dayOffset * 86400000);
          const times = new PrayerTimes(coords, day, params);
          const entries = [
            { label: 'Subuh', at: times.fajr },
            { label: 'Dzuhur', at: times.dhuhr },
            { label: 'Ashar', at: times.asr },
            { label: 'Maghrib', at: times.maghrib },
            { label: 'Isya', at: times.isha },
          ];
          for (const e of entries) {
            if (e.at.getTime() > nowMs + 5000) {
              alarms.push({ label: e.label, atMs: e.at.getTime() });
            }
          }
        }
        nativeSynced = await syncAdzanAlarmToNative({
          enabled,
          withBeduk: bedukEnabled,
          trackUrl: activeTrack.url,
          introText: config.adzanIntroText,
          alarms,
        });

        const reminderItems = await buildUpcomingReminderEntries(reminders, 3);
        nativeRemindersSynced = await syncRemindersToNative(reminderItems);
      }

      if (!active) return;
      nativeAdzanAlarmActiveRef.current = nativeSynced;
      nativeReminderAlarmActiveRef.current = nativeRemindersSynced;
      await syncNativeAdzanSchedule(selectedCity, reminders, autoAdzanEnabled, {
        skipAdzanLocalNotif: nativeSynced,
        skipReminderLocalNotif: nativeRemindersSynced,
      });
    };

    void syncAll();
    return () => {
      active = false;
    };
  }, [
    activeTrack.url,
    autoAdzanEnabled,
    bedukEnabled,
    config.adzanIntroText,
    config.noticeBrandSuffix,
    config.noticeIntroPrefix,
    reminders,
    selectedCity,
  ]);

  // Play spoken/chime audio immediately when a scheduled reminder arrives while the app is open on Android APK
  useEffect(() => {
    if (!isNativeMobileApp()) return;
    let disposed = false;
    let handle: { remove: () => Promise<void> } | null = null;
    void import('@capacitor/local-notifications').then(async ({ LocalNotifications }) => {
      if (disposed) return;
      try {
        handle = await LocalNotifications.addListener('localNotificationReceived', (notif) => {
          const title = String(notif.title || '').trim();
          const body = String(notif.body || '').trim();
          const channelId = String(notif.channelId || '');
          // Skip owner alerts (already chimed) and adzan (handled by AdzanPlaybackService / triggerAdzanWithHandlers)
          if (channelId.includes('owner') || channelId.includes('adzan')) return;
          if (!title && !body) return;
          speakNoticeAnnouncement(`${title}. ${body}`);
        });
      } catch {
        // ignore if plugin unavailable
      }
    });
    return () => {
      disposed = true;
      if (handle) {
        void handle.remove().catch(() => undefined);
      }
    };
  }, []);

  // Sync selected city to Android native Home Screen Widgets
  useEffect(() => {
    void syncCityToNativeWidgets(selectedCity);
  }, [selectedCity]);

  // Sync last-read Al-Qur'an position & offline ayah preview to Android native Al-Qur'an Widget
  useEffect(() => {
    let active = true;
    const surahNumber = lastRead?.surahNumber || 1;
    const ayahNumber = lastRead?.ayahNumber || 1;
    const surahName = lastRead?.surahName || 'Al-Fatihah';
    void getSurahOffline(surahNumber).then((ayahs) => {
      if (!active) return;
      const found = ayahs?.find((a) => a.nomorAyat === ayahNumber) || ayahs?.[0];
      void syncQuranLastReadToNativeWidgets({
        surahNumber,
        surahName,
        ayahNumber: found?.nomorAyat || ayahNumber,
        arabicSnippet:
          found?.teksArab || (surahNumber === 1 ? 'بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ' : ''),
        translationSnippet:
          found?.teksIndonesia ||
          (surahNumber === 1
            ? 'Dengan nama Allah Yang Maha Pengasih lagi Maha Penyayang.'
            : `Lanjutkan tilawah QS. ${surahName} mulai ayat ${ayahNumber}.`),
      });
    });
    return () => {
      active = false;
    };
  }, [lastRead?.ayahNumber, lastRead?.surahName, lastRead?.surahNumber]);

  // Guard owner-only route (allow APK pending setup screen for @touwengs)
  useEffect(() => {
    if (section === 'owner' && !canOpenOwnerPanel) {
      setSection('sholat');
    }
  }, [canOpenOwnerPanel, section]);

  // Once signed in on APK, silently cache all 114 Al-Qur'an surahs in background for full offline access
  useEffect(() => {
    if (!user || !isNativeMobileApp()) return;
    const runSync = () => {
      void backgroundAutoCacheAllSurahs();
    };
    runSync();
    window.addEventListener('online', runSync);
    return () => window.removeEventListener('online', runSync);
  }, [user]);

  const handleSelectCity = (city: CityOption) => {
    setSelectedCity(city);
    setGpsError('');
    localStorage.setItem(CITY_STORAGE_KEY, JSON.stringify(city));
  };

  const handleOpenQuranSurah = useCallback((surahNumber: number, ayahNumber?: number) => {
    setQuranJumpTarget((prev) => ({
      surahNumber,
      ayahNumber,
      seq: (prev?.seq || 0) + 1,
    }));
    setSection('quran');
  }, []);

  const handleDetectGps = useCallback(() => {
    if (!('geolocation' in navigator)) {
      setGpsError('Browser tidak mendukung GPS. Pilih kota secara manual.');
      return;
    }
    setGpsLoading(true);
    setGpsError('');
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        let nearest = CITIES[0];
        let bestDist = Infinity;
        for (const c of CITIES) {
          const d = Math.hypot(c.lat - latitude, c.lng - longitude);
          if (d < bestDist) {
            bestDist = d;
            nearest = c;
          }
        }
        const gpsCity: CityOption = {
          id: 'gps-current',
          name: `Lokasi GPS (${nearest.name})`,
          province: nearest.province,
          lat: latitude,
          lng: longitude,
          timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || nearest.timeZone,
        };
        setSelectedCity(gpsCity);
        localStorage.setItem(CITY_STORAGE_KEY, JSON.stringify(gpsCity));
        setGpsLoading(false);
      },
      () => {
        setGpsError('Izin lokasi GPS ditolak atau tidak tersedia. Pilih kota dari daftar.');
        setGpsLoading(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, []);

  const handleSelectTrack = (id: string) => {
    setSelectedTrackId(id);
    localStorage.setItem(TRACK_STORAGE_KEY, id);
    const chosen = ADZAN_TRACKS.find((t) => t.id === id);
    if (chosen) unlockMobileAudio(chosen.url);
  };

  const handleToggleBeduk = (val: boolean) => {
    setBedukEnabled(val);
    localStorage.setItem(BEDUK_STORAGE_KEY, String(val));
  };

  const handleToggleAutoAdzan = (val: boolean) => {
    setAutoAdzanEnabled(val);
    localStorage.setItem(AUTO_ADZAN_KEY, String(val));
  };

  const handleUpdateReminders = (next: ReminderSettings) => {
    setReminders(next);
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(next));
  };

  const triggerAdzanWithHandlers = useCallback(
    (
      trackUrl: string,
      withBedukVal: boolean,
      fallbackNotice?: { title: string; body: string; eventId: string },
    ) => {
      setAdzanError('');
      setAdzanAutoplayBlocked(false);
      unlockMobileAudio(trackUrl);
      let fallbackDispatched = false;
      const fireFallbackSoundNotice = () => {
        if (fallbackDispatched || !fallbackNotice) return;
        fallbackDispatched = true;
        void dispatchIslamicNotification(
          fallbackNotice.title,
          fallbackNotice.body,
          `${fallbackNotice.eventId}-alarm`,
          { silent: false, channel: 'adzan' },
        );
      };
      void triggerFullAdzanSequence(trackUrl, {
        withBeduk: withBedukVal,
        onPhaseChange: setAdzanPhase,
        onEnded: () => {
          setAdzanError('');
          setAdzanAutoplayBlocked(false);
        },
        onAutoplayBlocked: () => {
          setAdzanAutoplayBlocked(true);
          fireFallbackSoundNotice();
        },
        onError: (msg) => {
          setAdzanError(msg);
          fireFallbackSoundNotice();
        },
      });
    },
    [],
  );

  const handlePlayAdzanTrack = (url: string) => {
    triggerAdzanWithHandlers(url, bedukEnabled);
  };

  const handleTestFullAdzan = () => {
    unlockMobileAudio(activeTrack.url);
    if (isNativeAndroidApp()) {
      void testNativeAdzanPlayback({
        withBeduk: bedukEnabled,
        trackUrl: activeTrack.url,
        introText: config.adzanIntroText,
        cityName: selectedCity.name,
      }).then((started) => {
        if (!started) {
          void dispatchIslamicNotification(
            `Tes Waktu Sholat — ${selectedCity.name}`,
            'Memutar beduk, suara pengantar, dan kumandang Adzan Ayo Hijrah.',
            'ayo-hijrah-test-adzan',
            { silent: true, channel: 'adzan' },
          );
          triggerAdzanWithHandlers(activeTrack.url, bedukEnabled);
        }
      });
      return;
    }
    void dispatchIslamicNotification(
      `Tes Waktu Sholat — ${selectedCity.name}`,
      'Memutar beduk, suara pengantar, dan kumandang Adzan Ayo Hijrah.',
      'ayo-hijrah-test-adzan',
      { silent: true, channel: 'adzan' },
    );
    triggerAdzanWithHandlers(activeTrack.url, bedukEnabled);
  };

  const handlePlayAdzanNow = () => {
    setAdzanError('');
    setAdzanAutoplayBlocked(false);
    void playAdzanNowOnly(activeTrack.url, {
      onPhaseChange: setAdzanPhase,
      onEnded: () => {
        setAdzanError('');
        setAdzanAutoplayBlocked(false);
      },
      onAutoplayBlocked: () => setAdzanAutoplayBlocked(true),
      onError: (msg) => setAdzanError(msg),
    });
  };

  const handleToggleAdzanNotif = async (active: boolean) => {
    unlockMobileAudio(activeTrack.url);
    const nextReminders: ReminderSettings = {
      ...reminders,
      adzanAlert: active,
    };
    setReminders(nextReminders);
    localStorage.setItem(REMINDER_STORAGE_KEY, JSON.stringify(nextReminders));

    setAutoAdzanEnabled(active);
    localStorage.setItem(AUTO_ADZAN_KEY, String(active));

    if (active) {
      await ensureNativeNotificationPermission();
      const perm = await requestBrowserNotificationPermission();
      if (perm === 'granted') {
        setAdzanNotifNote(
          'Notifikasi Adzan aktif (suara adzan sudah disiapkan untuk HP saat waktu sholat tiba).',
        );
      } else if (perm === 'denied') {
        setAdzanNotifNote('Adzan otomatis aktif, namun izin notifikasi browser diblokir di pengaturan situs.');
      } else {
        setAdzanNotifNote('Alarm Adzan otomatis aktif selama aplikasi terbuka.');
      }
    } else {
      setAdzanNotifNote('Notifikasi & alarm Adzan otomatis dinonaktifkan.');
    }
  };

  const handleStopAudio = () => {
    stopAdzanSequence();
    void stopNativeAdzanPlayback();
    setAdzanPhase('idle');
    setAdzanError('');
    setAdzanAutoplayBlocked(false);
  };

  // Automatic scheduler for Adzan + Daily Reminders (only when logged in)
  useEffect(() => {
    if (!user) return;
    const todayKey = now.toISOString().slice(0, 10);
    const currentHHMM = formatHHMM(now, selectedCity.timeZone);
    const coords = new Coordinates(selectedCity.lat, selectedCity.lng);
    const params = CalculationMethod.Singapore();
    params.madhab = Madhab.Shafi;
    const times = new PrayerTimes(coords, now, params);

    const prayerEvents = [
      { key: 'Subuh', hhmm: formatHHMM(times.fajr, selectedCity.timeZone) },
      { key: 'Dzuhur', hhmm: formatHHMM(times.dhuhr, selectedCity.timeZone) },
      { key: 'Ashar', hhmm: formatHHMM(times.asr, selectedCity.timeZone) },
      { key: 'Maghrib', hhmm: formatHHMM(times.maghrib, selectedCity.timeZone) },
      { key: 'Isya', hhmm: formatHHMM(times.isha, selectedCity.timeZone) },
    ];

    for (const p of prayerEvents) {
      const eventId = `${todayKey}-adzan-${p.key}`;
      if (p.hhmm === currentHHMM && !firedEventsRef.current.has(eventId)) {
        firedEventsRef.current.add(eventId);
        // On Android APK when native AlarmManager + AdzanPlaybackService is active,
        // it already fires the exact notification + Beduk + Voice Intro + Adzan MP3 via USAGE_ALARM.
        if (nativeAdzanAlarmActiveRef.current) {
          continue;
        }
        const title = `Waktu Sholat ${p.key} — ${selectedCity.name}`;
        const body = `${getAdzanIntroText().replace(/[.!?]+$/, '')}.`;
        const audioReadyInApp = isAudioContextActive();
        // On web/older APK: keep native notification audible unless WebAudio is truly active & not blocked
        const shouldSilenceNotice = !isNativeMobileApp() && autoAdzanEnabled && audioReadyInApp;
        if (reminders.adzanAlert) {
          void dispatchIslamicNotification(title, body, eventId, {
            silent: shouldSilenceNotice,
            channel: 'adzan',
          });
        }
        if (autoAdzanEnabled) {
          triggerAdzanWithHandlers(
            activeTrack.url,
            bedukEnabled,
            { title, body, eventId },
          );
        }
      }
    }

    const dailyChecks: Array<{
      enabled: boolean;
      hhmm: string;
      id: string;
      title: string;
      body: string;
    }> = [
      {
        enabled: reminders.quranSubuh,
        hhmm: reminders.quranSubuhTime,
        id: 'quran-subuh',
        title: "Tilawah Al-Qur'an Ba'da Subuh",
        body: "Mari luangkan waktu membaca Al-Qur'an setelah Subuh, dari Aplikasi Ayo Hijrah.",
      },
      {
        enabled: reminders.quranMaghrib,
        hhmm: reminders.quranMaghribTime,
        id: 'quran-maghrib',
        title: "Tilawah Al-Qur'an Ba'da Maghrib",
        body: "Saatnya melanjutkan bacaan Al-Qur'an Ba'da Maghrib, dari Aplikasi Ayo Hijrah.",
      },
      {
        enabled: reminders.mengajiHarian,
        hhmm: reminders.mengajiHarianTime,
        id: 'mengaji-harian',
        title: 'Mengaji Harian',
        body: 'Waktunya berlatih huruf Hijaiyah, Iqra, Tajwid, dan Pegon, dari Aplikasi Ayo Hijrah.',
      },
      {
        enabled: reminders.doaPagi,
        hhmm: reminders.doaPagiTime,
        id: 'doa-pagi',
        title: 'Dzikir & Doa Pagi',
        body: 'Awali pagi Anda dengan dzikir dan doa perlindungan, dari Aplikasi Ayo Hijrah.',
      },
      {
        enabled: reminders.doaSore,
        hhmm: reminders.doaSoreTime,
        id: 'doa-sore',
        title: 'Dzikir & Doa Sore',
        body: 'Jangan lewatkan dzikir dan doa petang hari ini, dari Aplikasi Ayo Hijrah.',
      },
    ];

    for (const item of dailyChecks) {
      const eventId = `${todayKey}-${item.id}`;
      if (item.enabled && item.hhmm === currentHHMM && !firedEventsRef.current.has(eventId)) {
        firedEventsRef.current.add(eventId);
        if (nativeReminderAlarmActiveRef.current) {
          continue;
        }
        void dispatchIslamicNotification(item.title, item.body, eventId);
      }
    }

    const hadithChecks: Array<{
      enabled: boolean;
      hhmm: string;
      id: string;
      slot: 'Pagi' | 'Malam';
    }> = [
      {
        enabled: reminders.hadithPagi,
        hhmm: reminders.hadithPagiTime,
        id: 'hadith-pagi',
        slot: 'Pagi',
      },
      {
        enabled: reminders.hadithMalam,
        hhmm: reminders.hadithMalamTime,
        id: 'hadith-malam',
        slot: 'Malam',
      },
    ];

    for (const hCheck of hadithChecks) {
      const eventId = `${todayKey}-${hCheck.id}`;
      if (hCheck.enabled && hCheck.hhmm === currentHHMM && !firedEventsRef.current.has(eventId)) {
        firedEventsRef.current.add(eventId);
        if (nativeReminderAlarmActiveRef.current) {
          continue;
        }
        void dispatchRandomHadithNotification(hCheck.slot, eventId);
      }
    }
  }, [
    activeTrack.url,
    autoAdzanEnabled,
    bedukEnabled,
    now,
    reminders,
    selectedCity,
    triggerAdzanWithHandlers,
    user,
  ]);

  // 1. 10-second branded splash screen
  if (showSplash) {
    return <SplashLoader onComplete={handleSplashComplete} durationSeconds={10} />;
  }

  // 2. Auth readiness spinner
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#022C22] flex flex-col items-center justify-between px-6 py-10 text-amber-100">
        <div />
        <div className="flex flex-col items-center text-center space-y-3">
          <AppBrandLogo
            logoUrl={config.appLogoUrl}
            appName={config.appName}
            size="lg"
            shape="circle"
          />
          <p className="font-display text-3xl font-bold">{config.appName}</p>
          <p className="text-xs text-emerald-100/75">Memeriksa sesi akun...</p>
        </div>
        <CreatorCopyright variant="splash" className="w-full max-w-md" />
      </div>
    );
  }

  // 3. Mandatory Login Gate — must sign in before viewing any app feature
  if (!user) {
    return <AuthGate />;
  }

  const navItems: Array<{ id: Exclude<TopSection, 'owner'>; label: string }> = [
    { id: 'sholat', label: 'Beranda' },
    { id: 'quran', label: "Al-Qur'an" },
    { id: 'mengaji', label: 'Iqro & Mengaji' },
    { id: 'ibadah', label: 'Ibadah' },
    { id: 'nabi', label: '25 Nabi' },
    { id: 'hadits', label: 'Hadits' },
    { id: 'doa', label: 'Doa' },
    { id: 'donasi', label: 'Donasi' },
  ];

  const handleOpenIbadahTool = (tool: IbadahSubTool) => {
    setIbadahTool(tool);
    setSection('ibadah');
  };

  return (
    <div className="min-h-screen bg-[#F7F8F6] text-[#10211B] pb-[calc(5rem+env(safe-area-inset-bottom))] md:pb-12">
      {/* Clean Top Header with Running Text Ticker Bar */}
      <header className="sticky top-0 z-30 border-b border-emerald-900/10 bg-white/95 pt-[env(safe-area-inset-top)] backdrop-blur-md">
        <RunningTextBar onClick={() => setSection('donasi')} />
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          {/* Zone 1: Brand Logo & Wordmark */}
          <button
            type="button"
            onClick={() => {
              setSection('sholat');
              setBerandaView('utama');
            }}
            className="inline-flex items-center gap-2 font-display text-xl sm:text-2xl font-bold tracking-wide text-emerald-950 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <AppBrandLogo
              logoUrl={config.appLogoUrl}
              appName={config.appName}
              size="sm"
              shape="circle"
            />
            <span>{config.appName}</span>
          </button>

          {/* Zone 2: 6 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-5 text-sm font-medium text-emerald-900/75">
            {navItems.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    if (item.id === 'sholat') setBerandaView('utama');
                  }}
                  className={`py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-amber-600 text-emerald-950 font-semibold'
                      : 'border-transparent hover:text-emerald-950'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: PWA Install + Dark/Light Mode Toggle + Owner Panel stacked above Signed-in Name */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton />
            <div className="flex items-end gap-1.5 shrink-0">
              <button
                type="button"
                onClick={toggleColorMode}
                aria-label={isDarkMode ? 'Ganti ke Mode Terang' : 'Ganti ke Mode Gelap'}
                title={isDarkMode ? 'Mode Terang' : 'Mode Gelap'}
                className={`inline-flex items-center justify-center rounded-xl border transition-colors shrink-0 cursor-pointer ${
                  isDarkMode
                    ? 'border-amber-400/50 bg-amber-400/15 text-amber-300 hover:bg-amber-400/25'
                    : 'border-emerald-900/15 bg-emerald-50 text-emerald-950 hover:bg-emerald-100'
                } ${canOpenOwnerPanel ? 'h-[30px] w-[30px]' : 'h-[38px] w-[38px]'}`}
              >
                {isDarkMode ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>
              <div className="flex flex-col items-end justify-center gap-0.5 shrink-0">
                {canOpenOwnerPanel && (
                  <button
                    type="button"
                    onClick={() => setSection('owner')}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold leading-tight transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      section === 'owner'
                        ? 'bg-amber-500 text-emerald-950'
                        : 'border border-amber-500/60 bg-amber-100 text-emerald-950 hover:bg-amber-200'
                    }`}
                  >
                    <ShieldCheck className="h-3 w-3 text-amber-800 shrink-0" />
                    <span>Panel Owner</span>
                    {ownerAlerts.unreadCount > 0 && (
                      <span className="ml-0.5 inline-flex h-3.5 min-w-[14px] items-center justify-center rounded-full bg-red-600 px-1 text-[9px] font-bold text-white">
                        {ownerAlerts.unreadCount}
                      </span>
                    )}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  className={`inline-flex items-center gap-1.5 sm:gap-2 rounded-xl bg-[#044E3B] px-3 sm:px-3.5 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    canOpenOwnerPanel ? 'min-h-[30px] py-1' : 'min-h-[38px] py-2'
                  }`}
                >
                  {user.photoURL ? (
                    <img
                      src={user.photoURL}
                      alt={user.displayName}
                      referrerPolicy="no-referrer"
                      className="h-5 w-5 rounded-full object-cover border border-amber-400/70 shrink-0"
                    />
                  ) : (
                    <User className="h-3.5 w-3.5" />
                  )}
                  <span className="max-w-[84px] sm:max-w-[130px] truncate">
                    {user.username ? `@${user.username}` : user.displayName}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Beranda-Only Topbar Utility Bar (Widget, Kalender, Pengingat Ibadah) */}
        {section === 'sholat' && (
          <div className="border-t border-emerald-900/10 bg-[#FAFBF9]">
            <div className="mx-auto flex h-11 max-w-6xl items-center gap-1.5 overflow-x-auto px-4 sm:px-6">
              {(
                [
                  { id: 'utama', label: 'Beranda Utama', icon: Sparkles },
                  { id: 'widget', label: 'Widget', icon: LayoutGrid },
                  { id: 'kalender', label: 'Kalender', icon: CalendarDays },
                  { id: 'pengingat', label: 'Pengingat Ibadah', icon: Bell },
                ] as const
              ).map((sub) => {
                const Icon = sub.icon;
                const active = berandaView === sub.id;
                return (
                  <button
                    key={sub.id}
                    type="button"
                    onClick={() => setBerandaView(sub.id)}
                    className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                        : 'text-emerald-900/75 hover:bg-emerald-950/5 hover:text-emerald-950'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{sub.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* In-App Real-Time Owner Alert Toast Banner */}
      {isOwner && ownerAlerts.activeToast && (
        <div
          role="alert"
          className="fixed left-1/2 top-[calc(env(safe-area-inset-top)+72px)] z-50 w-[min(92vw,460px)] -translate-x-1/2 rounded-2xl border border-amber-400 bg-[#022C22] p-3.5 text-white shadow-xl"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400 text-emerald-950 shrink-0">
              {ownerAlerts.activeToast.kind === 'donation' ? (
                <Wallet className="h-4 w-4" />
              ) : (
                <Bell className="h-4 w-4" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-0.5">
              <p className="text-xs font-bold text-amber-200 truncate">
                {ownerAlerts.activeToast.title}
              </p>
              <p className="text-[11px] text-emerald-50/90 leading-snug line-clamp-2">
                {ownerAlerts.activeToast.body}
              </p>
              <div className="pt-1.5 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = ownerAlerts.activeToast?.targetTab || 'donasi';
                    ownerAlerts.dismissToast();
                    handleNavigateOwnerAlert(target);
                  }}
                  className="rounded-lg bg-amber-400 px-2.5 py-1 text-[11px] font-bold text-emerald-950 hover:bg-amber-300 cursor-pointer"
                >
                  {ownerAlerts.activeToast.targetTab === 'donasi'
                    ? 'Periksa Donasi →'
                    : 'Lihat Pengguna →'}
                </button>
                <button
                  type="button"
                  onClick={() => ownerAlerts.dismissToast()}
                  className="text-[11px] font-medium text-emerald-100/80 hover:text-white cursor-pointer"
                >
                  Tutup
                </button>
              </div>
            </div>
            <button
              type="button"
              aria-label="Tutup pemberitahuan"
              onClick={() => ownerAlerts.dismissToast()}
              className="rounded-lg p-1 text-emerald-100/70 hover:text-white cursor-pointer shrink-0"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Main Content Container */}
      <main
        className={`mx-auto max-w-6xl px-4 sm:px-6 ${
          isCompactLandscape && section === 'quran' ? 'py-3 max-w-none' : 'py-6 sm:py-8'
        }`}
      >
        {section === 'sholat' && (
          <PrayerSchedulePanel
            berandaView={berandaView}
            onSelectBerandaView={setBerandaView}
            onNavigateTab={(tab) => setSection(tab)}
            selectedCity={selectedCity}
            onSelectCity={handleSelectCity}
            onDetectGps={handleDetectGps}
            gpsLoading={gpsLoading}
            gpsError={gpsError}
            now={now}
            selectedTrackId={selectedTrackId}
            onSelectTrack={handleSelectTrack}
            bedukEnabled={bedukEnabled}
            onToggleBeduk={handleToggleBeduk}
            autoAdzanEnabled={autoAdzanEnabled}
            onToggleAutoAdzan={handleToggleAutoAdzan}
            adzanNotifActive={reminders.adzanAlert || autoAdzanEnabled}
            adzanNotifNote={adzanNotifNote}
            onToggleAdzanNotif={(active) => void handleToggleAdzanNotif(active)}
            adzanPhase={adzanPhase}
            adzanError={adzanError}
            adzanAutoplayBlocked={adzanAutoplayBlocked}
            onTestFullAdzan={handleTestFullAdzan}
            onPlayAdzanNow={handlePlayAdzanNow}
            onPlayAdzanTrack={handlePlayAdzanTrack}
            onStopAudio={handleStopAudio}
            reminders={reminders}
            onUpdateReminders={handleUpdateReminders}
            onOpenIbadahTool={handleOpenIbadahTool}
            onOpenQuranSurah={handleOpenQuranSurah}
            onOpenMengajiTab={(tab) => {
              setMengajiTarget((prev) => ({ tab, seq: prev.seq + 1 }));
              setSection('mengaji');
            }}
          />
        )}

        {section === 'quran' && <QuranReaderPanel jumpTarget={quranJumpTarget} />}

        {section === 'mengaji' && (
          <MengajiPanel initialTab={mengajiTarget.tab} initialTabSeq={mengajiTarget.seq} />
        )}

        {section === 'ibadah' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-emerald-900/10 bg-white p-1.5">
              {(
                [
                  { id: 'praktek', label: 'Wudhu & Sholat', icon: HandHeart },
                  { id: 'tasbih', label: 'Tasbih', icon: Sparkles },
                  { id: 'kiblat', label: 'Arah Kiblat', icon: Compass },
                  { id: 'kalender', label: 'Kalender Hijriyah', icon: CalendarDays },
                  { id: 'pengingat', label: 'Pengingat', icon: Bell },
                ] as const
              ).map((tool) => {
                const Icon = tool.icon;
                const active = ibadahTool === tool.id;
                return (
                  <button
                    key={tool.id}
                    type="button"
                    onClick={() => setIbadahTool(tool.id)}
                    className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                        : 'text-emerald-900/75 hover:bg-emerald-50 hover:text-emerald-950'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tool.label}</span>
                  </button>
                );
              })}
            </div>

            {ibadahTool === 'praktek' && <PraktekIbadahPanel />}
            {ibadahTool === 'tasbih' && <TasbihPanel />}
            {ibadahTool === 'kiblat' && (
              <QiblaCompassPanel
                selectedCity={selectedCity}
                onDetectGps={handleDetectGps}
                gpsLoading={gpsLoading}
              />
            )}
            {ibadahTool === 'kalender' && <HijriCalendarPanel now={now} />}
            {ibadahTool === 'pengingat' && (
              <ReminderSettingsPanel
                settings={reminders}
                onChange={handleUpdateReminders}
                onTestFullAdzan={handleTestFullAdzan}
                selectedCity={selectedCity}
                onSelectCity={handleSelectCity}
                onDetectGps={handleDetectGps}
                gpsLoading={gpsLoading}
                selectedTrackId={selectedTrackId}
                onSelectTrack={handleSelectTrack}
                bedukEnabled={bedukEnabled}
                onToggleBeduk={handleToggleBeduk}
                autoAdzanEnabled={autoAdzanEnabled}
                onToggleAutoAdzan={handleToggleAutoAdzan}
                onPlayAdzanTrack={handlePlayAdzanTrack}
                batterySaver={batterySaver}
                onToggleBatterySaver={handleToggleBatterySaver}
              />
            )}
          </div>
        )}

        {section === 'nabi' && <KisahNabiPanel />}

        {section === 'hadits' && <HadithDoaPanel mode="hadith" />}

        {section === 'doa' && <HadithDoaPanel mode="doa" />}

        {section === 'donasi' && <DonationPanel />}

        {section === 'owner' && canOpenOwnerPanel && (
          <OwnerPanel
            initialTab={ownerTab}
            onTabChange={setOwnerTab}
            alertState={ownerAlerts}
          />
        )}
      </main>

      {/* Quiet Editorial Copyright Footer (visible at bottom of every tab) */}
      <footer className="mx-auto max-w-6xl border-t border-emerald-900/12 px-4 py-6 sm:px-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 text-center sm:text-left">
        <CreatorCopyright variant="footer" />
        <p className="text-[11px] text-emerald-900/55">
          Masuk sebagai{' '}
          <span className="font-semibold text-emerald-900/75">
            {user.username ? `@${user.username}` : user.displayName}
          </span>
          {isOwner ? ' · Owner · Tersinkron Database' : ''}
        </p>
      </footer>

      {/* Mobile Fixed Bottom 8-Tab Thumb-Zone Navigation (hidden in compact landscape Quran mode) */}
      <nav
        aria-label="Navigasi utama ponsel"
        className={`fixed bottom-0 left-0 right-0 z-40 grid min-h-16 grid-cols-8 border-t border-emerald-900/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md md:hidden ${
          isCompactLandscape && section === 'quran' ? 'hidden' : ''
        }`}
      >
        {(
          [
            { id: 'sholat', label: 'Beranda', icon: Sparkles },
            { id: 'quran', label: "Qur'an", icon: BookOpen },
            { id: 'mengaji', label: 'Iqro', icon: GraduationCap },
            { id: 'ibadah', label: 'Ibadah', icon: HandHeart },
            { id: 'nabi', label: 'Nabi', icon: BookMarked },
            { id: 'hadits', label: 'Hadits', icon: ScrollText },
            { id: 'doa', label: 'Doa', icon: HeartHandshake },
            { id: 'donasi', label: 'Donasi', icon: Wallet },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = section === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setSection(tab.id);
                if (tab.id === 'sholat') setBerandaView('utama');
              }}
              className={`flex min-h-[44px] flex-col items-center justify-center gap-0.5 px-0.5 text-[9.5px] font-medium transition-colors cursor-pointer ${
                active ? 'text-emerald-950 font-semibold' : 'text-emerald-900/60'
              }`}
            >
              <Icon className={`h-4 w-4 ${active ? 'text-amber-600' : ''}`} />
              <span className="truncate max-w-full">{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        isOwner={canOpenOwnerPanel}
        ownerAlertCount={ownerAlerts.unreadCount}
        onOpenOwner={() => setSection('owner')}
        onOpenReminders={() => handleOpenIbadahTool('pengingat')}
        batterySaver={batterySaver}
        onToggleBatterySaver={handleToggleBatterySaver}
      />
      <OfflineIndicator />
    </div>
  );
}
