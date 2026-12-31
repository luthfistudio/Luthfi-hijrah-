import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import quranRehalGoldImg from '../assets/images/quran_rehal_gold_1797430664790.jpg';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Download,
  FileText,
  Languages,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCw,
  Search,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Square,
  Type,
  Volume2,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { QURAN_SURAHS, type SurahMeta } from '../data/quranMeta';
import { toQuranicSukun } from '../lib/arabicFormat';
import {
  acquirePlaybackWakeLock,
  clearMediaSession,
  releasePlaybackWakeLock,
  setMediaSessionPlaybackState,
  updateMediaSession,
} from '../lib/backgroundAudioKeepAlive';
import {
  speakIndonesianMeaningAudio,
  stopIndonesianMeaningAudio,
} from '../lib/meaningAudio';
import {
  fetchSurahFromNetwork,
  getCachedSurahNumbers,
  getSurahOffline,
  saveSurahOffline,
  seedCoreSurahsOffline,
  type QuranAyah,
} from '../lib/offlineQuran';
import { MascotSticker } from './MascotSticker';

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

function getBasmallahAudioUrl(qariSlug: string): string {
  return `https://cdn.equran.id/audio-partial/${qariSlug}/001001.mp3`;
}

function getAyahAudioUrl(surahNumber: number, ayahNumber: number, qariSlug: string, fallbackUrl?: string, qariId?: string): string {
  if (qariId === '05' && fallbackUrl) {
    return fallbackUrl;
  }
  const paddedSurah = String(surahNumber).padStart(3, '0');
  const paddedAyah = String(ayahNumber).padStart(3, '0');
  return `https://cdn.equran.id/audio-partial/${qariSlug}/${paddedSurah}${paddedAyah}.mp3`;
}

function cancelIndonesianSpeech(): void {
  stopIndonesianMeaningAudio();
}

async function speakIndonesianMeaning(text: string): Promise<void> {
  await speakIndonesianMeaningAudio(text);
}

export interface QuranJumpTarget {
  surahNumber: number;
  ayahNumber?: number;
  seq: number;
}

interface QuranReaderPanelProps {
  jumpTarget?: QuranJumpTarget | null;
}

export const QuranReaderPanel: React.FC<QuranReaderPanelProps> = ({ jumpTarget }) => {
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
  const [showLandscapeControls, setShowLandscapeControls] = useState(false);
  const [rotateForce, setRotateForce] = useState<'auto' | 'rotated' | 'normal'>('auto');
  const [windowSize, setWindowSize] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 390,
    height: typeof window !== 'undefined' ? window.innerHeight : 844,
  }));

  // Offline download state
  const [cachedSurahs, setCachedSurahs] = useState<number[]>([]);
  const [downloadingAll, setDownloadingAll] = useState(false);
  const [downloadNote, setDownloadNote] = useState('');

  // Per-ayah & Full Surah synced playback state (both highlight + auto-scroll from Basmallah to end)
  const [playingAyah, setPlayingAyah] = useState<'basmallah' | number | null>(null);
  const [playbackMode, setPlaybackMode] = useState<'idle' | 'single' | 'per-ayat' | 'full'>('idle');
  const [isPaused, setIsPaused] = useState(false);
  const [speakMeaning, setSpeakMeaning] = useState(false);
  const [selectedQariId, setSelectedQariId] = useState<string>('05');
  const [audioError, setAudioError] = useState('');
  const [speakingMeaningNow, setSpeakingMeaningNow] = useState(false);

  // Page-open swipe transition state
  const [pageTurn, setPageTurn] = useState<{ dir: 'next' | 'prev'; seq: number }>({
    dir: 'next',
    seq: 0,
  });

  const [targetScrollAyah, setTargetScrollAyah] = useState<number | null>(null);
  const [speakingOnlyAyah, setSpeakingOnlyAyah] = useState<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const rotatedDragRef = useRef<{
    startX: number;
    startY: number;
    startScrollTop: number;
    axis: 'none' | 'scroll' | 'swipe';
  } | null>(null);
  const playbackRunIdRef = useRef(0);
  const playbackModeRef = useRef<'idle' | 'single' | 'per-ayat' | 'full'>('idle');
  const speakMeaningRef = useRef(false);
  const isPausedRef = useRef(false);
  const activeIndexRef = useRef<number>(-1); // -1 = basmallah, 0..n-1 = ayah index
  const ayahsRef = useRef<QuranAyah[]>([]);
  const selectedSurahRef = useRef<SurahMeta | null>(null);
  const selectedQariIdRef = useRef('05');

  useEffect(() => {
    speakMeaningRef.current = speakMeaning;
    if (!speakMeaning) {
      cancelIndonesianSpeech();
      setSpeakingMeaningNow(false);
    }
  }, [speakMeaning]);

  useEffect(() => {
    ayahsRef.current = ayahs;
  }, [ayahs]);

  useEffect(() => {
    selectedSurahRef.current = selectedSurah;
  }, [selectedSurah]);

  useEffect(() => {
    selectedQariIdRef.current = selectedQariId;
  }, [selectedQariId]);

  useEffect(() => {
    void seedCoreSurahsOffline().then(setCachedSurahs);
    const refreshCacheList = () => {
      void getCachedSurahNumbers().then(setCachedSurahs);
    };
    window.addEventListener('lh-quran-cached-updated', refreshCacheList);
    return () => window.removeEventListener('lh-quran-cached-updated', refreshCacheList);
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncSize = () => {
      const vv = window.visualViewport;
      const width = Math.round(
        vv?.width || document.documentElement.clientWidth || window.innerWidth,
      );
      const height = Math.round(
        vv?.height || document.documentElement.clientHeight || window.innerHeight,
      );
      setWindowSize({ width, height });
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    window.addEventListener('orientationchange', syncSize);
    window.visualViewport?.addEventListener('resize', syncSize);
    return () => {
      window.removeEventListener('resize', syncSize);
      window.removeEventListener('orientationchange', syncSize);
      window.visualViewport?.removeEventListener('resize', syncSize);
    };
  }, []);

  const isViewportLandscape = windowSize.width > windowSize.height;
  const shouldRotate90 =
    landscapeMode &&
    (rotateForce === 'rotated' || (rotateForce === 'auto' && !isViewportLandscape));

  const exitLandscapeMode = useCallback(() => {
    setLandscapeMode(false);
    setShowLandscapeControls(false);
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
    setShowLandscapeControls(false);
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
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (showLandscapeControls) {
          setShowLandscapeControls(false);
        } else {
          exitLandscapeMode();
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKey);
    };
  }, [exitLandscapeMode, landscapeMode, showLandscapeControls]);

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

  const stopAllAudio = useCallback(() => {
    playbackRunIdRef.current += 1;
    playbackModeRef.current = 'idle';
    isPausedRef.current = false;
    activeIndexRef.current = -1;
    setPlaybackMode('idle');
    setIsPaused(false);
    setPlayingAyah(null);
    setSpeakingMeaningNow(false);
    setSpeakingOnlyAyah(null);
    setAudioError('');
    if (audioRef.current) {
      audioRef.current.onended = null;
      audioRef.current.onerror = null;
      audioRef.current.pause();
      audioRef.current = null;
    }
    cancelIndonesianSpeech();
    clearMediaSession();
    releasePlaybackWakeLock();
  }, []);

  const handleSpeakSingleMeaning = async (ayah: QuranAyah) => {
    if (speakingOnlyAyah === ayah.nomorAyat) {
      cancelIndonesianSpeech();
      setSpeakingOnlyAyah(null);
      setSpeakingMeaningNow(false);
      return;
    }
    stopAllAudio();
    setSpeakingOnlyAyah(ayah.nomorAyat);
    setSpeakingMeaningNow(true);
    const runId = playbackRunIdRef.current;
    await speakIndonesianMeaningAudio(ayah.teksIndonesia);
    if (playbackRunIdRef.current === runId) {
      setSpeakingOnlyAyah(null);
      setSpeakingMeaningNow(false);
    }
  };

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
    async (surah: SurahMeta, scrollToAyah?: number, transitionDir?: 'next' | 'prev') => {
      stopAllAudio();
      if (transitionDir) {
        setPageTurn((prev) => ({ dir: transitionDir, seq: prev.seq + 1 }));
      }
      setSelectedSurah(surah);
      setTargetScrollAyah(scrollToAyah || null);
      setErrorMsg('');
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTo({ top: 0, behavior: 'auto' });
      } else if (!landscapeMode) {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }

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
    [landscapeMode, stopAllAudio],
  );

  const navigateAdjacentSurah = useCallback(
    (direction: 'next' | 'prev') => {
      if (!selectedSurah) return;
      const idx = QURAN_SURAHS.findIndex((s) => s.number === selectedSurah.number);
      if (idx < 0) return;
      const targetIdx = direction === 'next' ? idx + 1 : idx - 1;
      if (targetIdx < 0 || targetIdx >= QURAN_SURAHS.length) return;
      void openSurah(QURAN_SURAHS[targetIdx], undefined, direction);
    },
    [openSurah, selectedSurah],
  );

  const handleTouchStartSurah = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    touchStartRef.current = { x: t.clientX, y: t.clientY };
    if (shouldRotate90 && scrollContainerRef.current) {
      rotatedDragRef.current = {
        startX: t.clientX,
        startY: t.clientY,
        startScrollTop: scrollContainerRef.current.scrollTop,
        axis: 'none',
      };
    } else {
      rotatedDragRef.current = null;
    }
  };

  const handleTouchMoveRotated = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!shouldRotate90 || !rotatedDragRef.current || !scrollContainerRef.current) return;
    if (e.touches.length !== 1) return;
    const t = e.touches[0];
    const drag = rotatedDragRef.current;
    const dx = t.clientX - drag.startX;
    const dy = t.clientY - drag.startY;
    if (drag.axis === 'none') {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      // In 90deg clockwise rotation: screen X drag = local vertical scroll, screen Y drag = local horizontal swipe
      drag.axis = Math.abs(dx) >= Math.abs(dy) * 0.85 ? 'scroll' : 'swipe';
    }
    if (drag.axis === 'scroll') {
      // Dragging finger UP in rotated view (+clientX on portrait phone) scrolls DOWN (increase scrollTop)
      scrollContainerRef.current.scrollTop = drag.startScrollTop + dx;
    }
  };

  const handleTouchEndSurah = (e: React.TouchEvent<HTMLDivElement>) => {
    const start = touchStartRef.current;
    const drag = rotatedDragRef.current;
    touchStartRef.current = null;
    rotatedDragRef.current = null;
    if (!start || e.changedTouches.length !== 1) return;
    if (drag?.axis === 'scroll') return;
    const rawDx = e.changedTouches[0].clientX - start.x;
    const rawDy = e.changedTouches[0].clientY - start.y;
    // When CSS-rotated 90deg, horizontal screen swipe maps along clientY
    const dx = shouldRotate90 ? rawDy : rawDx;
    const dy = shouldRotate90 ? rawDx : rawDy;
    if (Math.abs(dx) >= 75 && Math.abs(dx) > Math.abs(dy) * 1.8) {
      if (dx < 0) {
        navigateAdjacentSurah('next');
      } else {
        navigateAdjacentSurah('prev');
      }
    }
  };

  useEffect(() => {
    if (targetScrollAyah && ayahs.length > 0) {
      const el = document.getElementById(`ayah-${targetScrollAyah}`);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setTargetScrollAyah(null);
      }
    }
  }, [ayahs, targetScrollAyah, readerMode, showLatin, showMeaning]);

  const lastHandledJumpSeqRef = useRef<number>(0);
  useEffect(() => {
    if (!jumpTarget || jumpTarget.seq === lastHandledJumpSeqRef.current) return;
    lastHandledJumpSeqRef.current = jumpTarget.seq;
    const surah = QURAN_SURAHS.find((s) => s.number === jumpTarget.surahNumber);
    if (surah) {
      void openSurah(surah, jumpTarget.ayahNumber);
    }
  }, [jumpTarget, openSurah]);

  const scrollActiveElementIntoView = useCallback((elementId: string) => {
    window.requestAnimationFrame(() => {
      const el = document.getElementById(elementId);
      if (!el) return;
      if (landscapeMode && scrollContainerRef.current) {
        try {
          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        } catch {
          // fallback
        }
      } else {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  }, [landscapeMode]);

  const playSegmentAt = useCallback(
    async (
      index: number,
      mode: 'single' | 'per-ayat' | 'full',
      overrideQariId?: string,
      includeMeaningOverride?: boolean,
    ) => {
      const surah = selectedSurahRef.current;
      const list = ayahsRef.current;
      if (!surah || list.length === 0) {
        stopAllAudio();
        return;
      }

      const hasBasmallah = surah.number !== 1 && surah.number !== 9;
      if (index === -1 && !hasBasmallah) {
        await playSegmentAt(0, mode, overrideQariId, includeMeaningOverride);
        return;
      }
      if (index >= list.length) {
        stopAllAudio();
        return;
      }

      if (audioRef.current) {
        audioRef.current.onended = null;
        audioRef.current.onerror = null;
        audioRef.current.pause();
        audioRef.current = null;
      }
      cancelIndonesianSpeech();
      setSpeakingMeaningNow(false);

      const runId = ++playbackRunIdRef.current;
      playbackModeRef.current = mode;
      isPausedRef.current = false;
      activeIndexRef.current = index;
      setPlaybackMode(mode);
      setIsPaused(false);
      setAudioError('');

      const qariId = overrideQariId || selectedQariIdRef.current;
      const qari = QURAN_QARI_OPTIONS.find((q) => q.id === qariId) || QURAN_QARI_OPTIONS[0];
      const isBasmallah = index === -1;
      const ayah = isBasmallah ? null : list[index];
      const audioSrc = isBasmallah
        ? getBasmallahAudioUrl(qari.slug)
        : getAyahAudioUrl(surah.number, ayah!.nomorAyat, qari.slug, ayah?.audio, qari.id);

      setPlayingAyah(isBasmallah ? 'basmallah' : ayah!.nomorAyat);
      scrollActiveElementIntoView(isBasmallah ? 'ayah-basmallah' : `ayah-${ayah!.nomorAyat}`);

      acquirePlaybackWakeLock();
      updateMediaSession({
        title: isBasmallah
          ? `QS. ${surah.nameLatin} — Basmallah`
          : `QS. ${surah.nameLatin} — Ayat ${ayah!.nomorAyat}`,
        artist: qari.name,
        album: 'Murottal Al-Qur’an · Ayo Hijrah',
        isPlaying: true,
        onPause: () => {
          if (audioRef.current) {
            audioRef.current.pause();
            cancelIndonesianSpeech();
            setSpeakingMeaningNow(false);
            isPausedRef.current = true;
            setIsPaused(true);
            setMediaSessionPlaybackState('paused');
          }
        },
        onPlay: () => {
          if (audioRef.current) {
            isPausedRef.current = false;
            setIsPaused(false);
            setMediaSessionPlaybackState('playing');
            void audioRef.current.play().catch(() => undefined);
          }
        },
        onStop: () => stopAllAudio(),
        onPrev: () => {
          const minIdx = surah.number !== 1 && surah.number !== 9 ? -1 : 0;
          const prevIdx = Math.max(minIdx, index - 1);
          void playSegmentAt(prevIdx, mode, qariId, includeMeaningOverride);
        },
        onNext: () => {
          const nextIdx = index + 1;
          if (nextIdx < list.length) {
            void playSegmentAt(nextIdx, mode, qariId, includeMeaningOverride);
          } else {
            stopAllAudio();
          }
        },
      });

      try {
        const audio = new Audio(audioSrc);
        audio.preload = 'auto';
        audio.setAttribute('playsinline', 'true');
        audioRef.current = audio;

        audio.onended = () => {
          void (async () => {
            if (playbackRunIdRef.current !== runId || isPausedRef.current) return;

            const shouldSpeak =
              includeMeaningOverride !== undefined
                ? includeMeaningOverride
                : speakMeaningRef.current;
            if (shouldSpeak) {
              const textToRead = isBasmallah
                ? 'Dengan nama Allah Yang Maha Pengasih, Maha Penyayang.'
                : ayah?.teksIndonesia || '';
              if (textToRead) {
                setSpeakingMeaningNow(true);
                await speakIndonesianMeaning(textToRead);
                if (playbackRunIdRef.current !== runId) return;
                setSpeakingMeaningNow(false);
              }
            }

            if (playbackRunIdRef.current !== runId || isPausedRef.current) return;

            if (mode === 'full' || mode === 'per-ayat') {
              const nextIndex = index + 1;
              if (nextIndex < list.length) {
                await playSegmentAt(nextIndex, mode, qariId);
              } else {
                stopAllAudio();
              }
            } else {
              stopAllAudio();
            }
          })();
        };

        audio.onerror = () => {
          if (playbackRunIdRef.current !== runId) return;
          setAudioError(
            'Audio murottal membutuhkan koneksi internet. Teks Mushaf tetap bisa dibaca offline.',
          );
          stopAllAudio();
        };

        await audio.play();
      } catch {
        if (playbackRunIdRef.current !== runId) return;
        setAudioError('Gagal memutar audio murottal. Pastikan koneksi internet aktif.');
        stopAllAudio();
      }
    },
    [scrollActiveElementIntoView, stopAllAudio],
  );

  const handlePlayAyah = async (ayah: QuranAyah) => {
    if (playingAyah === ayah.nomorAyat && playbackMode === 'single') {
      stopAllAudio();
      return;
    }
    const idx = ayahs.findIndex((a) => a.nomorAyat === ayah.nomorAyat);
    const hasBasmallah = selectedSurah && selectedSurah.number !== 1 && selectedSurah.number !== 9;
    // Saat menekan Dengar Ayat pada ayat 1, baca Basmallah dulu agar sesuai permintaan
    if (idx === 0 && hasBasmallah) {
      await playSegmentAt(-1, 'full');
      return;
    }
    await playSegmentAt(idx >= 0 ? idx : 0, 'single');
  };

  const handlePlayAyahWithMeaning = async (ayah: QuranAyah) => {
    if (playingAyah === ayah.nomorAyat && playbackMode === 'single') {
      stopAllAudio();
      return;
    }
    const idx = ayahs.findIndex((a) => a.nomorAyat === ayah.nomorAyat);
    await playSegmentAt(idx >= 0 ? idx : 0, 'single', undefined, true);
  };

  const handleTogglePerAyat = async () => {
    if (playbackMode === 'per-ayat') {
      stopAllAudio();
      return;
    }
    if (ayahs.length === 0) return;
    const hasBasmallah = selectedSurah && selectedSurah.number !== 1 && selectedSurah.number !== 9;
    await playSegmentAt(hasBasmallah ? -1 : 0, 'per-ayat');
  };

  const handleToggleFullSurah = async (overrideQariId?: string) => {
    if (!selectedSurah || ayahs.length === 0) return;

    if (!overrideQariId && playbackMode === 'full') {
      if (!isPaused && audioRef.current) {
        audioRef.current.pause();
        cancelIndonesianSpeech();
        setSpeakingMeaningNow(false);
        isPausedRef.current = true;
        setIsPaused(true);
        setMediaSessionPlaybackState('paused');
        return;
      }
      if (isPaused && audioRef.current) {
        isPausedRef.current = false;
        setIsPaused(false);
        setMediaSessionPlaybackState('playing');
        try {
          await audioRef.current.play();
        } catch {
          await playSegmentAt(activeIndexRef.current, 'full');
        }
        return;
      }
    }

    const hasBasmallah = selectedSurah.number !== 1 && selectedSurah.number !== 9;
    await playSegmentAt(hasBasmallah ? -1 : 0, 'full', overrideQariId);
  };

  const handleStepPlayback = (delta: -1 | 1) => {
    if (!selectedSurah || ayahs.length === 0) return;
    const hasBasmallah = selectedSurah.number !== 1 && selectedSurah.number !== 9;
    const minIdx = hasBasmallah ? -1 : 0;
    const nextIdx = Math.max(minIdx, Math.min(ayahs.length - 1, activeIndexRef.current + delta));
    const targetMode = playbackMode === 'idle' ? 'full' : playbackMode;
    void playSegmentAt(nextIdx, targetMode);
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
    const surahIndex = QURAN_SURAHS.findIndex((s) => s.number === selectedSurah.number);
    const prevSurahMeta = surahIndex > 0 ? QURAN_SURAHS[surahIndex - 1] : null;
    const nextSurahMeta =
      surahIndex >= 0 && surahIndex < QURAN_SURAHS.length - 1 ? QURAN_SURAHS[surahIndex + 1] : null;

    const scrollByStep = (delta: number) => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollBy({ top: delta, behavior: 'smooth' });
      } else {
        window.scrollBy({ top: delta, behavior: 'smooth' });
      }
    };

    const rotatedBoxStyle: React.CSSProperties | undefined = shouldRotate90
      ? {
          position: 'fixed',
          top: '50%',
          left: '50%',
          flexShrink: 0,
          width: `${windowSize.height}px`,
          height: `${windowSize.width}px`,
          transform: 'translate(-50%, -50%) rotate(90deg)',
          transformOrigin: 'center center',
        }
      : undefined;

    const innerScrollStyle: React.CSSProperties = shouldRotate90
      ? {
          WebkitOverflowScrolling: 'touch',
          touchAction: 'none',
        }
      : {
          WebkitOverflowScrolling: 'touch',
          touchAction: 'pan-y',
        };

    const readerInnerContent = (
      <div
        key={`${selectedSurah.number}-${pageTurn.seq}`}
        className={`${isWideMode ? 'w-full max-w-none space-y-3' : 'space-y-5'} ${
          pageTurn.seq > 0
            ? pageTurn.dir === 'next'
              ? 'animate-page-open-next'
              : 'animate-page-open-prev'
            : ''
        }`}
      >
          {/* Top Control Bar (hidden in full-screen Landscape mode unless user opens control overlay) */}
          {!landscapeMode && (
          <div
            className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-emerald-900/15 bg-[#044E3B] p-4 sm:p-5 text-white"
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
          )}

          {/* Compact Murottal Audio Bar (hidden in pure full-screen Landscape mode) */}
          {!landscapeMode && (
          <div className="rounded-2xl border border-amber-500/30 bg-white p-3.5 sm:p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                <Volume2 className="h-4 w-4 shrink-0" />
                <span>
                  Murottal QS. {selectedSurah.nameLatin} ({ayahs.length || selectedSurah.ayatCount} Ayat)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Pilih Qari Murottal"
                  value={selectedQariId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSelectedQariId(nextId);
                    if (playbackMode !== 'idle') {
                      void playSegmentAt(activeIndexRef.current, playbackMode, nextId);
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
                  aria-pressed={speakMeaning}
                  onClick={() => setSpeakMeaning((v) => !v)}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    speakMeaning
                      ? 'border-amber-500 bg-amber-400 text-emerald-950'
                      : 'border-emerald-900/15 bg-[#FBF9F2] text-emerald-900 hover:bg-emerald-50'
                  }`}
                >
                  <Languages className="h-3.5 w-3.5" />
                  <span>Ikut Baca Arti: {speakMeaning ? 'Aktif' : 'Mati'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleToggleFullSurah()}
                  disabled={ayahs.length === 0}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#044E3B] px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {playbackMode === 'full' && !isPaused ? (
                    <>
                      <Pause className="h-3.5 w-3.5" />
                      <span>Jeda Murottal</span>
                    </>
                  ) : playbackMode === 'full' && isPaused ? (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>Lanjutkan Murottal</span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>Putar 1 Surah Penuh</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => void handleTogglePerAyat()}
                  disabled={ayahs.length === 0}
                  className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 ${
                    playbackMode === 'per-ayat'
                      ? 'border-amber-500 bg-amber-500 text-emerald-950'
                      : 'border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50'
                  }`}
                >
                  {playbackMode === 'per-ayat' ? (
                    <>
                      <Square className="h-3.5 w-3.5 fill-current" />
                      <span>
                        Hentikan ({playingAyah === 'basmallah' ? 'Basmallah' : `Ayat ${playingAyah || 1}`})
                      </span>
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" />
                      <span>Putar Per Ayat</span>
                    </>
                  )}
                </button>

                {playbackMode !== 'idle' && (
                  <button
                    type="button"
                    onClick={stopAllAudio}
                    className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>Hentikan Audio</span>
                  </button>
                )}
              </div>
            </div>

            {playbackMode !== 'idle' && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/30 bg-[#FBF9F2] px-3 py-2 text-xs text-emerald-950">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">
                    {playbackMode === 'full' ? 'Full Surah' : playbackMode === 'per-ayat' ? 'Per Ayat' : 'Ayat Tunggal'}:{' '}
                    {playingAyah === 'basmallah'
                      ? 'Basmallah'
                      : `Ayat ${playingAyah || 1} dari ${ayahs.length}`}
                  </span>
                  {speakingMeaningNow && (
                    <span className="rounded-md bg-amber-200/80 px-2 py-0.5 text-[11px] font-semibold text-emerald-950">
                      Membaca terjemahan...
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleStepPlayback(-1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50 cursor-pointer"
                    aria-label="Sebelumnya"
                  >
                    <SkipBack className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStepPlayback(1)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50 cursor-pointer"
                    aria-label="Berikutnya"
                  >
                    <SkipForward className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {audioError && <p className="text-xs text-red-700">{audioError}</p>}
          </div>
          )}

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
            <div
              className={
                landscapeMode
                  ? 'w-full min-h-full bg-[#FCF9F0]'
                  : 'w-full rounded-[26px] border-2 border-amber-700/35 bg-[#FBF6EA] p-2 sm:p-4 shadow-md'
              }
            >
              <div
                className={
                  landscapeMode
                    ? 'w-full bg-[#FCF9F0] px-3 py-3 sm:px-5 sm:py-4'
                    : `rounded-[20px] border border-amber-600/30 bg-[#FCF9F0] ${
                        isWideMode ? 'px-5 py-5' : 'px-4 py-6 sm:px-8 sm:py-8'
                      }`
                }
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

                {/* Bismillah with Quranic Sukun + synced highlight */}
                {selectedSurah.number !== 1 && selectedSurah.number !== 9 && (
                  <p
                    id="ayah-basmallah"
                    className={`mb-6 mx-auto w-fit px-4 py-1 text-center font-arabic text-2xl sm:text-4xl text-emerald-950 leading-[2.6] transition-all duration-300 ${
                      playingAyah === 'basmallah' ? 'ayah-active-highlight' : ''
                    }`}
                    lang="ar"
                  >
                    {toQuranicSukun('بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ')}
                  </p>
                )}

                {!showInlineDetailsInMushaf ? (
                  <>
                    {!landscapeMode && (
                      <p className="mb-4 text-center text-[11px] text-emerald-900/60">
                        Ketuk ayat untuk mendengarkan suara, atau ketuk nomor ayat ﴿١﴾ untuk menandai terakhir dibaca. Aktifkan tombol <span className="font-semibold text-emerald-900">Latin</span> / <span className="font-semibold text-emerald-900">Arti</span> di atas bila ingin menampilkan bacaan Latin &amp; terjemahan.
                      </p>
                    )}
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
                            className={`inline rounded-lg px-1 transition-all duration-300 ${
                              isPlaying
                                ? 'ayah-active-highlight text-emerald-950'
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
                          className={`py-5 first:pt-2 last:pb-2 rounded-xl transition-all duration-300 ${
                            isPlaying
                              ? 'ayah-active-highlight px-3'
                              : isMarked
                                ? 'bg-emerald-100/55 px-3'
                                : ''
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                            <span className="font-mono text-xs font-bold text-emerald-900">
                              Ayat {ayah.nomorAyat}
                            </span>
                            <div className="flex flex-wrap items-center gap-2">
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
                                    <span>Hentikan</span>
                                  </>
                                ) : (
                                  <>
                                    <Play className="h-3 w-3" />
                                    <span>Putar Arab</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleSpeakSingleMeaning(ayah)}
                                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer ${
                                  speakingOnlyAyah === ayah.nomorAyat
                                    ? 'bg-amber-400 text-emerald-950'
                                    : 'border border-amber-700/25 bg-white/80 text-emerald-900 hover:bg-amber-50'
                                }`}
                                title="Putar terjemahan bahasa Indonesia"
                              >
                                <Volume2 className="h-3.5 w-3.5" />
                                <span>{speakingOnlyAyah === ayah.nomorAyat ? 'Hentikan Arti' : 'Putar Artinya'}</span>
                              </button>
                              <button
                                type="button"
                                onClick={() => void handlePlayAyahWithMeaning(ayah)}
                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-emerald-800/25 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-950 hover:bg-[#044E3B] hover:text-amber-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                                title="Putar bacaan Arab lalu dilanjutkan artinya"
                              >
                                <Languages className="h-3.5 w-3.5" />
                                <span>Arab &amp; Arti</span>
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
                <div
                  id="ayah-basmallah"
                  className={`rounded-2xl border py-4 text-center transition-all duration-300 ${
                    playingAyah === 'basmallah'
                      ? 'border-amber-500 ayah-active-highlight'
                      : 'border-emerald-900/10 bg-[#FBF6EA]'
                  }`}
                >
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
                      className={`rounded-2xl border p-5 sm:p-6 transition-all duration-300 ${
                        isPlaying
                          ? 'border-amber-500 ayah-active-highlight'
                          : isMarked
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
                            onClick={() => void handleSpeakSingleMeaning(ayah)}
                            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                              speakingOnlyAyah === ayah.nomorAyat
                                ? 'bg-amber-400 text-emerald-950'
                                : 'border border-emerald-900/15 bg-white text-emerald-900 hover:bg-amber-50'
                            }`}
                            title="Dengar arti ayat dalam bahasa Indonesia"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            <span>{speakingOnlyAyah === ayah.nomorAyat ? 'Henti Arti' : 'Dengar Arti'}</span>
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

          {/* Swipe / Button Navigation to Adjacent Surah (hidden in pure full-screen Landscape mode) */}
          {!landscapeMode && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-900/10 bg-white px-4 py-3">
            <button
              type="button"
              disabled={!prevSurahMeta}
              onClick={() => navigateAdjacentSurah('prev')}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-emerald-900/15 bg-emerald-50/60 px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-100 transition-colors cursor-pointer disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4 shrink-0" />
              <span className="truncate">
                {prevSurahMeta ? `${prevSurahMeta.number}. ${prevSurahMeta.nameLatin}` : "Awal Al-Qur'an"}
              </span>
            </button>

            <span className="hidden sm:inline text-[11px] text-emerald-900/60">
              Geser layar kiri / kanan untuk membuka surah berikutnya
            </span>

            <button
              type="button"
              disabled={!nextSurahMeta}
              onClick={() => navigateAdjacentSurah('next')}
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#044E3B] px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer disabled:opacity-40"
            >
              <span className="truncate">
                {nextSurahMeta ? `${nextSurahMeta.number}. ${nextSurahMeta.nameLatin}` : "Akhir Al-Qur'an"}
              </span>
              <ChevronRight className="h-4 w-4 shrink-0" />
            </button>
          </div>
          )}
      </div>
    );

    if (landscapeMode) {
      return (
        <div className="fixed inset-0 z-[9999] bg-[#FCF9F0] overflow-hidden">
          <div
            style={rotatedBoxStyle}
            className={
              shouldRotate90
                ? 'flex flex-col overflow-hidden bg-[#FCF9F0]'
                : 'relative flex h-full w-full flex-col overflow-hidden bg-[#FCF9F0]'
            }
          >
            {/* Pure Full-Screen Scrollable Reading Surface — fills 100% edge-to-edge */}
            <div
              ref={scrollContainerRef}
              style={innerScrollStyle}
              onTouchStart={handleTouchStartSurah}
              onTouchMove={handleTouchMoveRotated}
              onTouchEnd={handleTouchEndSurah}
              className={`flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain bg-[#FCF9F0] ${
                readerMode === 'mushaf' ? 'p-0 pb-14' : 'px-3 py-3 pb-16'
              }`}
            >
              {readerInnerContent}
            </div>

            {/* On-demand floating controls drawer (only shown when user taps the tiny settings icon) */}
            {showLandscapeControls && (
              <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/45 p-4">
                <div className="w-full max-w-xl rounded-2xl border border-amber-500/40 bg-[#033A2C] p-4 text-white shadow-2xl space-y-3">
                  <div className="flex items-center justify-between gap-2 border-b border-amber-400/20 pb-2">
                    <div>
                      <p className="text-[10px] font-semibold text-amber-300">
                        Ayo Hijrah · Mode Lanskap Full Layar
                      </p>
                      <h3 className="font-display text-xl font-bold">
                        QS. {selectedSurah.nameLatin} ({selectedSurah.ayatCount} Ayat)
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowLandscapeControls(false)}
                      className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-emerald-950/60 text-amber-100 hover:bg-emerald-900 cursor-pointer"
                      aria-label="Tutup panel kontrol"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('mushaf')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        readerMode === 'mushaf' ? 'bg-amber-400 text-emerald-950' : 'bg-emerald-950/70 text-emerald-100'
                      }`}
                    >
                      Mushaf
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('terjemah')}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        readerMode === 'terjemah' ? 'bg-amber-400 text-emerald-950' : 'bg-emerald-950/70 text-emerald-100'
                      }`}
                    >
                      Per Ayat
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLatin((v) => !v)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        showLatin ? 'bg-amber-400 text-emerald-950' : 'bg-emerald-950/70 text-emerald-100'
                      }`}
                    >
                      Latin
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowMeaning((v) => !v)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        showMeaning ? 'bg-amber-400 text-emerald-950' : 'bg-emerald-950/70 text-emerald-100'
                      }`}
                    >
                      Arti
                    </button>
                    <button
                      type="button"
                      aria-pressed={speakMeaning}
                      onClick={() => setSpeakMeaning((v) => !v)}
                      className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        speakMeaning ? 'bg-amber-400 text-emerald-950' : 'bg-emerald-950/70 text-emerald-100'
                      }`}
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Baca Arti: {speakMeaning ? 'ON' : 'OFF'}</span>
                    </button>
                    {(['normal', 'large', 'xlarge'] as const).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setFontScale(sz)}
                        className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold cursor-pointer ${
                          fontScale === sz ? 'bg-white text-emerald-950' : 'bg-emerald-950/70 text-emerald-100'
                        }`}
                      >
                        {sz === 'normal' ? 'A-' : sz === 'large' ? 'A' : 'A+'}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() =>
                        setRotateForce((prev) => {
                          if (prev === 'auto') return shouldRotate90 ? 'normal' : 'rotated';
                          return prev === 'rotated' ? 'normal' : 'rotated';
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-300/40 bg-emerald-950/70 px-2.5 py-1.5 text-xs font-semibold text-amber-100 cursor-pointer"
                    >
                      <RotateCw className="h-3.5 w-3.5" />
                      <span>Putar 90°</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 border-t border-amber-400/20 pt-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        void handleToggleFullSurah();
                        setShowLandscapeControls(false);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-emerald-950 cursor-pointer"
                    >
                      {playbackMode === 'full' && !isPaused ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                      <span>{playbackMode === 'full' && !isPaused ? 'Jeda Murottal' : 'Putar 1 Surah Penuh'}</span>
                    </button>
                    {playbackMode !== 'idle' && (
                      <button
                        type="button"
                        onClick={stopAllAudio}
                        className="inline-flex items-center gap-1 rounded-lg bg-red-600/85 px-3 py-1.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        <Square className="h-3 w-3 fill-current" />
                        <span>Hentikan Audio</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => scrollByStep(-320)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-950/70 px-2.5 py-1.5 text-xs font-semibold text-amber-100 cursor-pointer"
                    >
                      <ChevronUp className="h-3.5 w-3.5" />
                      <span>Atas</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollByStep(320)}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-950/70 px-2.5 py-1.5 text-xs font-semibold text-amber-100 cursor-pointer"
                    >
                      <ChevronDown className="h-3.5 w-3.5" />
                      <span>Bawah</span>
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-400/20 pt-2.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={!prevSurahMeta}
                        onClick={() => {
                          navigateAdjacentSurah('prev');
                          setShowLandscapeControls(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-950/70 px-2.5 py-1.5 text-xs font-semibold text-emerald-100 disabled:opacity-40 cursor-pointer"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                        <span>{prevSurahMeta ? prevSurahMeta.nameLatin : 'Awal'}</span>
                      </button>
                      <button
                        type="button"
                        disabled={!nextSurahMeta}
                        onClick={() => {
                          navigateAdjacentSurah('next');
                          setShowLandscapeControls(false);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-950/70 px-2.5 py-1.5 text-xs font-semibold text-emerald-100 disabled:opacity-40 cursor-pointer"
                      >
                        <span>{nextSurahMeta ? nextSurahMeta.nameLatin : 'Akhir'}</span>
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={exitLandscapeMode}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-emerald-950 px-3 py-1.5 text-xs font-semibold text-amber-200 cursor-pointer"
                    >
                      <Minimize2 className="h-3.5 w-3.5" />
                      <span>Keluar Lanskap</span>
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Minimal translucent floating buttons tucked cleanly in the outer bottom-right corner */}
          {!showLandscapeControls && (
            <div className="fixed bottom-4 right-3 z-[10000] flex flex-col items-center gap-2 opacity-60 hover:opacity-100 focus-within:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => setShowLandscapeControls(true)}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/55 bg-[#044E3B]/90 text-amber-100 shadow-lg cursor-pointer"
                aria-label="Kontrol baca lanskap"
                title="Pengaturan Lanskap"
              >
                <SlidersHorizontal className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={exitLandscapeMode}
                className="flex h-10 w-10 items-center justify-center rounded-full border border-amber-400/55 bg-[#044E3B]/90 text-amber-100 shadow-lg cursor-pointer"
                aria-label="Keluar mode lanskap"
                title="Keluar Lanskap"
              >
                <Minimize2 className="h-4 w-4" />
              </button>
            </div>
          )}
        </div>
      );
    }

    return (
      <div
        className="space-y-5"
        onTouchStart={handleTouchStartSurah}
        onTouchEnd={handleTouchEndSurah}
      >
        {readerInnerContent}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Banner with Last Read & Offline Download */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 items-stretch">
        <div className="lg:col-span-8 rounded-3xl border border-emerald-900/15 bg-[#033A2C] text-white p-6 sm:p-8 flex flex-col justify-between space-y-5">
          <div className="flex items-start gap-4">
            <MascotSticker reaction="quran" size="lg" alt="Reaksi mengaji Al-Qur'an" className="hidden sm:inline-flex" />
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
            src={quranRehalGoldImg}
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
