import React, { useEffect, useRef, useState } from 'react';
import { useAppConfig } from '../contexts/AppConfigContext';
import { toQuranicSukun } from '../lib/arabicFormat';

interface SplashLoaderProps {
  onComplete: () => void;
  durationSeconds?: number;
}

export const SplashLoader: React.FC<SplashLoaderProps> = ({
  onComplete,
  durationSeconds = 2.5,
}) => {
  const { config } = useAppConfig();
  const [elapsedMs, setElapsedMs] = useState(0);
  const totalMs = durationSeconds * 1000;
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
  const remainingSec = Math.max(0, Math.ceil((totalMs - elapsedMs) / 1000));

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#022C22] via-[#044E3B] to-[#021E17] px-6 text-white"
      role="status"
      aria-label={`Memuat aplikasi ${config.appName}`}
    >
      {/* Subtle geometric lattice overlay */}
      <div
        className="pointer-events-none absolute inset-0 opacity-10"
        style={{
          backgroundImage:
            'radial-gradient(circle at 50% 45%, rgba(212, 175, 55, 0.35), transparent 60%)',
        }}
      />

      <div className="relative flex flex-col items-center text-center max-w-md w-full">
        {/* Emerald & Gold Octagram Emblem */}
        <div className="relative flex h-36 w-36 items-center justify-center">
          <svg
            viewBox="0 0 180 180"
            className="absolute inset-0 h-full w-full animate-spin-slow"
            aria-hidden="true"
          >
            <polygon
              points="90,8 114,32 148,32 148,66 172,90 148,114 148,148 114,148 90,172 66,148 32,148 32,114 8,90 32,66 32,32 66,32"
              fill="none"
              stroke="#D4AF37"
              strokeWidth="1.5"
              strokeOpacity="0.65"
            />
            <circle
              cx="90"
              cy="90"
              r="64"
              fill="none"
              stroke="#F3D98B"
              strokeWidth="1"
              strokeDasharray="4 6"
              strokeOpacity="0.45"
            />
          </svg>

          <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-amber-400/50 bg-[#033A2C] shadow-2xl">
            <svg viewBox="0 0 64 64" className="h-12 w-12" aria-hidden="true">
              <path
                d="M36 12a20 20 0 1 0 16 32 15.5 15.5 0 1 1-16-32z"
                fill="#E5C158"
              />
              <polygon
                points="44,18 46,23 51,23 47,26 48.5,31 44,28 39.5,31 41,26 37,23 42,23"
                fill="#F7E3A1"
              />
            </svg>
          </div>
        </div>

        {/* Brand Wordmark */}
        <p className="mt-7 font-arabic text-2xl text-amber-300/90 leading-[2.4]" lang="ar">
          {toQuranicSukun('بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ')}
        </p>
        <h1 className="mt-3 font-display text-4xl sm:text-5xl font-bold tracking-[0.14em] text-amber-100 uppercase">
          {config.appName}
        </h1>
        <p className="mt-2.5 text-sm text-emerald-100/80 max-w-xs leading-relaxed">
          {config.appTagline}
        </p>

        {/* Progress bar */}
        <div className="mt-8 w-full max-w-xs">
          <div className="flex items-center justify-between text-xs text-amber-200/85 mb-2">
            <span>Menyiapkan ruang ibadah</span>
            <span className="font-mono tabular-nums">{remainingSec} detik</span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-emerald-950/80 border border-amber-400/25">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500 transition-[width] duration-75 ease-linear"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>

        {elapsedMs >= 500 && (
          <button
            type="button"
            onClick={onComplete}
            className="mt-6 text-xs font-medium text-amber-200/85 hover:text-amber-100 underline underline-offset-4 transition-colors cursor-pointer"
          >
            Masuk Sekarang
          </button>
        )}
      </div>
    </div>
  );
};
