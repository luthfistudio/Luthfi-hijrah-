import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  Download,
  FileText,
  Languages,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCw,
  Search,
  Square,
  Type,
  Volume2,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { QURAN_SURAHS, type SurahMeta } from '../data/quranMeta';
import { toQuranicSukun } from '../lib/arabicFormat';
import {
  fetchSurahFromNetwork,
  getCachedSurahNumbers,
  getSurahOffline,
  saveSurahOffline,
  seedCoreSurahsOffline,
  type QuranAyah,
} from '../lib/offlineQuran';

const QURAN_QARI_OPTIONS = [
  { id: '05', name: 'Misyari Rasyid Al-Afasi', slug: 'Misyari-Rasyid-Al-Afasi' },
  { id: '03', name: 'Abdurrahman As-Sudais', slug: 'Abdurrahman-as-Sudais' },
  { id: '06', name: 'Yasser Al-Dosari', slug: 'Yasser-Al-Dosari' },
  { id: '01', name: 'Abdullah Al-Juhany', slug: 'Abdullah-Al-Juhany' },
  { id: '02', name: 'Abdul Muhsin Al-Qasim', slug: 'Abdul-Muhsin-Al-Qasim' },
  { id: '04', name: 'Ibrahim Al-Dossari', slug: 'Ibrahim-Al-Dossari' },
] as const;

function toArabicDigits(num: number): string {
  const digits = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  return String(num)
    .split('')
    .map((d) => digits[Number(d)] ?? d)
    .join('');
}

function getFullSurahAudioUrl(surahNumber: number, qariSlug: string): string {
  const padded = String(surahNumber).padStart(3, '0');
  return `https://cdn.equran.id/audio-full/${qariSlug}/${padded}.mp3`;
}

function formatAudioDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '00:00';
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const QuranReaderPanel: React.FC = () => {
  const { lastRead, saveLastRead } = useAuth();
  const [search, setSearch] = useState('');
  const [revelationFilter, setRevelationFilter] = useState<'Semua' | 'Makkiyah' | 'Madaniyah'>('Semua');
  const [selectedSurah, setSelectedSurah] = useState<SurahMeta | null>(null);
  const [ayahs, setAyahs] = useState<QuranAyah[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fontScale, setFontScale] = useState<'normal' | 'large' | 'xlarge'>('large');
  const [readerMode, setReaderMode] = useState<'mushaf' | 'terjemah'>('mushaf');

  // Direct inline toggles for Bacaan Latin Indonesia & Artinya
  const [showLatin, setShowLatin] = useState(false);
  const [showMeaning, setShowMeaning] = useState(false);

  // Landscape & Fullscreen reading mode (wide layout + automatic 90deg CSS rotation if OS stays portrait)
  const [landscapeMode, setLandscapeMode] = useState(false);
  const [rotateForce, setRotateForce] = useState<'auto' | 'rotated' | 'normal'>('auto');
  const [windowSize, setWindowSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 390,
    height: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  // Offline download state
  const [cachedSurahs, setCachedSurahs] = useState<number[]>([]);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [downloadNote, setDownloadNote] = useState('');

  // Per-ayah & sequential auto-play state
  const [playingAyah, setPlayingAyah] = useState<number | null>(null);
  const [sequentialMode, setSequentialMode] = useState(false);
  const sequentialModeRef = useRef(false);

  // Full Surah audio player state
  const [selectedQariId, setSelectedQariId] = useState<string>('05');
  const [fullSurahStatus, setFullSurahStatus] = useState<'idle' | 'loading' | 'playing' | 'paused'>('idle');
  const [fullSurahCurrent, setFullSurahCurrent] = useState(0);
  const [fullSurahDuration, setFullSurahDuration] = useState(0);
  const [fullAudioError, setFullAudioError] = useState('');

  const [targetScrollAyah, setTargetScrollAyah] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fullAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    void seedCoreSurahsOffline().then(setCachedSurahs);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncSize = () => {
      setWindowSize({
        width: window.innerWidth,
        height: window.innerHeight,
      });
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    window.addEventListener('orientationchange', syncSize);
    return () => {
      window.removeEventListener('resize', syncSize);
      window.removeEventListener('orientationchange', syncSize);
    };
  }, []);

  const isViewportLandscape = windowSize.width > windowSize.height;
  const shouldRotate90 =
    landscapeMode &&
    (rotateForce === 'rotated' || (rotateForce === 'auto' && !isViewportLandscape));

  const exitLandscapeMode = useCallback(() => {
    setLandscapeMode(false);
    setRotateForce('auto');
    try {
      const orientationObj = window.screen?.orientation as
        | (ScreenOrientation & { unlock?: () => void })
        | undefined;
      orientationObj?.unlock?.();
    } catch {
      // ignore orientation unlock failure
    }
    try {
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => undefined);
      }
    } catch {
      // ignore fullscreen exit failure
    }
  }, []);

  const enterLandscapeMode = useCallback(async () => {
    setRotateForce('auto');
    setLandscapeMode(true);
    try {
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // fullscreen may be restricted in iframe/iOS; wide rotated overlay still opens
    }
    try {
      const orientationObj = window.screen?.orientation as
        | (ScreenOrientation & { lock?: (o: string) => Promise<void> })
        | undefined;
      if (orientationObj?.lock) {
        await orientationObj.lock('landscape');
      }
    } catch {
      // if OS blocks orientation lock, shouldRotate90 automatically rotates 90deg to wide landscape
    }
  }, []);

  useEffect(() => {
    if (!landscapeMode) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        exitLandscapeMode();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [exitLandscapeMode, landscapeMode]);

  const cachedSet = useMemo(() => new Set(cachedSurahs), [cachedSurahs]);

  const filteredSurahs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return QURAN_SURAHS.filter((s) => {
      if (revelationFilter !== 'Semua' && s.revelationType !== revelationFilter) return false;
      if (!q) return true;
      return (
        s.nameLatin.toLowerCase().includes(q) ||
        s.arti.toLowerCase().includes(q) ||
        s.nameArabic.includes(q) ||
        String(s.number) === q
      );
    });
  }, [revelationFilter, search]);

  const stopFullSurahAudio = useCallback(() => {
    if (fullAudioRef.current) {
      fullAudioRef.current.pause();
      fullAudioRef.current.currentTime = 0;
      fullAudioRef.current = null;
    }
    setFullSurahStatus('idle');
    setFullSurahCurrent(0);
    setFullSurahDuration(0);
    setFullAudioError('');
  }, []);

  const stopAyahAudio = useCallback(() => {
    sequentialModeRef.current = false;
    setSequentialMode(false);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlayingAyah(null);
  }, []);

  const stopAllAudio = useCallback(() => {
    stopAyahAudio();
    stopFullSurahAudio();
  }, [stopAyahAudio, stopFullSurahAudio]);

  useEffect(() => {
    return () => {
      stopAllAudio();
      try {
        const orientationObj = window.screen?.orientation as
          | (ScreenOrientation & { unlock?: () => void })
          | undefined;
        orientationObj?.unlock?.();
      } catch {
        // ignore
      }
    };
  }, [stopAllAudio]);

  const handleDownloadAllSurahs = async () => {
    if (downloadingAll) return;
    setDownloadingAll(true);
    setDownloadNote('Menyiapkan pengunduhan seluruh 114 surah agar bisa dibaca offline...');
    try {
      await seedCoreSurahsOffline();
      const existing = new Set(await getCachedSurahNumbers());
      const missing = QURAN_SURAHS.map((s) => s.number).filter((n) => !existing.has(n));

      const batchSize = 4;
      for (let i = 0; i < missing.length; i += batchSize) {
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
        setCachedSurahs(Array.from(existing).sort((a, b) => a - b));
      }
      setDownloadNote(
        existing.size >= 114
          ? 'Alhamdulillah, seluruh 114 surah Al-Qur’an sudah tersimpan offline di perangkat Anda.'
          : `${existing.size} dari 114 surah berhasil disimpan offline.`,
      );
    } catch {
      setDownloadNote('Sebagian surah belum terunduh. Pastikan koneksi internet aktif lalu coba lagi.');
    } finally {
      setDownloadingAll(false);
    }
  };

  const openSurah = useCallback(
    async (surah: SurahMeta, scrollToAyah?: number) => {
      stopAllAudio();
      setSelectedSurah(surah);
      setTargetScrollAyah(scrollToAyah || null);
      setErrorMsg('');

      // 1. Offline-first IndexedDB / localStorage cache
      const offlineAyahs = await getSurahOffline(surah.number);
      if (offlineAyahs && offlineAyahs.length > 0) {
        setAyahs(offlineAyahs);
        return;
      }

      setLoading(true);
      setAyahs([]);

      try {
        // 2. Ensure core JSON seeded
        await seedCoreSurahsOffline();
        const afterCore = await getSurahOffline(surah.number);
        if (afterCore && afterCore.length > 0) {
          setAyahs(afterCore);
          setLoading(false);
          return;
        }

        // 3. Fetch live from network and persist to IndexedDB
        const fromNet = await fetchSurahFromNetwork(surah.number);
        if (fromNet && fromNet.length > 0) {
          setAyahs(fromNet);
          await saveSurahOffline(surah.number, fromNet);
          setCachedSurahs(await getCachedSurahNumbers());
          setLoading(false);
          return;
        }

        setErrorMsg(
          'Mode offline aktif dan surah ini belum tersimpan. Hubungkan internet atau tekan "Unduh 114 Surah Offline".',
        );
      } catch {
        setErrorMsg('Mode offline aktif dan surah ini belum tersimpan di perangkat.');
      } finally {
        setLoading(false);
      }
    },
    [stopAllAudio],
  );

  useEffect(() => {
    if (targetScrollAyah && ayahs.length > 0) {
      const el = document.getElementById(`ayah-${targetScrollAyah}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTargetScrollAyah(null);
      }
    }
  }, [ayahs, targetScrollAyah, readerMode, showLatin, showMeaning]);

  const playAyahAtIndex = useCallback(
    async (index: number, continueAfter: boolean) => {
      const ayah = ayahs[index];
      if (!ayah) {
        stopAyahAudio();
        return;
      }

      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }

      const paddedSurah = selectedSurah ? String(selectedSurah.number).padStart(3, '0') : '001';
      const paddedAyah = String(ayah.nomorAyat).padStart(3, '0');
      const selectedQari =
        QURAN_QARI_OPTIONS.find((q) => q.id === selectedQariId) || QURAN_QARI_OPTIONS[0];
      const audioSrc =
        selectedQari.id === '05' && ayah.audio
          ? ayah.audio
          : `https://cdn.equran.id/audio-partial/${selectedQari.slug}/${paddedSurah}${paddedAyah}.mp3`;

      try {
        const audio = new Audio(audioSrc);
        audioRef.current = audio;
        setPlayingAyah(ayah.nomorAyat);

        const el = document.getElementById(`ayah-${ayah.nomorAyat}`);
        if (el && continueAfter) {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }

        audio.onended = () => {
          if (continueAfter && sequentialModeRef.current && index + 1 < ayahs.length) {
            void playAyahAtIndex(index + 1, true);
          } else {
            setPlayingAyah(null);
            sequentialModeRef.current = false;
            setSequentialMode(false);
          }
        };
        audio.onerror = () => {
          setPlayingAyah(null);
          sequentialModeRef.current = false;
          setSequentialMode(false);
        };
        await audio.play();
      } catch {
        setPlayingAyah(null);
        sequentialModeRef.current = false;
        setSequentialMode(false);
      }
    },
    [ayahs, selectedQariId, selectedSurah, stopAyahAudio],
  );

  const handlePlayAyah = async (ayah: QuranAyah) => {
    stopFullSurahAudio();
    if (playingAyah === ayah.nomorAyat && !sequentialMode) {
      stopAyahAudio();
      return;
    }
    const idx = ayahs.findIndex((a) => a.nomorAyat === ayah.nomorAyat);
    sequentialModeRef.current = false;
    setSequentialMode(false);
    await playAyahAtIndex(idx >= 0 ? idx : 0, false);
  };

  const handleToggleSequentialAyah = async () => {
    stopFullSurahAudio();
    if (sequentialMode) {
      stopAyahAudio();
      return;
    }
    if (ayahs.length === 0) return;
    sequentialModeRef.current = true;
    setSequentialMode(true);
    await playAyahAtIndex(0, true);
  };

  const handleToggleFullSurah = async (overrideQariId?: string) => {
    if (!selectedSurah) return;
    stopAyahAudio();
    setFullAudioError('');

    if (!overrideQariId && fullAudioRef.current) {
      if (fullSurahStatus === 'playing') {
        fullAudioRef.current.pause();
        setFullSurahStatus('paused');
        return;
      }
      if (fullSurahStatus === 'paused') {
        try {
          await fullAudioRef.current.play();
          setFullSurahStatus('playing');
        } catch {
          setFullAudioError('Gagal melanjutkan audio surah.');
          setFullSurahStatus('idle');
        }
        return;
      }
    }

    stopFullSurahAudio();
    const qariId = overrideQariId || selectedQariId;
    const qari = QURAN_QARI_OPTIONS.find((q) => q.id === qariId) || QURAN_QARI_OPTIONS[0];
    const url = getFullSurahAudioUrl(selectedSurah.number, qari.slug);

    try {
      setFullSurahStatus('loading');
      const audio = new Audio(url);
      fullAudioRef.current = audio;

      audio.onloadedmetadata = () => {
        if (Number.isFinite(audio.duration)) {
          setFullSurahDuration(audio.duration);
        }
      };
      audio.ontimeupdate = () => {
        setFullSurahCurrent(audio.currentTime);
        if (Number.isFinite(audio.duration)) {
          setFullSurahDuration(audio.duration);
        }
      };
      audio.onended = () => {
        setFullSurahStatus('idle');
        setFullSurahCurrent(0);
      };
      audio.onerror = () => {
        setFullSurahStatus('idle');
        setFullAudioError(
          'Audio penuh membutuhkan koneksi internet. Gunakan mode baca offline kapan saja.',
        );
      };

      await audio.play();
      setFullSurahStatus('playing');
    } catch {
      setFullSurahStatus('idle');
      setFullAudioError('Gagal memutar audio penuh. Pastikan koneksi internet aktif.');
    }
  };

  const handleSeekFullSurah = (value: number) => {
    if (!fullAudioRef.current) return;
    fullAudioRef.current.currentTime = value;
    setFullSurahCurrent(value);
  };

  const handleSwitchMode = (nextMode: 'mushaf' | 'terjemah') => {
    setReaderMode(nextMode);
    if (nextMode === 'terjemah' && !showLatin && !showMeaning) {
      setShowLatin(true);
      setShowMeaning(true);
    }
  };

  // Generous Arabic sizing & spacious line heights so harakat & Quranic sukun never touch
  const mushafArabicClass =
    fontScale === 'xlarge'
      ? 'text-[1.95rem] sm:text-[2.45rem] leading-[3.0]'
      : fontScale === 'large'
        ? 'text-[1.65rem] sm:text-[2.05rem] leading-[2.85]'
        : 'text-[1.35rem] sm:text-[1.65rem] leading-[2.7]';

  const ayahCardArabicClass =
    fontScale === 'xlarge'
      ? 'text-3xl sm:text-4xl leading-[2.95]'
      : fontScale === 'large'
        ? 'text-2xl sm:text-3xl leading-[2.8]'
        : 'text-xl sm:text-2xl leading-[2.7]';

  if (selectedSurah) {
    const isWideMode = landscapeMode || isViewportLandscape;
    const showInlineDetailsInMushaf = showLatin || showMeaning;

    const landscapeWrapperStyle: React.CSSProperties | undefined = shouldRotate90
      ? {
          width: '100dvh',
          height: '100dvw',
          top: '50%',
          left: '50%',
          transform: 'translate(-50%, -50%) rotate(90deg)',
          transformOrigin: 'center center',
        }
      : undefined;

    return (
      <div
        style={landscapeWrapperStyle}
        className={
          landscapeMode
            ? `fixed z-50 overflow-y-auto overflow-x-hidden bg-[#F4EBD7] ${
                shouldRotate90
                  ? 'px-4 py-3'
                  : 'inset-0 pl-[max(1rem,env(safe-area-inset-left))] pr-[max(1rem,env(safe-area-inset-right))] py-3'
              }`
            : 'space-y-5'
        }
      >
        <div className={isWideMode ? 'w-full max-w-none space-y-3' : 'space-y-5'}>
          {/* Top Control Bar */}
          <div
            className={`flex flex-wrap items-center justify-between gap-2.5 border border-emerald-900/15 bg-[#044E3B] text-white ${
              landscapeMode
                ? 'sticky top-0 z-30 rounded-2xl px-3.5 py-2.5 shadow-md'
                : 'rounded-2xl p-4 sm:p-5'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  stopAllAudio();
                  if (landscapeMode) exitLandscapeMode();
                  setSelectedSurah(null);
                }}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-amber-400/35 bg-emerald-950/60 text-amber-200 hover:bg-emerald-900 cursor-pointer"
                aria-label="Kembali ke daftar 114 surah"
              >
                <ArrowLeft className="h-5 w-5" />
              </button>
              <div className="min-w-0">
                <p className="text-[11px] text-amber-300 truncate">
                  QS. {selectedSurah.number} · {selectedSurah.revelationType} ·{' '}
                  {selectedSurah.ayatCount} Ayat
                  {lastRead?.surahNumber === selectedSurah.number
                    ? ` · Ditandai Ayat ${lastRead.ayahNumber}`
                    : ''}
                </p>
                <div className="flex flex-wrap items-baseline gap-2">
                  <h2
                    className={`font-display font-bold text-white ${
                      landscapeMode ? 'text-xl' : 'text-2xl sm:text-3xl'
                    }`}
                  >
                    {selectedSurah.nameLatin}
                  </h2>
                  <span className="text-xs text-emerald-100/80">({selectedSurah.arti})</span>
                </div>
              </div>
            </div>

            {/* Mode, Latin, Arti, Font Size & Wide Landscape Controls */}
            <div className="flex flex-wrap items-center gap-1.5">
              {/* Mode: Mushaf vs Per Ayat */}
              <div className="flex items-center gap-1 rounded-xl bg-emerald-950/60 p-1">
                <button
                  type="button"
                  onClick={() => handleSwitchMode('mushaf')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    readerMode === 'mushaf'
                      ? 'bg-amber-400 text-emerald-950'
                      : 'text-emerald-100/80 hover:text-white'
                  }`}
                >
                  <BookOpen className="h-3.5 w-3.5" />
                  <span>Mushaf</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('terjemah')}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    readerMode === 'terjemah'
                      ? 'bg-amber-400 text-emerald-950'
                      : 'text-emerald-100/80 hover:text-white'
                  }`}
                >
                  <FileText className="h-3.5 w-3.5" />
                  <span>Per Ayat</span>
                </button>
              </div>

              {/* Independent Latin Indonesia & Arti Indonesia toggles */}
              <div className="flex items-center gap-1 rounded-xl bg-emerald-950/60 p-1">
                <button
                  type="button"
                  aria-pressed={showLatin}
                  onClick={() => setShowLatin((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    showLatin
                      ? 'bg-amber-400 text-emerald-950'
                      : 'text-emerald-100/80 hover:text-white'
                  }`}
                >
                  <Type className="h-3.5 w-3.5" />
                  <span>Latin</span>
                </button>
                <button
                  type="button"
                  aria-pressed={showMeaning}
                  onClick={() => setShowMeaning((v) => !v)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    showMeaning
                      ? 'bg-amber-400 text-emerald-950'
                      : 'text-emerald-100/80 hover:text-white'
                  }`}
                >
                  <Languages className="h-3.5 w-3.5" />
                  <span>Arti</span>
                </button>
              </div>

              {/* Font Scale */}
              <div className="flex items-center gap-1 rounded-xl bg-emerald-950/60 p-1">
                {(
                  [
                    { id: 'normal', label: 'A-' },
                    { id: 'large', label: 'A' },
                    { id: 'xlarge', label: 'A+' },
                  ] as const
                ).map((sz) => (
                  <button
                    key={sz.id}
                    type="button"
                    onClick={() => setFontScale(sz.id)}
                    className={`rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      fontScale === sz.id
                        ? 'bg-white text-emerald-950'
                        : 'text-emerald-100/80 hover:text-white'
                    }`}
                  >
                    {sz.label}
                  </button>
                ))}
              </div>

              {/* Manual 90° rotate helper while in Landscape mode */}
              {landscapeMode && (
                <button
                  type="button"
                  onClick={() =>
                    setRotateForce((prev) => {
                      if (prev === 'auto') return shouldRotate90 ? 'normal' : 'rotated';
                      return prev === 'rotated' ? 'normal' : 'rotated';
                    })
                  }
                  className={`inline-flex min-h-[34px] items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                    shouldRotate90
                      ? 'border-amber-300/60 bg-amber-400 text-emerald-950'
                      : 'border-emerald-700 bg-emerald-950/60 text-emerald-100 hover:text-white'
                  }`}
                  title="Putar tampilan layar 90 derajat secara manual"
                >
                  <RotateCw className="h-3.5 w-3.5" />
                  <span>Putar 90°</span>
                </button>
              )}

              {/* Mode Lanskap Button */}
              <button
                type="button"
                onClick={() => {
                  if (landscapeMode) {
                    exitLandscapeMode();
                  } else {
                    void enterLandscapeMode();
                  }
                }}
                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  landscapeMode
                    ? 'bg-amber-400 text-emerald-950 hover:bg-amber-300'
                    : 'border border-amber-300/45 bg-emerald-950/65 text-amber-200 hover:bg-emerald-900'
                }`}
              >
                {landscapeMode ? (
                  <>
                    <Minimize2 className="h-3.5 w-3.5" />
                    <span>Keluar Lanskap</span>
                  </>
                ) : (
                  <>
                    <Maximize2 className="h-3.5 w-3.5" />
                    <span>Mode Lanskap</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Compact Murottal Audio Bar */}
          <div
            className={`rounded-2xl border border-amber-500/30 bg-white space-y-2.5 ${
              landscapeMode ? 'px-3.5 py-2.5' : 'p-3.5 sm:p-4'
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                <Volume2 className="h-4 w-4 shrink-0" />
                <span>Murottal QS. {selectedSurah.nameLatin} ({ayahs.length || selectedSurah.ayatCount} Ayat)</span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Pilih Qari Murottal"
                  value={selectedQariId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedQariId(nextId);
                    if (fullSurahStatus === 'playing' || fullSurahStatus === 'paused') {
                      void handleToggleFullSurah(nextId);
                    }
                  }}
                  className="min-h-[36px] rounded-xl border border-emerald-900/15 bg-[#FBF9F2] px-3 py-1 text-xs font-semibold text-emerald-950 focus:border-emerald-700 focus:outline-none"
                >
                  {QURAN_QARI_OPTIONS.map((q) => (
                    <option key={q.id} value={q.id}>
                      Qari: {q.name}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => void handleToggleFullSurah()}
                  disabled={fullSurahStatus === 'loading'}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#044E3B] px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {fullSurahStatus === 'playing' ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>Jeda Full</span>
                    </>
                  ) : fullSurahStatus === 'paused' ? (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>Lanjut Full</span>
                    </>
                  ) : fullSurahStatus === 'loading' ? (
                    <span>Memuat...</span>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>Putar Full Surah</span>
                    </>
                  )}
                </button>

                {fullSurahStatus !== 'idle' && (
                  <button
                    type="button"
                    onClick={stopFullSurahAudio}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>Stop</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleToggleSequentialAyah()}
                  disabled={ayahs.length === 0}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    sequentialMode
                      ? 'border-amber-500 bg-amber-500 text-emerald-950'
                      : 'border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50'
                  }`}
                >
                  {sequentialMode ? (
                    <>
                      <Square className="h-3.5 w-3.5 fill-current" />
                      <span>Henti (Ayat {playingAyah || 1})</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>Putar Per Ayat</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {fullSurahStatus !== 'idle' && (
              <div className="rounded-xl border border-emerald-900/10 bg-[#FBF9F2] p-2.5 space-y-1.5">
                <div className="flex items-center justify-between text-xs text-emerald-900/80">
                  <span className="font-semibold">Memutar QS. {selectedSurah.nameLatin}</span>
                  <span className="font-mono tabular-nums">
                    {formatAudioDuration(fullSurahCurrent)} / {formatAudioDuration(fullSurahDuration)}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Progres audio surah penuh"
                  min={0}
                  max={fullSurahDuration > 0 ? fullSurahDuration : 100}
                  value={fullSurahCurrent}
                  onChange={(e) => handleSeekFullSurah(Number(e.target.value))}
                  className="w-full accent-[#044E3B] cursor-pointer"
                />
              </div>
            )}

            {fullAudioError && <p className="text-xs text-red-700">{fullAudioError}</p>}
          </div>

          {loading && (
            <div className="rounded-2xl border border-emerald-900/10 bg-white p-10 text-center text-sm text-emerald-900/70">
              Memuat mushaf Surah {selectedSurah.nameLatin}...
            </div>
          )}

          {errorMsg && (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-800">
              {errorMsg}
            </div>
          )}

          {/* MUSHAF MODE: Full-width Warm Mushaf Frame (Zero bottom popup, shows ALL ayahs, inline Latin/Arti when toggled) */}
          {!loading && !errorMsg && ayahs.length > 0 && readerMode === 'mushaf' && (
            <div className="w-full rounded-[26px] border-2 border-amber-700/35 bg-[#FBF6EA] p-2 sm:p-4 shadow-md">
              <div
                className={`rounded-[20px] border border-amber-600/30 bg-[#FCF9F0] ${
                  isWideMode ? 'px-5 py-5' : 'px-4 py-6 sm:px-8 sm:py-8'
                }`}
              >
                {/* Ornate Traditional Mushaf Surah Title Plaque */}
                <div
                  className={`relative mx-auto mb-5 rounded-2xl border-2 border-amber-600/45 bg-gradient-to-r from-[#033A2C] via-[#044E3B] to-[#033A2C] px-6 py-3.5 text-center text-white shadow-sm ${
                    isWideMode ? 'max-w-none' : 'max-w-2xl'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 text-xs text-amber-200/90">
                    <span>{selectedSurah.revelationType}</span>
                    <span className="font-arabic text-2xl sm:text-3xl text-amber-200 leading-normal" lang="ar">
                      {toQuranicSukun(`سُورَةُ ${selectedSurah.nameArabic}`)}
                    </span>
                    <span>{selectedSurah.ayatCount} Ayat</span>
                  </div>
                  <p className="mt-1 text-[11px] text-emerald-100/80">
                    QS. {selectedSurah.nameLatin} · {selectedSurah.arti}
                  </p>
                </div>

                {/* Bismillah with Quranic Sukun */}
                {selectedSurah.number !== 1 && selectedSurah.number !== 9 && (
                  <p
                    className="mb-6 text-center font-arabic text-2xl sm:text-4xl text-emerald-950 leading-[2.6]"
                    lang="ar"
                  >
                    {toQuranicSukun('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ')}
                  </p>
                )}

                {!showInlineDetailsInMushaf ? (
                  <>
                    <p className="mb-4 text-center text-[11px] text-emerald-900/60">
                      Ketuk ayat untuk mendengarkan suara, atau ketuk nomor ayat ﴿١﴾ untuk menandai terakhir dibaca. Aktifkan tombol <span className="font-semibold text-emerald-900">Latin</span> / <span className="font-semibold text-emerald-900">Arti</span> di atas bila ingin menampilkan bacaan Latin &amp; terjemahan.
                    </p>
                    {/* Pure Flowing Mushaf RTL Text with ALL Ayahs */}
                    <div
                      dir="rtl"
                      lang="ar"
                      className={`font-arabic text-emerald-950 text-justify ${mushafArabicClass} select-text`}
                    >
                      {ayahs.map((ayah) => {
                        const isMarked =
                          lastRead?.surahNumber === selectedSurah.number &&
                          lastRead?.ayahNumber === ayah.nomorAyat;
                        const isPlaying = playingAyah === ayah.nomorAyat;

                        return (
                          <span
                            key={ayah.nomorAyat}
                            id={`ayah-${ayah.nomorAyat}`}
                            className={`inline rounded-lg px-1 transition-colors ${
                              isPlaying
                                ? 'bg-amber-300/45 text-emerald-950'
                                : isMarked
                                  ? 'bg-emerald-200/55 text-emerald-950'
                                  : 'hover:bg-amber-200/20'
                            }`}
                          >
                            <span
                              onClick={() => void handlePlayAyah(ayah)}
                              className="cursor-pointer"
                              title={`Dengar Ayat ${ayah.nomorAyat}`}
                            >
                              {toQuranicSukun(ayah.teksArab)}
                            </span>{' '}
                            <button
                              type="button"
                              onClick={() =>
                                void saveLastRead(
                                  selectedSurah.number,
                                  selectedSurah.nameLatin,
                                  ayah.nomorAyat,
                                )
                              }
                              title={`Tandai Ayat ${ayah.nomorAyat} terakhir dibaca`}
                              className={`mx-1.5 inline-flex h-8 min-w-[2rem] items-center justify-center rounded-full border px-1.5 align-middle font-arabic text-base font-bold leading-none transition-colors cursor-pointer ${
                                isMarked
                                  ? 'border-emerald-800 bg-emerald-900 text-amber-200'
                                  : 'border-amber-700/55 bg-amber-100/70 text-emerald-950 hover:bg-amber-200'
                              }`}
                            >
                              ﴿{toArabicDigits(ayah.nomorAyat)}﴾
                            </button>{' '}
                          </span>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  /* Mushaf Parchment with Inline Latin Indonesia &/or Arti Indonesia for ALL Ayahs */
                  <div className="divide-y divide-amber-700/20">
                    {ayahs.map((ayah) => {
                      const isMarked =
                        lastRead?.surahNumber === selectedSurah.number &&
                        lastRead?.ayahNumber === ayah.nomorAyat;
                      const isPlaying = playingAyah === ayah.nomorAyat;

                      return (
                        <div
                          key={ayah.nomorAyat}
                          id={`ayah-${ayah.nomorAyat}`}
                          className={`py-5 first:pt-2 last:pb-2 rounded-xl transition-colors ${
                            isPlaying
                              ? 'bg-amber-200/35 px-3'
                              : isMarked
                                ? 'bg-emerald-100/55 px-3'
                                : ''
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <span className="font-mono text-xs font-bold text-emerald-900">
                              Ayat {ayah.nomorAyat}
                            </span>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handlePlayAyah(ayah)}
                                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                  isPlaying
                                    ? 'bg-amber-500 text-emerald-950'
                                    : 'border border-amber-700/25 bg-white/80 text-emerald-950 hover:bg-emerald-900 hover:text-white'
                                }`}
                              >
                                {isPlaying ? (
                                  <>
                                    <Square className="h-3 w-3 fill-current" />
                                    <span>Henti</span>
                                  </>
                                ) : (
                                  <>
                                    <Play className="h-3 w-3" />
                                    <span>Dengar</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  void saveLastRead(
                                    selectedSurah.number,
                                    selectedSurah.nameLatin,
                                    ayah.nomorAyat,
                                  )
                                }
                                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                  isMarked
                                    ? 'bg-[#044E3B] text-amber-200'
                                    : 'border border-amber-700/25 bg-white/80 text-emerald-900 hover:bg-emerald-50'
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
                            className={`font-arabic text-right text-emerald-950 ${ayahCardArabicClass}`}
                          >
                            {toQuranicSukun(ayah.teksArab)}{' '}
                            <span className="mx-1 inline-flex h-8 min-w-[2rem] items-center justify-center rounded-full border border-amber-700/50 bg-amber-100/70 px-1.5 align-middle font-arabic text-base font-bold leading-none text-emerald-950">
                              ﴿{toArabicDigits(ayah.nomorAyat)}﴾
                            </span>
                          </p>

                          {showLatin && ayah.teksLatin && (
                            <p className="mt-4 text-sm font-semibold text-amber-800 leading-relaxed">
                              {ayah.teksLatin}
                            </p>
                          )}

                          {showMeaning && (
                            <p className="mt-2 text-sm text-emerald-950/90 leading-relaxed">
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
          )}

          {/* PER-AYAT MODE: Full Translation & Latin Cards (2 Columns in Wide Landscape) */}
          {!loading && !errorMsg && ayahs.length > 0 && readerMode === 'terjemah' && (
            <div className="space-y-4">
              {selectedSurah.number !== 1 && selectedSurah.number !== 9 && (
                <div className="rounded-2xl border border-emerald-900/10 bg-[#FBF6EA] py-4 text-center">
                  <p className="font-arabic text-3xl text-emerald-950 leading-[2.6]" lang="ar">
                    {toQuranicSukun('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ')}
                  </p>
                </div>
              )}

              <div className={`grid gap-4 ${isWideMode ? 'grid-cols-2' : 'grid-cols-1'}`}>
                {ayahs.map((ayah) => {
                  const isMarked =
                    lastRead?.surahNumber === selectedSurah.number &&
                    lastRead?.ayahNumber === ayah.nomorAyat;
                  const isPlaying = playingAyah === ayah.nomorAyat;

                  return (
                    <article
                      id={`ayah-${ayah.nomorAyat}`}
                      key={ayah.nomorAyat}
                      className={`rounded-2xl border p-5 sm:p-6 transition-colors ${
                        isMarked
                          ? 'border-amber-500 bg-amber-50/50'
                          : 'border-emerald-900/10 bg-white'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-900/10 pb-3">
                        <span className="font-mono text-xs font-semibold tabular-nums text-emerald-900">
                          QS. {selectedSurah.nameLatin} · Ayat {ayah.nomorAyat}
                        </span>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handlePlayAyah(ayah)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              isPlaying
                                ? 'bg-amber-500 text-emerald-950'
                                : 'border border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50'
                            }`}
                          >
                            {isPlaying ? (
                              <>
                                <Square className="h-3 w-3 fill-current" />
                                <span>Henti</span>
                              </>
                            ) : (
                              <>
                                <Play className="h-3 w-3" />
                                <span>Dengar Ayat</span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void saveLastRead(
                                selectedSurah.number,
                                selectedSurah.nameLatin,
                                ayah.nomorAyat,
                              )
                            }
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              isMarked
                                ? 'bg-emerald-900 text-amber-200'
                                : 'border border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50'
                            }`}
                          >
                            {isMarked ? (
                              <>
                                <BookmarkCheck className="h-3.5 w-3.5" />
                                <span>Terakhir Dibaca</span>
                              </>
                            ) : (
                              <>
                                <Bookmark className="h-3.5 w-3.5" />
                                <span>Tandai Bacaan</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>

                      <p
                        dir="rtl"
                        className={`mt-6 py-1 font-arabic text-right text-emerald-950 ${ayahCardArabicClass}`}
                        lang="ar"
                      >
                        {toQuranicSukun(ayah.teksArab)} ﴿{toArabicDigits(ayah.nomorAyat)}﴾
                      </p>

                      {showLatin && ayah.teksLatin && (
                        <p className="mt-5 text-sm font-medium text-amber-800 leading-relaxed">
                          {ayah.teksLatin}
                        </p>
                      )}

                      {showMeaning && (
                        <p className="mt-2.5 text-sm text-emerald-950/85 leading-relaxed">
                          {ayah.teksIndonesia}
                        </p>
                      )}
                    </article>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Banner with Last Read & Offline Download */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 rounded-3xl border border-emerald-900/15 bg-[#033A2C] text-white p-6 sm:p-8 flex flex-col justify-between space-y-5">
          <div>
            <p className="text-xs font-medium text-amber-300">Mushaf Digital · 114 Surah</p>
            <h2 className="mt-1 font-display text-3xl sm:text-4xl font-bold text-white">
              Al-Qur&apos;an Al-Karim
            </h2>
            <p className="mt-2 text-sm text-emerald-100/85 max-w-xl leading-relaxed">
              Tampilan Mushaf lengkap semua ayat dengan sukun Al-Qur&apos;an, pilihan bacaan Latin
              Indonesia &amp; terjemahan, mode lanskap lebar, serta penyimpanan offline 114 surah.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-2xl border border-amber-400/35 bg-emerald-950/65 p-4">
            <div>
              {lastRead ? (
                <>
                  <p className="text-xs text-amber-200/85">Terakhir Dibaca</p>
                  <p className="text-base font-bold text-white mt-0.5">
                    QS. {lastRead.surahName} · Ayat {lastRead.ayahNumber}
                  </p>
                </>
              ) : (
                <>
                  <p className="text-xs text-amber-200/85">Mulai Membaca</p>
                  <p className="text-sm text-emerald-100/80 mt-0.5">
                    Pilih surah di bawah atau simpan semua surah untuk bacaan offline.
                  </p>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {lastRead && (
                <button
                  type="button"
                  onClick={() => {
                    const found = QURAN_SURAHS.find((s) => s.number === lastRead.surahNumber);
                    if (found) void openSurah(found, lastRead.ayahNumber);
                  }}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-amber-400 transition-colors cursor-pointer"
                >
                  <BookOpen className="h-4 w-4" />
                  <span>Lanjut Baca</span>
                </button>
              )}

              <button
                type="button"
                disabled={downloadingAll || cachedSurahs.length >= 114}
                onClick={() => void handleDownloadAllSurahs()}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-amber-300/40 bg-emerald-900/80 px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-emerald-800 transition-colors cursor-pointer disabled:opacity-75"
              >
                {cachedSurahs.length >= 114 ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-amber-300" />
                    <span>114/114 Offline Siap</span>
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    <span>
                      {downloadingAll
                        ? `Mengunduh (${cachedSurahs.length}/114)...`
                        : `Unduh Semua Offline (${cachedSurahs.length}/114)`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </div>

          {downloadNote && <p className="text-xs text-amber-200">{downloadNote}</p>}
        </div>

        <div className="lg:col-span-4 overflow-hidden rounded-3xl border border-emerald-900/10 bg-white">
          <img
            src="/src/assets/images/quran_rehal_gold_1797430664790.jpg"
            alt="Mushaf Al-Quran di atas rehal kayu"
            referrerPolicy="no-referrer"
            className="h-full min-h-[190px] w-full object-cover"
          />
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-900/45" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama surah atau nomor (misal: Yasin, Al-Kahfi, 18)..."
            className="w-full min-h-[44px] rounded-xl border border-emerald-900/15 bg-white py-2.5 pl-10 pr-4 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-emerald-950/5 p-1">
          {(['Semua', 'Makkiyah', 'Madaniyah'] as const).map((rev) => (
            <button
              key={rev}
              type="button"
              onClick={() => setRevelationFilter(rev)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                revelationFilter === rev
                  ? 'bg-white text-emerald-950 shadow-sm'
                  : 'text-emerald-900/70 hover:text-emerald-950'
              }`}
            >
              {rev}
            </button>
          ))}
        </div>
      </div>

      {/* 114 Surahs Grid */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {filteredSurahs.map((surah) => {
          const isCached = cachedSet.has(surah.number);
          return (
            <button
              key={surah.number}
              type="button"
              onClick={() => void openSurah(surah)}
              className="flex items-center justify-between gap-4 rounded-2xl border border-emerald-900/10 bg-white p-4 text-left hover:border-amber-500/60 hover:bg-emerald-50/40 transition-colors cursor-pointer"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-950/5 font-mono text-xs font-bold tabular-nums text-emerald-900">
                  {surah.number}
                </span>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <p className="font-semibold text-emerald-950 truncate">{surah.nameLatin}</p>
                    {isCached && (
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-emerald-700 shrink-0"
                        aria-label="Tersedia offline"
                      />
                    )}
                  </div>
                  <p className="text-xs text-emerald-900/65 truncate">
                    {surah.arti} · {surah.ayatCount} Ayat
                  </p>
                </div>
              </div>

              <span className="font-arabic text-xl text-emerald-900 shrink-0 leading-normal" lang="ar">
                {toQuranicSukun(surah.nameArabic)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
