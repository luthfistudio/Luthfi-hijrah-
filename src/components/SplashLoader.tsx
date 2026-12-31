import React, { useEffect, useRef, useState } from 'react';
import { useAppConfig } from '../contexts/AppConfigContext';
import { toQuranicSukun } from '../lib/arabicFormat';
import { AppBrandLogo } from './AppBrandLogo';
import { CreatorCopyright } from './CreatorCopyright';

interface SplashLoaderProps {
  onComplete: () => void;
  durationSeconds?: number;
}

const LOADING_STAGES = [
  'Menyiapkan jadwal sholat & arah kiblat...',
  "Memuat Al-Qur'an, terjemahan & murottal...",
  'Menyelaraskan Iqro, Pegon & kisah 25 Nabi...',
  'Mengaktifkan pengingat ibadah & adzan otomatis...',
] as const;

export const SplashLoader: React.FC<SplashLoaderProps> = ({
  onComplete,
  durationSeconds = 10,
}) => {
  const { config } = useAppConfig();
  const [elapsedMs, setElapsedMs] = useState(0);
  const totalMs = Math.max(1000, durationSeconds * 1000);
  const onCompleteRef = useRef(onComplete);
  const completedRef = useRef(false);

  useEffect(() => {
    onCompleteRef.current = onComplete;
  }, [onComplete]);

  useEffect(() => {
    completedRef.current = false;
    const start = performance.now();
    const interval = window.setInterval(() => {
      const diff = performance.now() - start;
      if (diff >= totalMs) {
        setElapsedMs(totalMs);
        window.clearInterval(interval);
        if (!completedRef.current) {
          completedRef.current = true;
          onCompleteRef.current();
        }
      } else {
        setElapsedMs(diff);
      }
    }, 50);

    return () => window.clearInterval(interval);
  }, [totalMs]);

  const progress = Math.min(100, (elapsedMs / totalMs) * 100);
  const progressRounded = Math.round(progress);
  const remainingSec = Math.max(0, Math.ceil((totalMs - elapsedMs) / 1000));
  const stageIndex = Math.min(
    LOADING_STAGES.length - 1,
    Math.floor((progress / 100) * LOADING_STAGES.length),
  );
  const activeStage = LOADING_STAGES[stageIndex];

  // Progress ring geometry (r = 82)
  const ringRadius = 82;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringDashOffset = ringCircumference * (1 - progress / 100);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-between overflow-hidden bg-gradient-to-br from-[#022C22] via-[#044E3B] to-[#021E17] px-6 pt-[calc(2rem+env(safe-area-inset-top))] pb-[calc(1.75rem+env(safe-area-inset-bottom))] text-white"
      role="status"
      aria-label={`Memuat aplikasi ${config.appName}`}
    >
      {/* Subtle geometric & radial golden glow overlay */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 42%, rgba(212, 175, 55, 0.22), transparent 56%)',
        }}
      />
      <div
        className="pointer-events-none absolute inset-x-0 bottom-0 h-44"
        style={{
          backgroundImage:
            'linear-gradient(to top, rgba(2, 24, 18, 0.72), transparent)',
        }}
      />

      {/* Top micro header */}
      <div className="relative z-10 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.28em] text-amber-200/70">
        <span className="h-1 w-1 rounded-full bg-amber-400" />
        <span>Sahabat Ibadah Digital</span>
        <span className="h-1 w-1 rounded-full bg-amber-400" />
      </div>

      {/* Center Emblem, Wordmark & 10s Progress */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full my-auto py-6">
        {/* Emerald & Gold Octagram Emblem + Circular Progress Ring */}
        <div className="relative flex h-44 w-44 items-center justify-center">
          {/* Outer gentle pulse glow */}
          <div className="absolute inset-2 rounded-full border border-amber-300/20 animate-pulse" />

          {/* Rotating octagram ornament */}
          <svg
            viewBox="0 0 180 180"
            className="absolute inset-0 h-full w-full animate-spin-slow"
            aria-hidden="true"
          >
            <polygon
              points="90,10 113,33 147,33 147,67 170,90 147,113 147,147 113,147 90,170 67,147 33,147 33,113 10,90 33,67 33,33 67,33"
              fill="none"
              stroke="#D4AF37"
              strokeWidth="1.25"
              strokeOpacity="0.48"
            />
            <circle
              cx="90"
              cy="90"
              r="65"
              fill="none"
              stroke="#F3D98B"
              strokeWidth="1"
              strokeDasharray="4 6"
              strokeOpacity="0.4"
            />
          </svg>

          {/* Smooth 10-second radial progress ring */}
          <svg
            viewBox="0 0 180 180"
            className="absolute inset-0 h-full w-full -rotate-90"
            aria-hidden="true"
          >
            <circle
              cx="90"
              cy="90"
              r={ringRadius}
              fill="none"
              stroke="rgba(251, 191, 36, 0.14)"
              strokeWidth="2.5"
            />
            <circle
              cx="90"
              cy="90"
              r={ringRadius}
              fill="none"
              stroke="#F5C754"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray={ringCircumference}
              strokeDashoffset={ringDashOffset}
              style={{ transition: 'stroke-dashoffset 75ms linear' }}
            />
          </svg>

          <AppBrandLogo
            logoUrl={config.appLogoUrl}
            appName={config.appName}
            size="xl"
            shape="circle"
            className="shadow-2xl ring-2 ring-amber-300/35"
          />
        </div>

        {/* Brand Wordmark */}
        <p className="mt-6 font-arabic text-2xl sm:text-[26px] text-amber-300/95 leading-[2.3]" lang="ar">
          {toQuranicSukun('بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ')}
        </p>
        <h1 className="mt-2 font-display text-4xl sm:text-5xl font-bold tracking-[0.14em] text-amber-100 uppercase">
          {config.appName}
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-emerald-100/80 max-w-xs leading-relaxed">
          {config.appTagline}
        </p>

        {/* Progress Bar & Multi-stage Status */}
        <div className="mt-7 w-full max-w-xs">
          <div className="flex items-center justify-between gap-2 text-[11px] sm:text-xs text-amber-100/90 mb-2">
            <span className="truncate text-left">{activeStage}</span>
            <span className="font-mono tabular-nums font-semibold text-amber-300 shrink-0">
              {progressRounded}% · {remainingSec}d
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-emerald-950/85 border border-amber-400/30 p-[1px]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-300 to-amber-400 transition-[width] duration-75 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>
          <div className="mt-2 flex items-center justify-center gap-1.5">
            {LOADING_STAGES.map((_, idx) => (
              <span
                key={idx}
                className={`h-1 rounded-full transition-all duration-300 ${
                  idx === stageIndex
                    ? 'w-5 bg-amber-300'
                    : idx < stageIndex
                    ? 'w-2.5 bg-amber-500/75'
                    : 'w-1.5 bg-emerald-200/25'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Subtle Skip button after 3s */}
        <div className="mt-5 h-7 flex items-center justify-center">
          {elapsedMs >= 3000 && (
            <button
              type="button"
              onClick={() => {
                if (!completedRef.current) {
                  completedRef.current = true;
                  onCompleteRef.current();
                }
              }}
              className="text-xs font-medium text-amber-200/80 hover:text-amber-100 underline underline-offset-4 transition-colors cursor-pointer"
            >
              Lewati &amp; Masuk
            </button>
          )}
        </div>
      </div>

      {/* Bottom Creator Copyright Signature */}
      <CreatorCopyright variant="splash" className="relative z-10 w-full max-w-md pt-2" />
    </div>
  );
};
