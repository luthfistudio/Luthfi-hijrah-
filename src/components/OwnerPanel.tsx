import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, orderBy, query, Timestamp } from 'firebase/firestore';
import { CheckCircle2, Download, ExternalLink, RefreshCw, Search, ShieldCheck, Smartphone, Users } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { type ApkReleaseInfo, triggerDirectApkDownload, usePWAInstall } from '../hooks/usePWAInstall';
import { buildApiUrl, buildAuthHeaders, isApiConfiguredForCurrentPlatform } from '../lib/apiClient';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';

interface UnifiedUserRow {
  uid: string;
  username?: string;
  displayName: string;
  photoURL?: string;
  contact: string;
  whatsappNumber?: string;
  loginMethod: 'google' | 'whatsapp' | 'username';
  city?: string;
  lastReadLabel?: string;
  createdAt: string;
  lastLoginAt: string;
}

function formatIsoDate(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function formatReadable(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export const OwnerPanel: React.FC = () => {
  const { isOwner, firebaseUser } = useAuth();
  const { refreshApkRelease } = usePWAInstall();
  const [rows, setRows] = useState<UnifiedUserRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | 'username' | 'google' | 'whatsapp'>('all');

  const [githubRepoInput, setGithubRepoInput] = useState('');
  const [customApkUrlInput, setCustomApkUrlInput] = useState('');
  const [apkStatus, setApkStatus] = useState<ApkReleaseInfo | null>(null);
  const [apkSaving, setApkSaving] = useState(false);
  const [apkMsg, setApkMsg] = useState('');
  const [apkErr, setApkErr] = useState('');

  const fetchAllUsers = useCallback(async () => {
    if (!isOwner) return;
    setLoading(true);
    setErrorMsg('');

    const combined: UnifiedUserRow[] = [];

    const seenKeys = new Set<string>();

    // 1. Fetch users from Cloud Firestore when signed in via Firebase Owner (admins/{uid} or verified email)
    if (firebaseUser) {
      try {
        const q = query(collection(db, 'users'), orderBy('lastLoginAt', 'desc'), limit(200));
        const snap = await getDocs(q);
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          const method: 'google' | 'whatsapp' | 'username' =
            d.loginMethod === 'username' || d.loginMethod === 'whatsapp' || d.loginMethod === 'google'
              ? d.loginMethod
              : 'google';
          const uid = String(d.uid || docSnap.id);
          const photo = typeof d.photoURL === 'string' && d.photoURL ? d.photoURL : undefined;
          seenKeys.add(`${method}-${uid}`);
          combined.push({
            uid,
            username: typeof d.username === 'string' ? d.username : undefined,
            displayName: String(d.displayName || 'Jamaah Luthfi Hijrah'),
            photoURL: photo,
            contact:
              method === 'whatsapp' && typeof d.whatsappNumber === 'string'
                ? d.whatsappNumber
                : method === 'username' && typeof d.username === 'string'
                  ? `@${d.username}`
                  : String(d.email || '-'),
            whatsappNumber: typeof d.whatsappNumber === 'string' ? d.whatsappNumber : undefined,
            loginMethod: method,
            city: typeof d.city === 'string' ? d.city : undefined,
            lastReadLabel:
              d.lastReadSurahName && d.lastReadAyah
                ? `${d.lastReadSurahName} : ${d.lastReadAyah}`
                : undefined,
            createdAt: formatIsoDate(d.createdAt),
            lastLoginAt: formatIsoDate(d.lastLoginAt),
          });
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.LIST, 'users');
        setErrorMsg(
          'Akses Firestore ke daftar pengguna belum diizinkan. Pastikan dokumen admins/{UID} sudah dibuat di Firebase Console.',
        );
      }
    }

    // 2. Fetch Username & WhatsApp users from Express server when configured (web/PWA/custom API)
    if (isApiConfiguredForCurrentPlatform()) {
      try {
        const headers = buildAuthHeaders();
        if (firebaseUser) {
          const idToken = await firebaseUser.getIdToken();
          headers.Authorization = `Bearer ${idToken}`;
        }
        const resp = await fetch(buildApiUrl('/api/owner/whatsapp-users'), {
          credentials: 'include',
          headers,
        });
        if (resp.ok) {
          const data = (await resp.json()) as {
            users?: Array<{
              uid: string;
              username?: string;
              displayName: string;
              photoURL?: string;
              phone: string;
              loginMethod?: 'username' | 'whatsapp';
              city?: string;
              lastReadSurahName?: string;
              lastReadAyah?: number;
              createdAt: string;
              lastLoginAt: string;
            }>;
          };
          for (const u of data.users || []) {
            const method = u.loginMethod || 'whatsapp';
            const dedupKey = `${method}-${u.uid}`;
            if (seenKeys.has(dedupKey)) continue;
            seenKeys.add(dedupKey);
            combined.push({
              uid: u.uid,
              username: u.username,
              displayName: u.displayName,
              photoURL: typeof u.photoURL === 'string' && u.photoURL ? u.photoURL : undefined,
              contact: u.phone,
              whatsappNumber: method === 'whatsapp' ? u.phone : undefined,
              loginMethod: method,
              city: u.city,
              lastReadLabel:
                u.lastReadSurahName && u.lastReadAyah
                  ? `${u.lastReadSurahName} : ${u.lastReadAyah}`
                  : undefined,
              createdAt: u.createdAt,
              lastLoginAt: u.lastLoginAt,
            });
          }
        } else if (!firebaseUser) {
          const errData = (await resp.json().catch(() => ({}))) as { error?: string };
          setErrorMsg(errData.error || 'Gagal memuat database pengguna server.');
        }
      } catch (err) {
        if (!firebaseUser) {
          setErrorMsg(err instanceof Error ? err.message : 'Gagal memuat database pengguna server.');
        }
      }
    }

    combined.sort((a, b) => new Date(b.lastLoginAt).getTime() - new Date(a.lastLoginAt).getTime());
    setRows(combined);
    setLoading(false);
  }, [firebaseUser, isOwner]);

  const fetchApkConfig = useCallback(async () => {
    if (!isOwner || !isApiConfiguredForCurrentPlatform()) return;
    try {
      const headers = buildAuthHeaders();
      if (firebaseUser) {
        headers.Authorization = `Bearer ${await firebaseUser.getIdToken()}`;
      }
      const resp = await fetch(buildApiUrl('/api/owner/apk-config'), {
        credentials: 'include',
        headers,
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as {
        config?: { githubRepo?: string; customApkUrl?: string };
        status?: ApkReleaseInfo;
      };
      if (data.config) {
        setGithubRepoInput(data.config.githubRepo || '');
        setCustomApkUrlInput(data.config.customApkUrl || '');
      }
      if (data.status) {
        setApkStatus(data.status);
      }
    } catch {
      // ignore initial fetch failure
    }
  }, [firebaseUser, isOwner]);

  const handleSaveApkConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setApkSaving(true);
    setApkMsg('');
    setApkErr('');
    try {
      const headers = buildAuthHeaders({
        'Content-Type': 'application/json',
      });
      if (firebaseUser) {
        headers.Authorization = `Bearer ${await firebaseUser.getIdToken()}`;
      }
      const resp = await fetch(buildApiUrl('/api/owner/apk-config'), {
        method: 'PUT',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          githubRepo: githubRepoInput.trim(),
          customApkUrl: customApkUrlInput.trim(),
        }),
      });
      const data = (await resp.json()) as {
        error?: string;
        status?: ApkReleaseInfo;
      };
      if (!resp.ok) {
        setApkErr(data.error || 'Gagal menyimpan pengaturan rilis APK.');
        return;
      }
      if (data.status) {
        setApkStatus(data.status);
      }
      await refreshApkRelease();
      setApkMsg(
        data.status?.available
          ? 'Pengaturan tersimpan dan file APK Android siap diunduh dari halaman web.'
          : 'Pengaturan tersimpan. Pastikan build GitHub Actions terbaru sudah selesai agar file APK terbit di Releases.',
      );
    } catch {
      setApkErr('Tidak dapat terhubung ke server untuk menyimpan pengaturan APK.');
    } finally {
      setApkSaving(false);
    }
  };

  useEffect(() => {
    void fetchAllUsers();
    void fetchApkConfig();
  }, [fetchAllUsers, fetchApkConfig]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return rows.filter((row) => {
      if (methodFilter !== 'all' && row.loginMethod !== methodFilter) return false;
      if (!term) return true;
      return (
        row.displayName.toLowerCase().includes(term) ||
        (row.username || '').toLowerCase().includes(term) ||
        row.contact.toLowerCase().includes(term) ||
        (row.whatsappNumber || '').toLowerCase().includes(term)
      );
    });
  }, [methodFilter, rows, search]);

  if (!isOwner) {
    return null;
  }

  const usernameCount = rows.filter((r) => r.loginMethod === 'username').length;
  const googleCount = rows.filter((r) => r.loginMethod === 'google').length;
  const waCount = rows.filter((r) => r.loginMethod === 'whatsapp').length;

  const exportCsv = () => {
    const header = [
      'UID',
      'Username',
      'Nama',
      'Email/Kontak',
      'No WhatsApp',
      'Metode Login',
      'Terakhir Baca',
      'Terdaftar',
      'Login Terakhir',
    ];
    const lines = [
      header.join(','),
      ...filtered.map((r) =>
        [
          r.uid,
          `"${(r.username || '-').replace(/"/g, '""')}"`,
          `"${r.displayName.replace(/"/g, '""')}"`,
          `"${r.contact.replace(/"/g, '""')}"`,
          `"${(r.whatsappNumber || '-').replace(/"/g, '""')}"`,
          r.loginMethod,
          `"${(r.lastReadLabel || '-').replace(/"/g, '""')}"`,
          r.createdAt,
          r.lastLoginAt,
        ].join(','),
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `luthfi-hijrah-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <ShieldCheck className="h-4 w-4" />
            <span>Panel Khusus Owner · Tersinkron Database (@TOUWENGS / ahmadlthfi10@gmail.com)</span>
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold text-emerald-950">
            Database Pengguna Terdaftar
          </h2>
          <p className="mt-1 text-sm text-emerald-900/75">
            Hanya dapat dilihat oleh Owner. Menampilkan jamaah yang masuk melalui Username, Google/Gmail, maupun WhatsApp.
          </p>
          {!firebaseUser && (
            <p className="mt-1.5 text-xs text-amber-800">
              Sedang masuk via @TOUWENGS (menampilkan akun Username &amp; WhatsApp). Masuk juga via Google Owner jika ingin memuat daftar akun Google cloud.
            </p>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => void fetchAllUsers()}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-900/15 bg-white px-4 py-2.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Segarkan</span>
          </button>
          <button
            type="button"
            onClick={exportCsv}
            className="inline-flex items-center gap-2 rounded-xl bg-[#044E3B] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#065F46] transition-colors cursor-pointer"
          >
            <Download className="h-4 w-4" />
            <span>Unduh CSV</span>
          </button>
        </div>
      </div>

      {/* Android APK Release Integration Card */}
      <form
        onSubmit={handleSaveApkConfig}
        className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-4"
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h3 className="font-display text-xl font-bold text-emerald-950 flex items-center gap-2">
              <Smartphone className="h-5 w-5 text-amber-700 shrink-0" />
              <span>Distribusi APK Android (GitHub Releases / Link Langsung)</span>
            </h3>
            <p className="mt-1 text-xs sm:text-sm text-emerald-900/75 leading-relaxed">
              Hubungkan repositori GitHub proyek ini agar tombol <strong>Download APK Android</strong> otomatis muncul di halaman masuk &amp; header web bagi semua pengunjung, dan hilang setelah diklik.
            </p>
          </div>
          {apkStatus?.available && apkStatus.downloadUrl && (
            <button
              type="button"
              onClick={() =>
                triggerDirectApkDownload(
                  apkStatus.downloadUrl!,
                  apkStatus.fileName || 'Luthfi-Hijrah-Android.apk',
                )
              }
              className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              <span>Unduh APK Sekarang</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
              Repositori GitHub (contoh: username/luthfi-hijrah)
            </label>
            <input
              type="text"
              value={githubRepoInput}
              onChange={(e) => setGithubRepoInput(e.target.value)}
              placeholder="https://github.com/username/luthfi-hijrah"
              className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
              Atau Link Langsung APK / MediaFire (Opsional)
            </label>
            <input
              type="url"
              value={customApkUrlInput}
              onChange={(e) => setCustomApkUrlInput(e.target.value)}
              placeholder="https://..."
              className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
            />
          </div>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-t border-emerald-900/10 pt-4">
          <div className="text-xs text-emerald-900/75 space-y-1">
            {apkStatus?.available ? (
              <p className="flex items-center gap-1.5 font-medium text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>
                  APK aktif: <strong>{apkStatus.fileName || 'Luthfi-Hijrah-Android.apk'}</strong>
                  {typeof apkStatus.sizeBytes === 'number'
                    ? ` (${(apkStatus.sizeBytes / (1024 * 1024)).toFixed(1)} MB)`
                    : ''}
                </span>
              </p>
            ) : apkStatus?.configured ? (
              <p className="text-amber-800">
                Repo <strong>{apkStatus.repo}</strong> terhubung, namun file APK belum ditemukan di GitHub Releases. Jalankan workflow build Android setelah push pembaruan ini.
              </p>
            ) : (
              <p>
                Belum terhubung ke repositori GitHub. Isi salah satu kolom di samping lalu simpan.
              </p>
            )}

            {apkStatus?.actionsUrl && !apkStatus.available && (
              <a
                href={apkStatus.actionsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-emerald-800 underline"
              >
                <span>Buka GitHub Actions Repositori</span>
                <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>

          <button
            type="submit"
            disabled={apkSaving}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#044E3B] px-5 py-2.5 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
          >
            <span>{apkSaving ? 'Menyimpan...' : 'Simpan & Cek Rilis'}</span>
          </button>
        </div>

        {apkMsg && <p className="text-xs font-medium text-emerald-800">{apkMsg}</p>}
        {apkErr && <p className="text-xs font-medium text-red-700">{apkErr}</p>}
      </form>

      {/* Summary metrics */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5">
          <p className="text-xs font-medium text-emerald-900/65">Total Pengguna</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-emerald-950">
            {rows.length}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5">
          <p className="text-xs font-medium text-emerald-900/65">Akun Username</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-emerald-900">
            {usernameCount}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5">
          <p className="text-xs font-medium text-emerald-900/65">Akun Google</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-emerald-800">
            {googleCount}
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-900/10 bg-white p-5">
          <p className="text-xs font-medium text-emerald-900/65">Akun WhatsApp</p>
          <p className="mt-2 font-mono text-3xl font-bold tabular-nums text-amber-700">
            {waCount}
          </p>
        </div>
      </div>

      {/* Search & Filter */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-900/45" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari username, nama, email, atau nomor WA..."
            className="w-full rounded-xl border border-emerald-900/15 bg-white py-2.5 pl-10 pr-4 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl bg-emerald-950/5 p-1">
          {(['all', 'username', 'google', 'whatsapp'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                methodFilter === m
                  ? 'bg-white text-emerald-950 shadow-sm'
                  : 'text-emerald-900/70 hover:text-emerald-950'
              }`}
            >
              {m === 'all'
                ? 'Semua'
                : m === 'username'
                  ? 'Username'
                  : m === 'google'
                    ? 'Google'
                    : 'WhatsApp'}
            </button>
          ))}
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900">
          {errorMsg}
        </div>
      )}

      {/* Database Table */}
      <div className="overflow-hidden rounded-2xl border border-emerald-900/10 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-emerald-900/10 bg-emerald-950/[0.02] text-xs font-semibold text-emerald-900/70">
                <th className="px-5 py-3.5">Username &amp; Nama</th>
                <th className="px-5 py-3.5">Email / Kontak</th>
                <th className="px-5 py-3.5">Metode</th>
                <th className="px-5 py-3.5">Penanda Al-Qur&apos;an</th>
                <th className="px-5 py-3.5">Login Terakhir</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-emerald-900/10">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-10 text-center text-sm text-emerald-900/60">
                    <Users className="mx-auto mb-2 h-6 w-6 text-emerald-900/35" />
                    {loading ? 'Memuat data pengguna...' : 'Belum ada data pengguna yang cocok.'}
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr key={`${row.loginMethod}-${row.uid}`} className="hover:bg-emerald-50/40">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        {row.photoURL ? (
                          <img
                            src={row.photoURL}
                            alt={row.displayName}
                            referrerPolicy="no-referrer"
                            className="h-9 w-9 rounded-full object-cover border border-amber-400/70 shrink-0"
                          />
                        ) : (
                          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-900 text-amber-200 text-xs font-bold shrink-0">
                            {row.displayName.charAt(0).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-emerald-950 truncate">{row.displayName}</p>
                          {row.username && (
                            <p className="font-mono text-xs text-emerald-800/75 truncate">@{row.username}</p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-emerald-900/80">
                      <div>{row.contact}</div>
                      {row.loginMethod === 'google' && row.whatsappNumber && (
                        <div className="text-xs text-emerald-800/65 mt-0.5">
                          WA: {row.whatsappNumber}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-xs font-semibold text-emerald-900">
                      {row.loginMethod === 'google'
                        ? 'Google / Gmail'
                        : row.loginMethod === 'username'
                          ? 'Username'
                          : 'WhatsApp'}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-emerald-900/75">
                      {row.lastReadLabel || '—'}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs tabular-nums text-emerald-900/70">
                      {formatReadable(row.lastLoginAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};
