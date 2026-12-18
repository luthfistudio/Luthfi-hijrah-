import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'header' | 'banner' }> = ({
  variant = 'header',
}) => {
  const {
    isInstallable,
    isInstalled,
    isIOS,
    canDownloadApk,
    install,
    downloadApk,
    markInstalled,
  } = usePWAInstall();
  const [showManualGuide, setShowManualGuide] = useState(false);

  // Immediately hide once APK downloaded or PWA installed
  if (isInstalled) {
    return null;
  }

  const handleClickInstall = async () => {
    if (canDownloadApk) {
      const started = downloadApk();
      if (started) return;
    }
    if (isInstallable) {
      const accepted = await install();
      if (accepted) return;
    }
    setShowManualGuide(true);
  };

  const compactLabel = canDownloadApk ? 'APK' : 'Install';
  const fullLabel = canDownloadApk ? 'Download APK Android' : 'Install Aplikasi';

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClickInstall()}
        className={
          variant === 'banner'
            ? 'inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs sm:text-sm font-semibold text-emerald-950 shadow-sm hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
            : 'inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-500/45 bg-amber-50 px-2.5 sm:px-3 py-2 text-xs font-semibold text-emerald-950 hover:bg-amber-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer'
        }
      >
        {isIOS ? <Smartphone className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
        <span className="sm:hidden">{compactLabel}</span>
        <span className="hidden sm:inline">{fullLabel}</span>
      </button>

      {showManualGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/60 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-2xl border border-amber-500/30 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-xl font-bold text-emerald-950">
                {isIOS
                  ? 'Pasang Luthfi Hijrah di iPhone / iPad'
                  : 'Pasang Aplikasi Luthfi Hijrah'}
              </h3>
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                aria-label="Tutup panduan"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="mt-3 space-y-2 text-sm text-emerald-900/80 list-decimal pl-4">
                <li>
                  Ketuk tombol <strong>Bagikan (Share)</strong> pada bilah Safari.
                </li>
                <li>
                  Gulir ke bawah lalu pilih <strong>Tambah ke Layar Utama (Add to Home Screen)</strong>.
                </li>
                <li>
                  Ketuk <strong>Tambah</strong> untuk menginstal aplikasi di layar utama.
                </li>
              </ol>
            ) : (
              <ol className="mt-3 space-y-2 text-sm text-emerald-900/80 list-decimal pl-4">
                <li>
                  Ketuk ikon menu browser (<strong>⋮</strong> di pojok kanan atas Chrome/Android).
                </li>
                <li>
                  Pilih <strong>Instal aplikasi</strong> atau <strong>Tambahkan ke layar utama</strong>.
                </li>
                <li>
                  Ketuk <strong>Instal</strong> hingga ikon Luthfi Hijrah terpasang di HP Anda.
                </li>
              </ol>
            )}

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setShowManualGuide(false)}
                className="flex-1 rounded-xl border border-emerald-900/15 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 transition-colors cursor-pointer"
              >
                Tutup
              </button>
              <button
                type="button"
                onClick={() => {
                  markInstalled();
                  setShowManualGuide(false);
                }}
                className="flex-1 rounded-xl bg-[#044E3B] py-2.5 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer"
              >
                Sudah Terpasang
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 left-4 z-50 md:bottom-4 rounded-xl border border-amber-400/50 bg-emerald-950 px-3.5 py-2 text-xs font-medium text-amber-100 shadow-lg">
      Mode Offline — Jadwal sholat, Al-Qur&apos;an tersimpan, Hadits &amp; Doa tetap dapat diakses.
    </div>
  );
};
