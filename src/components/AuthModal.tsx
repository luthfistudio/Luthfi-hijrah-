import React, { useState } from 'react';
import { Bell, CheckCircle2, Download, ShieldCheck, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { isNativeMobileApp } from '../lib/nativeAdzanScheduler';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  isOwner?: boolean;
  onOpenOwner?: () => void;
  onOpenReminders?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  isOwner,
  onOpenOwner,
  onOpenReminders,
}) => {
  const { user, updateUsernameProfile, updateWhatsAppNumber, logout } = useAuth();
  const { canDownloadApk, downloadApk, resetDownloadAvailability } = usePWAInstall();
  const [usernameInput, setUsernameInput] = useState(user?.username || '');
  const [displayNameInput, setDisplayNameInput] = useState(user?.displayName || '');
  const [linkPhone, setLinkPhone] = useState(user?.whatsappNumber || '');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  if (!open || !user) return null;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await updateUsernameProfile(usernameInput || user.username || '', displayNameInput || user.displayName);
      setSuccessMsg(
        isOwner
          ? 'Profil Owner tersinkron ke database.'
          : 'Username dan profil berhasil diperbarui.',
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setLoading(false);
    }
  };

  const handleSaveWhatsAppLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoading(true);
    try {
      await updateWhatsAppNumber(linkPhone);
      setSuccessMsg('Nomor WhatsApp berhasil ditautkan ke akun Anda.');
    } catch {
      setErrorMsg('Gagal menyimpan nomor WhatsApp.');
    } finally {
      setLoading(false);
    }
  };

  const methodLabel =
    user.loginMethod === 'google'
      ? 'Google / Gmail'
      : user.loginMethod === 'username'
        ? 'Username & Sandi'
        : user.loginMethod === 'local'
          ? 'Perangkat (Offline)'
          : 'WhatsApp OTP';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-amber-500/30 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-emerald-900/10 bg-[#044E3B] px-6 py-4 text-white">
          <div>
            <h2 className="font-display text-2xl font-bold text-amber-100">
              Profil Akun Luthfi Hijrah
            </h2>
            <p className="text-xs text-emerald-100/80 mt-0.5">
              {isOwner
                ? 'Akun Owner · Tersinkron Database & Pengingat'
                : 'Kelola profil akun dan pengingat ibadah Anda'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 items-center justify-center rounded-lg text-emerald-100 hover:bg-emerald-800 transition-colors cursor-pointer"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 max-h-[80vh] overflow-y-auto">
          <div className="flex items-center gap-4 rounded-xl border border-emerald-900/10 bg-emerald-50/60 p-4">
            {user.photoURL ? (
              <img
                src={user.photoURL}
                alt={user.displayName}
                referrerPolicy="no-referrer"
                className="h-12 w-12 rounded-full object-cover border border-amber-400"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-900 text-amber-200 font-bold text-lg">
                {user.displayName.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-emerald-950 truncate">{user.displayName}</p>
              <p className="text-xs text-emerald-800/80 truncate">
                {user.username ? `@${user.username}` : user.email || user.whatsappNumber} · {methodLabel}
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-emerald-950 mb-1">
                Username Akun
              </label>
              <input
                type="text"
                required
                value={usernameInput || user.username || ''}
                onChange={(e) => setUsernameInput(e.target.value.toLowerCase().replace(/\s+/g, '_'))}
                placeholder="misal: ahmad_luthfi"
                className="w-full rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-emerald-950 mb-1">
                Nama Tampilan
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  required
                  value={displayNameInput || user.displayName}
                  onChange={(e) => setDisplayNameInput(e.target.value)}
                  className="flex-1 rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-xl bg-[#044E3B] px-4 py-2.5 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  Simpan Profil
                </button>
              </div>
            </div>
          </form>

          {user.loginMethod === 'google' && (
            <form onSubmit={handleSaveWhatsAppLink} className="space-y-2">
              <label className="block text-xs font-semibold text-emerald-950">
                Tautkan Nomor WhatsApp (Opsional)
              </label>
              <div className="flex gap-2">
                <input
                  type="tel"
                  value={linkPhone}
                  onChange={(e) => setLinkPhone(e.target.value)}
                  placeholder="Contoh: 081234567890"
                  className="flex-1 rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="rounded-xl bg-emerald-900 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                >
                  Simpan WA
                </button>
              </div>
            </form>
          )}

          {successMsg && (
            <p className="flex items-center gap-2 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
              <span>{successMsg}</span>
            </p>
          )}
          {errorMsg && <p className="text-xs font-medium text-red-700">{errorMsg}</p>}

          <div className="space-y-2 border-t border-emerald-900/10 pt-4">
            {onOpenReminders && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReminders();
                }}
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-emerald-900/15 bg-emerald-50/70 py-2.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-100 transition-colors cursor-pointer"
              >
                <Bell className="h-4 w-4 text-amber-700" />
                <span>Pengaturan Pengingat Ibadah</span>
              </button>
            )}

            {!isNativeMobileApp() && (
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  resetDownloadAvailability();
                  if (canDownloadApk) {
                    downloadApk();
                    setSuccessMsg('Unduhan file APK Android dimulai.');
                  } else {
                    setSuccessMsg(
                      'Tombol pasang / unduh aplikasi telah ditampilkan kembali di bilah atas.',
                    );
                  }
                }}
                className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-50/60 py-2.5 text-xs font-semibold text-emerald-950 hover:bg-amber-100/70 transition-colors cursor-pointer"
              >
                <Download className="h-4 w-4 text-amber-700" />
                <span>Unduh Ulang APK / Pasang Aplikasi</span>
              </button>
            )}

            {isOwner && onOpenOwner && (
              <div className="space-y-2">
                <div className="rounded-xl border border-amber-500/30 bg-amber-50/70 px-3.5 py-2 text-xs text-emerald-950">
                  <span className="font-semibold">Tersinkron Database Owner</span> · Seluruh akun jamaah aktif dapat dipantau di panel khusus.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOwner();
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-50 py-2.5 text-xs font-semibold text-emerald-950 hover:bg-amber-100 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4 text-amber-700" />
                  <span>Buka Database Pengguna (Owner)</span>
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={() => void logout().then(onClose)}
              className="w-full rounded-xl border border-red-200 bg-red-50 py-2.5 text-sm font-semibold text-red-700 hover:bg-red-100 transition-colors cursor-pointer"
            >
              Keluar dari Akun
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
