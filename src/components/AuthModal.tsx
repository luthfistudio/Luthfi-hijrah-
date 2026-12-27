import React, { useRef, useState } from 'react';
import {
  BatteryCharging,
  Bell,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { useAppConfig } from '../contexts/AppConfigContext';
import { useAuth } from '../contexts/AuthContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { isNativeMobileApp } from '../lib/nativeAdzanScheduler';

interface AuthModalProps {
  open: boolean;
  onClose: () => void;
  isOwner?: boolean;
  ownerAlertCount?: number;
  onOpenOwner?: () => void;
  onOpenReminders?: () => void;
  batterySaver?: boolean;
  onToggleBatterySaver?: (val: boolean) => void;
}

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];

function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
      reject(new Error('Format foto harus JPG, PNG, atau WebP.'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('File gambar tidak valid.'));
      img.onload = () => {
        const size = 128;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Browser tidak mendukung pemrosesan gambar.'));
          return;
        }
        const scale = Math.max(size / img.width, size / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = (size - drawW) / 2;
        const dy = (size - drawH) / 2;
        ctx.fillStyle = '#044E3B';
        ctx.fillRect(0, 0, size, size);
        ctx.drawImage(img, dx, dy, drawW, drawH);
        let quality = 0.78;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > 30000 && quality > 0.35) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > 32768) {
          reject(new Error('Ukuran foto terlalu besar setelah dikompres. Pilih foto lain.'));
          return;
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  onClose,
  isOwner,
  ownerAlertCount = 0,
  onOpenOwner,
  onOpenReminders,
  batterySaver = false,
  onToggleBatterySaver,
}) => {
  const { config } = useAppConfig();
  const { user, updateUsernameProfile, updateProfilePhoto, updateWhatsAppNumber, logout } = useAuth();
  const { canDownloadApk, downloadApk, resetDownloadAvailability } = usePWAInstall();
  const [usernameInput, setUsernameInput] = useState(user?.username || '');
  const [displayNameInput, setDisplayNameInput] = useState(user?.displayName || '');
  const [linkPhone, setLinkPhone] = useState(user?.whatsappNumber || '');
  const [loading, setLoading] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open || !user) return null;

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setErrorMsg('');
    setSuccessMsg('');
    setPhotoBusy(true);
    try {
      const dataUrl = await compressImageToDataUrl(file);
      await updateProfilePhoto(dataUrl);
      setSuccessMsg('Foto profil berhasil dipasang dan tersinkron ke database.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal memperbarui foto profil.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleRemovePhoto = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setPhotoBusy(true);
    try {
      await updateProfilePhoto('');
      setSuccessMsg('Foto profil dihapus.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus foto profil.');
    } finally {
      setPhotoBusy(false);
    }
  };

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      setSuccessMsg('UID akun berhasil disalin.');
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      setErrorMsg('Gagal menyalin otomatis. Salin teks UID secara manual di atas.');
    }
  };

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
    user.loginMethod === 'username'
      ? 'Username & Sandi'
      : user.loginMethod === 'whatsapp'
        ? 'WhatsApp OTP'
        : 'Akun Terdaftar';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-emerald-950/65 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-amber-500/30 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-emerald-900/10 bg-[#044E3B] px-6 py-4 text-white">
          <div>
            <h2 className="font-display text-2xl font-bold text-amber-100">
              Profil Akun {config.appName}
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
          <div className="space-y-3 rounded-xl border border-emerald-900/10 bg-emerald-50/60 p-4">
            <div className="flex items-center gap-4">
              <div className="relative shrink-0">
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt={user.displayName}
                    referrerPolicy="no-referrer"
                    className="h-14 w-14 rounded-full object-cover border-2 border-amber-400"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-full bg-emerald-900 text-amber-200 font-bold text-lg">
                    {user.displayName.charAt(0).toUpperCase()}
                  </div>
                )}
                <button
                  type="button"
                  disabled={photoBusy}
                  onClick={() => fileInputRef.current?.click()}
                  className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-amber-500 text-emerald-950 shadow hover:bg-amber-400 transition-colors cursor-pointer disabled:opacity-60"
                  title="Ganti foto profil"
                  aria-label="Ganti foto profil"
                >
                  <Camera className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-emerald-950 truncate">{user.displayName}</p>
                <p className="text-xs text-emerald-800/80 truncate">
                  {user.username ? `@${user.username}` : user.email || user.whatsappNumber} · {methodLabel}
                </p>
                <div className="mt-1.5 flex items-center gap-2">
                  <button
                    type="button"
                    disabled={photoBusy}
                    onClick={() => fileInputRef.current?.click()}
                    className="text-[11px] font-semibold text-emerald-900 underline underline-offset-2 hover:text-amber-700 cursor-pointer disabled:opacity-60"
                  >
                    {photoBusy ? 'Menyimpan...' : 'Ganti Foto'}
                  </button>
                  {user.photoURL && (
                    <button
                      type="button"
                      disabled={photoBusy}
                      onClick={() => void handleRemovePhoto()}
                      className="inline-flex items-center gap-0.5 text-[11px] font-medium text-red-700 hover:underline cursor-pointer disabled:opacity-60"
                    >
                      <Trash2 className="h-3 w-3" />
                      <span>Hapus</span>
                    </button>
                  )}
                </div>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => void handlePhotoSelect(e)}
                className="hidden"
              />
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-emerald-900/10 pt-2.5">
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-wide text-emerald-900/60">
                  UID Akun (Untuk Akses Owner Dokumen)
                </p>
                <p className="font-mono text-[11px] text-emerald-950 truncate select-all">
                  {user.uid}
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCopyUid()}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-900 hover:bg-emerald-100 cursor-pointer"
              >
                <Copy className="h-3 w-3" />
                <span>{copiedUid ? 'Disalin' : 'Salin UID'}</span>
              </button>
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
            {onToggleBatterySaver && (
              <label className="flex w-full min-h-[46px] items-center justify-between gap-3 rounded-xl border border-emerald-900/15 bg-emerald-50/60 px-3.5 py-2.5 cursor-pointer">
                <div className="flex items-center gap-2.5 min-w-0">
                  <BatteryCharging className="h-4 w-4 text-emerald-800 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-emerald-950">Mode Hemat Baterai</p>
                    <p className="text-[11px] text-emerald-900/70 truncate">
                      Kurangi animasi, efek blur &amp; detak jam
                    </p>
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={batterySaver}
                  onChange={(e) => onToggleBatterySaver(e.target.checked)}
                  className="h-5 w-5 accent-emerald-800 cursor-pointer shrink-0"
                />
              </label>
            )}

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
                  <span className="font-semibold">Akses Panel Owner (Web &amp; APK)</span> · Kelola tema, donasi, notice HP, dan seluruh akun jamaah.
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOwner();
                  }}
                  className="flex w-full min-h-[44px] items-center justify-center gap-2 rounded-xl border border-amber-500/40 bg-amber-50 py-2.5 text-xs font-semibold text-emerald-950 hover:bg-amber-100 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="h-4 w-4 text-amber-700" />
                  <span>Buka Panel Owner</span>
                  {ownerAlertCount > 0 && (
                    <span className="ml-1 inline-flex items-center justify-center rounded-full bg-red-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {ownerAlertCount}
                    </span>
                  )}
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
