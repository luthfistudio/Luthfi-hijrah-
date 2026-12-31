import React from 'react';
import { useAppConfig } from '../contexts/AppConfigContext';

interface CreatorCopyrightProps {
  variant?: 'splash' | 'footer' | 'compact';
  className?: string;
}

export const CreatorCopyright: React.FC<CreatorCopyrightProps> = ({
  variant = 'footer',
  className = '',
}) => {
  const { config } = useAppConfig();
  const year = new Date().getFullYear();

  if (variant === 'splash') {
    return (
      <div
        className={`flex flex-col items-center text-center select-none ${className}`}
      >
        <div className="mb-2.5 flex items-center gap-3 w-48 max-w-full opacity-75">
          <span className="h-px flex-1 bg-gradient-to-r from-transparent to-amber-400/70" />
          <span className="h-1.5 w-1.5 rotate-45 bg-amber-300" />
          <span className="h-px flex-1 bg-gradient-to-l from-transparent to-amber-400/70" />
        </div>
        <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-amber-300/80">
          All Rights Reserved · Hak Cipta Resmi
        </p>
        <p className="mt-1 text-xs sm:text-[13px] font-semibold tracking-wide text-amber-100">
          © {year} <span className="font-bold text-amber-200">Ahmad Luthfi</span>{' '}
          <span className="font-mono text-[11px] font-semibold tracking-[0.14em] text-amber-300">
            ( TOUW ENGS )
          </span>
        </p>
        <p className="mt-0.5 text-[10px] tracking-[0.1em] text-emerald-100/60">
          Crafted with devotion for {config.appName}
        </p>
      </div>
    );
  }

  if (variant === 'compact') {
    return (
      <div
        className={`flex flex-col items-center text-center pt-2 border-t border-emerald-900/10 ${className}`}
      >
        <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-emerald-900/50">
          All Rights Reserved · © {year} {config.appName}
        </p>
        <p className="mt-0.5 text-[11px] font-medium text-emerald-900/75">
          Crafted by{' '}
          <span className="font-bold text-emerald-950">Ahmad Luthfi</span>{' '}
          <span className="font-mono text-[10px] font-semibold tracking-wider text-amber-700">
            ( TOUW ENGS )
          </span>
        </p>
      </div>
    );
  }

  return (
    <div className={`space-y-1 ${className}`}>
      <p className="flex flex-wrap items-center justify-center sm:justify-start gap-x-1.5 gap-y-0.5 text-xs font-medium text-emerald-900/75">
        <span>© {year}</span>
        <span className="font-semibold text-emerald-950">{config.appName}</span>
        <span className="text-emerald-900/35">·</span>
        <span className="uppercase tracking-[0.12em] text-[10px] font-semibold text-emerald-900/55">
          All Rights Reserved
        </span>
      </p>
      <p className="flex flex-wrap items-center justify-center sm:justify-start gap-x-1.5 gap-y-0.5 text-[11px] text-emerald-900/65">
        <span>Crafted &amp; Hak Cipta oleh</span>
        <span className="font-bold text-emerald-950">Ahmad Luthfi</span>
        <span className="font-mono text-[10.5px] font-semibold tracking-[0.08em] text-amber-700">
          ( TOUW ENGS )
        </span>
      </p>
    </div>
  );
};
