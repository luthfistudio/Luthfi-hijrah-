import React, { useEffect, useMemo, useState } from 'react';
import { Coordinates, Qibla } from 'adhan';
import { Compass, LocateFixed, Navigation } from 'lucide-react';
import type { CityOption } from '../data/cities';

interface QiblaCompassPanelProps {
  selectedCity: CityOption;
  onDetectGps: () => void;
  gpsLoading: boolean;
}

const KAABA_LAT = 21.422487;
const KAABA_LNG = 39.826206;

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
  return dirs[Math.round(deg / 45) % 8];
}

export const QiblaCompassPanel: React.FC<QiblaCompassPanelProps> = ({
  selectedCity,
  onDetectGps,
  gpsLoading,
}) => {
  const [sensorHeading, setSensorHeading] = useState<number | null>(null);
  const [manualHeading, setManualHeading] = useState<number>(0);
  const [sensorStatus, setSensorStatus] = useState<string>('Mode simulasi/kalibrasi manual aktif');

  const qiblaBearing = useMemo(() => {
    const coords = new Coordinates(selectedCity.lat, selectedCity.lng);
    return Qibla(coords);
  }, [selectedCity]);

  const distanceKm = useMemo(
    () => haversineKm(selectedCity.lat, selectedCity.lng, KAABA_LAT, KAABA_LNG),
    [selectedCity],
  );

  useEffect(() => {
    const handleOrientation = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number })
        .webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        setSensorHeading(webkitHeading);
        setSensorStatus('Sensor kompas perangkat aktif');
      } else if (typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        const heading = (360 - event.alpha) % 360;
        setSensorHeading(heading);
        setSensorStatus('Sensor kompas perangkat aktif');
      }
    };

    window.addEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => {
      window.removeEventListener('deviceorientationabsolute', handleOrientation as EventListener, true);
      window.removeEventListener('deviceorientation', handleOrientation, true);
    };
  }, []);

  const requestCompassPermission = async () => {
    const devOrient = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof devOrient.requestPermission === 'function') {
      try {
        const res = await devOrient.requestPermission();
        if (res === 'granted') {
          setSensorStatus('Sensor kompas iOS diizinkan');
        } else {
          setSensorStatus('Izin sensor ditolak; gunakan penggeser manual di bawah.');
        }
      } catch {
        setSensorStatus('Sensor tidak tersedia di perangkat ini.');
      }
    } else {
      setSensorStatus('Gunakan kompas perangkat atau putar penggeser kalibrasi di bawah.');
    }
  };

  const activeHeading = sensorHeading !== null ? sensorHeading : manualHeading;
  const relativeAngle = ((qiblaBearing - activeHeading + 540) % 360) - 180;
  const isAligned = Math.abs(relativeAngle) <= 5;

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
      {/* Interactive Compass Card */}
      <div className="lg:col-span-7 rounded-3xl border border-emerald-900/15 bg-[#033A2C] p-6 sm:p-8 text-white shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-amber-300">Kompas Arah Kiblat</p>
            <h2 className="font-display text-3xl font-bold text-white">
              Menuju Ka&apos;bah Al-Musyarrafah
            </h2>
          </div>
          <div
            className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
              isAligned
                ? 'bg-amber-400 text-emerald-950'
                : 'border border-amber-400/35 bg-emerald-950/60 text-amber-100'
            }`}
          >
            {isAligned ? 'Tepat Menghadap Kiblat' : `Putar ${Math.abs(Math.round(relativeAngle))}°`}
          </div>
        </div>

        {/* SVG Compass Rose */}
        <div className="relative my-8 flex items-center justify-center">
          <div className="relative h-72 w-72 sm:h-80 sm:w-80">
            {/* Fixed device top indicator */}
            <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-10 flex flex-col items-center">
              <div className="h-3 w-3 rotate-45 bg-amber-400" />
            </div>

            <svg
              viewBox="0 0 320 320"
              className="h-full w-full transition-transform duration-200 ease-out"
              style={{ transform: `rotate(${-activeHeading}deg)` }}
            >
              <defs>
                <radialGradient id="compassBg" cx="50%" cy="50%" r="50%">
                  <stop offset="0%" stopColor="#065F46" />
                  <stop offset="100%" stopColor="#02241B" />
                </radialGradient>
              </defs>
              <circle cx="160" cy="160" r="148" fill="url(#compassBg)" stroke="#D4AF37" strokeWidth="2" />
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

              {/* Cardinal labels */}
              <text x="160" y="34" textAnchor="middle" fill="#FCD34D" fontSize="14" fontWeight="700">
                U
              </text>
              <text x="288" y="165" textAnchor="middle" fill="#D1FAE5" fontSize="13" fontWeight="600">
                T
              </text>
              <text x="160" y="294" textAnchor="middle" fill="#D1FAE5" fontSize="13" fontWeight="600">
                S
              </text>
              <text x="32" y="165" textAnchor="middle" fill="#D1FAE5" fontSize="13" fontWeight="600">
                B
              </text>

              {/* Qibla Pointer Needle */}
              <g transform={`rotate(${qiblaBearing} 160 160)`}>
                <line
                  x1="160"
                  y1="160"
                  x2="160"
                  y2="48"
                  stroke="#F59E0B"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                />
                <polygon points="160,32 149,54 171,54" fill="#FBBF24" />
                {/* Kaaba Icon at tip */}
                <rect x="148" y="58" width="24" height="24" rx="4" fill="#111827" stroke="#FBBF24" strokeWidth="2" />
                <line x1="149" y1="65" x2="171" y2="65" stroke="#FBBF24" strokeWidth="2" />
              </g>

              <circle cx="160" cy="160" r="10" fill="#FBBF24" />
              <circle cx="160" cy="160" r="4" fill="#02241B" />
            </svg>
          </div>
        </div>

        {/* Manual Calibration Slider for Desktop & Fallback */}
        <div className="space-y-2 rounded-2xl border border-amber-400/20 bg-emerald-950/50 p-4">
          <div className="flex items-center justify-between text-xs text-emerald-100">
            <span>Putar Arah Hadap Perangkat (Kalibrasi Manual)</span>
            <span className="font-mono tabular-nums text-amber-300">
              {Math.round(activeHeading)}°
            </span>
          </div>
          <input
            type="range"
            min={0}
            max={359}
            value={Math.round(activeHeading)}
            onChange={(e) => {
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
            src="/src/assets/images/kaaba_sacred_art_1797430665477.jpg"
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
