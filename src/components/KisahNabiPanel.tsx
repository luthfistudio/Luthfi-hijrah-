import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Pause,
  Play,
  Search,
  Square,
  Volume2,
} from 'lucide-react';
import { NABI_HERO_IMAGE, PROPHETS_LIST, type ProphetStory } from '../data/prophetsData';
import { toQuranicSukun } from '../lib/arabicFormat';
import {
  pauseStoryNarration,
  playStoryNarration,
  resumeStoryNarration,
  setStoryNarrationRate,
  stopStoryNarration,
  type StoryAudioSegment,
} from '../lib/storyAudio';
import { ProphetArtwork } from './ProphetArtwork';
import { MascotSticker } from './MascotSticker';

const LAST_PROPHET_KEY = 'luthfi_hijrah_last_nabi';
const SPEED_OPTIONS = [0.85, 1.0, 1.15, 1.3] as const;

type FilterMode = 'all' | 'ulul-azmi';

function buildSegments(prophet: ProphetStory): StoryAudioSegment[] {
  const segs: StoryAudioSegment[] = [
    {
      id: 'intro',
      text: `Kisah ${prophet.name}. ${prophet.title}. ${prophet.summary}`,
    },
  ];
  prophet.story.forEach((p, idx) => {
    segs.push({ id: `story-${idx}`, text: p });
  });
  if (prophet.miracles.length > 0) {
    segs.push({
      id: 'miracles',
      text: `Mukjizat ${prophet.name}. ${prophet.miracles.join('. ')}.`,
    });
  }
  if (prophet.lessons.length > 0) {
    segs.push({
      id: 'lessons',
      text: `Pelajaran dan hikmah dari kisah ${prophet.name}. ${prophet.lessons.join('. ')}.`,
    });
  }
  return segs;
}

export const KisahNabiPanel: React.FC = () => {
  const [filter, setFilter] = useState<FilterMode>('all');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [lastId, setLastId] = useState<string>(() => {
    try {
      return localStorage.getItem(LAST_PROPHET_KEY) || PROPHETS_LIST[0].id;
    } catch {
      return PROPHETS_LIST[0].id;
    }
  });

  const [audioState, setAudioState] = useState<'idle' | 'playing' | 'paused'>('idle');
  const [activeSegIdx, setActiveSegIdx] = useState<number>(-1);
  const [speed, setSpeed] = useState<number>(1.0);
  const [autoNext, setAutoNext] = useState<boolean>(true);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const segmentRefs = useRef<Record<string, HTMLElement | null>>({});
  const autoNextRef = useRef(autoNext);
  const speedRef = useRef(speed);
  autoNextRef.current = autoNext;
  speedRef.current = speed;

  useEffect(() => {
    return () => {
      stopStoryNarration();
    };
  }, []);

  const selectedProphet = useMemo(
    () => (selectedId ? PROPHETS_LIST.find((p) => p.id === selectedId) || null : null),
    [selectedId],
  );

  const selectedIndex = useMemo(
    () => (selectedProphet ? PROPHETS_LIST.findIndex((p) => p.id === selectedProphet.id) : -1),
    [selectedProphet],
  );

  const lastProphet = useMemo(
    () => PROPHETS_LIST.find((p) => p.id === lastId) || PROPHETS_LIST[0],
    [lastId],
  );

  const filteredProphets = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PROPHETS_LIST.filter((p) => {
      if (filter === 'ulul-azmi' && !p.ululAzmi) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.title.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        p.summary.toLowerCase().includes(q)
      );
    });
  }, [filter, query]);

  const segments = useMemo(
    () => (selectedProphet ? buildSegments(selectedProphet) : []),
    [selectedProphet],
  );

  // Scroll smoothly to active paragraph while listening
  useEffect(() => {
    if (activeSegIdx < 0 || !segments[activeSegIdx]) return;
    const key = segments[activeSegIdx].id;
    const el = segmentRefs.current[key];
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeSegIdx, segments]);

  const startNarrationFor = useCallback(
    (prophet: ProphetStory, startIdx = 0) => {
      const targetSegs = buildSegments(prophet);
      setActiveSegIdx(startIdx);
      setAudioState('playing');
      void playStoryNarration(targetSegs, startIdx, speedRef.current, {
        onSegmentChange: (idx) => setActiveSegIdx(idx),
        onStateChange: (st) => {
          setAudioState(st);
          if (st === 'idle') setActiveSegIdx(-1);
        },
        onComplete: () => {
          if (autoNextRef.current) {
            const curIdx = PROPHETS_LIST.findIndex((x) => x.id === prophet.id);
            const next = curIdx >= 0 && curIdx < PROPHETS_LIST.length - 1 ? PROPHETS_LIST[curIdx + 1] : null;
            if (next) {
              setSelectedId(next.id);
              setLastId(next.id);
              try {
                localStorage.setItem(LAST_PROPHET_KEY, next.id);
              } catch {
                // ignore
              }
              window.setTimeout(() => {
                startNarrationFor(next, 0);
              }, 500);
            }
          }
        },
      });
    },
    [],
  );

  const openProphet = useCallback((prophet: ProphetStory, autoPlay = false) => {
    stopStoryNarration();
    setAudioState('idle');
    setActiveSegIdx(-1);
    setSelectedId(prophet.id);
    setLastId(prophet.id);
    try {
      localStorage.setItem(LAST_PROPHET_KEY, prophet.id);
    } catch {
      // ignore
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (autoPlay) {
      window.setTimeout(() => {
        startNarrationFor(prophet, 0);
      }, 120);
    }
  }, [startNarrationFor]);

  const handleTogglePlay = () => {
    if (!selectedProphet) return;
    if (audioState === 'playing') {
      pauseStoryNarration();
      setAudioState('paused');
    } else if (audioState === 'paused') {
      resumeStoryNarration();
      setAudioState('playing');
    } else {
      startNarrationFor(selectedProphet, 0);
    }
  };

  const handleStop = () => {
    stopStoryNarration();
    setAudioState('idle');
    setActiveSegIdx(-1);
  };

  const handleChangeSpeed = (nextSpeed: number) => {
    setSpeed(nextSpeed);
    setStoryNarrationRate(nextSpeed);
  };

  const handleBackToList = () => {
    stopStoryNarration();
    setAudioState('idle');
    setActiveSegIdx(-1);
    setSelectedId(null);
  };

  // --- Full Story Reader View ---
  if (selectedProphet) {
    const prevProphet = selectedIndex > 0 ? PROPHETS_LIST[selectedIndex - 1] : null;
    const nextProphet =
      selectedIndex >= 0 && selectedIndex < PROPHETS_LIST.length - 1
        ? PROPHETS_LIST[selectedIndex + 1]
        : null;

    const introActive = activeSegIdx === 0;
    const miraclesSegIdx = 1 + selectedProphet.story.length;
    const lessonsSegIdx =
      selectedProphet.miracles.length > 0 ? miraclesSegIdx + 1 : miraclesSegIdx;

    return (
      <article className="space-y-6">
        {/* Top Navigation Row */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleBackToList}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-900/15 bg-white px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Daftar 25 Nabi</span>
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!prevProphet}
              onClick={() => prevProphet && openProphet(prevProphet, false)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-emerald-900/15 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>Sebelumnya</span>
            </button>
            <button
              type="button"
              disabled={!nextProphet}
              onClick={() => nextProphet && openProphet(nextProphet, false)}
              className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-emerald-900/15 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Berikutnya</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Hero Artwork Card */}
        <div className="overflow-hidden rounded-3xl border border-emerald-900/10 bg-white">
          <ProphetArtwork prophet={selectedProphet} />

          <div className="p-6 sm:p-8 space-y-4">
            <div className="flex flex-wrap items-center gap-2 text-xs text-emerald-900/65">
              <span className="font-mono font-semibold tabular-nums">
                Nabi ke-{String(selectedProphet.number).padStart(2, '0')} dari 25
              </span>
              <span aria-hidden="true">·</span>
              <span>{selectedProphet.location}</span>
              <span aria-hidden="true">·</span>
              <span>{selectedProphet.readMinutes} mnt baca</span>
              {selectedProphet.ululAzmi && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-semibold text-amber-700">Ulul Azmi</span>
                </>
              )}
            </div>

            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2">
              <div className="space-y-1">
                <h2 className="font-display text-3xl sm:text-4xl font-bold text-emerald-950 [text-wrap:balance]">
                  {selectedProphet.name}
                </h2>
                <p className="text-sm font-medium text-emerald-900/75">{selectedProphet.title}</p>
              </div>
              <p
                className="font-arabic text-2xl sm:text-3xl text-emerald-900 leading-relaxed"
                lang="ar"
              >
                {toQuranicSukun(selectedProphet.arabicName)}
              </p>
            </div>

            {/* Audio Narration Control Deck */}
            <div className="mt-4 rounded-2xl border border-amber-500/30 bg-[#044E3B] p-4 sm:p-5 text-white space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <MascotSticker reaction={audioState === 'playing' ? 'quran' : 'amazed'} size="sm" />
                  <div className="min-w-0">
                    <p className="inline-flex items-center gap-1.5 text-sm font-bold text-amber-100">
                      <Headphones className="h-4 w-4 text-amber-300 shrink-0" />
                      <span>Dengarkan Kisah via Suara</span>
                    </p>
                    <p className="text-xs text-emerald-100/80 truncate">
                      {audioState === 'playing'
                        ? `Sedang membacakan bagian ${activeSegIdx + 1} dari ${segments.length}`
                        : audioState === 'paused'
                          ? `Dijeda pada bagian ${activeSegIdx + 1} dari ${segments.length}`
                          : 'Narasi lengkap bahasa Indonesia (otomatis & offline-ready)'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={handleTogglePlay}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-emerald-950 hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    {audioState === 'playing' ? (
                      <>
                        <Pause className="h-4 w-4" />
                        <span>Jeda</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-4 w-4" />
                        <span>{audioState === 'paused' ? 'Lanjutkan' : 'Putar Cerita'}</span>
                      </>
                    )}
                  </button>

                  {audioState !== 'idle' && (
                    <button
                      type="button"
                      onClick={handleStop}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-amber-300/40 bg-emerald-950/60 px-4 py-2.5 text-xs font-semibold text-amber-100 hover:bg-emerald-950 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Square className="h-3.5 w-3.5" />
                      <span>Berhenti</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-emerald-200/15 pt-3 text-xs">
                <div className="flex items-center gap-1.5">
                  <span className="text-emerald-100/75 mr-1">Kecepatan:</span>
                  {SPEED_OPTIONS.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => handleChangeSpeed(opt)}
                      className={`min-h-[34px] rounded-lg px-2.5 py-1 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                        speed === opt
                          ? 'bg-amber-400 text-emerald-950'
                          : 'bg-emerald-950/50 text-emerald-100 hover:bg-emerald-950'
                      }`}
                    >
                      {opt}x
                    </button>
                  ))}
                </div>

                <label className="inline-flex items-center gap-2 text-emerald-100/90 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoNext}
                    onChange={(e) => setAutoNext(e.target.checked)}
                    className="h-4 w-4 accent-amber-400 cursor-pointer"
                  />
                  <span>Lanjut otomatis ke nabi berikutnya</span>
                </label>
              </div>
            </div>

            {/* Summary / Ringkasan */}
            <div
              ref={(el) => {
                segmentRefs.current.intro = el;
              }}
              onClick={() => startNarrationFor(selectedProphet, 0)}
              className={`rounded-2xl border p-4 sm:p-5 transition-colors cursor-pointer ${
                introActive
                  ? 'border-amber-500/60 bg-amber-50/90'
                  : 'border-emerald-900/10 bg-[#FBF9F2] hover:bg-amber-50/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="text-xs font-semibold text-amber-800">Ringkasan Kisah</span>
                <span className="text-[11px] text-emerald-900/55">Ketuk untuk dengar</span>
              </div>
              <p className="text-sm sm:text-[15px] text-emerald-950 leading-relaxed">
                {selectedProphet.summary}
              </p>
              <p className="mt-2.5 text-xs text-emerald-900/65">
                Rujukan Al-Qur&apos;an: {selectedProphet.quranRefs}
              </p>
            </div>
          </div>
        </div>

        {/* Full Story Body */}
        <div className="rounded-3xl border border-emerald-900/10 bg-white p-6 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-emerald-900/10 pb-3">
            <h3 className="font-display text-2xl font-bold text-emerald-950">
              Kisah Lengkap {selectedProphet.name}
            </h3>
            <span className="text-xs text-emerald-900/60">
              Ketuk paragraf mana saja untuk mulai mendengar
            </span>
          </div>

          <div className="space-y-4">
            {selectedProphet.story.map((paragraph, idx) => {
              const segIdx = idx + 1;
              const segId = `story-${idx}`;
              const active = activeSegIdx === segIdx;
              return (
                <p
                  key={segId}
                  ref={(el) => {
                    segmentRefs.current[segId] = el;
                  }}
                  onClick={() => startNarrationFor(selectedProphet, segIdx)}
                  className={`rounded-2xl border p-4 sm:p-5 text-[15px] sm:text-base leading-[1.8] transition-colors cursor-pointer ${
                    active
                      ? 'border-amber-500/60 bg-amber-50/90 text-emerald-950'
                      : 'border-transparent hover:border-emerald-900/10 hover:bg-[#FAFBF9] text-emerald-950/90'
                  }`}
                >
                  {paragraph}
                </p>
              );
            })}
          </div>
        </div>

        {/* Miracles & Lessons Grid */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <div
            ref={(el) => {
              segmentRefs.current.miracles = el;
            }}
            onClick={() => startNarrationFor(selectedProphet, miraclesSegIdx)}
            className={`rounded-3xl border p-6 space-y-4 transition-colors cursor-pointer ${
              activeSegIdx === miraclesSegIdx
                ? 'border-amber-500/60 bg-amber-50/90'
                : 'border-emerald-900/10 bg-white hover:bg-[#FAFBF9]'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-2xl font-bold text-emerald-950">
                Mukjizat &amp; Keistimewaan
              </h3>
              <Volume2 className="h-4 w-4 text-emerald-900/45 shrink-0" />
            </div>
            <ul className="space-y-3 text-sm text-emerald-950/90">
              {selectedProphet.miracles.map((m, i) => (
                <li key={m} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-emerald-950/5 font-mono text-xs font-bold text-emerald-900 tabular-nums">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{m}</span>
                </li>
              ))}
            </ul>
          </div>

          <div
            ref={(el) => {
              segmentRefs.current.lessons = el;
            }}
            onClick={() => startNarrationFor(selectedProphet, lessonsSegIdx)}
            className={`rounded-3xl border p-6 space-y-4 transition-colors cursor-pointer ${
              activeSegIdx === lessonsSegIdx
                ? 'border-amber-500/60 bg-amber-50/90'
                : 'border-emerald-900/10 bg-[#FBF9F2] hover:bg-amber-50/60'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-2xl font-bold text-emerald-950">
                Pelajaran &amp; Hikmah
              </h3>
              <Volume2 className="h-4 w-4 text-emerald-900/45 shrink-0" />
            </div>
            <ul className="space-y-3 text-sm text-emerald-950/90">
              {selectedProphet.lessons.map((l, i) => (
                <li key={l} className="flex items-start gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-amber-500/15 font-mono text-xs font-bold text-amber-900 tabular-nums">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{l}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Bottom Prev / Next Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {prevProphet ? (
            <button
              type="button"
              onClick={() => openProphet(prevProphet, false)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-900/15 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" />
              <span>{prevProphet.name}</span>
            </button>
          ) : (
            <span />
          )}

          {nextProphet && (
            <button
              type="button"
              onClick={() => openProphet(nextProphet, false)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#044E3B] px-5 py-2.5 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer"
            >
              <span>Lanjut: {nextProphet.name}</span>
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
        </div>
      </article>
    );
  }

  // --- Explorer / Grid View of All 25 Prophets ---
  return (
    <div className="space-y-8">
      {/* Editorial Hero Banner */}
      <div className="relative overflow-hidden rounded-3xl border border-emerald-900/15 bg-[#022C22] text-white">
        {!heroImgFailed && (
          <img
            src={NABI_HERO_IMAGE}
            alt="Ilustrasi suasana bersejarah kisah para nabi"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="h-56 sm:h-72 w-full object-cover object-center"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#022C22]/95 via-[#044E3B]/72 to-[#022C22]/25"
        />

        <div className="relative sm:absolute sm:inset-0 flex flex-col justify-end p-6 sm:p-8 space-y-3">
          <div className="flex flex-wrap items-center gap-2 text-xs text-amber-200/95">
            <span>25 Kisah Lengkap</span>
            <span aria-hidden="true">·</span>
            <span>Bahasa Indonesia</span>
            <span aria-hidden="true">·</span>
            <span>Ilustrasi &amp; Audio Narasi</span>
          </div>
          <div className="flex items-center gap-3.5">
            <MascotSticker reaction="amazed" size="md" alt="Reaksi takjub membaca kisah 25 Nabi" />
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight [text-wrap:balance] max-w-2xl">
              Kisah Teladan 25 Nabi &amp; Rasul
            </h2>
          </div>
          <p className="text-sm text-emerald-50/90 max-w-2xl leading-relaxed">
            Baca perjalanan hidup, mukjizat, dan hikmah para utusan Allah dari Nabi Adam AS
            hingga Nabi Muhammad SAW—atau dengarkan ceritanya langsung lewat suara.
          </p>

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => openProphet(lastProphet, true)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-emerald-950 hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Headphones className="h-4 w-4" />
              <span>Dengarkan: {lastProphet.name}</span>
            </button>
            <button
              type="button"
              onClick={() => openProphet(PROPHETS_LIST[0], false)}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-200/40 bg-emerald-950/65 px-4 py-2.5 text-xs font-semibold text-amber-100 hover:bg-emerald-950 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Mulai dari Nabi Adam</span>
            </button>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex items-center gap-1 rounded-xl bg-emerald-950/5 p-1 self-start">
          {(
            [
              { id: 'all', label: 'Semua (25)' },
              { id: 'ulul-azmi', label: 'Ulul Azmi (5)' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`min-h-[40px] rounded-lg px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                filter === item.id
                  ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                  : 'text-emerald-900/75 hover:text-emerald-950'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <label className="relative flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-900/45" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Cari nama nabi, kisah, atau negeri..."
            className="w-full min-h-[44px] rounded-xl border border-emerald-900/15 bg-white pl-10 pr-4 py-2 text-sm text-emerald-950 placeholder:text-emerald-900/45 focus:border-emerald-700 focus:outline-none"
          />
        </label>
      </div>

      {/* Prophet Cards Grid */}
      {filteredProphets.length === 0 ? (
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-10 text-center space-y-2">
          <p className="font-display text-xl font-bold text-emerald-950">Kisah tidak ditemukan</p>
          <p className="text-sm text-emerald-900/65">
            Coba kata kunci lain atau pilih filter &ldquo;Semua (25)&rdquo;.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filteredProphets.map((prophet) => (
            <div
              key={prophet.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-emerald-900/10 bg-white transition-transform duration-200 hover:-translate-y-0.5"
            >
              <button
                type="button"
                onClick={() => openProphet(prophet, false)}
                className="text-left cursor-pointer"
              >
                <ProphetArtwork prophet={prophet} compact />
              </button>

              <div className="flex flex-1 flex-col p-5 gap-3">
                <div className="flex items-center justify-between gap-2 text-xs text-emerald-900/65">
                  <span className="font-mono font-semibold tabular-nums">
                    {String(prophet.number).padStart(2, '0')} · {prophet.readMinutes} mnt
                  </span>
                  <span className="font-arabic text-base text-emerald-900" lang="ar">
                    {prophet.arabicName.split(' ')[0]}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => openProphet(prophet, false)}
                  className="text-left space-y-1 cursor-pointer"
                >
                  <h3 className="font-display text-xl font-bold text-emerald-950 group-hover:text-emerald-800 transition-colors">
                    {prophet.name}
                    {prophet.ululAzmi ? ' · Ulul Azmi' : ''}
                  </h3>
                  <p className="text-xs text-emerald-900/75 line-clamp-2 leading-relaxed">
                    {prophet.summary}
                  </p>
                </button>

                <div className="mt-auto flex items-center gap-2 pt-3 border-t border-emerald-900/10">
                  <button
                    type="button"
                    onClick={() => openProphet(prophet, false)}
                    className="flex-1 min-h-[42px] rounded-xl bg-[#044E3B] px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    Baca Kisah
                  </button>
                  <button
                    type="button"
                    onClick={() => openProphet(prophet, true)}
                    aria-label={`Dengarkan kisah ${prophet.name}`}
                    className="inline-flex min-h-[42px] items-center gap-1.5 rounded-xl border border-emerald-900/15 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-900 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <Headphones className="h-3.5 w-3.5" />
                    <span>Putar Kisah</span>
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
