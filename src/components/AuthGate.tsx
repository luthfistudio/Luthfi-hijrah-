import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  ExternalLink,
  KeyRound,
  Lock,
  LogIn,
  MessageCircle,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { isNativeMobileApp } from '../lib/nativeAdzanScheduler';
import { PWAInstallButton } from './PWAInstallButton';

export const AuthGate: React.FC = () => {
  const {
    signInWithGoogle,
    loginWithUsername,
    claimOwnerUsername,
    registerWithUsername,
    continueAsLocalUser,
    setWhatsAppSession,
  } = useAuth();
  const isNative = isNativeMobileApp();
  const { isInstalled, resetDownloadAvailability } = usePWAInstall();

  const [tab, setTab] = useState<'username' | 'google' | 'whatsapp'>('username');
  const [usernameMode, setUsernameMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [ownerNeedsClaim, setOwnerNeedsClaim] = useState(false);

  const [waMode, setWaMode] = useState<'login' | 'register'>('register');
  const [waFullName, setWaFullName] = useState('');
  const [waPhone, setWaPhone] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState<{
    normalizedPhone: string;
    demoOtp: string;
    whatsappUrl: string;
  } | null>(null);

  const [localName, setLocalName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const checkOwnerStatusIfMatched = async (rawValue: string) => {
    if (isNative || rawValue.trim().toLowerCase() !== 'touwengs') {
      setOwnerNeedsClaim(false);
      return;
    }
    try {
      const resp = await fetch('/api/auth/owner/status', { credentials: 'include' });
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp.ok && contentType.includes('application/json')) {
        const data = (await resp.json()) as { needsClaim?: boolean };
        setOwnerNeedsClaim(Boolean(data.needsClaim));
      }
    } catch {
      // ignore offline
    }
  };

  const handleLocalStart = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    continueAsLocalUser(localName || displayName || waFullName || username || 'Sahabat Hijrah');
  };

  const handleUsernameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const normalized = username.trim().toLowerCase();
      if (usernameMode === 'register') {
        await registerWithUsername(normalized, displayName, password);
      } else if (normalized === 'touwengs' && ownerNeedsClaim) {
        await claimOwnerUsername(password, displayName || 'Owner Luthfi Hijrah');
      } else {
        await loginWithUsername(normalized, password);
      }
    } catch (err) {
      const maybeClaimErr = err as Error & { needsOwnerClaim?: boolean };
      if (maybeClaimErr.needsOwnerClaim) {
        setOwnerNeedsClaim(true);
        setErrorMsg('Akun TOUWENGS belum memiliki kata sandi. Silakan buat kata sandi baru di bawah.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Gagal memproses akun username.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setLoading(true);
    try {
      await signInWithGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan Google. Pastikan pop-up diizinkan.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (isNative) {
      setErrorMsg(
        'Verifikasi OTP WhatsApp membutuhkan server online dan tidak tersedia di mode APK offline. Silakan gunakan tombol "Masuk Langsung di HP (Offline)" di atas.',
      );
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/whatsapp/request-otp', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'LuthfiHijrahApp',
        },
        body: JSON.stringify({ phone: waPhone, fullName: waFullName, mode: waMode }),
      });
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        setErrorMsg(
          'Server verifikasi WhatsApp belum tersedia di alamat ini. Gunakan tombol "Masuk Langsung di HP (Offline)" untuk langsung masuk.',
        );
        return;
      }
      const data = (await resp.json()) as {
        error?: string;
        normalizedPhone?: string;
        demoOtp?: string;
        whatsappUrl?: string;
      };
      if (!resp.ok || !data.normalizedPhone || !data.demoOtp) {
        setErrorMsg(data.error || 'Gagal mengirim kode OTP WhatsApp.');
        return;
      }
      setOtpSentInfo({
        normalizedPhone: data.normalizedPhone,
        demoOtp: data.demoOtp,
        whatsappUrl: data.whatsappUrl || '',
      });
    } catch {
      setErrorMsg('Tidak dapat menghubungi server verifikasi WhatsApp.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpSentInfo) return;
    setErrorMsg('');
    if (isNative) {
      setErrorMsg(
        'Verifikasi OTP WhatsApp membutuhkan server online. Gunakan tombol "Masuk Langsung di HP (Offline)" di atas.',
      );
      return;
    }
    setLoading(true);
    try {
      const resp = await fetch('/api/auth/whatsapp/verify-otp', {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Requested-With': 'LuthfiHijrahApp',
        },
        body: JSON.stringify({
          phone: otpSentInfo.normalizedPhone,
          code: otpCode,
        }),
      });
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('application/json')) {
        setErrorMsg('Server verifikasi WhatsApp tidak tersedia di mode offline.');
        return;
      }
      const data = (await resp.json()) as {
        error?: string;
        user?: {
          uid: string;
          phone: string;
          displayName: string;
          username?: string;
          city?: string;
        };
      };
      if (!resp.ok || !data.user) {
        setErrorMsg(data.error || 'Kode OTP tidak valid.');
        return;
      }
      setWhatsAppSession({
        uid: data.user.uid,
        username: data.user.username,
        displayName: data.user.displayName,
        whatsappNumber: data.user.phone,
        loginMethod: 'whatsapp',
        city: data.user.city,
      });
    } catch {
      setErrorMsg('Verifikasi OTP gagal. Coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#022C22] via-[#044E3B] to-[#021D15] px-4 py-8 sm:px-6 flex items-center justify-center">
      <div className="mx-auto grid w-full max-w-5xl grid-cols-1 gap-8 lg:grid-cols-12 lg:items-center">
        {/* Left: Calm Brand Introduction */}
        <div className="lg:col-span-6 text-white space-y-6">
          <div className="space-y-3">
            <p className="font-arabic text-2xl text-amber-300" lang="ar">
              بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-wide text-amber-100 leading-tight">
              Luthfi Hijrah
            </h1>
            <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed max-w-md">
              Sahabat ibadah harian yang tenang dan lengkap. Masuk terlebih dahulu untuk mengakses
              Mushaf Al-Qur&apos;an 114 Surah, Iqro Jilid 1–6, Jadwal Sholat &amp; Adzan Otomatis,
              Tasbih, Praktek Wudhu &amp; Sholat, serta ribuan Hadits &amp; Doa.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-emerald-100/85">
            <div className="rounded-2xl border border-amber-400/25 bg-[#02241B]/65 p-4 flex items-start gap-3">
              <BookOpen className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Mushaf &amp; Iqro Offline</p>
                <p className="mt-0.5 text-emerald-100/75">
                  Tersimpan aman di perangkat, tetap bisa dibaca tanpa internet.
                </p>
              </div>
            </div>
            <div className="rounded-2xl border border-amber-400/25 bg-[#02241B]/65 p-4 flex items-start gap-3">
              <Compass className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Penanda &amp; Doa Pribadi</p>
                <p className="mt-0.5 text-emerald-100/75">
                  Simpan ayat terakhir dibaca dan doa favorit agar mudah dilanjutkan kapan saja.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Required Login / Register Card */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-3xl border border-amber-400/30 bg-white shadow-2xl">
            <div className="border-b border-emerald-900/10 bg-[#FBF9F2] px-6 py-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-xs font-semibold text-amber-800">
                    <Lock className="h-3.5 w-3.5" />
                    <span>Akses Jamaah Terdaftar</span>
                  </div>
                  <h2 className="mt-1 font-display text-2xl sm:text-3xl font-bold text-emerald-950">
                    Masuk atau Daftar Akun
                  </h2>
                </div>
                <PWAInstallButton variant="banner" />
              </div>
              <p className="mt-1 text-xs text-emerald-900/70">
                Pilih metode masuk menggunakan Username, Google/Gmail, atau WhatsApp.
              </p>
            </div>

            <div className="p-6 space-y-5">
              {/* Native Android APK One-Tap Offline Entry */}
              {isNative && (
                <form
                  onSubmit={handleLocalStart}
                  className="rounded-2xl border border-amber-500/45 bg-gradient-to-br from-emerald-50 to-amber-50/70 p-4 space-y-3"
                >
                  <div className="space-y-0.5">
                    <p className="text-xs font-bold uppercase tracking-wider text-emerald-900">
                      Masuk Langsung di HP (Offline)
                    </p>
                    <p className="text-[11px] text-emerald-900/75 leading-relaxed">
                      Aplikasi Android menyimpan profil, penanda baca Al-Qur&apos;an, dan doa favorit
                      langsung di perangkat Anda tanpa perlu server akun.
                    </p>
                  </div>
                  <input
                    type="text"
                    maxLength={60}
                    value={localName}
                    onChange={(e) => setLocalName(e.target.value)}
                    placeholder="Nama panggilan Anda (opsional, contoh: Ahmad)"
                    className="w-full min-h-[42px] rounded-xl border border-emerald-900/20 bg-white px-3.5 py-2 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-bold text-emerald-950 hover:bg-amber-400 transition-colors cursor-pointer"
                  >
                    <span>Masuk &amp; Mulai Ibadah</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}

              {/* 3 Login Method Tabs */}
              <div className="grid grid-cols-3 gap-1 rounded-xl bg-emerald-950/5 p-1">
                {(
                  [
                    { id: 'username', label: 'Username', icon: UserCheck },
                    { id: 'google', label: 'Google', icon: LogIn },
                    { id: 'whatsapp', label: 'WhatsApp', icon: MessageCircle },
                  ] as const
                ).map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setTab(item.id);
                        setErrorMsg('');
                      }}
                      className={`flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        tab === item.id
                          ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                          : 'text-emerald-900/70 hover:text-emerald-950'
                      }`}
                    >
                      <Icon className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 space-y-2">
                  <p>{errorMsg}</p>
                  {!isNative && errorMsg.includes('Masuk Langsung di HP') && (
                    <button
                      type="button"
                      onClick={() =>
                        continueAsLocalUser(displayName || waFullName || username || 'Sahabat Hijrah')
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#044E3B] px-3 py-1.5 text-[11px] font-semibold text-amber-100 hover:bg-[#065F46] cursor-pointer"
                    >
                      <span>Masuk di Perangkat (Offline)</span>
                      <ArrowRight className="h-3 w-3" />
                    </button>
                  )}
                </div>
              )}

              {/* TAB 1: USERNAME & PASSWORD */}
              {tab === 'username' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 border-b border-emerald-900/10 pb-2 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setUsernameMode('login');
                        setErrorMsg('');
                      }}
                      className={`pb-1.5 border-b-2 transition-colors cursor-pointer ${
                        usernameMode === 'login'
                          ? 'border-amber-600 text-emerald-950'
                          : 'border-transparent text-emerald-900/55'
                      }`}
                    >
                      Masuk Username
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setUsernameMode('register');
                        setErrorMsg('');
                      }}
                      className={`pb-1.5 border-b-2 transition-colors cursor-pointer ${
                        usernameMode === 'register'
                          ? 'border-amber-600 text-emerald-950'
                          : 'border-transparent text-emerald-900/55'
                      }`}
                    >
                      Daftar Akun Baru
                    </button>
                  </div>

                  <form onSubmit={handleUsernameSubmit} className="space-y-3.5">
                    <div>
                      <label className="block text-xs font-semibold text-emerald-950 mb-1">
                        Username
                      </label>
                      <input
                        type="text"
                        required
                        autoComplete="username"
                        value={username}
                        onChange={(e) => {
                          const nextVal = e.target.value.replace(/\s+/g, '_');
                          setUsername(nextVal);
                          if (usernameMode === 'login') {
                            void checkOwnerStatusIfMatched(nextVal);
                          } else {
                            setOwnerNeedsClaim(false);
                          }
                        }}
                        placeholder="contoh: ahmad_luthfi"
                        className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                      />
                      <p className="mt-1 text-[11px] text-emerald-900/55">
                        Minimal 3–32 karakter (huruf, angka, atau garis bawah _)
                      </p>
                    </div>

                    {usernameMode === 'login' &&
                      ownerNeedsClaim &&
                      username.trim().toLowerCase() === 'touwengs' && (
                        <div className="rounded-xl border border-amber-400/40 bg-amber-50 px-3.5 py-2.5 text-xs text-emerald-950">
                          Aktivasi pertama akun <strong>TOUWENGS</strong>: buat kata sandi baru Anda di bawah.
                        </div>
                      )}

                    {(usernameMode === 'register' ||
                      (usernameMode === 'login' &&
                        ownerNeedsClaim &&
                        username.trim().toLowerCase() === 'touwengs')) && (
                      <div>
                        <label className="block text-xs font-semibold text-emerald-950 mb-1">
                          Nama Lengkap
                        </label>
                        <input
                          type="text"
                          required={usernameMode === 'register'}
                          autoComplete="name"
                          value={displayName}
                          onChange={(e) => setDisplayName(e.target.value)}
                          placeholder="Contoh: Ahmad Luthfi"
                          className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-emerald-950 mb-1">
                        Kata Sandi
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        autoComplete={
                          usernameMode === 'register' || ownerNeedsClaim
                            ? 'new-password'
                            : 'current-password'
                        }
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-[#044E3B] px-4 py-3 text-sm font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer disabled:opacity-60"
                    >
                      <KeyRound className="h-4 w-4" />
                      <span>
                        {loading
                          ? 'Memproses...'
                          : usernameMode === 'register'
                            ? 'Daftar & Masuk Aplikasi'
                            : ownerNeedsClaim && username.trim().toLowerCase() === 'touwengs'
                              ? 'Aktifkan Kata Sandi & Masuk'
                              : 'Masuk Sekarang'}
                      </span>
                    </button>
                  </form>
                </div>
              )}

              {/* TAB 2: GOOGLE / GMAIL */}
              {tab === 'google' && (
                <div className="space-y-4">
                  <div className="rounded-xl border border-emerald-900/10 bg-emerald-50/50 p-4 text-xs text-emerald-900/80 leading-relaxed">
                    Masuk sekali ketuk dengan akun Gmail/Google Anda untuk menyimpan penanda baca
                    Al-Qur&apos;an dan doa favorit agar tetap terjaga.
                  </div>

                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void handleGoogleSignIn()}
                    className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl bg-[#044E3B] py-3.5 text-sm font-semibold text-white shadow-sm hover:bg-[#065F46] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#FBBF24"
                        d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                      />
                    </svg>
                    <span>{loading ? 'Menghubungkan...' : 'Masuk dengan Google / Gmail'}</span>
                  </button>
                </div>
              )}

              {/* TAB 3: WHATSAPP OTP */}
              {tab === 'whatsapp' && (
                <div className="space-y-4">
                  <div className="flex items-center gap-4 border-b border-emerald-900/10 pb-2 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => {
                        setWaMode('register');
                        setOtpSentInfo(null);
                        setErrorMsg('');
                      }}
                      className={`pb-1.5 border-b-2 transition-colors cursor-pointer ${
                        waMode === 'register'
                          ? 'border-amber-600 text-emerald-950'
                          : 'border-transparent text-emerald-900/55'
                      }`}
                    >
                      Daftar WhatsApp
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setWaMode('login');
                        setOtpSentInfo(null);
                        setErrorMsg('');
                      }}
                      className={`pb-1.5 border-b-2 transition-colors cursor-pointer ${
                        waMode === 'login'
                          ? 'border-amber-600 text-emerald-950'
                          : 'border-transparent text-emerald-900/55'
                      }`}
                    >
                      Masuk WhatsApp
                    </button>
                  </div>

                  {!otpSentInfo ? (
                    <form onSubmit={handleRequestOtp} className="space-y-3.5">
                      {waMode === 'register' && (
                        <div>
                          <label className="block text-xs font-semibold text-emerald-950 mb-1">
                            Nama Lengkap
                          </label>
                          <input
                            type="text"
                            required
                            value={waFullName}
                            onChange={(e) => setWaFullName(e.target.value)}
                            placeholder="Contoh: Ahmad Luthfi"
                            className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                          />
                        </div>
                      )}
                      <div>
                        <label className="block text-xs font-semibold text-emerald-950 mb-1">
                          Nomor WhatsApp
                        </label>
                        <input
                          type="tel"
                          required
                          value={waPhone}
                          onChange={(e) => setWaPhone(e.target.value)}
                          placeholder="081234567890"
                          className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-semibold text-emerald-950 hover:bg-amber-400 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <span>{loading ? 'Memproses...' : 'Kirim Kode OTP'}</span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleVerifyOtp} className="space-y-3.5">
                      <div className="rounded-xl border border-amber-500/40 bg-amber-50/70 p-3.5 text-xs text-emerald-950 space-y-1.5">
                        <p>
                          Kode OTP untuk{' '}
                          <strong className="font-mono">{otpSentInfo.normalizedPhone}</strong>:
                        </p>
                        <p className="font-mono text-base font-bold text-emerald-900">
                          {otpSentInfo.demoOtp}
                        </p>
                        <a
                          href={otpSentInfo.whatsappUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-emerald-800 underline font-medium"
                        >
                          <span>Kirim konfirmasi via WhatsApp</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      </div>

                      <input
                        type="text"
                        required
                        maxLength={6}
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="Masukkan 6 digit kode OTP"
                        className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-center font-mono text-lg tracking-widest text-emerald-950 focus:border-emerald-700 focus:outline-none"
                      />

                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setOtpSentInfo(null);
                            setOtpCode('');
                          }}
                          className="rounded-xl border border-emerald-900/20 px-4 py-2.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
                        >
                          Ubah Nomor
                        </button>
                        <button
                          type="submit"
                          disabled={loading}
                          className="flex-1 rounded-xl bg-emerald-900 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors cursor-pointer"
                        >
                          {loading ? 'Memverifikasi...' : 'Verifikasi & Masuk'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-emerald-900/60 pt-1">
                <ShieldCheck className="h-3.5 w-3.5 text-amber-600" />
                <span>Masuk untuk mengakses Al-Qur&apos;an, Iqro, Jadwal Sholat, dan Doa.</span>
              </p>

              {!isNativeMobileApp() && isInstalled && (
                <div className="text-center">
                  <button
                    type="button"
                    onClick={resetDownloadAvailability}
                    className="text-[11px] font-semibold text-emerald-800 underline hover:text-emerald-950 cursor-pointer"
                  >
                    Ingin mengunduh ulang APK / pasang aplikasi? Tampilkan tombol
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
