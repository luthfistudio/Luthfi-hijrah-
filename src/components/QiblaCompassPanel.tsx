import React, { useEffect, useMemo, useRef, useState } from 'react';
import kaabaSacredArtImg from '../assets/images/kaaba_sacred_art_1797430665477.jpg';
import { Coordinates, Qibla } from 'adhan';
import { Compass, LocateFixed, Navigation } from 'lucide-react';
import type { CityOption } from '../data/cities';
import { MascotSticker } from './MascotSticker';

interface QiblaCompassPanelProps {
  selectedCity: CityOption;
  onDetectGps: () => void;
  gpsLoading: boolean;
}

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

function unwrapAngle(prev: number, next: number): number {
  const delta = ((normalizeDeg(next) - normalizeDeg(prev) + 540) % 360) - 180;
  return prev + delta;
}

function getScreenOrientationAngle(): number {
  if (typeof window === 'undefined') return 0;
  const screenAngle = window.screen?.orientation?.angle;
  if (typeof screenAngle === 'number' && !Number.isNaN(screenAngle)) {
    return screenAngle;
  }
  const legacyAngle = (window as Window & { orientation?: number }).orientation;
  if (typeof legacyAngle === 'number' && !Number.isNaN(legacyAngle)) {
    return legacyAngle;
  }
  return 0;
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function getCardinalLabel(deg: number): string {
  const dirs = ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'];
  return dirs[Math.round(normalizeDeg(deg) / 45) % 8];
}

export const QiblaCompassPanel: React.FC<QiblaCompassPanelProps> = ({
  selectedCity,
  onDetectGps,
  gpsLoading,
}) => {
  const [sensorHeading, setSensorHeading] = useState<number | null>(null);
  const [manualHeading, setManualHeading] = useState<number>(0);
  const [sensorStatus, setSensorStatus] = useState<string>('Mode simulasi/kalibrasi manual aktif');
  const [sensorActive, setSensorActive] = useState<boolean>(false);
  const hasAbsoluteRef = useRef<boolean>(false);
  const smoothedHeadingRef = useRef<number | null>(null);

  const qiblaBearing = useMemo(() => {
    const coords = new Coordinates(selectedCity.lat, selectedCity.lng);
    return normalizeDeg(Qibla(coords));
  }, [selectedCity]);

  const distanceKm = useMemo(
    () => haversineKm(selectedCity.lat, selectedCity.lng, KAABA_LAT, KAABA_LNG),
    [selectedCity],
  );

  useEffect(() => {
    const applyHeading = (rawHeading: number, isAbsolute: boolean) => {
      if (!isAbsolute && hasAbsoluteRef.current) return;
      if (isAbsolute) hasAbsoluteRef.current = true;

      const adjusted = normalizeDeg(rawHeading + getScreenOrientationAngle());
      const prev = smoothedHeadingRef.current;
      // Smooth low-pass filter using shortest circular delta to stop arrow jitter & wrap-around snapping
      const next =
        prev === null
          ? adjusted
          : prev + (((adjusted - normalizeDeg(prev) + 540) % 360) - 180) * 0.25;
      smoothedHeadingRef.current = next;
      setSensorHeading(normalizeDeg(next));
      setSensorActive(true);
      setSensorStatus(
        isAbsolute
          ? 'Sensor kompas magnetik aktif (presisi utara sejati)'
          : 'Sensor kompas relatif aktif — kalibrasi manual bila perlu',
      );
    };

    const handleAbsolute = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        applyHeading(webkitHeading, true);
      } else if (typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        // Android absolute alpha runs counter-clockwise from North
        applyHeading(360 - event.alpha, true);
      }
    };

    const handleRelative = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        applyHeading(webkitHeading, true);
      } else if (event.absolute === true && typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        applyHeading(360 - event.alpha, true);
      } else if (!hasAbsoluteRef.current && typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        applyHeading(360 - event.alpha, false);
      }
    };

    window.addEventListener('deviceorientationabsolute', handleAbsolute as EventListener, true);
    window.addEventListener('deviceorientation', handleRelative, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handleAbsolute as EventListener, true);
      window.removeEventListener('deviceorientation', handleRelative, true);
    };
  }, []);

  const requestCompassPermission = async () => {
    hasAbsoluteRef.current = false;
    smoothedHeadingRef.current = null;
    const devOrient = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof devOrient.requestPermission === 'function') {
      try {
        const res = await devOrient.requestPermission();
        if (res === 'granted') {
          setSensorStatus('Sensor kompas iOS diizinkan. Gerakkan ponsel membentuk angka 8.');
        } else {
          setSensorStatus('Izin sensor ditolak; gunakan penggeser manual di bawah.');
        }
      } catch {
        setSensorStatus('Sensor tidak tersedia di perangkat ini.');
      }
    } else {
      setSensorActive(true);
      setSensorStatus('Sensor diaktifkan. Letakkan ponsel datar & gerakkan angka 8 untuk kalibrasi.');
    }
  };

  const activeHeading = sensorHeading !== null ? sensorHeading : manualHeading;
  const relativeAngle = ((qiblaBearing - activeHeading + 540) % 360) - 180;
  const isAligned = Math.abs(relativeAngle) <= 5;

  // Keep continuous unwrapped CSS rotation values so crossing 0°/359° never spins backwards
  const dialRotationRef = useRef<number>(-activeHeading);
  dialRotationRef.current = unwrapAngle(dialRotationRef.current, -activeHeading);
  const arrowRotationRef = useRef<number>(qiblaBearing - activeHeading);
  arrowRotationRef.current = unwrapAngle(arrowRotationRef.current, qiblaBearing - activeHeading);

  const dialRotation = dialRotationRef.current;
  const arrowRotation = arrowRotationRef.current;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
      {/* Interactive Compass Card */}
      <div className="lg:col-span-7 rounded-3xl border border-emerald-900/15 bg-[#033A2C] p-6 sm:p-8 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-amber-300">
              Kompas Arah Kiblat · Ayo Hijrah
            </p>
            <h2 className="font-display text-3xl font-bold text-white">
              Menuju Ka&apos;bah Al-Musyarrafah
            </h2>
          </div>
          <div className="flex items-center gap-2.5">
            <MascotSticker
              reaction={isAligned ? 'thumbsup' : 'thinking'}
              size="sm"
              alt={isAligned ? 'Tepat menghadap Kiblat' : 'Sedang mencari arah Kiblat'}
            />
            <div
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                isAligned
                  ? 'bg-amber-400 text-emerald-950'
                  : 'border border-amber-400/35 bg-emerald-950/60 text-amber-100'
              }`}
            >
              {isAligned
                ? 'Tepat Menghadap Kiblat'
                : `Putar ${Math.abs(Math.round(relativeAngle))}° ke ${relativeAngle > 0 ? 'Kanan' : 'Kiri'}`}
            </div>
          </div>
        </div>

        {/* SVG Compass Rose with Separate True-North Dial & Direct Screen-Space Qibla Arrow */}
        <div className="relative my-8 flex items-center justify-center">
          <div className="relative h-72 w-72 sm:h-80 sm:w-80">
            {/* Fixed top device-heading pointer (shows front/top of phone) */}
            <div className="absolute -top-5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none">
              <span className="text-[9px] font-bold tracking-wider uppercase text-amber-300 mb-0.5">
                Depan HP
              </span>
              <div
                className={`h-0 w-0 border-l-[7px] border-r-[7px] border-t-[10px] border-l-transparent border-r-transparent ${
                  isAligned ? 'border-t-emerald-300' : 'border-t-amber-400'
                }`}
              />
            </div>

            {/* Layer 1: Rotating Compass Dial (North 'U' tracks real North) */}
            <svg
              viewBox="0 0 320 320"
              className="absolute inset-0 h-full w-full transition-transform duration-150 ease-out"
              style={{
                transform: `rotate(${dialRotation}deg)`,
                transformOrigin: '50% 50%',
              }}
            >
              <defs>
                <radialGradient id="compassBg" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#065F46" />
                  <stop offset="100%" stopColor="#02241B" />
                </radialGradient>
              </defs>
              <circle
                cx="160"
                cy="160"
                r="148"
                fill="url(#compassBg)"
                stroke={isAligned ? '#34D399' : '#D4AF37'}
                strokeWidth={isAligned ? '4' : '2'}
              />
              <circle
                cx="160"
                cy="160"
                r="128"
                fill="none"
                stroke="#D4AF37"
                strokeOpacity="0.3"
                strokeDasharray="3 5"
              />

              {/* Degree ticks */}
              {Array.from({ length: 72 }).map((_, i) => {
                const deg = i * 5;
                const major = deg % 30 === 0;
                const r1 = major ? 132 : 140;
                const r2 = 146;
                const rad = ((deg - 90) * Math.PI) / 180;
                return (
                  <line
                    key={deg}
                    x1={160 + r1 * Math.cos(rad)}
                    y1={160 + r1 * Math.sin(rad)}
                    x2={160 + r2 * Math.cos(rad)}
                    y2={160 + r2 * Math.sin(rad)}
                    stroke="#F3D98B"
                    strokeWidth={major ? 2 : 1}
                    strokeOpacity={major ? 0.85 : 0.35}
                  />
                );
              })}

              {/* North indicator dot */}
              <polygon points="160,15 154,25 166,25" fill="#F87171" />

              {/* Cardinal labels */}
              <text x="160" y="42" textAnchor="middle" fill="#FCA5A5" fontSize="14" fontWeight="700">
                U
              </text>
              <text x="284" y="165" textAnchor="middle" fill="#D1FAE5" fontSize="13" fontWeight="600">
                T
              </text>
              <text x="160" y="290" textAnchor="middle" fill="#D1FAE5" fontSize="13" fontWeight="600">
                S
              </text>
              <text x="36" y="165" textAnchor="middle" fill="#D1FAE5" fontSize="13" fontWeight="600">
                B
              </text>
            </svg>

            {/* Layer 2: Independent Qibla Arrow Layer (points straight to Ka'bah in screen coordinates) */}
            <svg
              viewBox="0 0 320 320"
              className="absolute inset-0 h-full w-full pointer-events-none transition-transform duration-150 ease-out"
              style={{
                transform: `rotate(${arrowRotation}deg)`,
                transformOrigin: '50% 50%',
              }}
              aria-label={`Panah arah Kiblat ${qiblaBearing.toFixed(1)} derajat`}
            >
              {/* Tail counterweight */}
              <line
                x1="160"
                y1="160"
                x2="160"
                y2="210"
                stroke="#94A3B8"
                strokeOpacity="0.6"
                strokeWidth="3"
                strokeLinecap="round"
              />
              {/* Primary Gold / Emerald Qibla shaft */}
              <line
                x1="160"
                y1="160"
                x2="160"
                y2="52"
                stroke={isAligned ? '#34D399' : '#FBBF24'}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              {/* Crisp Arrowhead pointing to Ka'bah */}
              <polygon
                points="160,26 146,54 174,54"
                fill={isAligned ? '#34D399' : '#FBBF24'}
              />
              {/* Kaaba emblem mounted cleanly on shaft */}
              <rect
                x="148"
                y="62"
                width="24"
                height="24"
                rx="4"
                fill="#0F172A"
                stroke={isAligned ? '#6EE7B7' : '#FBBF24'}
                strokeWidth="2"
              />
              <line
                x1="149"
                y1="69"
                x2="171"
                y2="69"
                stroke={isAligned ? '#6EE7B7' : '#FBBF24'}
                strokeWidth="2"
              />
              <circle cx="160" cy="160" r="11" fill={isAligned ? '#34D399' : '#FBBF24'} />
              <circle cx="160" cy="160" r="4.5" fill="#02241B" />
            </svg>
          </div>
        </div>

        {/* Manual Calibration Slider for Desktop & Fallback */}
        <div className="space-y-2 rounded-2xl border border-amber-400/20 bg-emerald-950/50 p-4">
          <div className="flex items-center justify-between text-xs text-emerald-100">
            <span>Putar Arah Hadap Perangkat (Kalibrasi Manual)</span>
            <span className="font-mono tabular-nums text-amber-300">
              {Math.round(activeHeading)}° {sensorActive ? '· Sensor' : '· Manual'}
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={359}
            value={Math.round(activeHeading)}
            onChange={(e) => {
              smoothedHeadingRef.current = null;
              setSensorActive(false);
              setSensorHeading(null);
              setManualHeading(Number(e.target.value));
            }}
            className="w-full accent-amber-400 cursor-pointer"
          />
          <p className="text-[11px] text-emerald-100/70">{sensorStatus}</p>
        </div>
      </div>

      {/* Right Column: Coordinates, Degree Info & Kaaba Artwork */}
      <div className="lg:col-span-5 space-y-5">
        <div className="overflow-hidden rounded-3xl border border-emerald-900/10 bg-white">
          <img
            src={kaabaSacredArtImg}
            alt="Geometri islami halaman Masjidil Haram dan Ka'bah"
            referrerPolicy="no-referrer"
            className="h-48 w-full object-cover"
          />
          <div className="p-6 space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <p className="text-xs text-emerald-900/65">Derajat Arah Kiblat</p>
                <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-emerald-950">
                  {qiblaBearing.toFixed(1)}°
                </p>
                <p className="text-xs font-medium text-amber-700 mt-0.5">
                  {getCardinalLabel(qiblaBearing)}
                </p>
              </div>
              <div>
                <p className="text-xs text-emerald-900/65">Jarak ke Ka&apos;bah</p>
                <p className="mt-1 font-mono text-3xl font-bold tabular-nums text-emerald-950">
                  {Math.round(distanceKm).toLocaleString('id-ID')}
                </p>
                <p className="text-xs font-medium text-emerald-800/75 mt-0.5">Kilometer</p>
              </div>
            </div>

            <div className="border-t border-emerald-900/10 pt-4 text-xs text-emerald-900/75 space-y-1">
              <p>
                <strong>Lokasi Saat Ini:</strong> {selectedCity.name} ({selectedCity.lat.toFixed(4)}°,{' '}
                {selectedCity.lng.toFixed(4)}°)
              </p>
              <p>
                <strong>Koordinat Ka&apos;bah:</strong> 21.4225° LU, 39.8262° BT (Makkah)
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <button
                type="button"
                onClick={onDetectGps}
                disabled={gpsLoading}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
              >
                <LocateFixed className="h-4 w-4" />
                <span>{gpsLoading ? 'Mendeteksi...' : 'Perbarui GPS'}</span>
              </button>
              <button
                type="button"
                onClick={() => void requestCompassPermission()}
                className="inline-flex items-center gap-2 rounded-xl border border-emerald-900/20 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                <Compass className="h-4 w-4" />
                <span>Aktifkan Sensor Kompas</span>
              </button>
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 flex items-start gap-3">
          <Navigation className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
          <p className="text-xs text-emerald-900/80 leading-relaxed">
            Letakkan ponsel secara datar jauh dari benda logam atau magnet saat menggunakan sensor kompas
            perangkat untuk akurasi maksimal menuju arah jarum emas Ka&apos;bah.
          </p>
        </div>
      </div>
    </div>
  );
};
