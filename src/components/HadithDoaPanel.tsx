import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Heart,
  Pause,
  Play,
  Search,
  Shuffle,
  SkipBack,
  SkipForward,
  Square,
  X,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { toQuranicSukun } from '../lib/arabicFormat';
import {
  pauseStoryNarration,
  playStoryNarration,
  resumeStoryNarration,
  setStoryNarrationRate,
  stopStoryNarration,
} from '../lib/storyAudio';
import { AudioActionButtons } from './AudioActionButtons';
import { MascotSticker } from './MascotSticker';

export interface HadithBookMeta {
  slug: string;
  idPrefix: string;
  name: string;
  shortName: string;
  author: string;
  arabicName: string;
  count: number;
  bytes: number;
  file: string;
}

interface CompactBookHadith {
  n: number;
  a: string;
  t: string;
}

interface HadithEntry {
  id: string;
  book: string;
  shortName: string;
  author: string;
  number: number;
  narrator: string;
  arabic: string;
  translation: string;
}

interface DoaEntry {
  id: string;
  title: string;
  category: string;
  source: string;
  arabic: string;
  latin?: string;
  translation: string;
}

interface HadithDoaPanelProps {
  mode: 'hadith' | 'doa';
}

const HADITH_BOOKS_CACHE_NAME = 'hadith-9-books-cache';

async function decodeHadithBookResponse(resp: Response): Promise<CompactBookHadith[]> {
  const buf = await resp.arrayBuffer();
  const bytes = new Uint8Array(buf);
  const isGzip = bytes.length >= 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
  if (isGzip) {
    if (typeof DecompressionStream === 'undefined') {
      throw new Error('Browser ini belum mendukung dekompresi data kitab hadits.');
    }
    const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'));
    const text = await new Response(stream).text();
    return JSON.parse(text) as CompactBookHadith[];
  }
  const text = new TextDecoder('utf-8').decode(bytes);
  return JSON.parse(text) as CompactBookHadith[];
}

const KUTUBUT_TISAH_BOOKS: HadithBookMeta[] = [
  {
    slug: 'bukhari',
    idPrefix: 'hrbukhari',
    name: 'Shahih al-Bukhari',
    shortName: 'HR. Bukhari',
    author: 'Imam al-Bukhari (w. 256 H)',
    arabicName: 'صحيح البخاري',
    count: 6638,
    bytes: 2882567,
    file: '/data/hadith/bukhari.json.gz',
  },
  {
    slug: 'muslim',
    idPrefix: 'hrmuslim',
    name: 'Shahih Muslim',
    shortName: 'HR. Muslim',
    author: 'Imam Muslim (w. 261 H)',
    arabicName: 'صحيح مسلم',
    count: 4930,
    bytes: 2321598,
    file: '/data/hadith/muslim.json.gz',
  },
  {
    slug: 'abu-daud',
    idPrefix: 'hrabudaud',
    name: 'Sunan Abu Dawud',
    shortName: 'HR. Abu Dawud',
    author: 'Imam Abu Dawud',
    arabicName: 'سنن أبي داود',
    count: 4419,
    bytes: 1791111,
    file: '/data/hadith/abu-daud.json.gz',
  },
  {
    slug: 'tirmidzi',
    idPrefix: 'hrtirmidzi',
    name: 'Sunan at-Tirmidzi',
    shortName: 'HR. at-Tirmidzi',
    author: 'Imam at-Tirmidzi',
    arabicName: 'سنن الترمذي',
    count: 3625,
    bytes: 1721290,
    file: '/data/hadith/tirmidzi.json.gz',
  },
  {
    slug: 'nasai',
    idPrefix: 'hrnasai',
    name: "Sunan an-Nasa'i",
    shortName: "HR. an-Nasa'i",
    author: "Imam an-Nasa'i",
    arabicName: 'سنن النسائي',
    count: 5364,
    bytes: 1524429,
    file: '/data/hadith/nasai.json.gz',
  },
  {
    slug: 'ibnu-majah',
    idPrefix: 'hribnumajah',
    name: 'Sunan Ibnu Majah',
    shortName: 'HR. Ibnu Majah',
    author: 'Imam Ibnu Majah',
    arabicName: 'سنن ابن ماجه',
    count: 4285,
    bytes: 1268310,
    file: '/data/hadith/ibnu-majah.json.gz',
  },
  {
    slug: 'malik',
    idPrefix: 'hrmalik',
    name: "Al-Muwaththa'",
    shortName: 'HR. Malik',
    author: 'Imam Malik bin Anas',
    arabicName: 'موطأ مالك',
    count: 1587,
    bytes: 435739,
    file: '/data/hadith/malik.json.gz',
  },
  {
    slug: 'ahmad',
    idPrefix: 'hrahmad',
    name: 'Musnad Ahmad',
    shortName: 'HR. Ahmad',
    author: 'Imam Ahmad bin Hanbal',
    arabicName: 'مسند أحمد',
    count: 4305,
    bytes: 1717445,
    file: '/data/hadith/ahmad.json.gz',
  },
  {
    slug: 'darimi',
    idPrefix: 'hrdarimi',
    name: 'Sunan ad-Darimi',
    shortName: 'HR. ad-Darimi',
    author: 'Imam ad-Darimi',
    arabicName: 'سنن الدارمي',
    count: 2949,
    bytes: 831789,
    file: '/data/hadith/darimi.json.gz',
  },
];

const PAGE_SIZE = 20;

export const HadithDoaPanel: React.FC<HadithDoaPanelProps> = ({ mode }) => {
  const {
    favoriteHadithIds,
    favoriteDoaIds,
    toggleFavoriteHadith,
    toggleFavoriteDoa,
  } = useAuth();

  const [books, setBooks] = useState<HadithBookMeta[]>(KUTUBUT_TISAH_BOOKS);
  const [selectedBookSlug, setSelectedBookSlug] = useState<string>('bukhari');
  const [hadiths, setHadiths] = useState<HadithEntry[]>([]);
  const [crossBookResults, setCrossBookResults] = useState<HadithEntry[] | null>(null);
  const [searchAllBooks, setSearchAllBooks] = useState(false);
  const [crossSearching, setCrossSearching] = useState(false);

  const [duas, setDuas] = useState<DoaEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('Semua');
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [page, setPage] = useState(1);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [randomHadith, setRandomHadith] = useState<HadithEntry | null>(null);
  const [randomDoa, setRandomDoa] = useState<DoaEntry | null>(null);

  const [cachedBookSlugs, setCachedBookSlugs] = useState<string[]>([]);
  const [downloadingBooks, setDownloadingBooks] = useState(false);
  const [downloadNote, setDownloadNote] = useState('');

  // Indonesian translation audio playback state for Hadith (single & continuous across entire list)
  const [audioState, setAudioState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [activeAudioHadithId, setActiveAudioHadithId] = useState<string | null>(null);
  const [audioContinuous, setAudioContinuous] = useState(false);
  const [audioRate, setAudioRate] = useState<number>(1.0);
  const audioRunTokenRef = useRef(0);
  const audioCardRefs = useRef<Record<string, HTMLElement | null>>({});

  const bookMemoryCacheRef = useRef<Map<string, HadithEntry[]>>(new Map());

  const refreshCachedStatus = useCallback(async () => {
    if (typeof caches === 'undefined') return;
    try {
      const cache = await caches.open(HADITH_BOOKS_CACHE_NAME);
      const cached: string[] = [];
      for (const b of books) {
        const match = await cache.match(b.file);
        if (match) cached.push(b.slug);
      }
      setCachedBookSlugs(cached);
    } catch {
      // ignore cache inspection failure
    }
  }, [books]);

  useEffect(() => {
    void fetch('/data/hadith-books.json')
      .then((r) => (r.ok ? (r.json() as Promise<HadithBookMeta[]>) : null))
      .then((json) => {
        if (Array.isArray(json) && json.length === 9) {
          setBooks(json);
        }
      })
      .catch(() => undefined);
  }, []);

  useEffect(() => {
    if (mode === 'hadith') {
      void refreshCachedStatus();
    }
  }, [mode, refreshCachedStatus]);

  useEffect(() => {
    setCategory('Semua');
    setSearch('');
    setOnlyFavorites(false);
    setPage(1);
    setRandomHadith(null);
    setRandomDoa(null);
    setSearchAllBooks(false);
    setCrossBookResults(null);
    audioRunTokenRef.current += 1;
    stopStoryNarration();
    setAudioState('idle');
    setActiveAudioHadithId(null);
    setAudioContinuous(false);
  }, [mode]);

  useEffect(() => {
    return () => {
      audioRunTokenRef.current += 1;
      stopStoryNarration();
    };
  }, []);

  const loadBookData = useCallback(
    async (book: HadithBookMeta): Promise<HadithEntry[]> => {
      const inMem = bookMemoryCacheRef.current.get(book.slug);
      if (inMem) return inMem;

      let resp: Response | undefined;
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(HADITH_BOOKS_CACHE_NAME);
          const matched = await cache.match(book.file);
          if (matched) resp = matched;
        } catch {
          // ignore
        }
      }

      if (!resp) {
        resp = await fetch(book.file);
        if (!resp.ok) {
          throw new Error(`Gagal memuat kitab ${book.name}.`);
        }
        if (typeof caches !== 'undefined') {
          try {
            const cache = await caches.open(HADITH_BOOKS_CACHE_NAME);
            await cache.put(book.file, resp.clone());
          } catch {
            // ignore storage quota errors
          }
        }
      }

      const raw = await decodeHadithBookResponse(resp);
      const mapped: HadithEntry[] = raw.map((item) => ({
        id: `${book.idPrefix}-${item.n}`,
        book: book.name,
        shortName: book.shortName,
        author: book.author,
        number: item.n,
        narrator: `${book.shortName} No. ${item.n}`,
        arabic: item.a,
        translation: item.t,
      }));
      bookMemoryCacheRef.current.set(book.slug, mapped);
      void refreshCachedStatus();
      return mapped;
    },
    [refreshCachedStatus],
  );

  // Primary data loader for active tab
  useEffect(() => {
    let cancelled = false;
    async function loadData() {
      setLoading(true);
      setErrorMsg('');
      try {
        if (mode === 'hadith') {
          const activeBook = books.find((b) => b.slug === selectedBookSlug) || books[0];
          const entries = await loadBookData(activeBook);
          if (!cancelled) {
            setHadiths(entries);
          }
        } else if (duas.length === 0) {
          const resp = await fetch('/data/doa-1000.json');
          if (!resp.ok) throw new Error('Gagal memuat pustaka doa.');
          const json = (await resp.json()) as DoaEntry[];
          if (!cancelled) setDuas(json);
        }
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'Gagal memuat data. Pastikan koneksi internet aktif saat membuka kitab pertama kali.',
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadData();
    return () => {
      cancelled = true;
    };
  }, [books, duas.length, loadBookData, mode, selectedBookSlug]);

  // Cross-book search across all 9 Kutubut Tis'ah books when searchAllBooks is ON
  useEffect(() => {
    if (mode !== 'hadith' || !searchAllBooks) {
      setCrossBookResults(null);
      setCrossSearching(false);
      return;
    }

    const q = search.trim().toLowerCase();
    if (q.length < 2 && !onlyFavorites) {
      setCrossBookResults(null);
      setCrossSearching(false);
      return;
    }

    let cancelled = false;
    const favSet = new Set(favoriteHadithIds);

    const timer = window.setTimeout(() => {
      void (async () => {
        setCrossSearching(true);
        const aggregated: HadithEntry[] = [];
        for (const book of books) {
          if (cancelled) return;
          try {
            const entries = await loadBookData(book);
            for (const h of entries) {
              if (onlyFavorites && !favSet.has(h.id)) continue;
              if (q) {
                const matched =
                  String(h.number) === q ||
                  h.narrator.toLowerCase().includes(q) ||
                  h.translation.toLowerCase().includes(q) ||
                  h.arabic.includes(q);
                if (!matched) continue;
              }
              aggregated.push(h);
              if (aggregated.length >= 250) break;
            }
            if (aggregated.length >= 250) break;
          } catch {
            // continue across remaining books if one fails offline
          }
        }
        if (!cancelled) {
          setCrossBookResults(aggregated);
          setCrossSearching(false);
        }
      })();
    }, 260);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [books, favoriteHadithIds, loadBookData, mode, onlyFavorites, search, searchAllBooks]);

  const handleDownloadAllHadithBooks = async () => {
    if (downloadingBooks) return;
    setDownloadingBooks(true);
    setDownloadNote('Mengunduh seluruh 9 kitab Kutubut Tis’ah (38.102 hadits) untuk mode offline...');
    try {
      const cache =
        typeof caches !== 'undefined' ? await caches.open(HADITH_BOOKS_CACHE_NAME) : null;
      let done = 0;
      for (const book of books) {
        const already = cache ? await cache.match(book.file) : null;
        if (!already) {
          const resp = await fetch(book.file);
          if (resp.ok && cache) {
            await cache.put(book.file, resp.clone());
          }
        }
        done += 1;
        setDownloadNote(`Menyimpan kitab ${book.name} (${done}/9)...`);
        await refreshCachedStatus();
      }
      setDownloadNote(
        'Alhamdulillah, seluruh 9 kitab hadits (38.102 hadits) siap dibaca offline kapan saja.',
      );
    } catch {
      setDownloadNote('Sebagian kitab gagal diunduh. Pastikan koneksi stabil lalu coba lagi.');
    } finally {
      setDownloadingBooks(false);
    }
  };

  const handlePickRandom = () => {
    if (mode === 'hadith') {
      if (hadiths.length === 0) return;
      const picked = hadiths[Math.floor(Math.random() * hadiths.length)];
      setRandomHadith(picked);
    } else {
      if (duas.length === 0) return;
      const picked = duas[Math.floor(Math.random() * duas.length)];
      setRandomDoa(picked);
    }
  };

  const activeBook = useMemo(
    () => books.find((b) => b.slug === selectedBookSlug) || books[0],
    [books, selectedBookSlug],
  );

  const favoritesSet = useMemo(
    () => new Set(mode === 'hadith' ? favoriteHadithIds : favoriteDoaIds),
    [favoriteDoaIds, favoriteHadithIds, mode],
  );

  const categories = useMemo(() => {
    if (mode === 'hadith') return ['Semua'];
    const set = new Set<string>();
    duas.forEach((it) => set.add(it.category));
    return ['Semua', ...Array.from(set)];
  }, [duas, mode]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (mode === 'hadith') {
      if (searchAllBooks && crossBookResults !== null) {
        return crossBookResults;
      }
      return hadiths.filter((h) => {
        if (onlyFavorites && !favoritesSet.has(h.id)) return false;
        if (!q) return true;
        return (
          String(h.number) === q ||
          h.narrator.toLowerCase().includes(q) ||
          h.translation.toLowerCase().includes(q) ||
          h.arabic.includes(q)
        );
      });
    }

    return duas.filter((d) => {
      if (onlyFavorites && !favoritesSet.has(d.id)) return false;
      if (category !== 'Semua' && d.category !== category) return false;
      if (!q) return true;
      return (
        d.title.toLowerCase().includes(q) ||
        d.translation.toLowerCase().includes(q) ||
        d.source.toLowerCase().includes(q) ||
        (d.latin || '').toLowerCase().includes(q) ||
        d.arabic.includes(q)
      );
    });
  }, [
    category,
    crossBookResults,
    duas,
    favoritesSet,
    hadiths,
    mode,
    onlyFavorites,
    search,
    searchAllBooks,
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleItems = filteredItems.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const stopHadithAudio = useCallback(() => {
    audioRunTokenRef.current += 1;
    stopStoryNarration();
    setAudioState('idle');
    setActiveAudioHadithId(null);
    setAudioContinuous(false);
  }, []);

  const startHadithTranslationAudio = useCallback(
    async (startHadith: HadithEntry, continuous: boolean) => {
      const token = ++audioRunTokenRef.current;
      stopStoryNarration();

      if (!continuous) {
        setAudioContinuous(false);
        setActiveAudioHadithId(startHadith.id);
        setAudioState('playing');
        const text = `${startHadith.shortName} nomor ${startHadith.number}. ${startHadith.translation}`;
        await playStoryNarration(
          [{ id: startHadith.id, text }],
          0,
          audioRate,
          {
            onStateChange: (st) => {
              if (audioRunTokenRef.current === token) setAudioState(st);
            },
            onComplete: () => {
              if (audioRunTokenRef.current === token) {
                setActiveAudioHadithId(null);
                setAudioState('idle');
              }
            },
          },
        );
        if (audioRunTokenRef.current === token) {
          setActiveAudioHadithId(null);
          setAudioState('idle');
        }
        return;
      }

      const startIdx = Math.max(
        0,
        filteredItems.findIndex((item) => item.id === startHadith.id),
      );
      const list = filteredItems as HadithEntry[];
      if (list.length === 0) return;

      setAudioContinuous(true);
      setAudioState('playing');

      for (let i = startIdx; i < list.length; i += 1) {
        if (audioRunTokenRef.current !== token) return;
        const entry = list[i];
        const targetPage = Math.floor(i / PAGE_SIZE) + 1;
        setPage(targetPage);
        setActiveAudioHadithId(entry.id);

        window.setTimeout(() => {
          if (audioRunTokenRef.current !== token) return;
          const el = audioCardRefs.current[entry.id];
          if (el) {
            el.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 120);

        const spokenText = `${entry.shortName} nomor ${entry.number}. ${entry.translation}`;
        const ok = await playStoryNarration(
          [{ id: entry.id, text: spokenText }],
          0,
          audioRate,
          {
            onStateChange: (st) => {
              if (audioRunTokenRef.current === token && st !== 'idle') {
                setAudioState(st);
              }
            },
          },
        );

        if (audioRunTokenRef.current !== token) return;
        if (!ok) {
          setAudioState('idle');
          setActiveAudioHadithId(null);
          setAudioContinuous(false);
          return;
        }
      }

      if (audioRunTokenRef.current === token) {
        setAudioState('idle');
        setActiveAudioHadithId(null);
        setAudioContinuous(false);
      }
    },
    [audioRate, filteredItems],
  );

  const handleTogglePlayPauseAudio = useCallback(() => {
    if (audioState === 'playing') {
      pauseStoryNarration();
      setAudioState('paused');
    } else if (audioState === 'paused') {
      resumeStoryNarration();
      setAudioState('playing');
    } else if (mode === 'hadith' && visibleItems.length > 0) {
      void startHadithTranslationAudio(visibleItems[0] as HadithEntry, true);
    }
  }, [audioState, mode, startHadithTranslationAudio, visibleItems]);

  const handleStepAudioHadith = useCallback(
    (delta: -1 | 1) => {
      if (mode !== 'hadith') return;
      const list = filteredItems as HadithEntry[];
      if (list.length === 0) return;
      const currentIdx = activeAudioHadithId
        ? list.findIndex((item) => item.id === activeAudioHadithId)
        : (safePage - 1) * PAGE_SIZE;
      const nextIdx = Math.max(0, Math.min(list.length - 1, currentIdx + delta));
      void startHadithTranslationAudio(list[nextIdx], true);
    },
    [activeAudioHadithId, filteredItems, mode, safePage, startHadithTranslationAudio],
  );

  const handleCycleAudioRate = useCallback(() => {
    setAudioRate((prev) => {
      const next = prev === 1 ? 1.2 : prev === 1.2 ? 0.85 : 1;
      setStoryNarrationRate(next);
      return next;
    });
  }, []);

  const activeAudioHadith = useMemo(() => {
    if (!activeAudioHadithId || mode !== 'hadith') return null;
    if (randomHadith && randomHadith.id === activeAudioHadithId) return randomHadith;
    return (filteredItems as HadithEntry[]).find((h) => h.id === activeAudioHadithId) || null;
  }, [activeAudioHadithId, filteredItems, mode, randomHadith]);

  const activeAudioIndex = useMemo(() => {
    if (!activeAudioHadithId || mode !== 'hadith') return -1;
    return (filteredItems as HadithEntry[]).findIndex((h) => h.id === activeAudioHadithId);
  }, [activeAudioHadithId, filteredItems, mode]);

  const totalHadithCount = useMemo(
    () => books.reduce((sum, b) => sum + b.count, 0),
    [books],
  );
  const totalCount = mode === 'hadith' ? totalHadithCount : duas.length;
  const cachedSet = useMemo(() => new Set(cachedBookSlugs), [cachedBookSlugs]);

  const renderHadithCard = (h: HadithEntry, highlight = false) => {
    const isFav = favoritesSet.has(h.id);
    const isThisAudioActive = activeAudioHadithId === h.id && audioState !== 'idle';
    const isThisAudioPlaying = activeAudioHadithId === h.id && audioState === 'playing';
    const fullCopyText = `${h.arabic}\n\n"${h.translation}"\n(${h.narrator} · ${h.book})`;
    return (
      <article
        key={`${highlight ? 'rand-' : ''}${h.id}`}
        ref={(el) => {
          if (!highlight) audioCardRefs.current[h.id] = el;
        }}
        className={`rounded-2xl border p-5 sm:p-6 space-y-4 transition-colors ${
          isThisAudioActive
            ? 'border-amber-500 bg-[#FBF6E6] shadow-md ring-1 ring-amber-400/50'
            : highlight
              ? 'border-amber-500 bg-[#FCF9F0]'
              : 'border-emerald-900/10 bg-white'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-900/10 pb-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-900/75">
            <span className="font-bold text-emerald-950">{h.narrator}</span>
            <span aria-hidden="true">·</span>
            <span>{h.book}</span>
            <span aria-hidden="true">·</span>
            <span className="text-amber-800 font-medium">{h.author}</span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                if (isThisAudioActive) {
                  handleTogglePlayPauseAudio();
                } else {
                  void startHadithTranslationAudio(h, false);
                }
              }}
              className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isThisAudioActive
                  ? 'border-amber-500 bg-amber-500 text-emerald-950'
                  : 'border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-900 hover:text-white'
              }`}
              aria-label={isThisAudioPlaying ? 'Jeda audio artinya' : 'Putar audio artinya'}
            >
              {isThisAudioPlaying ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Jeda Artinya</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>{isThisAudioActive ? 'Lanjut Artinya' : 'Putar Artinya'}</span>
                </>
              )}
            </button>
            <AudioActionButtons
              id={`hadith-${h.id}`}
              title={`${h.shortName} No. ${h.number}`}
              arabic={h.arabic}
              meaning={h.translation}
              arabicLabel="Putar Arab"
              bothLabel="Putar Arab & Arti"
              showMeaningButton={false}
              compact
              onBeforePlay={stopHadithAudio}
              className="gap-1.5"
            />
            <button
              type="button"
              onClick={() => void handleCopy(h.id, fullCopyText)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-900/10 text-emerald-900 hover:bg-emerald-50 cursor-pointer"
              aria-label="Salin hadits"
            >
              {copiedId === h.id ? (
                <Check className="h-4 w-4 text-emerald-700" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void toggleFavoriteHadith(h.id)}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                isFav
                  ? 'border-amber-400 bg-amber-50 text-amber-600'
                  : 'border-emerald-900/10 text-emerald-900/60 hover:bg-emerald-50'
              }`}
              aria-label="Simpan hadits ke favorit"
            >
              <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <p
          dir="rtl"
          className="font-arabic text-2xl sm:text-3xl text-right text-emerald-950 leading-[2.85] py-1"
          lang="ar"
        >
          {toQuranicSukun(h.arabic)}
        </p>
        <p
          className={`text-sm leading-relaxed rounded-xl transition-colors ${
            isThisAudioActive
              ? 'bg-amber-200/35 px-3 py-2 text-emerald-950 font-medium'
              : 'text-emerald-950/90'
          }`}
        >
          {h.translation}
        </p>
      </article>
    );
  };

  const renderDoaCard = (d: DoaEntry, highlight = false) => {
    const isFav = favoritesSet.has(d.id);
    const fullCopyText = `${d.title}\n\n${d.arabic}\n${d.latin ? d.latin + '\n' : ''}\n"${d.translation}"\n(${d.source})`;
    return (
      <article
        key={`${highlight ? 'rand-doa-' : ''}${d.id}`}
        className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${
          highlight ? 'border-amber-500 bg-[#FCF9F0]' : 'border-emerald-900/10 bg-white'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2 border-b border-emerald-900/10 pb-3">
          <div>
            <h3 className="font-display text-xl font-bold text-emerald-950">{d.title}</h3>
            <p className="text-xs text-emerald-900/65 mt-0.5">
              {d.category} · {d.source}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <AudioActionButtons
              id={`doa-${d.id}`}
              title={d.title}
              arabic={d.arabic}
              latin={d.latin}
              meaning={d.translation}
              compact
              onBeforePlay={stopHadithAudio}
            />
            <button
              type="button"
              onClick={() => void handleCopy(d.id, fullCopyText)}
              className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-900/10 text-emerald-900 hover:bg-emerald-50 cursor-pointer"
              aria-label="Salin doa"
            >
              {copiedId === d.id ? (
                <Check className="h-4 w-4 text-emerald-700" />
              ) : (
                <Copy className="h-4 w-4" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void toggleFavoriteDoa(d.id)}
              className={`flex h-9 w-9 items-center justify-center rounded-lg border transition-colors cursor-pointer ${
                isFav
                  ? 'border-amber-400 bg-amber-50 text-amber-600'
                  : 'border-emerald-900/10 text-emerald-900/60 hover:bg-emerald-50'
              }`}
              aria-label="Simpan doa ke favorit"
            >
              <Heart className={`h-4 w-4 ${isFav ? 'fill-current' : ''}`} />
            </button>
          </div>
        </div>

        <p
          dir="rtl"
          className="font-arabic text-2xl sm:text-3xl text-right text-emerald-950 leading-[2.8] py-1"
          lang="ar"
        >
          {toQuranicSukun(d.arabic)}
        </p>
        {d.latin && (
          <p className="text-sm font-medium text-amber-800 leading-relaxed">{d.latin}</p>
        )}
        <p className="text-sm text-emerald-950/85 leading-relaxed">{d.translation}</p>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3.5">
          <MascotSticker
            reaction={mode === 'hadith' ? 'grateful' : 'doa'}
            size="md"
            className="mt-1"
          />
          <div>
            <p className="text-xs font-semibold text-amber-700">
              {mode === 'hadith'
                ? 'Kutubut Tis’ah · 9 Kitab Induk Hadits Lengkap'
                : 'Hisnul Muslim, Al-Qur’an & Sunnah'}
            </p>
            <h2 className="mt-1 font-display text-3xl font-bold text-emerald-950">
              {mode === 'hadith'
                ? `${totalCount.toLocaleString('id-ID')} Hadits Lengkap`
                : `${totalCount.toLocaleString('id-ID')} Doa Lengkap`}
            </h2>
            <p className="mt-1 text-sm text-emerald-900/75 max-w-2xl">
              {mode === 'hadith'
                ? 'Koleksi penuh 9 kitab hadits (Bukhari, Muslim, Abu Dawud, Tirmidzi, Nasa’i, Ibnu Majah, Muwaththa’ Malik, Musnad Ahmad, & Ad-Darimi) dengan teks Arab, terjemahan Indonesia, & sinkron ke notice acak.'
                : 'Kumpulan doa harian, doa Al-Qur’an, dzikir pagi & sore, serta doa nabawi lengkap dengan bacaan Arab, Latin, arti Indonesia, dan favorit.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {mode === 'hadith' && (
            <button
              type="button"
              onClick={() => {
                if (audioState !== 'idle' && audioContinuous) {
                  handleTogglePlayPauseAudio();
                } else if (visibleItems.length > 0) {
                  void startHadithTranslationAudio(visibleItems[0] as HadithEntry, true);
                }
              }}
              disabled={visibleItems.length === 0 || loading}
              className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                audioState === 'playing' && audioContinuous
                  ? 'bg-amber-500 text-emerald-950 hover:bg-amber-400'
                  : 'bg-[#044E3B] text-amber-100 hover:bg-[#065F46]'
              }`}
            >
              {audioState === 'playing' && audioContinuous ? (
                <>
                  <Pause className="h-4 w-4" />
                  <span>Jeda Terjemahan</span>
                </>
              ) : (
                <>
                  <Play className="h-4 w-4" />
                  <span>Putar Semua Terjemahan</span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={handlePickRandom}
            disabled={mode === 'hadith' ? hadiths.length === 0 : duas.length === 0}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-amber-500/40 bg-[#FCF9F0] px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-amber-50 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Shuffle className="h-4 w-4 text-amber-700" />
            <span>{mode === 'hadith' ? 'Hadits Acak' : 'Doa Acak'}</span>
          </button>

          {mode === 'hadith' && (
            <button
              type="button"
              disabled={downloadingBooks || cachedBookSlugs.length >= 9}
              onClick={() => void handleDownloadAllHadithBooks()}
              className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#044E3B] px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer disabled:opacity-75"
            >
              {cachedBookSlugs.length >= 9 ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-amber-300" />
                  <span>9/9 Kitab Offline Siap</span>
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  <span>
                    {downloadingBooks
                      ? `Mengunduh (${cachedBookSlugs.length}/9)...`
                      : `Simpan 9 Kitab Offline (${cachedBookSlugs.length}/9)`}
                  </span>
                </>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              setOnlyFavorites((v) => !v);
              setPage(1);
            }}
            className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors cursor-pointer ${
              onlyFavorites
                ? 'bg-amber-500 text-emerald-950'
                : 'border border-emerald-900/15 bg-white text-emerald-900 hover:bg-emerald-50'
            }`}
          >
            <Heart className={`h-4 w-4 ${onlyFavorites ? 'fill-current' : ''}`} />
            <span>Favorit ({favoritesSet.size})</span>
          </button>
        </div>
      </div>

      {/* Prominent Dedicated Search Bar for Each Tab */}
      <div className="rounded-2xl border border-emerald-900/15 bg-white p-3.5 sm:p-4 space-y-2.5 shadow-sm">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-800" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              aria-label={mode === 'hadith' ? 'Kolom pencarian hadits' : 'Kolom pencarian doa'}
              placeholder={
                mode === 'hadith'
                  ? searchAllBooks
                    ? 'Cari kata kunci atau nomor hadits di seluruh 9 kitab...'
                    : `Cari hadits di ${activeBook.name} (kata kunci, perawi, atau nomor)...`
                  : 'Cari doa (judul, bacaan Latin, Arab, arti, atau riwayat)...'
              }
              className="w-full min-h-[44px] rounded-xl border border-emerald-900/15 bg-[#F9FAF8] py-2.5 pl-10 pr-10 text-sm text-emerald-950 focus:border-emerald-700 focus:bg-white focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setPage(1);
                }}
                aria-label="Hapus pencarian"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 flex h-7 w-7 items-center justify-center rounded-lg text-emerald-900/60 hover:bg-emerald-900/10 hover:text-emerald-950 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {mode === 'hadith' && (
            <button
              type="button"
              onClick={() => {
                setSearchAllBooks((v) => !v);
                setPage(1);
              }}
              className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                searchAllBooks
                  ? 'border-amber-500 bg-[#044E3B] text-amber-200'
                  : 'border-emerald-900/15 bg-[#F9FAF8] text-emerald-950 hover:bg-emerald-50'
              }`}
            >
              <Search className="h-3.5 w-3.5" />
              <span>{searchAllBooks ? 'Mencari di Semua 9 Kitab' : 'Cari Semua 9 Kitab'}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900/70">
          <span>
            {mode === 'hadith'
              ? crossSearching
                ? 'Sedang mencari di seluruh 9 kitab...'
                : searchAllBooks && search.trim().length >= 2
                  ? `Hasil pencarian lintas 9 kitab: ${filteredItems.length.toLocaleString('id-ID')} hadits`
                  : `${activeBook.name}: ${filteredItems.length.toLocaleString('id-ID')} hadits`
              : `Menampilkan ${filteredItems.length.toLocaleString('id-ID')} doa`}
          </span>
          {mode === 'hadith' && searchAllBooks && search.trim().length < 2 && (
            <span className="text-amber-800">
              Ketik minimal 2 huruf/angka untuk mencari di semua 9 kitab sekaligus.
            </span>
          )}
        </div>
      </div>

      {mode === 'hadith' && downloadNote && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-900">
          {downloadNote}
        </p>
      )}

      {/* 9 Kutubut Tis'ah Book Selector Grid */}
      {mode === 'hadith' && (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => {
            const active = book.slug === activeBook.slug && !(searchAllBooks && search.trim().length >= 2);
            const isCached = cachedSet.has(book.slug);
            return (
              <button
                key={book.slug}
                type="button"
                onClick={() => {
                  stopHadithAudio();
                  setSelectedBookSlug(book.slug);
                  setSearchAllBooks(false);
                  setPage(1);
                  setRandomHadith(null);
                }}
                className={`flex items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-500 bg-[#044E3B] text-white shadow-sm'
                    : 'border-emerald-900/10 bg-white text-emerald-950 hover:border-amber-500/60 hover:bg-emerald-50/40'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <BookOpen
                      className={`h-3.5 w-3.5 shrink-0 ${
                        active ? 'text-amber-300' : 'text-emerald-800'
                      }`}
                    />
                    <span className="text-sm font-bold truncate">{book.name}</span>
                    {isCached && (
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${
                          active ? 'text-amber-300' : 'text-emerald-700'
                        }`}
                        aria-label="Tersedia offline"
                      />
                    )}
                  </div>
                  <p
                    className={`mt-0.5 text-[11px] truncate ${
                      active ? 'text-emerald-100/85' : 'text-emerald-900/65'
                    }`}
                  >
                    {book.author} · {book.count.toLocaleString('id-ID')} hadits
                  </p>
                </div>

                <span
                  lang="ar"
                  className={`font-arabic text-lg shrink-0 leading-normal ${
                    active ? 'text-amber-200' : 'text-emerald-900'
                  }`}
                >
                  {book.arabicName}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Doa Category Selector */}
      {mode === 'doa' && (
        <div className="flex flex-wrap gap-1.5">
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => {
                setCategory(cat);
                setPage(1);
              }}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                category === cat
                  ? 'bg-[#044E3B] text-amber-200'
                  : 'border border-emerald-900/10 bg-white text-emerald-900/80 hover:bg-emerald-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      )}

      {/* Random Pick Spotlight */}
      {mode === 'hadith' && randomHadith && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
            <span className="inline-flex items-center gap-2">
              <MascotSticker reaction="amazed" size="xs" />
              <span>Pilihan Hadits Acak — {randomHadith.book}</span>
            </span>
            <button
              type="button"
              onClick={() => setRandomHadith(null)}
              className="text-emerald-900/70 hover:text-emerald-950 cursor-pointer"
            >
              Tutup
            </button>
          </div>
          {renderHadithCard(randomHadith, true)}
        </div>
      )}

      {mode === 'doa' && randomDoa && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-amber-800">
            <span className="inline-flex items-center gap-2">
              <MascotSticker reaction="amazed" size="xs" />
              <span>Pilihan Doa Acak — {randomDoa.category}</span>
            </span>
            <button
              type="button"
              onClick={() => setRandomDoa(null)}
              className="text-emerald-900/70 hover:text-emerald-950 cursor-pointer"
            >
              Tutup
            </button>
          </div>
          {renderDoaCard(randomDoa, true)}
        </div>
      )}

      {(loading || crossSearching) && (
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-12 text-center text-sm text-emerald-900/70">
          {crossSearching
            ? 'Mencari hadits di seluruh 9 kitab Kutubut Tis’ah...'
            : `Memuat ${mode === 'hadith' ? `${activeBook.name} (${activeBook.count.toLocaleString('id-ID')} hadits)` : '1.022 Doa Lengkap'}...`}
        </div>
      )}

      {errorMsg && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-800">
          <MascotSticker reaction="sorry" size="md" ring="none" />
          <p>{errorMsg}</p>
        </div>
      )}

      {!loading && !crossSearching && !errorMsg && visibleItems.length === 0 && (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-emerald-900/10 bg-white p-10 text-center text-sm text-emerald-900/65">
          <MascotSticker reaction="sorry" size="md" />
          <p>
            {onlyFavorites
              ? `Belum ada ${mode === 'hadith' ? `hadits favorit` : 'doa favorit'} yang ditandai.`
              : `Tidak ditemukan ${mode === 'hadith' ? 'hadits' : 'doa'} yang sesuai dengan pencarian Anda.`}
          </p>
        </div>
      )}

      {/* Results List */}
      {!loading && !crossSearching && !errorMsg && (
        <div className="space-y-4">
          {mode === 'hadith'
            ? (visibleItems as HadithEntry[]).map((h) => renderHadithCard(h))
            : (visibleItems as DoaEntry[]).map((d) => renderDoaCard(d))}
        </div>
      )}

      {/* Pagination */}
      {!loading && !crossSearching && totalPages > 1 && (
        <div className="flex items-center justify-between rounded-2xl border border-emerald-900/10 bg-white px-5 py-3.5">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-emerald-900/15 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer"
          >
            Sebelumnya
          </button>
          <span className="font-mono text-xs tabular-nums text-emerald-900/75">
            Halaman {safePage} dari {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-emerald-900/15 px-3.5 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 disabled:opacity-40 cursor-pointer"
          >
            Berikutnya
          </button>
        </div>
      )}
      {/* Floating Sticky Audio Translation Bar for Hadith */}
      {mode === 'hadith' && audioState !== 'idle' && activeAudioHadith && (
        <div className="fixed bottom-20 left-3 right-3 z-40 mx-auto max-w-3xl rounded-2xl border border-amber-400/50 bg-[#022C22]/95 px-4 py-3 text-white shadow-2xl backdrop-blur-md lg:bottom-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-semibold text-amber-300 truncate">
                Audio Terjemahan {audioContinuous ? 'Berurutan' : 'Hadits'} ·{' '}
                {activeAudioHadith.narrator}
                {activeAudioIndex >= 0
                  ? ` (${activeAudioIndex + 1}/${filteredItems.length.toLocaleString('id-ID')})`
                  : ''}
              </p>
              <p className="text-xs text-emerald-100/90 truncate mt-0.5">
                {activeAudioHadith.translation}
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {audioContinuous && (
                <button
                  type="button"
                  onClick={() => handleStepAudioHadith(-1)}
                  disabled={activeAudioIndex <= 0}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-950/70 text-amber-100 hover:bg-emerald-800 disabled:opacity-40 cursor-pointer"
                  aria-label="Hadits sebelumnya"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={handleTogglePlayPauseAudio}
                className="flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500 text-emerald-950 hover:bg-amber-400 cursor-pointer"
                aria-label={audioState === 'playing' ? 'Jeda audio' : 'Lanjutkan audio'}
              >
                {audioState === 'playing' ? (
                  <Pause className="h-4 w-4" />
                ) : (
                  <Play className="h-4 w-4" />
                )}
              </button>

              {audioContinuous && (
                <button
                  type="button"
                  onClick={() => handleStepAudioHadith(1)}
                  disabled={activeAudioIndex < 0 || activeAudioIndex >= filteredItems.length - 1}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-950/70 text-amber-100 hover:bg-emerald-800 disabled:opacity-40 cursor-pointer"
                  aria-label="Hadits berikutnya"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
              )}

              <button
                type="button"
                onClick={handleCycleAudioRate}
                className="flex h-9 items-center justify-center rounded-lg border border-emerald-400/25 bg-emerald-950/70 px-2.5 font-mono text-xs font-semibold text-amber-200 hover:bg-emerald-800 cursor-pointer"
                aria-label="Ubah kecepatan suara"
              >
                {audioRate}x
              </button>

              <button
                type="button"
                onClick={stopHadithAudio}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-red-400/30 bg-red-950/50 text-red-200 hover:bg-red-900/70 cursor-pointer"
                aria-label="Hentikan audio"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
