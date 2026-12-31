import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  Timestamp,
} from 'firebase/firestore';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Database,
  Download,
  ExternalLink,
  Eye,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  Upload,
  UploadCloud,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { useAppConfig } from '../contexts/AppConfigContext';
import { useAuth } from '../contexts/AuthContext';
import {
  type AppGlobalConfig,
  DEFAULT_APP_CONFIG,
  formatRupiah,
  sanitizeAppConfig,
} from '../lib/appConfig';
import { db } from '../lib/firebase';

interface CollectionStats {
  appConfigExists: boolean | null;
  adminMarkerExists: boolean | null;
  usersCount: number | null;
  donationsCount: number | null;
  donorBoardCount: number | null;
  globalChatCount: number | null;
}

type InspectorCollection = 'appConfig' | 'users' | 'donations' | 'donorBoard' | 'globalChat';

interface InspectorDoc {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  badge?: string;
  raw: Record<string, unknown>;
}

interface ChatModerationRow {
  id: string;
  authorName: string;
  authorBadge: string;
  text: string;
  createdAt: string;
}

function toIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string') return val;
  return '';
}

function formatReadable(iso: string): string {
  if (!iso) return '—';
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function sanitizeRawForDisplay(data: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if (v instanceof Timestamp) {
      out[k] = v.toDate().toISOString();
    } else if (typeof v === 'string' && v.startsWith('data:image/') && v.length > 160) {
      out[k] = `[GAMBAR_BASE64 · ${Math.round(v.length / 1024)} KB]`;
    } else {
      out[k] = v;
    }
  }
  return out;
}

export const OwnerDatabasePanel: React.FC = () => {
  const { firebaseUser, isOwner, refreshOwnerStatus } = useAuth();
  const { config, saveGlobalConfig, refreshLeaderboard } = useAppConfig();

  const [stats, setStats] = useState<CollectionStats>({
    appConfigExists: null,
    adminMarkerExists: null,
    usersCount: null,
    donationsCount: null,
    donorBoardCount: null,
    globalChatCount: null,
  });
  const [loadingStats, setLoadingStats] = useState(false);
  const [syncingConfig, setSyncingConfig] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [resettingConfig, setResettingConfig] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importingConfig, setImportingConfig] = useState(false);
  const [includeProofsInBackup, setIncludeProofsInBackup] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState(true);

  // On-demand Collection Data Inspector
  const [inspectorTab, setInspectorTab] = useState<InspectorCollection | null>(null);
  const [inspectorDocs, setInspectorDocs] = useState<InspectorDoc[]>([]);
  const [inspectorLoading, setInspectorLoading] = useState(false);
  const [inspectorSearch, setInspectorSearch] = useState('');
  const [expandedDocId, setExpandedDocId] = useState<string | null>(null);
  const [deletingDocId, setDeletingDocId] = useState<string | null>(null);

  // Quick Global Chat Moderation
  const [chatRows, setChatRows] = useState<ChatModerationRow[]>([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [deletingChatId, setDeletingChatId] = useState<string | null>(null);

  const projectId = firebaseConfig.projectId;
  const databaseId = firebaseConfig.firestoreDatabaseId;
  const consoleUrl = `https://console.firebase.google.com/project/${projectId}/firestore/databases/${databaseId}/data`;

  const loadStats = useCallback(async () => {
    setLoadingStats(true);
    setErrorMsg('');
    try {
      const next: CollectionStats = {
        appConfigExists: null,
        adminMarkerExists: null,
        usersCount: null,
        donationsCount: null,
        donorBoardCount: null,
        globalChatCount: null,
      };

      const safeCount = async (colName: string): Promise<number | null> => {
        try {
          const snap = await getCountFromServer(collection(db, colName));
          return snap.data().count;
        } catch {
          return null;
        }
      };

      const [cfgSnap, boardCount, chatCount] = await Promise.all([
        getDoc(doc(db, 'appConfig', 'global')).catch(() => null),
        safeCount('donorBoard'),
        safeCount('globalChat'),
      ]);
      next.appConfigExists = cfgSnap ? cfgSnap.exists() : null;
      next.donorBoardCount = boardCount;
      next.globalChatCount = chatCount;

      if (firebaseUser) {
        const [adminSnap, usersCount, donationsCount] = await Promise.all([
          getDoc(doc(db, 'admins', firebaseUser.uid)).catch(() => null),
          safeCount('users'),
          safeCount('donations'),
        ]);
        next.adminMarkerExists = adminSnap ? adminSnap.exists() : null;
        next.usersCount = usersCount;
        next.donationsCount = donationsCount;
      }

      setStats(next);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membaca ringkasan koleksi Firestore.',
      );
    } finally {
      setLoadingStats(false);
    }
  }, [firebaseUser]);

  const loadRecentChat = useCallback(async () => {
    setLoadingChat(true);
    try {
      const q = query(
        collection(db, 'globalChat'),
        orderBy('createdAt', 'desc'),
        limit(30),
      );
      const snap = await getDocs(q);
      const rows: ChatModerationRow[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        rows.push({
          id: docSnap.id,
          authorName: String(d.authorName || 'Jamaah'),
          authorBadge: String(d.authorBadge || 'member'),
          text: String(d.text || ''),
          createdAt: toIso(d.createdAt),
        });
      });
      setChatRows(rows);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memuat pesan chat global dari Firestore.',
      );
    } finally {
      setLoadingChat(false);
    }
  }, []);

  useEffect(() => {
    void loadStats();
    void loadRecentChat();
  }, [loadStats, loadRecentChat]);

  const loadInspector = useCallback(
    async (col: InspectorCollection) => {
      setInspectorTab(col);
      setInspectorLoading(true);
      setInspectorDocs([]);
      setExpandedDocId(null);
      setErrorMsg('');

      try {
        if (col === 'appConfig') {
          const snap = await getDoc(doc(db, 'appConfig', 'global'));
          if (snap.exists()) {
            const d = snap.data();
            setInspectorDocs([
              {
                id: 'global',
                title: String(d.appName || config.appName),
                subtitle: `Tema: ${String(d.themeId || '-')} · Font: ${String(d.fontId || '-')} · Min Donasi: ${formatRupiah(Number(d.donationMinAmount || 10000))}`,
                meta: formatReadable(toIso(d.updatedAt)),
                badge: d.donationEnabled ? 'Donasi Aktif' : 'Donasi Nonaktif',
                raw: sanitizeRawForDisplay(d),
              },
            ]);
          }
          return;
        }

        if ((col === 'users' || col === 'donations') && !firebaseUser) {
          setErrorMsg(
            `Untuk melihat isi koleksi "${col}", silakan masuk terlebih dahulu menggunakan akun Google Owner.`,
          );
          return;
        }

        let q;
        if (col === 'users') {
          q = query(collection(db, 'users'), orderBy('lastLoginAt', 'desc'), limit(25));
        } else if (col === 'donations') {
          q = query(collection(db, 'donations'), orderBy('createdAt', 'desc'), limit(25));
        } else if (col === 'donorBoard') {
          q = query(collection(db, 'donorBoard'), orderBy('amount', 'desc'), limit(25));
        } else {
          q = query(collection(db, 'globalChat'), orderBy('createdAt', 'desc'), limit(25));
        }

        const snap = await getDocs(q);
        const mapped: InspectorDoc[] = snap.docs.map((docSnap) => {
          const d = docSnap.data();
          if (col === 'users') {
            return {
              id: docSnap.id,
              title: String(d.displayName || d.username || 'Pengguna'),
              subtitle: String(d.email || d.whatsappNumber || '—'),
              meta: formatReadable(toIso(d.lastLoginAt)),
              badge: String(d.loginMethod || 'google'),
              raw: sanitizeRawForDisplay(d),
            };
          }
          if (col === 'donations') {
            return {
              id: docSnap.id,
              title: `${String(d.donorName || 'Donatur')} · ${formatRupiah(Number(d.amount || 0))}`,
              subtitle: String(d.message || 'Tanpa pesan doa'),
              meta: formatReadable(toIso(d.createdAt)),
              badge: String(d.status || 'pending'),
              raw: sanitizeRawForDisplay(d),
            };
          }
          if (col === 'donorBoard') {
            return {
              id: docSnap.id,
              title: `${String(d.donorName || 'Hamba Allah')} · ${formatRupiah(Number(d.amount || 0))}`,
              subtitle: String(d.message || 'Tanpa pesan doa'),
              meta: formatReadable(toIso(d.verifiedAt)),
              badge: String(d.method || 'qris').toUpperCase(),
              raw: sanitizeRawForDisplay(d),
            };
          }
          return {
            id: docSnap.id,
            title: String(d.authorName || 'Jamaah'),
            subtitle: String(d.text || ''),
            meta: formatReadable(toIso(d.createdAt)),
            badge: String(d.authorBadge || 'member'),
            raw: sanitizeRawForDisplay(d),
          };
        });
        setInspectorDocs(mapped);
      } catch (err) {
        setErrorMsg(
          err instanceof Error ? err.message : `Gagal memuat dokumen dari koleksi ${col}.`,
        );
      } finally {
        setInspectorLoading(false);
      }
    },
    [config.appName, firebaseUser],
  );

  const filteredInspectorDocs = useMemo(() => {
    const q = inspectorSearch.trim().toLowerCase();
    if (!q) return inspectorDocs;
    return inspectorDocs.filter(
      (d) =>
        d.id.toLowerCase().includes(q) ||
        d.title.toLowerCase().includes(q) ||
        d.subtitle.toLowerCase().includes(q) ||
        (d.badge || '').toLowerCase().includes(q),
    );
  }, [inspectorDocs, inspectorSearch]);

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      globalThis.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleInitializeConfig = async () => {
    if (!isOwner) return;
    setSyncingConfig(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const res = await saveGlobalConfig({ ...config });
      if (res.savedToFirestore) {
        setStatusMsg(
          'Dokumen appConfig/global berhasil disinkronkan ke Cloud Firestore dan langsung aktif untuk seluruh pengguna Web & APK.',
        );
      } else {
        setStatusMsg(
          'Pengaturan tersimpan di server aplikasi. Untuk menulis langsung ke Cloud Firestore, pastikan Anda masuk dengan Google Owner.',
        );
      }
      await loadStats();
      if (inspectorTab === 'appConfig') {
        await loadInspector('appConfig');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal menyinkronkan appConfig/global ke Firestore.',
      );
    } finally {
      setSyncingConfig(false);
    }
  };

  const handleResetConfigToDefault = async () => {
    if (!isOwner) return;
    setResettingConfig(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await saveGlobalConfig({
        appName: DEFAULT_APP_CONFIG.appName,
        appTagline: DEFAULT_APP_CONFIG.appTagline,
        appLogoUrl: DEFAULT_APP_CONFIG.appLogoUrl,
        themeId: DEFAULT_APP_CONFIG.themeId,
        fontId: DEFAULT_APP_CONFIG.fontId,
        donationEnabled: DEFAULT_APP_CONFIG.donationEnabled,
        donationTitle: DEFAULT_APP_CONFIG.donationTitle,
        donationDescription: DEFAULT_APP_CONFIG.donationDescription,
        donationMinAmount: DEFAULT_APP_CONFIG.donationMinAmount,
        danaAccountName: DEFAULT_APP_CONFIG.danaAccountName,
        qrisMerchantName: DEFAULT_APP_CONFIG.qrisMerchantName,
        runningTextEnabled: DEFAULT_APP_CONFIG.runningTextEnabled,
        runningText: DEFAULT_APP_CONFIG.runningText,
        adzanIntroText: DEFAULT_APP_CONFIG.adzanIntroText,
        noticeIntroPrefix: DEFAULT_APP_CONFIG.noticeIntroPrefix,
        noticeBrandSuffix: DEFAULT_APP_CONFIG.noticeBrandSuffix,
      });
      setResetConfirmOpen(false);
      setStatusMsg(
        'Konfigurasi tampilan & teks notice dikembalikan ke bawaan awal (nomor DANA & gambar QRIS tetap aman tersimpan).',
      );
      await loadStats();
      if (inspectorTab === 'appConfig') {
        await loadInspector('appConfig');
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mereset konfigurasi global.');
    } finally {
      setResettingConfig(false);
    }
  };

  const handleImportConfigJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportingConfig(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const candidate =
        parsed.appConfigGlobal && typeof parsed.appConfigGlobal === 'object'
          ? (parsed.appConfigGlobal as Partial<AppGlobalConfig>)
          : (parsed as Partial<AppGlobalConfig>);

      const clean = sanitizeAppConfig({
        ...config,
        ...candidate,
      });
      // Don't accidentally overwrite QRIS with masked placeholder from backup
      if (
        typeof candidate.qrisImageUrl === 'string' &&
        candidate.qrisImageUrl.startsWith('[')
      ) {
        clean.qrisImageUrl = config.qrisImageUrl;
      }

      if (
        typeof candidate.appLogoUrl === 'string' &&
        candidate.appLogoUrl.startsWith('[')
      ) {
        clean.appLogoUrl = config.appLogoUrl;
      }

      await saveGlobalConfig({
        appName: clean.appName,
        appTagline: clean.appTagline,
        appLogoUrl: clean.appLogoUrl,
        themeId: clean.themeId,
        fontId: clean.fontId,
        donationEnabled: clean.donationEnabled,
        donationTitle: clean.donationTitle,
        donationDescription: clean.donationDescription,
        donationMinAmount: clean.donationMinAmount,
        danaNumber: clean.danaNumber,
        danaAccountName: clean.danaAccountName,
        qrisImageUrl: clean.qrisImageUrl,
        qrisMerchantName: clean.qrisMerchantName,
        runningTextEnabled: clean.runningTextEnabled,
        runningText: clean.runningText,
        adzanIntroText: clean.adzanIntroText,
        noticeIntroPrefix: clean.noticeIntroPrefix,
        noticeBrandSuffix: clean.noticeBrandSuffix,
      });
      setStatusMsg(
        `Berhasil memulihkan konfigurasi global "${clean.appName}" dari file backup JSON.`,
      );
      await loadStats();
      if (inspectorTab === 'appConfig') {
        await loadInspector('appConfig');
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `Gagal membaca file JSON: ${err.message}`
          : 'Format file JSON backup tidak valid.',
      );
    } finally {
      setImportingConfig(false);
      e.target.value = '';
    }
  };

  const handleExportBackup = async () => {
    setExporting(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      const backup: Record<string, unknown> = {
        exportedAt: new Date().toISOString(),
        projectId,
        databaseId,
      };

      const cfgSnap = await getDoc(doc(db, 'appConfig', 'global')).catch(() => null);
      backup.appConfigGlobal = cfgSnap && cfgSnap.exists() ? cfgSnap.data() : config;

      const boardSnap = await getDocs(query(collection(db, 'donorBoard'), limit(200))).catch(
        () => null,
      );
      backup.donorBoard = boardSnap
        ? boardSnap.docs.map((d) => ({
            id: d.id,
            ...d.data(),
            verifiedAt: toIso(d.data().verifiedAt),
          }))
        : [];

      const chatSnap = await getDocs(
        query(collection(db, 'globalChat'), orderBy('createdAt', 'desc'), limit(200)),
      ).catch(() => null);
      backup.globalChat = chatSnap
        ? chatSnap.docs.map((d) => ({
            id: d.id,
            ...d.data(),
            createdAt: toIso(d.data().createdAt),
          }))
        : [];

      if (firebaseUser) {
        const usersSnap = await getDocs(query(collection(db, 'users'), limit(200))).catch(
          () => null,
        );
        backup.users = usersSnap
          ? usersSnap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                ...data,
                createdAt: toIso(data.createdAt),
                updatedAt: toIso(data.updatedAt),
                lastLoginAt: toIso(data.lastLoginAt),
              };
            })
          : [];

        const donSnap = await getDocs(
          query(collection(db, 'donations'), orderBy('createdAt', 'desc'), limit(200)),
        ).catch(() => null);
        backup.donations = donSnap
          ? donSnap.docs.map((d) => {
              const data = d.data();
              return {
                id: d.id,
                ...data,
                proofImageUrl: includeProofsInBackup
                  ? data.proofImageUrl
                  : data.proofImageUrl
                    ? '[DISEMBUNYIKAN_DI_BACKUP_RINGAN]'
                    : '',
                createdAt: toIso(data.createdAt),
                updatedAt: toIso(data.updatedAt),
              };
            })
          : [];
      }

      const blob = new Blob([JSON.stringify(backup, null, 2)], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `firestore-backup-${databaseId.slice(0, 12)}-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setStatusMsg('Backup JSON koleksi Firestore berhasil diunduh (maks. 200 dokumen per koleksi).');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengekspor backup JSON.');
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteInspectorDoc = async (col: InspectorCollection, id: string) => {
    if (!firebaseUser || (col !== 'donorBoard' && col !== 'globalChat')) return;
    setDeletingDocId(id);
    setErrorMsg('');
    try {
      await deleteDoc(doc(db, col, id));
      setInspectorDocs((prev) => prev.filter((item) => item.id !== id));
      if (col === 'donorBoard') {
        setStats((prev) => ({
          ...prev,
          donorBoardCount:
            prev.donorBoardCount !== null ? Math.max(0, prev.donorBoardCount - 1) : null,
        }));
        void refreshLeaderboard();
      } else {
        setChatRows((prev) => prev.filter((row) => row.id !== id));
        setStats((prev) => ({
          ...prev,
          globalChatCount:
            prev.globalChatCount !== null ? Math.max(0, prev.globalChatCount - 1) : null,
        }));
      }
      setStatusMsg(`Dokumen ${col}/${id} berhasil dihapus dari Firestore.`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : `Gagal menghapus dokumen ${col}/${id}.`,
      );
    } finally {
      setDeletingDocId(null);
    }
  };

  const handleDeleteChatMessage = async (id: string) => {
    if (!firebaseUser) {
      setErrorMsg('Masuk dengan Google Owner untuk menghapus pesan langsung dari Firestore.');
      return;
    }
    setDeletingChatId(id);
    setErrorMsg('');
    try {
      await deleteDoc(doc(db, 'globalChat', id));
      setChatRows((prev) => prev.filter((row) => row.id !== id));
      setStats((prev) => ({
        ...prev,
        globalChatCount:
          prev.globalChatCount !== null ? Math.max(0, prev.globalChatCount - 1) : null,
      }));
      setStatusMsg('Pesan chat global berhasil dihapus dari Firestore.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menghapus pesan dari Firestore.');
    } finally {
      setDeletingChatId(null);
    }
  };

  const checklist = [
    {
      label: 'Login Google Owner',
      ok: Boolean(firebaseUser),
      hint: firebaseUser
        ? `Aktif sebagai ${firebaseUser.email || firebaseUser.uid}`
        : 'Masuk dengan Google Owner agar bisa tulis/hapus penuh di Firestore',
    },
    {
      label: 'Dokumen appConfig/global',
      ok: stats.appConfigExists === true,
      hint:
        stats.appConfigExists === true
          ? 'Tersimpan di Cloud Firestore & tersinkron ke semua pengguna'
          : 'Klik "Sinkronkan appConfig/global" di bawah untuk membuat dokumen awal',
    },
    {
      label: 'Dokumen admins/{UID} (APK)',
      ok: stats.adminMarkerExists === true,
      hint:
        stats.adminMarkerExists === true
          ? 'Akses penuh Panel Owner di APK Android sudah siap'
          : 'Buat dokumen di koleksi admins menggunakan UID Anda (lihat tutorial di bawah)',
    },
  ];

  const collectionCards: Array<{
    key: InspectorCollection | 'admins';
    name: string;
    desc: string;
    value: string;
    highlight: boolean;
  }> = [
    {
      key: 'appConfig',
      name: 'appConfig/global',
      desc: 'Nama aplikasi, tema, font, donasi, running text & audio notice',
      value:
        stats.appConfigExists === null
          ? '—'
          : stats.appConfigExists
            ? 'Tersedia'
            : 'Belum Ada',
      highlight: stats.appConfigExists === true,
    },
    {
      key: 'users',
      name: 'users',
      desc: 'Profil pengguna terdaftar & penanda bacaan terakhir',
      value:
        stats.usersCount === null
          ? firebaseUser
            ? '—'
            : 'Butuh Google'
          : `${stats.usersCount} dok`,
      highlight: (stats.usersCount ?? 0) > 0,
    },
    {
      key: 'donations',
      name: 'donations',
      desc: 'Pengajuan donasi QRIS/DANA & status verifikasi',
      value:
        stats.donationsCount === null
          ? firebaseUser
            ? '—'
            : 'Butuh Google'
          : `${stats.donationsCount} dok`,
      highlight: (stats.donationsCount ?? 0) > 0,
    },
    {
      key: 'donorBoard',
      name: 'donorBoard',
      desc: 'Papan Top Donatur publik (tanpa bukti transfer / PII)',
      value: stats.donorBoardCount === null ? '—' : `${stats.donorBoardCount} dok`,
      highlight: (stats.donorBoardCount ?? 0) > 0,
    },
    {
      key: 'globalChat',
      name: 'globalChat',
      desc: 'Pesan ruang chat komunitas tab Donasi',
      value: stats.globalChatCount === null ? '—' : `${stats.globalChatCount} dok`,
      highlight: (stats.globalChatCount ?? 0) > 0,
    },
    {
      key: 'admins',
      name: 'admins/{UID}',
      desc: 'Penanda akses Owner untuk APK & verifikasi lanjutan',
      value:
        stats.adminMarkerExists === null
          ? firebaseUser
            ? '—'
            : 'Butuh Google'
          : stats.adminMarkerExists
            ? 'Aktif'
            : 'Belum Dibuat',
      highlight: stats.adminMarkerExists === true,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Health Checklist & Connection Summary */}
      <div className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <h3 className="font-display text-2xl font-bold text-emerald-950 flex items-center gap-2">
              <Database className="h-5 w-5 text-amber-600 shrink-0" />
              <span>Pengelolaan Cloud Firestore Database</span>
            </h3>
            <p className="text-xs sm:text-sm text-emerald-900/75">
              Pantau kesehatan koneksi, periksa isi dokumen tiap koleksi, sinkronkan atau pulihkan <code className="font-mono">appConfig/global</code>, ekspor backup JSON, dan moderasi data langsung dari Panel Owner.
            </p>
          </div>
          <a
            href={consoleUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-[40px] w-fit items-center gap-1.5 rounded-xl border border-emerald-900/20 bg-[#FAFBF9] px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 shrink-0"
          >
            <ExternalLink className="h-3.5 w-3.5 text-amber-600" />
            <span>Buka Firebase Console</span>
          </a>
        </div>

        {/* Health Status Strip */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {checklist.map((item) => (
            <div
              key={item.label}
              className={`rounded-xl border p-3 flex items-start gap-2.5 ${
                item.ok
                  ? 'border-emerald-300 bg-emerald-50'
                  : 'border-amber-300/80 bg-amber-50/80'
              }`}
            >
              {item.ok ? (
                <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0 mt-0.5" />
              ) : (
                <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-emerald-950">{item.label}</p>
                <p className="text-[11px] text-emerald-900/75 leading-snug mt-0.5">
                  {item.hint}
                </p>
              </div>
            </div>
          ))}
        </div>

        {/* IDs */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-emerald-900/10 bg-[#FAFBF9] px-4 py-3 space-y-1">
            <p className="text-[11px] font-semibold text-emerald-900/65">Project ID Firebase</p>
            <p className="font-mono text-xs sm:text-sm font-bold text-emerald-950 break-all">
              {projectId}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-900/10 bg-[#FAFBF9] px-4 py-3 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-emerald-900/65">Database ID Firestore</p>
              <p className="font-mono text-xs font-bold text-emerald-950 truncate">{databaseId}</p>
            </div>
            <button
              type="button"
              onClick={() => void handleCopy(databaseId, 'db')}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer shrink-0"
            >
              {copiedKey === 'db' ? <Check className="h-3.5 w-3.5 text-emerald-700" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'db' ? 'Disalin' : 'Salin'}</span>
            </button>
          </div>
        </div>

        {/* Collection Grid (click to inspect!) */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {collectionCards.map((card) => {
            const inspectable = card.key !== 'admins';
            const active = inspectorTab === card.key;
            return (
              <div
                key={card.name}
                className={`rounded-2xl border p-4 flex flex-col justify-between gap-2.5 transition-all ${
                  active
                    ? 'border-amber-500 ring-2 ring-amber-400/40 bg-white'
                    : 'border-emerald-900/15 bg-[#FAFBF9]'
                }`}
              >
                <div>
                  <p className="font-mono text-xs font-bold text-emerald-950">{card.name}</p>
                  <p className="mt-1 text-[11px] text-emerald-900/70 leading-relaxed">{card.desc}</p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-bold ${
                      card.highlight
                        ? 'bg-emerald-100 text-emerald-900'
                        : 'bg-amber-100 text-amber-900'
                    }`}
                  >
                    {card.highlight && <CheckCircle2 className="h-3 w-3" />}
                    {card.value}
                  </span>
                  {inspectable && (
                    <button
                      type="button"
                      onClick={() => void loadInspector(card.key as InspectorCollection)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-900/15 bg-white px-2 py-1 text-[11px] font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer"
                    >
                      <Eye className="h-3 w-3 text-amber-600" />
                      <span>Lihat Isi</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            disabled={syncingConfig}
            onClick={() => void handleInitializeConfig()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#044E3B] px-4 py-2 text-xs font-bold text-white hover:bg-[#065F46] cursor-pointer disabled:opacity-60"
          >
            <UploadCloud className="h-4 w-4" />
            <span>{syncingConfig ? 'Menyinkronkan...' : 'Sinkronkan appConfig/global'}</span>
          </button>

          <button
            type="button"
            disabled={loadingStats}
            onClick={() => void loadStats()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-emerald-900/20 bg-white px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loadingStats ? 'animate-spin' : ''}`} />
            <span>Hitung Ulang Data</span>
          </button>

          <button
            type="button"
            disabled={exporting}
            onClick={() => void handleExportBackup()}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-emerald-950 hover:bg-amber-300 cursor-pointer disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            <span>{exporting ? 'Menyiapkan Backup...' : 'Ekspor Backup JSON'}</span>
          </button>

          <label className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-emerald-900/20 bg-white px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer">
            <Upload className="h-4 w-4 text-amber-600" />
            <span>{importingConfig ? 'Memulihkan...' : 'Pulihkan Config JSON'}</span>
            <input
              type="file"
              accept="application/json,.json"
              disabled={importingConfig}
              onChange={(e) => void handleImportConfigJson(e)}
              className="sr-only"
            />
          </label>

          <button
            type="button"
            onClick={() => setResetConfirmOpen((v) => !v)}
            className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-xs font-semibold text-red-700 hover:bg-red-100 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Tampilan Default</span>
          </button>
        </div>

        <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-emerald-900/80 cursor-pointer">
          <input
            type="checkbox"
            checked={includeProofsInBackup}
            onChange={(e) => setIncludeProofsInBackup(e.target.checked)}
            className="h-3.5 w-3.5 accent-emerald-800"
          />
          <span>Sertakan gambar bukti transfer (base64) saat Ekspor Backup JSON</span>
        </label>

        {resetConfirmOpen && (
          <div className="rounded-xl border border-red-300 bg-red-50 p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-red-800 leading-relaxed">
              Kembalikan nama aplikasi, tema, font, running text, dan teks audio notice ke setelan awal? <strong>Nomor DANA &amp; kode QRIS Anda tetap aman tidak terhapus.</strong>
            </p>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setResetConfirmOpen(false)}
                className="rounded-lg border border-emerald-900/20 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-950 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={resettingConfig}
                onClick={() => void handleResetConfigToDefault()}
                className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-red-700 cursor-pointer disabled:opacity-60"
              >
                {resettingConfig ? 'Mereset...' : 'Ya, Kembalikan Default'}
              </button>
            </div>
          </div>
        )}

        {statusMsg && (
          <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
            {statusMsg}
          </div>
        )}
        {errorMsg && (
          <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
            {errorMsg}
          </div>
        )}
      </div>

      {/* Interactive Collection Data Inspector */}
      {inspectorTab && (
        <div className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h4 className="font-display text-xl font-bold text-emerald-950">
                Isi Koleksi: <code className="font-mono text-base">{inspectorTab}</code> ({filteredInspectorDocs.length})
              </h4>
              <p className="text-[11px] text-emerald-900/65">
                Menampilkan maksimal 25 dokumen terbaru agar kuota baca Firestore tetap hemat.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-emerald-900/45" />
                <input
                  type="text"
                  value={inspectorSearch}
                  onChange={(e) => setInspectorSearch(e.target.value)}
                  placeholder="Cari nama / ID..."
                  className="min-h-[36px] rounded-lg border border-emerald-900/20 pl-8 pr-3 text-xs text-emerald-950 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <button
                type="button"
                disabled={inspectorLoading}
                onClick={() => void loadInspector(inspectorTab)}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-emerald-900/15 bg-[#FAFBF9] px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${inspectorLoading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {inspectorLoading ? (
            <p className="py-6 text-center text-xs text-emerald-900/60">Memuat dokumen...</p>
          ) : filteredInspectorDocs.length === 0 ? (
            <p className="py-6 text-center text-xs text-emerald-900/60">
              Belum ada dokumen yang cocok pada koleksi ini.
            </p>
          ) : (
            <div className="divide-y divide-emerald-900/10 max-h-[420px] overflow-y-auto">
              {filteredInspectorDocs.map((item) => {
                const isOpen = expandedDocId === item.id;
                const canDelete =
                  Boolean(firebaseUser) &&
                  (inspectorTab === 'donorBoard' || inspectorTab === 'globalChat');
                return (
                  <div key={item.id} className="py-3 space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-xs font-bold text-emerald-950">{item.title}</span>
                          {item.badge && (
                            <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-900">
                              {item.badge}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-emerald-900/80 break-words">{item.subtitle}</p>
                        <p className="font-mono text-[10px] text-emerald-900/55">
                          ID: {item.id} · {item.meta}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => void handleCopy(item.id, item.id)}
                          title="Salin ID Dokumen"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-900/15 bg-[#FAFBF9] text-emerald-950 hover:bg-emerald-50 cursor-pointer"
                        >
                          {copiedKey === item.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-700" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => setExpandedDocId(isOpen ? null : item.id)}
                          className="inline-flex h-8 items-center rounded-lg border border-emerald-900/15 bg-[#FAFBF9] px-2.5 text-[11px] font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer"
                        >
                          {isOpen ? 'Tutup' : 'JSON'}
                        </button>
                        {canDelete && (
                          <button
                            type="button"
                            disabled={deletingDocId === item.id}
                            onClick={() => void handleDeleteInspectorDoc(inspectorTab, item.id)}
                            title="Hapus dokumen dari Firestore"
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer disabled:opacity-40"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                    {isOpen && (
                      <pre className="rounded-xl border border-emerald-900/10 bg-[#FAFBF9] p-3 font-mono text-[11px] text-emerald-950 overflow-x-auto leading-relaxed">
                        {JSON.stringify(item.raw, null, 2)}
                      </pre>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Tutorial Lengkap + Perlu Install Ulang? */}
      <div className="rounded-2xl border border-emerald-900/15 bg-white overflow-hidden">
        <button
          type="button"
          onClick={() => setShowTutorial((prev) => !prev)}
          className="w-full flex items-center justify-between gap-3 px-5 py-4 text-left hover:bg-[#FAFBF9] cursor-pointer"
        >
          <div className="flex items-center gap-2.5">
            <BookOpen className="h-5 w-5 text-amber-600 shrink-0" />
            <div>
              <h4 className="font-display text-xl font-bold text-emerald-950">
                Tutorial Lengkap Kelola Firestore &amp; Info Install Ulang
              </h4>
              <p className="text-[11px] text-emerald-900/70">
                Langkah mudah setup database, dokumen admin APK, dan kapan perlu rebuild/install ulang.
              </p>
            </div>
          </div>
          {showTutorial ? (
            <ChevronUp className="h-5 w-5 text-emerald-900/70 shrink-0" />
          ) : (
            <ChevronDown className="h-5 w-5 text-emerald-900/70 shrink-0" />
          )}
        </button>

        {showTutorial && (
          <div className="border-t border-emerald-900/10 p-5 sm:p-6 space-y-5 text-xs text-emerald-950">
            {/* Step by step guide */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-emerald-900/10 bg-[#FAFBF9] p-4 space-y-1.5">
                <p className="text-[11px] font-bold text-amber-700 uppercase">Langkah 1</p>
                <p className="font-bold text-emerald-950">Login Google Owner</p>
                <p className="text-emerald-900/80 leading-relaxed">
                  Masuk ke aplikasi memakai akun <strong>ahmadlthfi10@gmail.com</strong> agar mendapat hak tulis/hapus penuh di Firestore.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-900/10 bg-[#FAFBF9] p-4 space-y-1.5">
                <p className="text-[11px] font-bold text-amber-700 uppercase">Langkah 2</p>
                <p className="font-bold text-emerald-950">Sinkronkan appConfig/global</p>
                <p className="text-emerald-900/80 leading-relaxed">
                  Klik tombol <strong>Sinkronkan appConfig/global</strong> di atas agar nama aplikasi, tema, font, running text, QRIS/DANA &amp; teks audio notice langsung tersimpan ke cloud.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-900/10 bg-[#FAFBF9] p-4 space-y-1.5">
                <p className="text-[11px] font-bold text-amber-700 uppercase">Langkah 3</p>
                <p className="font-bold text-emerald-950">Buat Dokumen admins/{'{UID}'}</p>
                <p className="text-emerald-900/80 leading-relaxed">
                  Salin UID Anda di bawah, buka <strong>Firebase Console</strong>, ketuk <strong>ikon Rumah (🏠) paling luar</strong> (jangan di dalam <code className="font-mono">users/{'{UID}'}</code>!), lalu buat koleksi <code className="font-mono">admins</code> → ID dokumen = UID → field <code className="font-mono">active: true</code> (boolean) dan <code className="font-mono">note: &quot;Owner&quot;</code> (string). Path wajib: <code className="font-mono">/admins/{'{UID}'}</code>.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-900/10 bg-[#FAFBF9] p-4 space-y-1.5">
                <p className="text-[11px] font-bold text-amber-700 uppercase">Langkah 4</p>
                <p className="font-bold text-emerald-950">Backup &amp; Moderasi Rutin</p>
                <p className="text-emerald-900/80 leading-relaxed">
                  Klik <strong>Lihat Isi</strong> pada kartu koleksi untuk mengecek data, hapus pesan chat / entri papan donatur uji coba, dan unduh <strong>Ekspor Backup JSON</strong> secara berkala.
                </p>
              </div>
            </div>

            {/* Admin UID box */}
            {firebaseUser && (
              <div className="rounded-xl border border-emerald-900/15 bg-[#FAFBF9] p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                    <ShieldCheck className="h-4 w-4 text-amber-600 shrink-0" />
                    <span>UID Akun Google Owner Anda (untuk koleksi admins)</span>
                  </p>
                  <code className="block font-mono text-xs font-bold text-emerald-950 break-all">
                    {firebaseUser.uid}
                  </code>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => void handleCopy(firebaseUser.uid, 'owner-uid')}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#044E3B] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#065F46] cursor-pointer"
                  >
                    {copiedKey === 'owner-uid' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedKey === 'owner-uid' ? 'UID Disalin' : 'Salin UID'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await refreshOwnerStatus();
                      await loadStats();
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-900/20 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Cek Status Admin</span>
                  </button>
                </div>
              </div>
            )}

            {/* Reinstall explanation */}
            <div className="rounded-xl border border-amber-300/70 bg-amber-50/80 p-4 space-y-2.5">
              <p className="text-xs font-bold text-emerald-950 flex items-center gap-1.5">
                <Smartphone className="h-4 w-4 text-amber-700 shrink-0" />
                <span>Apakah Saya Harus Install Ulang Aplikasi?</span>
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-[11px] leading-relaxed">
                <div className="rounded-lg border border-emerald-900/10 bg-white p-3">
                  <p className="font-bold text-emerald-900">1. Web Browser</p>
                  <p className="mt-1 text-emerald-900/80">
                    <strong>TIDAK perlu install ulang.</strong> Cukup refresh halaman browser agar versi terbaru langsung tampil.
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-900/10 bg-white p-3">
                  <p className="font-bold text-emerald-900">2. Aplikasi PWA (Layar Utama)</p>
                  <p className="mt-1 text-emerald-900/80">
                    <strong>TIDAK perlu install ulang.</strong> Tutup lalu buka kembali sambil online, aplikasi otomatis memperbarui diri.
                  </p>
                </div>
                <div className="rounded-lg border border-emerald-900/10 bg-white p-3">
                  <p className="font-bold text-amber-800">3. APK Android</p>
                  <p className="mt-1 text-emerald-900/80">
                    <strong>YA, build &amp; install ulang APK sekali</strong> untuk mendapatkan menu/tampilan baru (seperti tab Database ini). Setelah itu, ubah data, nama, tema, QRIS &amp; audio notice <strong>tidak perlu install ulang</strong> lagi.
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Quick Global Chat Moderation */}
      <div className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display text-xl font-bold text-emerald-950 flex items-center gap-2">
            <MessageSquare className="h-5 w-5 text-amber-600 shrink-0" />
            <span>Moderasi Cepat Chat Global ({chatRows.length})</span>
          </h4>
          <button
            type="button"
            disabled={loadingChat}
            onClick={() => void loadRecentChat()}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-[#FAFBF9] px-3 py-1.5 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingChat ? 'animate-spin' : ''}`} />
            <span>Muat Ulang</span>
          </button>
        </div>

        {chatRows.length === 0 ? (
          <p className="py-6 text-center text-xs text-emerald-900/60">
            {loadingChat ? 'Memuat pesan chat global...' : 'Belum ada pesan di koleksi globalChat.'}
          </p>
        ) : (
          <div className="divide-y divide-emerald-900/10 max-h-[340px] overflow-y-auto">
            {chatRows.map((row) => (
              <div
                key={row.id}
                className="flex items-start justify-between gap-3 py-3"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold text-emerald-950">{row.authorName}</span>
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-emerald-900">
                      {row.authorBadge}
                    </span>
                    <span className="font-mono text-[10px] text-emerald-900/55">
                      {formatReadable(row.createdAt)}
                    </span>
                  </div>
                  <p className="text-xs text-emerald-900/80 break-words">{row.text}</p>
                </div>
                <button
                  type="button"
                  disabled={deletingChatId === row.id || !firebaseUser}
                  onClick={() => void handleDeleteChatMessage(row.id)}
                  title="Hapus pesan dari Firestore"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-200 bg-red-50 text-red-700 hover:bg-red-100 cursor-pointer disabled:opacity-40 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
