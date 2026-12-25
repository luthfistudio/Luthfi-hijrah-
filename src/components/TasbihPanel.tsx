import React, { useEffect, useState } from 'react';
import { RotateCcw, Sparkles, Volume2, VolumeX, Vibrate } from 'lucide-react';
import { TASBIH_DZIKIR_LIST, type TasbihDzikir } from '../data/tasbihData';
import { playTasbihTick, speakArabicLesson } from '../lib/audioEngine';
import { toQuranicSukun } from '../lib/arabicFormat';
import { MascotSticker } from './MascotSticker';

const TASBIH_STATE_KEY = 'luthfi_hijrah_tasbih_state';

interface StoredTasbihState {
  selectedId: string;
  count: number;
  target: number;
  totalLifetime: number;
  soundOn: boolean;
  vibrateOn: boolean;
  autoChainFatimah: boolean;
}

const DEFAULT_STATE: StoredTasbihState = {
  selectedId: 'subhanallah',
  count: 0,
  target: 33,
  totalLifetime: 0,
  soundOn: true,
  vibrateOn: true,
  autoChainFatimah: true,
};

const FATIMAH_CHAIN = ['subhanallah', 'alhamdulillah', 'allahuakbar', 'tahlil-penutup'] as const;

export const TasbihPanel: React.FC = () => {
  const [state, setState] = useState<StoredTasbihState>(() => {
    try {
      const saved = localStorage.getItem(TASBIH_STATE_KEY);
      if (saved) return { ...DEFAULT_STATE, ...(JSON.parse(saved) as Partial<StoredTasbihState>) };
    } catch {
      // ignore
    }
    return DEFAULT_STATE;
  });

  const [justCompleted, setJustCompleted] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(TASBIH_STATE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const activeDzikir: TasbihDzikir =
    TASBIH_DZIKIR_LIST.find((d) => d.id === state.selectedId) || TASBIH_DZIKIR_LIST[0];

  const handleSelectDzikir = (dzikir: TasbihDzikir) => {
    setJustCompleted(false);
    setState((prev) => ({
      ...prev,
      selectedId: dzikir.id,
      count: 0,
      target:
        dzikir.id === 'tahlil-penutup' && prev.autoChainFatimah
          ? 1
          : dzikir.defaultTarget,
    }));
  };

  const handleTapTasbih = () => {
    const nextCount = state.count + 1;
    const hitTarget = state.target > 0 && nextCount >= state.target;

    if (state.soundOn) {
      playTasbihTick(hitTarget);
    }
    if (state.vibrateOn && typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      try {
        navigator.vibrate(hitTarget ? [35, 45, 55] : 18);
      } catch {
        // ignore
      }
    }

    if (hitTarget && state.autoChainFatimah) {
      const chainIdx = FATIMAH_CHAIN.indexOf(
        state.selectedId as (typeof FATIMAH_CHAIN)[number],
      );
      if (chainIdx !== -1 && chainIdx < FATIMAH_CHAIN.length - 1) {
        const nextId = FATIMAH_CHAIN[chainIdx + 1];
        const nextTarget = nextId === 'tahlil-penutup' ? 1 : 33;
        setJustCompleted(true);
        setState((prev) => ({
          ...prev,
          selectedId: nextId,
          count: 0,
          target: nextTarget,
          totalLifetime: prev.totalLifetime + 1,
        }));
        return;
      }
    }

    setJustCompleted(hitTarget);
    setState((prev) => ({
      ...prev,
      count: state.target > 0 && prev.count >= state.target ? 1 : nextCount,
      totalLifetime: prev.totalLifetime + 1,
    }));
  };

  const handleReset = () => {
    setJustCompleted(false);
    setState((prev) => ({ ...prev, count: 0 }));
  };

  const progressRatio =
    state.target > 0 ? Math.min(1, state.count / state.target) : (state.count % 33) / 33;
  const radius = 92;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - progressRatio);

  return (
    <div className="space-y-8">
      {/* Header Banner */}
      <div className="rounded-3xl border border-emerald-900/15 bg-gradient-to-br from-[#022C22] via-[#044E3B] to-[#033A2C] p-6 sm:p-8 text-white">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs font-medium text-amber-300">
              Dzikir Harian · Ba&apos;da Sholat · Rangkaian Tasbih 33-33-33+1
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold leading-tight [text-wrap:balance]">
              Tasbih Digital &amp; Bacaan Dzikir
            </h2>
            <p className="text-sm text-emerald-100/85 leading-relaxed">
              Ketuk lingkaran tasbih sambil membaca kalimat thayyibah di bawah ini. Tersedia panduan
              teks Arab, latin, arti Indonesia, dan pemutar suara pelafalan.
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <MascotSticker reaction="tasbih" size="lg" alt="Reaksi berdzikir dengan tasbih" />
            <div className="rounded-2xl border border-amber-400/30 bg-[#02241B]/80 px-5 py-3.5 text-left md:text-right shrink-0">
              <p className="text-[11px] text-amber-200/80">Total Dzikir Tercatat</p>
              <p className="font-mono text-2xl font-bold tabular-nums text-amber-300">
                {state.totalLifetime.toLocaleString('id-ID')}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Main Split: Active Reading + Tactile Counter */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-stretch">
        {/* Left: Active Bacaan Sambil Tasbih */}
        <div className="lg:col-span-7 flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-6 sm:p-8 space-y-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900/65">
              <span>{activeDzikir.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">
                {state.target > 0 ? `Target ${state.target}×` : 'Target Bebas'}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-display text-2xl sm:text-3xl font-bold text-emerald-950">
                {activeDzikir.title}
              </h3>
              <button
                type="button"
                onClick={() => speakArabicLesson(activeDzikir.arabic, activeDzikir.latin)}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-emerald-900/15 bg-emerald-50 px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-900 hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Volume2 className="h-4 w-4" />
                <span>Dengarkan Bacaan</span>
              </button>
            </div>

            {/* Arabic + Latin + Meaning */}
            <div className="rounded-2xl border border-amber-500/25 bg-[#FBF9F2] p-5 sm:p-6 space-y-4">
              <p
                className="font-arabic text-3xl sm:text-4xl text-emerald-950 text-right leading-[2.8] py-1"
                lang="ar"
              >
                {toQuranicSukun(activeDzikir.arabic)}
              </p>
              <div className="border-t border-amber-500/20 pt-3 space-y-1.5">
                <p className="text-sm sm:text-base font-semibold text-emerald-900">
                  {activeDzikir.latin}
                </p>
                <p className="text-sm text-emerald-950/80 leading-relaxed">
                  &ldquo;{activeDzikir.meaning}&rdquo;
                </p>
              </div>
            </div>

            <p className="text-xs text-emerald-900/75 leading-relaxed">
              <span className="font-semibold text-emerald-950">Keutamaan: </span>
              {activeDzikir.virtue}
            </p>
          </div>

          {/* Target & Preferences Controls */}
          <div className="border-t border-emerald-900/10 pt-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="text-xs font-semibold text-emerald-950">Target Hitungan:</span>
              <div className="inline-flex flex-wrap items-center gap-1.5 rounded-xl bg-emerald-950/5 p-1">
                {[
                  { label: '33×', value: 33 },
                  { label: '99×', value: 99 },
                  { label: '100×', value: 100 },
                  { label: 'Bebas', value: 0 },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() =>
                      setState((prev) => ({
                        ...prev,
                        target: opt.value,
                        autoChainFatimah: opt.value === 33 ? prev.autoChainFatimah : false,
                      }))
                    }
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      state.target === opt.value
                        ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                        : 'text-emerald-900/75 hover:text-emerald-950'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  setState((prev) => ({ ...prev, soundOn: !prev.soundOn }))
                }
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  state.soundOn
                    ? 'border-emerald-900/20 bg-emerald-50 text-emerald-950'
                    : 'border-emerald-900/10 bg-white text-emerald-900/60'
                }`}
              >
                {state.soundOn ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                <span>{state.soundOn ? 'Suara Ketuk Aktif' : 'Suara Mati'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setState((prev) => ({ ...prev, vibrateOn: !prev.vibrateOn }))
                }
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  state.vibrateOn
                    ? 'border-emerald-900/20 bg-emerald-50 text-emerald-950'
                    : 'border-emerald-900/10 bg-white text-emerald-900/60'
                }`}
              >
                <Vibrate className="h-4 w-4" />
                <span>{state.vibrateOn ? 'Getar Aktif' : 'Getar Mati'}</span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setState((prev) => ({
                    ...prev,
                    autoChainFatimah: !prev.autoChainFatimah,
                    target: !prev.autoChainFatimah ? 33 : prev.target,
                  }))
                }
                className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  state.autoChainFatimah
                    ? 'border-amber-500/60 bg-amber-50 text-emerald-950'
                    : 'border-emerald-900/10 bg-white text-emerald-900/60'
                }`}
              >
                <Sparkles className="h-4 w-4 text-amber-600" />
                <span>
                  {state.autoChainFatimah ? 'Lanjut Otomatis 33×' : 'Mode Manual'}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Right: Ergonomic Thumb-Friendly Tasbih Bead Counter */}
        <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-emerald-900/15 bg-[#033A2C] p-6 sm:p-8 text-white">
          <div className="flex items-center gap-2.5">
            <MascotSticker
              reaction={justCompleted ? 'happy' : 'tasbih'}
              size="sm"
              alt={justCompleted ? 'Alhamdulillah target tercapai' : 'Sedang berdzikir'}
            />
            <p className="text-xs font-medium text-amber-200/85">
              {justCompleted ? 'Alhamdulillah, target hitungan tercapai!' : 'Ketuk Tombol Tasbih'}
            </p>
          </div>

          {/* Bagan Bacaan Arab & Latin Dzikir Terpilih */}
          <div className="mt-4 w-full rounded-2xl border border-amber-400/30 bg-[#02241B]/80 px-4 py-3.5 text-center space-y-2">
            <div className="flex items-center justify-between gap-2 text-[11px] text-amber-200/85">
              <span className="font-semibold truncate">{activeDzikir.title}</span>
              <button
                type="button"
                onClick={() => speakArabicLesson(activeDzikir.arabic, activeDzikir.latin)}
                className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-amber-300/30 bg-emerald-950/70 text-amber-200 hover:bg-emerald-800 transition-colors shrink-0 cursor-pointer"
                aria-label={`Dengarkan bacaan ${activeDzikir.title}`}
              >
                <Volume2 className="h-3.5 w-3.5" />
              </button>
            </div>
            <p
              dir="rtl"
              lang="ar"
              className="font-arabic text-2xl sm:text-3xl text-amber-100 leading-[2.2] py-0.5"
            >
              {toQuranicSukun(activeDzikir.arabic)}
            </p>
            <p className="text-xs sm:text-sm font-medium text-emerald-100/90 leading-snug">
              {activeDzikir.latin}
            </p>
          </div>

          <div className="relative my-5 flex h-56 w-56 items-center justify-center">
            <svg viewBox="0 0 220 220" className="h-full w-full -rotate-90" aria-hidden="true">
              <circle
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="10"
              />
              <circle
                cx="110"
                cy="110"
                r={radius}
                fill="none"
                stroke="#E5C158"
                strokeWidth="10"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={dashOffset}
                className="transition-[stroke-dashoffset] duration-150 ease-out"
              />
            </svg>

            <button
              type="button"
              onClick={handleTapTasbih}
              aria-label="Tambah hitungan tasbih"
              className="absolute flex h-40 w-40 flex-col items-center justify-center rounded-full border-2 border-amber-400/60 bg-gradient-to-b from-[#065F46] to-[#022C22] shadow-xl active:scale-[0.96] transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <span className="font-mono text-5xl font-bold tabular-nums text-amber-200">
                {state.count}
              </span>
              <span className="mt-1 font-mono text-xs tabular-nums text-emerald-100/75">
                {state.target > 0 ? `/ ${state.target}` : 'Hitungan'}
              </span>
            </button>
          </div>

          <div className="flex w-full max-w-xs items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl border border-amber-300/30 bg-emerald-950/60 px-4 py-2.5 text-xs font-semibold text-amber-100 hover:bg-emerald-900 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Ulangi Nol</span>
            </button>
            <button
              type="button"
              onClick={handleTapTasbih}
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-semibold text-emerald-950 hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>Hitung +1</span>
            </button>
          </div>
        </div>
      </div>

      {/* Dzikir Picker List */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-6 space-y-4">
        <div>
          <h3 className="font-display text-2xl font-bold text-emerald-950">
            Pilih Bacaan Tasbih &amp; Dzikir
          </h3>
          <p className="text-xs text-emerald-900/70 mt-1">
            Klik salah satu bacaan di bawah untuk memindahkan teks panduan dan target tasbih.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {TASBIH_DZIKIR_LIST.map((item) => {
            const active = item.id === activeDzikir.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectDzikir(item)}
                className={`flex flex-col justify-between gap-2 rounded-2xl border p-4 text-left transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-500 bg-amber-50/70'
                    : 'border-emerald-900/10 bg-white hover:bg-emerald-50/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-emerald-950">{item.title}</span>
                  <span className="font-mono text-xs tabular-nums text-emerald-900/65 shrink-0">
                    {item.defaultTarget}×
                  </span>
                </div>
                <p className="font-arabic text-xl text-emerald-950 text-right leading-[2.7] py-1" lang="ar">
                  {toQuranicSukun(item.arabic)}
                </p>
                <p className="text-xs text-emerald-900/75 line-clamp-2">{item.latin}</p>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
