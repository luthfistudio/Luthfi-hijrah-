import React, { useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Compass,
  ExternalLink,
  KeyRound,
  Lock,
  MessageCircle,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { useAppConfig } from '../contexts/AppConfigContext';
import { useAuth } from '../contexts/AuthContext';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { toQuranicSukun } from '../lib/arabicFormat';
import {
  buildApiUrl,
  buildAuthHeaders,
  parseApiJson,
  shouldUseFirebaseDirectAuth,
} from '../lib/apiClient';
import { isNativeMobileApp } from '../lib/nativeAdzanScheduler';
import { AppBrandLogo } from './AppBrandLogo';
import { CreatorCopyright } from './CreatorCopyright';
import { PWAInstallButton } from './PWAInstallButton';

export const AuthGate: React.FC = () => {
  const {
    loginWithUsername,
    claimOwnerUsername,
    registerWithUsername,
    loginWithWhatsAppPassword,
    registerWithWhatsAppPassword,
    setWhatsAppSession,
  } = useAuth();
  const { config } = useAppConfig();
  const isNative = isNativeMobileApp();
  const useFirebaseDirect = shouldUseFirebaseDirectAuth();
  const { isInstalled, resetDownloadAvailability } = usePWAInstall();

  const [tab, setTab] = useState<'username' | 'whatsapp'>('username');
  const [usernameMode, setUsernameMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [password, setPassword] = useState('');
  const [ownerNeedsClaim, setOwnerNeedsClaim] = useState(false);

  const [waMode, setWaMode] = useState<'login' | 'register'>('register');
  const [waFullName, setWaFullName] = useState('');
  const [waPhone, setWaPhone] = useState('');
  const [waPassword, setWaPassword] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [otpSentInfo, setOtpSentInfo] = useState<{
    normalizedPhone: string;
    demoOtp: string;
    whatsappUrl: string;
  } | null>(null);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const checkOwnerStatusIfMatched = async (rawValue: string) => {
    if (useFirebaseDirect || rawValue.trim().toLowerCase() !== 'touwengs') {
      setOwnerNeedsClaim(false);
      return;
    }
    try {
      const resp = await fetch(buildApiUrl('/api/auth/owner/status'), {
        credentials: 'include',
        headers: buildAuthHeaders(),
      });
      const contentType = (resp.headers.get('content-type') || '').toLowerCase();
      if (resp.ok && contentType.includes('application/json')) {
        const data = (await resp.json()) as { needsClaim?: boolean };
        setOwnerNeedsClaim(Boolean(data.needsClaim));
      }
    } catch {
      // ignore offline
    }
  };

  const handleUsernameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const normalized = username.trim().toLowerCase();
      if (usernameMode === 'register') {
        await registerWithUsername(normalized, displayName, password);
      } else if (!useFirebaseDirect && normalized === 'touwengs' && ownerNeedsClaim) {
        await claimOwnerUsername(password, displayName || 'Owner Ayo Hijrah');
      } else {
        await loginWithUsername(normalized, password);
      }
    } catch (err) {
      const maybeClaimErr = err as Error & { needsOwnerClaim?: boolean };
      if (maybeClaimErr.needsOwnerClaim) {
        setOwnerNeedsClaim(true);
        setErrorMsg('Akun TOUWENGS belum memiliki kata sandi. Silakan buat kata sandi baru di bawah.');
      } else {
        setErrorMsg(
          err instanceof Error
            ? err.message
            : 'Tidak dapat terhubung ke layanan akun online. Periksa koneksi internet Anda.',
        );
      }
    } finally {
      setLoading(false);
    }
  };

  const handleWhatsAppDirectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      if (waMode === 'register') {
        await registerWithWhatsAppPassword(waPhone, waFullName, waPassword);
      } else {
        await loginWithWhatsAppPassword(waPhone, waPassword);
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal masuk dengan nomor WhatsApp. Periksa koneksi internet Anda.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setLoading(true);
    try {
      const resp = await fetch(buildApiUrl('/api/auth/whatsapp/request-otp'), {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ phone: waPhone, fullName: waFullName, mode: waMode }),
      });
      const data = await parseApiJson<{
        error?: string;
        normalizedPhone?: string;
        demoOtp?: string;
        whatsappUrl?: string;
      }>(resp, 'Gagal mengirim kode OTP WhatsApp.');
      if (!resp.ok || !data.normalizedPhone || !data.demoOtp) {
        setErrorMsg(data.error || 'Gagal mengirim kode OTP WhatsApp.');
        return;
      }
      setOtpSentInfo({
        normalizedPhone: data.normalizedPhone,
        demoOtp: data.demoOtp,
        whatsappUrl: data.whatsappUrl || '',
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Tidak dapat menghubungi server verifikasi WhatsApp. Periksa koneksi internet Anda.',
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!otpSentInfo) return;
    setErrorMsg('');
    setLoading(true);
    try {
      const resp = await fetch(buildApiUrl('/api/auth/whatsapp/verify-otp'), {
        method: 'POST',
        credentials: 'include',
        headers: buildAuthHeaders({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          phone: otpSentInfo.normalizedPhone,
          code: otpCode,
        }),
      });
      const data = await parseApiJson<{
        error?: string;
        token?: string;
        user?: {
          uid: string;
          phone: string;
          displayName: string;
          username?: string;
          city?: string;
        };
      }>(resp, 'Kode OTP tidak valid.');
      if (!resp.ok || !data.user) {
        setErrorMsg(data.error || 'Kode OTP tidak valid.');
        return;
      }
      setWhatsAppSession(
        {
          uid: data.user.uid,
          username: data.user.username,
          displayName: data.user.displayName,
          whatsappNumber: data.user.phone,
          loginMethod: 'whatsapp',
          city: data.user.city,
        },
        data.token,
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Verifikasi OTP gagal. Coba lagi.',
      );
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
              {toQuranicSukun('بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ')}
            </p>
            <div className="flex items-center gap-3.5">
              <AppBrandLogo
                logoUrl={config.appLogoUrl}
                appName={config.appName}
                size="lg"
                shape="circle"
                className="shadow-xl"
              />
              <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-wide text-amber-100 leading-tight">
                {config.appName}
              </h1>
            </div>
            <p className="text-sm sm:text-base text-emerald-100/85 leading-relaxed max-w-md">
              Sahabat ibadah harian yang tenang dan lengkap. Masuk atau daftar secara online sekali
              saja — setelah masuk, Mushaf Al-Qur&apos;an 114 Surah, Iqro Jilid 1–6, Jadwal Sholat
              &amp; Adzan Otomatis, Tasbih, Praktek Wudhu &amp; Sholat, serta Hadits &amp; Doa dapat
              digunakan secara offline.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-emerald-100/85">
            <div className="rounded-2xl border border-amber-400/25 bg-[#02241B]/65 p-4 flex items-start gap-3">
              <BookOpen className="h-5 w-5 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-white">Offline Setelah Masuk</p>
                <p className="mt-0.5 text-emerald-100/75">
                  Setelah login online, seluruh fitur ibadah tersimpan aman dan berjalan tanpa internet.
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

        {/* Right: Required Online Login / Register Card */}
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
                Masuk atau daftar secara online menggunakan Username atau WhatsApp. Setelah masuk,
                seluruh fitur dapat digunakan offline.
              </p>
            </div>

            <div className="p-6 space-y-5">
              {/* 2 Login Method Tabs: Username & WhatsApp */}
              <div className="grid grid-cols-2 gap-1 rounded-xl bg-emerald-950/5 p-1">
                {(
                  [
                    { id: 'username', label: 'Username', icon: UserCheck },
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
                      className={`flex min-h-[44px] items-center justify-center gap-2 rounded-lg px-3 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                        tab === item.id
                          ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                          : 'text-emerald-900/70 hover:text-emerald-950'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>

              {errorMsg && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800 leading-relaxed">
                  <p>{errorMsg}</p>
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

              {/* TAB 2: WHATSAPP (Direct Firebase Auth in standalone APK, OTP via Express when server available) */}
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

                  {useFirebaseDirect ? (
                    <form onSubmit={handleWhatsAppDirectSubmit} className="space-y-3.5">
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
                      <div>
                        <label className="block text-xs font-semibold text-emerald-950 mb-1">
                          Kata Sandi
                        </label>
                        <input
                          type="password"
                          required
                          minLength={6}
                          autoComplete={waMode === 'register' ? 'new-password' : 'current-password'}
                          value={waPassword}
                          onChange={(e) => setWaPassword(e.target.value)}
                          placeholder="Minimal 6 karakter"
                          className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-sm font-semibold text-emerald-950 hover:bg-amber-400 transition-colors cursor-pointer disabled:opacity-60"
                      >
                        <span>
                          {loading
                            ? 'Memproses...'
                            : waMode === 'register'
                              ? 'Daftar & Masuk WhatsApp'
                              : 'Masuk dengan WhatsApp'}
                        </span>
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </form>
                  ) : !otpSentInfo ? (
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
                <span>Masuk online sekali, lalu gunakan Al-Qur&apos;an, Iqro, Adzan &amp; Doa offline.</span>
              </p>

              {!isNative && isInstalled && (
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

              <CreatorCopyright variant="compact" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
