import React, { useState } from 'react';
import type { ProphetArtTheme, ProphetStory } from '../data/prophetsData';

interface ProphetArtworkProps {
  prophet: ProphetStory;
  className?: string;
  compact?: boolean;
}

const THEME_PALETTES: Record<
  ProphetArtTheme,
  { skyTop: string; skyBot: string; accent: string; hill1: string; hill2: string; label: string }
> = {
  garden: { skyTop: '#064E3B', skyBot: '#6EE7B7', accent: '#FCD34D', hill1: '#047857', hill2: '#022C22', label: 'Taman Permulaan' },
  scroll: { skyTop: '#1E3A5F', skyBot: '#93C5FD', accent: '#FDE68A', hill1: '#1E40AF', hill2: '#0F172A', label: 'Pena & Hikmah' },
  ark: { skyTop: '#0F172A', skyBot: '#0F766E', accent: '#FBBF24', hill1: '#115E59', hill2: '#042F2E', label: 'Bahtera Penyelamat' },
  'wind-dunes': { skyTop: '#78350F', skyBot: '#FCD34D', accent: '#FEF3C7', hill1: '#B45309', hill2: '#451A03', label: 'Bukit Pasir Al-Ahqaf' },
  'canyon-camel': { skyTop: '#7C2D12', skyBot: '#FDBA74', accent: '#FEF08A', hill1: '#9A3412', hill2: '#431407', label: 'Lembah Batu Al-Hijr' },
  kaaba: { skyTop: '#451A03', skyBot: '#F59E0B', accent: '#FEF3C7', hill1: '#92400E', hill2: '#1C1917', label: 'Baitullah Makkah' },
  'dawn-ridge': { skyTop: '#1E293B', skyBot: '#FB923C', accent: '#FDE68A', hill1: '#475569', hill2: '#0F172A', label: 'Fajar Kemenangan' },
  'zamzam-oasis': { skyTop: '#0C4A6E', skyBot: '#7DD3FC', accent: '#FDE68A', hill1: '#0369A1', hill2: '#082F49', label: 'Mata Air Zamzam' },
  'olive-valley': { skyTop: '#14532D', skyBot: '#BEF264', accent: '#FEF08A', hill1: '#166534', hill2: '#052E16', label: 'Lembah Zaitun' },
  'stars-tent': { skyTop: '#0F172A', skyBot: '#312E81', accent: '#FDE68A', hill1: '#1E3A5F', hill2: '#020617', label: 'Bintang & Kesabaran' },
  'well-moon': { skyTop: '#0B192C', skyBot: '#1E4E79', accent: '#FEF3C7', hill1: '#13314A', hill2: '#07131E', label: 'Bulan & Takwil' },
  'healing-rain': { skyTop: '#064E3B', skyBot: '#38BDF8', accent: '#E0F2FE', hill1: '#047857', hill2: '#022C22', label: 'Mata Air Kesembuhan' },
  'scale-market': { skyTop: '#3B2F2F', skyBot: '#D97706', accent: '#FEF08A', hill1: '#78350F', hill2: '#1C1917', label: 'Timbangan Keadilan' },
  'parted-sea': { skyTop: '#044E3B', skyBot: '#2DD4BF', accent: '#FDE68A', hill1: '#0F766E', hill2: '#022C22', label: 'Laut yang Terbelah' },
  'staff-light': { skyTop: '#1B4332', skyBot: '#D8F3DC', accent: '#F59E0B', hill1: '#2D6A4F', hill2: '#081C15', label: 'Cahaya Bukit Sinai' },
  'fortress-dawn': { skyTop: '#334155', skyBot: '#E2E8F0', accent: '#F59E0B', hill1: '#475569', hill2: '#0F172A', label: 'Benteng Amanah' },
  'armor-hills': { skyTop: '#1E3A5F', skyBot: '#94A3B8', accent: '#FBBF24', hill1: '#334155', hill2: '#0F172A', label: 'Bukit Kitab Zabur' },
  'palace-arch': { skyTop: '#064E3B', skyBot: '#D4AF37', accent: '#FEF3C7', hill1: '#065F46', hill2: '#022C22', label: 'Istana Hikmah' },
  'mountain-mist': { skyTop: '#1E293B', skyBot: '#6EE7B7', accent: '#FDE68A', hill1: '#334155', hill2: '#022C22', label: 'Puncak Keteguhan' },
  'river-reeds': { skyTop: '#065F46', skyBot: '#A7F3D0', accent: '#FDE68A', hill1: '#047857', hill2: '#022C22', label: 'Lembah Damai' },
  'ocean-whale': { skyTop: '#082F49', skyBot: '#0E7490', accent: '#BAE6FD', hill1: '#0C4A6E', hill2: '#020617', label: 'Kedalaman Samudra' },
  'mihrab-lamp': { skyTop: '#022C22', skyBot: '#065F46', accent: '#FBBF24', hill1: '#044E3B', hill2: '#011C15', label: 'Lentera Mihrab' },
  'stream-dawn': { skyTop: '#0F766E', skyBot: '#FDE68A', accent: '#FFFFFF', hill1: '#115E59', hill2: '#042F2E', label: 'Sungai Kesucian' },
  'white-arch': { skyTop: '#1E3A8A', skyBot: '#BFDBFE', accent: '#FEF3C7', hill1: '#065F46', hill2: '#022C22', label: 'Gerbang Rahmat' },
  'madinah-dawn': { skyTop: '#064E3B', skyBot: '#FDE68A', accent: '#FEF9C3', hill1: '#047857', hill2: '#022C22', label: 'Cahaya Madinah' },
};

function SymbolicSceneSvg({ theme, number }: { theme: ProphetArtTheme; number: number }) {
  const pal = THEME_PALETTES[theme];
  const gradId = `sky-${theme}-${number}`;
  const glowId = `glow-${theme}-${number}`;

  return (
    <svg
      viewBox="0 0 480 300"
      className="h-full w-full block"
      role="img"
      aria-label={`Ilustrasi simbolis ${pal.label}`}
      preserveAspectRatio="xMidYMid slice"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={pal.skyTop} />
          <stop offset="100%" stopColor={pal.skyBot} />
        </linearGradient>
        <radialGradient id={glowId} cx="50%" cy="42%" r="48%">
          <stop offset="0%" stopColor={pal.accent} stopOpacity="0.65" />
          <stop offset="100%" stopColor={pal.accent} stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect width="480" height="300" fill={`url(#${gradId})`} />
      <circle cx="240" cy="126" r="145" fill={`url(#${glowId})`} />

      {/* Subtle Islamic pointed arch framing */}
      <path
        d="M16 300 L16 142 Q16 56 240 20 Q464 56 464 142 L464 300"
        fill="none"
        stroke={pal.accent}
        strokeOpacity="0.28"
        strokeWidth="2"
      />
      <path
        d="M30 300 L30 148 Q30 70 240 36 Q450 70 450 148 L450 300"
        fill="none"
        stroke={pal.accent}
        strokeOpacity="0.16"
        strokeWidth="1"
      />

      {/* Quiet stars */}
      <g fill={pal.accent} opacity="0.65">
        <circle cx="96" cy="72" r="2" />
        <circle cx="148" cy="54" r="1.5" />
        <circle cx="332" cy="58" r="2" />
        <circle cx="384" cy="84" r="1.6" />
        <circle cx="290" cy="48" r="1.2" />
      </g>

      {/* Distant hills */}
      <path
        d="M0 218 Q95 170 200 206 T410 184 L480 208 L480 300 L0 300 Z"
        fill={pal.hill1}
        opacity="0.88"
      />
      <path
        d="M0 248 Q120 205 245 238 T480 220 L480 300 L0 300 Z"
        fill={pal.hill2}
      />

      {/* Theme-specific central symbolic illustration (no faces/figures) */}
      {theme === 'scroll' && (
        <g transform="translate(240 148)">
          <rect x="-56" y="-42" width="112" height="84" rx="10" fill="#FEF3C7" opacity="0.92" />
          <line x1="-38" y1="-22" x2="38" y2="-22" stroke="#92400E" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
          <line x1="-38" y1="-6" x2="26" y2="-6" stroke="#92400E" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
          <line x1="-38" y1="10" x2="34" y2="10" stroke="#92400E" strokeWidth="3" strokeLinecap="round" opacity="0.55" />
          <line x1="-38" y1="26" x2="14" y2="26" stroke="#92400E" strokeWidth="3" strokeLinecap="round" opacity="0.45" />
          <path d="M46 -46 L72 -20 L38 22 L28 24 L30 14 Z" fill={pal.accent} />
        </g>
      )}

      {theme === 'wind-dunes' && (
        <g>
          <path d="M60 112 Q160 88 265 110 T430 100" fill="none" stroke={pal.accent} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
          <path d="M45 142 Q155 122 250 146 T415 136" fill="none" stroke={pal.accent} strokeWidth="2.2" strokeLinecap="round" opacity="0.55" />
          <path d="M90 172 Q195 152 310 174" fill="none" stroke={pal.accent} strokeWidth="1.8" strokeLinecap="round" opacity="0.45" />
          <circle cx="330" cy="112" r="24" fill={pal.accent} opacity="0.88" />
        </g>
      )}

      {theme === 'canyon-camel' && (
        <g>
          <path d="M120 245 L145 110 L215 126 L205 245 Z" fill="#431407" opacity="0.9" />
          <path d="M275 245 L268 118 L345 96 L365 245 Z" fill="#431407" opacity="0.92" />
          <rect x="166" y="168" width="22" height="32" rx="11" fill="#FEF08A" opacity="0.75" />
          <rect x="302" y="156" width="22" height="34" rx="11" fill="#FEF08A" opacity="0.75" />
          <circle cx="240" cy="108" r="26" fill={pal.accent} opacity="0.9" />
        </g>
      )}

      {theme === 'ocean-whale' && (
        <g transform="translate(240 162)">
          <circle cx="0" cy="-64" r="22" fill={pal.accent} opacity="0.22" />
          <path d="M-86 12 Q-46 -46 34 -34 Q82 -26 92 4 Q62 24 0 26 Q-46 28 -86 12 Z" fill="#0F172A" opacity="0.88" />
          <path d="M-82 10 L-118 -14 Q-108 10 -120 30 Z" fill="#0F172A" opacity="0.88" />
          <path d="M-190 36 Q-120 18 -50 36 T90 36 T230 36" fill="none" stroke="#BAE6FD" strokeWidth="3" opacity="0.55" />
          <path d="M-170 54 Q-100 38 -30 54 T110 54 T230 54" fill="none" stroke="#38BDF8" strokeWidth="2.5" opacity="0.4" />
        </g>
      )}

      {theme === 'well-moon' && (
        <g transform="translate(240 156)">
          <path d="M0 -88 A30 30 0 1 0 32 -42 A24 24 0 1 1 0 -88 Z" fill={pal.accent} />
          <rect x="-54" y="14" width="108" height="44" rx="6" fill="#1E293B" stroke={pal.accent} strokeOpacity="0.45" strokeWidth="2" />
          <ellipse cx="0" cy="14" rx="54" ry="12" fill="#0EA5E9" opacity="0.5" />
          <line x1="-58" y1="14" x2="-58" y2="-36" stroke="#D4AF37" strokeWidth="4" />
          <line x1="58" y1="14" x2="58" y2="-36" stroke="#D4AF37" strokeWidth="4" />
          <line x1="-68" y1="-34" x2="68" y2="-34" stroke="#D4AF37" strokeWidth="5" strokeLinecap="round" />
        </g>
      )}

      {theme === 'mihrab-lamp' && (
        <g transform="translate(240 148)">
          <path d="M-64 80 L-64 -8 Q-64 -68 0 -88 Q64 -68 64 -8 L64 80 Z" fill="#044E3B" stroke={pal.accent} strokeWidth="2.5" strokeOpacity="0.7" />
          <line x1="0" y1="-84" x2="0" y2="-34" stroke={pal.accent} strokeWidth="2.5" />
          <path d="M-18 -10 Q0 -38 18 -10 L12 18 L-12 18 Z" fill={pal.accent} opacity="0.92" />
          <circle cx="0" cy="0" r="34" fill={pal.accent} opacity="0.22" />
          <circle cx="0" cy="0" r="10" fill="#FFFBEB" opacity="0.95" />
        </g>
      )}

      {theme === 'scale-market' && (
        <g transform="translate(240 152)" stroke={pal.accent} fill="none" strokeLinecap="round">
          <line x1="0" y1="-64" x2="0" y2="56" strokeWidth="5" />
          <line x1="-62" y1="-34" x2="62" y2="-34" strokeWidth="4" />
          <line x1="-62" y1="-34" x2="-78" y2="12" strokeWidth="2" />
          <line x1="-62" y1="-34" x2="-46" y2="12" strokeWidth="2" />
          <path d="M-82 12 Q-62 32 -42 12 Z" fill={pal.accent} fillOpacity="0.82" />
          <line x1="62" y1="-34" x2="46" y2="12" strokeWidth="2" />
          <line x1="62" y1="-34" x2="78" y2="12" strokeWidth="2" />
          <path d="M42 12 Q62 32 82 12 Z" fill={pal.accent} fillOpacity="0.82" />
          <rect x="-34" y="54" width="68" height="10" rx="5" fill={pal.accent} stroke="none" />
        </g>
      )}

      {(theme === 'palace-arch' || theme === 'white-arch' || theme === 'fortress-dawn') && (
        <g transform="translate(240 164)">
          <path d="M-88 64 L-88 -12 Q-88 -62 -36 -74 L36 -74 Q88 -62 88 -12 L88 64 Z" fill={pal.hill2} stroke={pal.accent} strokeOpacity="0.6" strokeWidth="2" />
          <path d="M-42 64 L-42 8 Q-42 -30 0 -46 Q42 -30 42 8 L42 64 Z" fill={pal.accent} opacity="0.24" />
          <path d="M-28 -74 Q0 -114 28 -74 Z" fill={pal.accent} opacity="0.9" />
          <rect x="-112" y="-58" width="14" height="122" fill={pal.hill2} stroke={pal.accent} strokeOpacity="0.45" />
          <rect x="98" y="-58" width="14" height="122" fill={pal.hill2} stroke={pal.accent} strokeOpacity="0.45" />
          <polygon points="-105,-78 -114,-58 -96,-58" fill={pal.accent} />
          <polygon points="105,-78 96,-58 114,-58" fill={pal.accent} />
        </g>
      )}

      {theme === 'stars-tent' && (
        <g transform="translate(240 156)">
          {[-72, -36, 0, 36, 72].map((dx, i) => (
            <circle key={dx} cx={dx} cy={-56 - (i % 2) * 18} r={i === 2 ? 7 : 4.5} fill={pal.accent} opacity="0.92" />
          ))}
          <path d="M-26 -16 A18 18 0 1 0 18 2 A14 14 0 1 1 -26 -16 Z" fill={pal.accent} opacity="0.9" />
          <polygon points="-78,66 0,2 78,66" fill="#1E293B" stroke={pal.accent} strokeOpacity="0.45" strokeWidth="2" />
          <polygon points="-18,66 0,28 18,66" fill={pal.accent} opacity="0.28" />
        </g>
      )}

      {(theme === 'healing-rain' || theme === 'zamzam-oasis' || theme === 'stream-dawn' || theme === 'river-reeds') && (
        <g transform="translate(240 152)">
          <circle cx="0" cy="-42" r="24" fill={pal.accent} opacity="0.88" />
          <path d="M-22 68 Q-6 26 2 8 Q10 26 26 68" fill="none" stroke="#E0F2FE" strokeWidth="6" strokeLinecap="round" opacity="0.85" />
          <path d="M-64 68 Q-36 32 -18 22" fill="none" stroke="#7DD3FC" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
          <path d="M64 68 Q36 32 18 22" fill="none" stroke="#7DD3FC" strokeWidth="4" strokeLinecap="round" opacity="0.7" />
          <path d="M0 -4 L0 -26" stroke="#E0F2FE" strokeWidth="3" strokeDasharray="4 6" strokeLinecap="round" opacity="0.8" />
          <path d="M-22 6 L-34 -18" stroke="#E0F2FE" strokeWidth="2.5" strokeDasharray="4 6" strokeLinecap="round" opacity="0.65" />
          <path d="M22 6 L34 -18" stroke="#E0F2FE" strokeWidth="2.5" strokeDasharray="4 6" strokeLinecap="round" opacity="0.65" />
        </g>
      )}

      {(theme === 'dawn-ridge' || theme === 'olive-valley' || theme === 'staff-light' || theme === 'armor-hills' || theme === 'mountain-mist') && (
        <g transform="translate(240 144)">
          <circle cx="0" cy="-16" r="34" fill={pal.accent} opacity="0.88" />
          <path d="M0 -72 L0 10" stroke={pal.accent} strokeWidth="2" opacity="0.5" />
          <path d="M-46 -48 L-10 -24" stroke={pal.accent} strokeWidth="2" opacity="0.45" />
          <path d="M46 -48 L10 -24" stroke={pal.accent} strokeWidth="2" opacity="0.45" />
          <path d="M-98 78 L-28 6 L18 52 L58 18 L112 78 Z" fill={pal.hill2} opacity="0.85" />
          {theme === 'staff-light' && (
            <line x1="0" y1="82" x2="0" y2="-4" stroke="#FEF3C7" strokeWidth="6" strokeLinecap="round" />
          )}
          {theme === 'armor-hills' && (
            <path d="M-22 18 L22 18 L18 58 Q0 76 -18 58 Z" fill="none" stroke={pal.accent} strokeWidth="3.5" opacity="0.9" />
          )}
        </g>
      )}

      {/* Subtle corner numeral emblem */}
      <text
        x="240"
        y="278"
        textAnchor="middle"
        fill={pal.accent}
        opacity="0.88"
        fontSize="13"
        fontWeight="600"
        fontFamily="system-ui, sans-serif"
      >
        {pal.label}
      </text>
    </svg>
  );
}

export const ProphetArtwork: React.FC<ProphetArtworkProps> = ({
  prophet,
  className = '',
  compact = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const showImage = Boolean(prophet.imageUrl && !imgFailed);

  return (
    <div
      className={`relative overflow-hidden bg-[#044E3B] ${
        compact ? 'aspect-[16/10]' : 'aspect-[16/9] sm:aspect-[21/10]'
      } ${className}`}
    >
      {showImage ? (
        <img
          src={prophet.imageUrl}
          alt={`Ilustrasi kisah ${prophet.name}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <SymbolicSceneSvg theme={prophet.artTheme} number={prophet.number} />
      )}

      {showImage && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/45 to-transparent"
        />
      )}
    </div>
  );
};
