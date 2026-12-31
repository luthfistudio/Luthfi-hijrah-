import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Database,
  Download,
  ExternalLink,
  HeartHandshake,
  Image as ImageIcon,
  Megaphone,
  Palette,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  Smartphone,
  Trash2,
  Trophy,
  Type,
  Upload,
  Users,
  Volume2,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { useAppConfig } from '../contexts/AppConfigContext';
import { useAuth } from '../contexts/AuthContext';
import type { OwnerRealtimeAlertsState } from '../hooks/useOwnerRealtimeAlerts';
import { type ApkReleaseInfo, triggerDirectApkDownload, usePWAInstall } from '../hooks/usePWAInstall';
import { buildApiUrl, buildAuthHeaders, isApiConfiguredForCurrentPlatform } from '../lib/apiClient';
import {
  compressImageToDataUrl,
  DEFAULT_APP_CONFIG,
  type DonationRecord,
  type DonationStatus,
  FONT_PRESETS,
  type FontPresetId,
  formatRupiah,
  isSafeImageUrl,
  MAX_LOGO_IMAGE_CHARS,
  MIN_DONATION_AMOUNT,
  THEME_PRESETS,
  type ThemePresetId,
} from '../lib/appConfig';
import {
  previewAdzanIntroAnnouncement,
  speakNoticeAnnouncement,
  unlockMobileAudio,
} from '../lib/audioEngine';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { setCustomNoticeAudioText } from '../lib/notifications';
import { AppBrandLogo } from './AppBrandLogo';
import { OwnerDatabasePanel } from './OwnerDatabasePanel';

export type OwnerTab = 'tampilan' | 'donasi' | 'pengguna' | 'notifikasi' | 'database';

interface OwnerPanelProps {
  initialTab?: OwnerTab;
  onTabChange?: (tab: OwnerTab) => void;
  alertState?: OwnerRealtimeAlertsState;
}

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

export const OwnerPanel: React.FC<OwnerPanelProps> = ({
  initialTab,
  onTabChange,
  alertState,
}) => {
  const { user, isOwner, canOpenOwnerPanel, isPendingOwnerSetup, refreshOwnerStatus, firebaseUser } =
    useAuth();
  const { config, saveGlobalConfig, refreshLeaderboard } = useAppConfig();
  const { refreshApkRelease } = usePWAInstall();

  const [activeTab, setActiveTabState] = useState<OwnerTab>(initialTab || 'tampilan');
  const [showTokenHelp, setShowTokenHelp] = useState(false);
  const [copiedOwnerUid, setCopiedOwnerUid] = useState(false);
  const [checkingOwnerStatus, setCheckingOwnerStatus] = useState(false);
  const [ownerStatusMsg, setOwnerStatusMsg] = useState('');
  const [testAlertBusy, setTestAlertBusy] = useState<'login' | 'donation' | null>(null);

  const setActiveTab = useCallback(
    (tab: OwnerTab) => {
      setActiveTabState(tab);
      onTabChange?.(tab);
    },
    [onTabChange],
  );

  useEffect(() => {
    if (initialTab) {
      setActiveTabState(initialTab);
    }
  }, [initialTab]);

  useEffect(() => {
    if (activeTab === 'notifikasi' && alertState && alertState.unreadCount > 0) {
      alertState.markAllRead();
    }
  }, [activeTab, alertState]);

  // --- Brand, Logo, Theme & Font State ---
  const [appNameInput, setAppNameInput] = useState(config.appName);
  const [appTaglineInput, setAppTaglineInput] = useState(config.appTagline);
  const [appLogoInput, setAppLogoInput] = useState(config.appLogoUrl);
  const [logoUploading, setLogoUploading] = useState(false);
  const [themeIdInput, setThemeIdInput] = useState<ThemePresetId>(config.themeId);
  const [fontIdInput, setFontIdInput] = useState<FontPresetId>(config.fontId);
  const [runningTextEnabledInput, setRunningTextEnabledInput] = useState(config.runningTextEnabled);
  const [runningTextInput, setRunningTextInput] = useState(config.runningText);
  const [brandSaving, setBrandSaving] = useState(false);
  const [brandMsg, setBrandMsg] = useState('');
  const [brandErr, setBrandErr] = useState('');

  // --- Custom Notice Audio Wording State ---
  const [adzanIntroInput, setAdzanIntroInput] = useState(config.adzanIntroText);
  const [noticePrefixInput, setNoticePrefixInput] = useState(config.noticeIntroPrefix);
  const [noticeSuffixInput, setNoticeSuffixInput] = useState(config.noticeBrandSuffix);
  const [audioCfgSaving, setAudioCfgSaving] = useState(false);
  const [audioCfgMsg, setAudioCfgMsg] = useState('');
  const [audioCfgErr, setAudioCfgErr] = useState('');
  const [testingAudioKind, setTestingAudioKind] = useState<'adzan' | 'notice' | null>(null);

  // --- Donation Settings State ---
  const [donationEnabledInput, setDonationEnabledInput] = useState(config.donationEnabled);
  const [donationTitleInput, setDonationTitleInput] = useState(config.donationTitle);
  const [donationDescInput, setDonationDescInput] = useState(config.donationDescription);
  const [donationMinInput, setDonationMinInput] = useState(String(config.donationMinAmount));
  const [danaNumberInput, setDanaNumberInput] = useState(config.danaNumber);
  const [danaAccountInput, setDanaAccountInput] = useState(config.danaAccountName);
  const [qrisMerchantInput, setQrisMerchantInput] = useState(config.qrisMerchantName);
  const [qrisImageInput, setQrisImageInput] = useState(config.qrisImageUrl);
  const [qrisUploading, setQrisUploading] = useState(false);
  const [donCfgSaving, setDonCfgSaving] = useState(false);
  const [donCfgMsg, setDonCfgMsg] = useState('');
  const [donCfgErr, setDonCfgErr] = useState('');

  // --- Incoming Donations Verification State ---
  const [donations, setDonations] = useState<DonationRecord[]>([]);
  const [loadingDonations, setLoadingDonations] = useState(false);
  const [donationFilter, setDonationFilter] = useState<'all' | DonationStatus>('all');
  const [donationActionId, setDonationActionId] = useState<string | null>(null);
  const [donationNotes, setDonationNotes] = useState<Record<string, string>>({});
  const [donationErr, setDonationErr] = useState('');
  const [previewProof, setPreviewProof] = useState<DonationRecord | null>(null);

  // --- Users & APK State ---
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

  // Sync form inputs whenever global config finishes loading or updates remotely
  useEffect(() => {
    setAppNameInput(config.appName);
    setAppTaglineInput(config.appTagline);
    setAppLogoInput(config.appLogoUrl);
    setThemeIdInput(config.themeId);
    setFontIdInput(config.fontId);
    setDonationEnabledInput(config.donationEnabled);
    setDonationTitleInput(config.donationTitle);
    setDonationDescInput(config.donationDescription);
    setDonationMinInput(String(config.donationMinAmount));
    setDanaNumberInput(config.danaNumber);
    setDanaAccountInput(config.danaAccountName);
    setQrisMerchantInput(config.qrisMerchantName);
    setQrisImageInput(config.qrisImageUrl);
    setRunningTextEnabledInput(config.runningTextEnabled);
    setRunningTextInput(config.runningText);
    setAdzanIntroInput(config.adzanIntroText);
    setNoticePrefixInput(config.noticeIntroPrefix);
    setNoticeSuffixInput(config.noticeBrandSuffix);
  }, [config]);

  const handleSaveAudioText = async (e: React.FormEvent) => {
    e.preventDefault();
    setAudioCfgMsg('');
    setAudioCfgErr('');
    const trimmedAdzan = adzanIntroInput.trim();
    if (!trimmedAdzan) {
      setAudioCfgErr('Kata pengantar audio adzan tidak boleh kosong.');
      return;
    }
    setAudioCfgSaving(true);
    try {
      await saveGlobalConfig({
        adzanIntroText: trimmedAdzan.slice(0, 180),
        noticeIntroPrefix: noticePrefixInput.trim().slice(0, 120),
        noticeBrandSuffix: noticeSuffixInput.trim().slice(0, 100),
      });
      setAudioCfgMsg(
        'Kata-kata audio notice berhasil disimpan dan langsung aktif untuk seluruh pengguna Web & APK.',
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menyimpan kata-kata audio notice.';
      setAudioCfgErr(msg);
      if (/token|sesi|logout|masuk kembali/i.test(msg)) {
        setShowTokenHelp(true);
      }
    } finally {
      setAudioCfgSaving(false);
    }
  };

  const handlePreviewAdzanAudio = async () => {
    const previewText = adzanIntroInput.trim() || DEFAULT_APP_CONFIG.adzanIntroText;
    setTestingAudioKind('adzan');
    try {
      await previewAdzanIntroAnnouncement(previewText);
    } finally {
      setTestingAudioKind(null);
    }
  };

  const handlePreviewNoticeAudio = () => {
    unlockMobileAudio();
    const prefix = noticePrefixInput.trim();
    const suffix = noticeSuffixInput.trim();
    const sampleCore = 'Pengingat Dzikir Pagi. Jangan lupa luangkan waktu sejenak membaca dzikir pagi';
    const fullBody = suffix ? `${sampleCore}, ${suffix}.` : `${sampleCore}.`;
    const spoken = prefix ? `${prefix.replace(/[.!?]+$/, '')}. ${fullBody}` : fullBody;
    setTestingAudioKind('notice');
    setCustomNoticeAudioText({ brandSuffix: suffix, introPrefix: prefix });
    speakNoticeAnnouncement(spoken);
    globalThis.setTimeout(() => {
      setCustomNoticeAudioText({
        brandSuffix: config.noticeBrandSuffix,
        introPrefix: config.noticeIntroPrefix,
      });
      setTestingAudioKind(null);
    }, 3500);
  };

  const handleUploadLogo = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBrandErr('');
    setBrandMsg('');
    setLogoUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxDimension: 360,
        maxChars: MAX_LOGO_IMAGE_CHARS - 2000,
        preferCrispQr: false,
      });
      setAppLogoInput(dataUrl);
      setBrandMsg(
        'Logo berhasil dimuat! Klik "Simpan & Terapkan ke Semua Orang" di bawah agar logo aktif di seluruh aplikasi.',
      );
    } catch (err) {
      setBrandErr(err instanceof Error ? err.message : 'Gagal memproses gambar logo.');
    } finally {
      setLogoUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setBrandMsg('');
    setBrandErr('');
    const trimmedName = appNameInput.trim();
    if (!trimmedName) {
      setBrandErr('Judul / nama aplikasi tidak boleh kosong.');
      return;
    }
    const trimmedLogo = appLogoInput.trim();
    if (trimmedLogo && !isSafeImageUrl(trimmedLogo, MAX_LOGO_IMAGE_CHARS)) {
      setBrandErr(
        'Format logo tidak valid. Unggah gambar PNG/JPG/WebP melalui tombol Unggah atau tempel link https:// yang valid.',
      );
      return;
    }
    setBrandSaving(true);
    try {
      await saveGlobalConfig({
        appName: trimmedName.slice(0, 60),
        appTagline: appTaglineInput.trim().slice(0, 140),
        appLogoUrl: trimmedLogo,
        themeId: themeIdInput,
        fontId: fontIdInput,
        runningTextEnabled: runningTextEnabledInput,
        runningText: runningTextInput.trim().slice(0, 260),
      });
      setBrandMsg(
        `Berhasil disimpan! Judul "${trimmedName}", logo aplikasi, teks running, warna tema, dan model huruf langsung aktif untuk semua pengguna.`,
      );
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Gagal menyimpan pengaturan tampilan & nama aplikasi.';
      setBrandErr(msg);
      if (/token|sesi|logout|masuk kembali/i.test(msg)) {
        setShowTokenHelp(true);
      }
    } finally {
      setBrandSaving(false);
    }
  };

  const handleUploadQris = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDonCfgErr('');
    setDonCfgMsg('');
    setQrisUploading(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxDimension: 760,
        maxChars: 215000,
        preferCrispQr: true,
      });
      setQrisImageInput(dataUrl);
      setDonCfgMsg('Kode QRIS siap disimpan. Klik "Simpan Pengaturan Donasi" agar langsung tampil ke semua pengguna.');
    } catch (err) {
      setDonCfgErr(err instanceof Error ? err.message : 'Gagal memproses gambar QRIS.');
    } finally {
      setQrisUploading(false);
      e.target.value = '';
    }
  };

  const handleSaveDonationConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setDonCfgMsg('');
    setDonCfgErr('');
    const parsedMin = Math.round(Number(donationMinInput.replace(/\D/g, '')));
    const safeMin =
      Number.isFinite(parsedMin) && parsedMin >= MIN_DONATION_AMOUNT
        ? parsedMin
        : MIN_DONATION_AMOUNT;
    setDonCfgSaving(true);
    try {
      await saveGlobalConfig({
        donationEnabled: donationEnabledInput,
        donationTitle: donationTitleInput.trim().slice(0, 80),
        donationDescription: donationDescInput.trim().slice(0, 400),
        donationMinAmount: safeMin,
        danaNumber: danaNumberInput.trim().slice(0, 32),
        danaAccountName: danaAccountInput.trim().slice(0, 80),
        qrisMerchantName: qrisMerchantInput.trim().slice(0, 80) || config.appName,
        qrisImageUrl: qrisImageInput,
      });
      setDonationMinInput(String(safeMin));
      setDonCfgMsg('Pengaturan Donasi (QRIS & DANA) tersimpan dan langsung aktif di tab Donasi!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal menyimpan pengaturan donasi.';
      setDonCfgErr(msg);
      if (/token|sesi|logout|masuk kembali/i.test(msg)) {
        setShowTokenHelp(true);
      }
    } finally {
      setDonCfgSaving(false);
    }
  };

  const fetchAllDonations = useCallback(async () => {
    if (!isOwner) return;
    setLoadingDonations(true);
    setDonationErr('');
    const byId = new Map<string, DonationRecord>();

    if (firebaseUser) {
      try {
        const q = query(collection(db, 'donations'), orderBy('createdAt', 'desc'), limit(200));
        const snap = await getDocs(q);
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          byId.set(docSnap.id, {
            id: docSnap.id,
            uid: String(d.uid || ''),
            donorName: String(d.donorName || '-'),
            amount: Number(d.amount || 0),
            method: d.method === 'dana' ? 'dana' : 'qris',
            message: String(d.message || ''),
            proofImageUrl: String(d.proofImageUrl || ''),
            status:
              d.status === 'verified' || d.status === 'rejected' ? d.status : 'pending',
            adminNote: String(d.adminNote || ''),
            createdAt: formatIsoDate(d.createdAt),
            updatedAt: formatIsoDate(d.updatedAt),
            source: 'firestore',
          });
        });
      } catch (err) {
        setDonationErr(
          err instanceof Error
            ? `Catatan Firestore: ${err.message}`
            : 'Gagal memuat bukti donasi dari Firestore.',
        );
      }
    }

    if (isApiConfiguredForCurrentPlatform()) {
      try {
        const headers = buildAuthHeaders();
        if (firebaseUser) {
          headers.Authorization = `Bearer ${await firebaseUser.getIdToken()}`;
        }
        const resp = await fetch(buildApiUrl('/api/owner/donations'), {
          credentials: 'include',
          headers,
        });
        if (resp.ok) {
          const data = (await resp.json()) as { donations?: DonationRecord[] };
          for (const item of data.donations || []) {
            if (!byId.has(item.id)) {
              byId.set(item.id, { ...item, source: 'server' });
            }
          }
        }
      } catch {
        // ignore if API offline
      }
    }

    const sorted = Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    setDonations(sorted);
    setLoadingDonations(false);
  }, [firebaseUser, isOwner]);

  const handleUpdateDonationStatus = async (
    item: DonationRecord,
    nextStatus: DonationStatus,
  ) => {
    setDonationActionId(item.id);
    setDonationErr('');
    const note = (donationNotes[item.id] ?? item.adminNote ?? '').trim().slice(0, 200);
    try {
      if (item.source === 'firestore' && firebaseUser) {
        await updateDoc(doc(db, 'donations', item.id), {
          status: nextStatus,
          adminNote: note,
          updatedAt: serverTimestamp(),
        });
        if (nextStatus === 'verified') {
          await setDoc(doc(db, 'donorBoard', item.id), {
            donorName: item.donorName.trim().slice(0, 80) || 'Hamba Allah',
            amount: Math.max(10000, Math.round(item.amount)),
            method: item.method === 'dana' ? 'dana' : 'qris',
            message: (item.message || '').trim().slice(0, 160),
            verifiedAt: serverTimestamp(),
          });
        } else {
          await deleteDoc(doc(db, 'donorBoard', item.id)).catch(() => {});
        }
      }
      if (isApiConfiguredForCurrentPlatform()) {
        const headers = buildAuthHeaders({ 'Content-Type': 'application/json' });
        if (firebaseUser) {
          headers.Authorization = `Bearer ${await firebaseUser.getIdToken()}`;
        }
        await fetch(buildApiUrl(`/api/owner/donations/${encodeURIComponent(item.id)}`), {
          method: 'PATCH',
          credentials: 'include',
          headers,
          body: JSON.stringify({ status: nextStatus, adminNote: note }),
        }).catch(() => {});
      }
      await refreshLeaderboard();
      setDonations((prev) =>
        prev.map((d) =>
          d.id === item.id
            ? { ...d, status: nextStatus, adminNote: note, updatedAt: new Date().toISOString() }
            : d,
        ),
      );
      if (previewProof?.id === item.id) {
        setPreviewProof((prev) => (prev ? { ...prev, status: nextStatus, adminNote: note } : null));
      }
    } catch (err) {
      setDonationErr(err instanceof Error ? err.message : 'Gagal memperbarui status donasi.');
    } finally {
      setDonationActionId(null);
    }
  };

  const handleSyncDonorBoard = async () => {
    if (!firebaseUser) return;
    setLoadingDonations(true);
    setDonationErr('');
    try {
      const verified = donations.filter((d) => d.status === 'verified');
      for (const item of verified) {
        await setDoc(doc(db, 'donorBoard', item.id), {
          donorName: item.donorName.trim().slice(0, 80) || 'Hamba Allah',
          amount: Math.max(10000, Math.round(item.amount)),
          method: item.method === 'dana' ? 'dana' : 'qris',
          message: (item.message || '').trim().slice(0, 160),
          verifiedAt: serverTimestamp(),
        });
      }
      await refreshLeaderboard();
    } catch (err) {
      setDonationErr(err instanceof Error ? err.message : 'Gagal menyinkronkan papan top donasi.');
    } finally {
      setLoadingDonations(false);
    }
  };

  const handleDeleteDonation = async (item: DonationRecord) => {
    setDonationActionId(item.id);
    setDonationErr('');
    try {
      if (item.source === 'firestore' && firebaseUser) {
        await deleteDoc(doc(db, 'donations', item.id));
        await deleteDoc(doc(db, 'donorBoard', item.id)).catch(() => {});
      }
      if (isApiConfiguredForCurrentPlatform()) {
        const headers = buildAuthHeaders();
        if (firebaseUser) {
          headers.Authorization = `Bearer ${await firebaseUser.getIdToken()}`;
        }
        await fetch(buildApiUrl(`/api/owner/donations/${encodeURIComponent(item.id)}`), {
          method: 'DELETE',
          credentials: 'include',
          headers,
        }).catch(() => {});
      }
      await refreshLeaderboard();
      setDonations((prev) => prev.filter((d) => d.id !== item.id));
      if (previewProof?.id === item.id) setPreviewProof(null);
    } catch (err) {
      setDonationErr(err instanceof Error ? err.message : 'Gagal menghapus data donasi.');
    } finally {
      setDonationActionId(null);
    }
  };

  const fetchAllUsers = useCallback(async () => {
    if (!isOwner) return;
    setLoading(true);
    setErrorMsg('');

    const combined: UnifiedUserRow[] = [];
    const seenKeys = new Set<string>();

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
            displayName: String(d.displayName || `Jamaah ${config.appName}`),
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
  }, [config.appName, firebaseUser, isOwner]);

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
    void fetchAllDonations();
  }, [fetchAllUsers, fetchApkConfig, fetchAllDonations]);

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

  const filteredDonations = useMemo(() => {
    if (donationFilter === 'all') return donations;
    return donations.filter((d) => d.status === donationFilter);
  }, [donationFilter, donations]);

  if (!canOpenOwnerPanel) {
    return null;
  }

  if (!isOwner && isPendingOwnerSetup) {
    const uid = firebaseUser?.uid || user?.uid || '';
    const handleCopyUid = async () => {
      if (!uid) return;
      try {
        await navigator.clipboard.writeText(uid);
        setCopiedOwnerUid(true);
        window.setTimeout(() => setCopiedOwnerUid(false), 2000);
      } catch {
        setOwnerStatusMsg('Salin manual UID di atas lalu tempel sebagai Document ID di Firestore.');
      }
    };
    const handleCheckOwner = async () => {
      setCheckingOwnerStatus(true);
      setOwnerStatusMsg('');
      const ok = await refreshOwnerStatus();
      setCheckingOwnerStatus(false);
      if (!ok) {
        setOwnerStatusMsg(
          'Dokumen admins/{UID} belum ditemukan di Firestore. Pastikan ID dokumen sama persis dengan UID di atas lalu coba lagi.',
        );
      }
    };
    return (
      <section className="mx-auto max-w-2xl space-y-5">
        <div className="rounded-3xl bg-gradient-to-br from-[#022C22] via-[#044E3B] to-[#021D15] p-6 sm:p-8 text-white space-y-2">
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
            <ShieldCheck className="h-4 w-4" />
            <span>Aktivasi Panel Owner di APK Android</span>
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-amber-100">
            Hubungkan Hak Akses Owner @{user?.username || 'touwengs'}
          </h2>
          <p className="text-xs sm:text-sm text-emerald-100/85 leading-relaxed">
            Agar seluruh fitur Panel Owner (ubah nama/tema/font, donasi QRIS &amp; DANA, verifikasi bukti transfer, daftar jamaah, dan notifikasi HP otomatis saat login &amp; donasi) aktif penuh langsung dari APK, daftarkan UID akun ini sekali di Firebase Console.
          </p>
        </div>

        <div className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-4">
          <div>
            <p className="text-xs font-semibold text-emerald-950 mb-1.5">
              UID Firebase Akun Owner Ini
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <code className="flex-1 rounded-xl border border-emerald-900/15 bg-[#FAFBF9] px-3.5 py-2.5 font-mono text-xs text-emerald-950 break-all">
                {uid || 'Belum terdeteksi (pastikan terhubung internet)'}
              </code>
              <button
                type="button"
                disabled={!uid}
                onClick={() => void handleCopyUid()}
                className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border border-emerald-900/20 bg-white px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer shrink-0 disabled:opacity-50"
              >
                {copiedOwnerUid ? <Check className="h-4 w-4 text-emerald-700" /> : <Copy className="h-4 w-4" />}
                <span>{copiedOwnerUid ? 'Tersalin' : 'Salin UID'}</span>
              </button>
            </div>
          </div>

          <ol className="space-y-2 text-xs text-emerald-900/85 list-decimal list-inside leading-relaxed rounded-xl border border-amber-300/60 bg-amber-50/70 p-4">
            <li>
              Buka <strong>Firebase Console</strong> → pilih project <strong>hallowed-dynamo-7drm3</strong> → menu <strong>Firestore Database</strong> (pilih database <code>ai-studio-5e7ee474-a7ba-4eeb-befe-8e719e06ed64</code>).
            </li>
            <li>
              <strong>Penting:</strong> Ketuk <strong>ikon Rumah (🏠)</strong> di paling kiri atas daftar database agar kembali ke halaman paling luar (<strong>root</strong>). <em>Jangan</em> klik &ldquo;Start collection&rdquo; di dalam dokumen <code>users/{'{UID}'}</code>!
            </li>
            <li>
              Di halaman paling luar (path hanya <code>🏠</code>), klik <strong>+ Start collection</strong> → ketik <strong>admins</strong> → buat dokumen dengan <strong>Document ID</strong> persis sama seperti UID di atas (hasil akhir path harus: <code>/admins/{uid || '{UID}'}</code>).
            </li>
            <li>
              Tambahkan field <code>active</code> (tipe <strong>boolean</strong>, nilai <strong>true</strong>), lalu klik <strong>Save</strong>. Setelah itu tekan tombol <strong>Cek Ulang Status Owner</strong> di bawah.
            </li>
          </ol>

          {ownerStatusMsg && (
            <p className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-950">
              {ownerStatusMsg}
            </p>
          )}

          <button
            type="button"
            disabled={checkingOwnerStatus}
            onClick={() => void handleCheckOwner()}
            className="w-full min-h-[46px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#044E3B] px-5 py-2.5 text-sm font-semibold text-amber-100 hover:bg-[#065F46] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${checkingOwnerStatus ? 'animate-spin' : ''}`} />
            <span>{checkingOwnerStatus ? 'Memeriksa Status...' : 'Cek Ulang Status Owner'}</span>
          </button>
        </div>
      </section>
    );
  }

  const verifiedTotal = donations
    .filter((d) => d.status === 'verified')
    .reduce((sum, d) => sum + d.amount, 0);
  const pendingCount = donations.filter((d) => d.status === 'pending').length;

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
    a.download = `${config.appName.toLowerCase().replace(/\s+/g, '-')}-users-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
            <ShieldCheck className="h-4 w-4" />
            <span>Panel Khusus Owner · Tersinkron Global ke Semua Pengguna</span>
          </p>
          <h2 className="mt-1 font-display text-3xl font-bold text-emerald-950">
            Panel Owner {config.appName}
          </h2>
          <p className="mt-1 text-sm text-emerald-900/75">
            Atur nama aplikasi, warna tema, model huruf global, pembayaran donasi QRIS &amp; DANA, verifikasi bukti transfer, dan database jamaah.
          </p>
        </div>
      </div>

      {/* Owner Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-emerald-900/10 bg-white p-1.5">
        {(
          [
            { id: 'tampilan', label: 'Nama, Tema & Font Global', icon: Palette },
            {
              id: 'donasi',
              label: pendingCount > 0 ? `Donasi & Bukti (${pendingCount})` : 'Donasi QRIS & DANA',
              icon: HeartHandshake,
            },
            { id: 'pengguna', label: 'Pengguna & Rilis APK', icon: Users },
            {
              id: 'notifikasi',
              label:
                alertState && alertState.unreadCount > 0
                  ? `Notice HP (${alertState.unreadCount})`
                  : 'Notice HP',
              icon: Bell,
            },
            { id: 'database', label: 'Database', icon: Database },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                  : 'text-emerald-900/75 hover:bg-emerald-50 hover:text-emerald-950'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Owner Session Status & Token Troubleshooting Tutorial */}
      <div className="rounded-2xl border border-emerald-900/15 bg-white overflow-hidden">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between px-4 py-3 sm:px-5">
          <div className="flex items-center gap-2.5 min-w-0 text-xs">
            <span
              className={`h-2.5 w-2.5 rounded-full shrink-0 ${
                firebaseUser ? 'bg-emerald-500' : 'bg-amber-500'
              }`}
            />
            <div className="min-w-0">
              <p className="font-semibold text-emerald-950 truncate">
                Sesi Owner Aktif:{' '}
                {firebaseUser?.email
                  ? `Google (${firebaseUser.email})`
                  : `@${user?.username || 'touwengs'} (Sesi Server)`}
              </p>
              <p className="text-[11px] text-emerald-900/65">
                {firebaseUser
                  ? 'Token keamanan Google diperbarui otomatis & tersinkron ke Cloud Firestore.'
                  : 'Jika server baru diperbarui, keluar lalu masuk ulang bila muncul pesan sesi berakhir.'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowTokenHelp((prev) => !prev)}
            className="inline-flex min-h-[34px] w-fit items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-50 px-3 py-1.5 text-[11px] font-semibold text-amber-950 hover:bg-amber-100 cursor-pointer shrink-0"
          >
            <BookOpen className="h-3.5 w-3.5 text-amber-700" />
            <span>{showTokenHelp ? 'Tutup Panduan Token' : 'Panduan Token Tidak Valid'}</span>
            {showTokenHelp ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </button>
        </div>

        {showTokenHelp && (
          <div className="border-t border-emerald-900/10 bg-[#FAFBF9] px-4 py-4 sm:px-5 space-y-3 text-xs text-emerald-950">
            <div className="flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50/80 p-3 text-amber-950">
              <AlertTriangle className="h-4 w-4 text-amber-700 shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <strong>Kenapa muncul error &ldquo;Format token tidak valid&rdquo;?</strong>
                <br />
                Anda <strong>tidak perlu menempel atau mengisi token manual</strong>. Error itu muncul karena saat Anda masuk lewat <strong>@TOUWENGS</strong> lalu server baru saja diperbarui/restart, sesi lama di browser terputus sehingga server tidak lagi mengenali token sementara tersebut.
              </p>
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <div className="rounded-xl border border-emerald-900/10 bg-white p-3 space-y-1">
                <p className="font-bold text-emerald-950">1. Keluar dari Sesi Lama</p>
                <p className="text-[11px] text-emerald-900/75 leading-relaxed">
                  Klik foto profil Anda di pojok kanan atas aplikasi, lalu tekan <strong>Keluar (Logout)</strong>.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-900/10 bg-white p-3 space-y-1">
                <p className="font-bold text-emerald-950">2. Masuk Ulang sebagai Owner</p>
                <p className="text-[11px] text-emerald-900/75 leading-relaxed">
                  Masuk kembali memakai <strong>@TOUWENGS + kata sandi Owner</strong>, atau pilih <strong>Google (ahmadlthfi10@gmail.com)</strong> agar token diperbarui otomatis selamanya.
                </p>
              </div>
              <div className="rounded-xl border border-emerald-900/10 bg-white p-3 space-y-1">
                <p className="font-bold text-emerald-950">3. Simpan Pengaturan</p>
                <p className="text-[11px] text-emerald-900/75 leading-relaxed">
                  Buka kembali Panel Owner, pilih warna tema/font/nama aplikasi, lalu tekan <strong>Simpan &amp; Terapkan ke Semua Orang</strong>. Jika masih gagal, muat ulang (refresh) halaman sekali.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* TAB 1: GLOBAL APP NAME, THEME & FONT */}
      {activeTab === 'tampilan' && (
        <form onSubmit={handleSaveBrand} className="space-y-6">
          <div className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-5">
            <div>
              <h3 className="font-display text-2xl font-bold text-emerald-950">
                Identitas, Logo &amp; Judul Aplikasi Global
              </h3>
              <p className="mt-1 text-xs sm:text-sm text-emerald-900/75">
                Saat logo atau judul aplikasi diganti dan disimpan, seluruh header, loading screen, halaman masuk, ikon tab browser, dan footer akan otomatis berubah untuk semua pengguna.
              </p>
            </div>

            {/* Live Preview Header & Loading Screen */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-900/15 bg-white p-4">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-emerald-900/60 mb-2.5">
                  Pratinjau Header Atas
                </p>
                <div className="flex items-center gap-2.5">
                  <AppBrandLogo
                    logoUrl={appLogoInput}
                    appName={appNameInput || 'Aplikasi'}
                    size="sm"
                    shape="circle"
                  />
                  <span className="font-display text-xl font-bold text-emerald-950 truncate">
                    {appNameInput.trim() || config.appName}
                  </span>
                </div>
              </div>
              <div className="rounded-xl border border-amber-400/35 bg-[#044E3B] p-4 text-amber-100">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-200/80 mb-2">
                  Pratinjau Loading Screen
                </p>
                <div className="flex items-center gap-3">
                  <AppBrandLogo
                    logoUrl={appLogoInput}
                    appName={appNameInput || 'Aplikasi'}
                    size="md"
                    shape="circle"
                  />
                  <div className="min-w-0">
                    <p className="font-display text-lg font-bold uppercase tracking-wider text-amber-100 truncate">
                      {appNameInput.trim() || config.appName}
                    </p>
                    <p className="text-[11px] text-emerald-100/80 truncate">
                      {appTaglineInput.trim() || config.appTagline}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
                  Judul / Nama Aplikasi (Maks. 60 karakter)
                </label>
                <input
                  type="text"
                  required
                  maxLength={60}
                  value={appNameInput}
                  onChange={(e) => setAppNameInput(e.target.value)}
                  placeholder="Luthfi Hijrah"
                  className="w-full min-h-[46px] rounded-xl border border-emerald-900/20 px-4 py-2.5 text-sm font-semibold text-emerald-950 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
                  Subjudul / Tagline Aplikasi
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={appTaglineInput}
                  onChange={(e) => setAppTaglineInput(e.target.value)}
                  placeholder="Sahabat Ibadah Harian..."
                  className="w-full min-h-[46px] rounded-xl border border-emerald-900/20 px-4 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>

            {/* App Logo Uploader */}
            <div className="border-t border-emerald-900/10 pt-4 space-y-3">
              <div className="flex items-center gap-2">
                <ImageIcon className="h-4 w-4 text-amber-700" />
                <p className="text-sm font-bold text-emerald-950">Logo Aplikasi</p>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <AppBrandLogo
                  logoUrl={appLogoInput}
                  appName={appNameInput || 'Aplikasi'}
                  size="lg"
                  shape="circle"
                />
                <div className="flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex min-h-[40px] items-center gap-2 rounded-xl bg-[#044E3B] px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer">
                      <Upload className="h-3.5 w-3.5" />
                      <span>{logoUploading ? 'Memproses Logo...' : 'Unggah Logo (Galeri / File)'}</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        disabled={logoUploading}
                        onChange={(e) => void handleUploadLogo(e)}
                      />
                    </label>
                    {appLogoInput && (
                      <button
                        type="button"
                        onClick={() => setAppLogoInput('')}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-900/20 bg-white px-3.5 py-2 text-xs font-semibold text-emerald-950 hover:bg-red-50 hover:text-red-700 hover:border-red-200 transition-colors cursor-pointer"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Kembalikan Logo Bawaan</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={appLogoInput.startsWith('data:') ? '' : appLogoInput}
                    onChange={(e) => setAppLogoInput(e.target.value)}
                    placeholder={
                      appLogoInput.startsWith('data:')
                        ? 'Logo hasil unggahan aktif (klik Simpan untuk menerapkan)'
                        : 'Atau tempel link gambar logo https://...'
                    }
                    className="w-full min-h-[40px] rounded-xl border border-emerald-900/20 px-3.5 py-2 text-xs text-emerald-950 focus:border-emerald-700 focus:outline-none"
                  />
                  <p className="text-[11px] text-emerald-900/65">
                    Format PNG, JPG, atau WebP (rasio persegi 1:1 paling rapi). Gambar otomatis dikompres agar ringan dan cepat dimuat. Untuk ikon APK di layar utama HP, perlu build ulang APK.
                  </p>
                </div>
              </div>
            </div>

            <div className="border-t border-emerald-900/10 pt-4 space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Megaphone className="h-4 w-4 text-amber-700" />
                  <p className="text-sm font-bold text-emerald-950">
                    Teks Running di Atas Bar
                  </p>
                </div>
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-950 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={runningTextEnabledInput}
                    onChange={(e) => setRunningTextEnabledInput(e.target.checked)}
                    className="h-4 w-4 accent-emerald-800"
                  />
                  <span>{runningTextEnabledInput ? 'Aktif' : 'Nonaktif'}</span>
                </label>
              </div>
              <textarea
                rows={2}
                maxLength={260}
                value={runningTextInput}
                onChange={(e) => setRunningTextInput(e.target.value)}
                placeholder="Pengumuman berjalan di bar paling atas..."
                className="w-full rounded-xl border border-emerald-900/20 px-4 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
              />
              <p className="text-[11px] text-emerald-900/65">
                Teks ini tampil berjalan di bar paling atas aplikasi secara otomatis bersama peringkat Top 3 Donatur.
              </p>
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Palette className="h-5 w-5 text-amber-700" />
              <h3 className="font-display text-2xl font-bold text-emerald-950">
                Pilihan Warna &amp; Tema Aplikasi
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-emerald-900/75">
              Pilih satu tema di bawah ini. Perubahan berlaku otomatis untuk seluruh jamaah yang membuka aplikasi.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {THEME_PRESETS.map((preset) => {
                const selected = themeIdInput === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setThemeIdInput(preset.id)}
                    className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-amber-500 ring-2 ring-amber-400/50 bg-[#FAFBF9]'
                        : 'border-emerald-900/15 bg-white hover:border-emerald-700/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5">
                        {preset.swatches.map((hex, i) => (
                          <span
                            key={i}
                            className="h-5 w-5 rounded-full border border-black/15"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      {selected && (
                        <CheckCircle2 className="h-5 w-5 text-amber-600 shrink-0" />
                      )}
                    </div>

                    {/* Mini Live Contrast Preview */}
                    <div
                      className="mt-3 rounded-xl border p-2.5 space-y-2"
                      style={{
                        backgroundColor: preset.surface,
                        borderColor: preset.border,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[11px] font-bold leading-tight truncate"
                          style={{ color: preset.text }}
                        >
                          Contoh Judul Jelas
                        </span>
                        <span
                          className="rounded-md px-1.5 py-0.5 text-[9px] font-bold shrink-0"
                          style={{
                            backgroundColor: preset.accent,
                            color: '#1C1504',
                          }}
                        >
                          Aktif
                        </span>
                      </div>
                      <p
                        className="text-[10px] leading-snug"
                        style={{ color: preset.mutedText }}
                      >
                        Teks isi terbaca nyaman tanpa silau.
                      </p>
                      <span
                        className="inline-block rounded-lg px-2 py-0.5 text-[9px] font-semibold"
                        style={{
                          backgroundColor: preset.primary,
                          color: '#FFFFFF',
                        }}
                      >
                        Tombol Utama
                      </span>
                    </div>

                    <p className="mt-2.5 text-sm font-bold text-emerald-950">{preset.name}</p>
                    <p className="mt-0.5 text-xs text-emerald-900/70">{preset.description}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center gap-2">
              <Type className="h-5 w-5 text-amber-700" />
              <h3 className="font-display text-2xl font-bold text-emerald-950">
                Model Huruf &amp; Font Global
              </h3>
            </div>
            <p className="text-xs sm:text-sm text-emerald-900/75">
              Pilih gaya huruf utama untuk judul dan teks aplikasi. Huruf Arab Al-Qur&apos;an tetap menggunakan kaligrafi Amiri yang jelas.
            </p>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {FONT_PRESETS.map((preset) => {
                const selected = fontIdInput === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => setFontIdInput(preset.id)}
                    className={`rounded-2xl border p-4 text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-amber-500 ring-2 ring-amber-400/50 bg-[#FAFBF9]'
                        : 'border-emerald-900/15 bg-white hover:border-emerald-700/40'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold text-emerald-950">{preset.name}</span>
                      {selected && (
                        <CheckCircle2 className="h-4 w-4 text-amber-600 shrink-0" />
                      )}
                    </div>
                    <p className="mt-1 text-xs text-emerald-900/70">{preset.description}</p>
                    <p
                      className="mt-3 rounded-lg border border-emerald-900/10 bg-white px-3 py-2 text-sm text-emerald-950"
                      style={{ fontFamily: preset.sansFamily }}
                    >
                      {preset.sampleText}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>

          {brandMsg && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
              {brandMsg}
            </div>
          )}
          {brandErr && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
              {brandErr}
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={brandSaving}
              className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#044E3B] px-6 py-3 text-sm font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              <span>
                {brandSaving ? 'Menyimpan ke Semua Pengguna...' : 'Simpan & Terapkan ke Semua Orang'}
              </span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 2: DONATION SETTINGS + QRIS UPLOAD + TRANSFER PROOF VERIFICATION */}
      {activeTab === 'donasi' && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveDonationConfig}
            className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-5"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h3 className="font-display text-2xl font-bold text-emerald-950 flex items-center gap-2">
                  <HeartHandshake className="h-5 w-5 text-amber-700" />
                  <span>Pengaturan Tab Donasi (QRIS &amp; DANA)</span>
                </h3>
                <p className="mt-1 text-xs sm:text-sm text-emerald-900/75">
                  Atur kode QRIS, nomor DANA, minimal donasi (minimal Rp 10.000), serta teks ajakan donasi.
                </p>
              </div>
              <label className="inline-flex items-center gap-2.5 rounded-xl border border-emerald-900/15 bg-[#FAFBF9] px-4 py-2.5 text-xs font-semibold text-emerald-950 cursor-pointer shrink-0">
                <input
                  type="checkbox"
                  checked={donationEnabledInput}
                  onChange={(e) => setDonationEnabledInput(e.target.checked)}
                  className="h-4 w-4 accent-emerald-800"
                />
                <span>{donationEnabledInput ? 'Donasi Aktif' : 'Donasi Nonaktif'}</span>
              </label>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
                  Judul Halaman Donasi
                </label>
                <input
                  type="text"
                  maxLength={80}
                  value={donationTitleInput}
                  onChange={(e) => setDonationTitleInput(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
                  Minimal Donasi (Rupiah, paling rendah 10000)
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  value={donationMinInput}
                  onChange={(e) => setDonationMinInput(e.target.value.replace(/\D/g, '').slice(0, 9))}
                  className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 font-mono text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
                Deskripsi Ajakan Donasi
              </label>
              <textarea
                rows={2}
                maxLength={400}
                value={donationDescInput}
                onChange={(e) => setDonationDescInput(e.target.value)}
                className="w-full rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2 border-t border-emerald-900/10 pt-5">
              {/* QRIS Upload */}
              <div className="space-y-3 rounded-2xl border border-emerald-900/10 bg-[#FAFBF9] p-4">
                <p className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-950">
                  <QrCode className="h-4 w-4 text-amber-700" />
                  <span>Kode QRIS</span>
                </p>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    Nama Merchant QRIS
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={qrisMerchantInput}
                    onChange={(e) => setQrisMerchantInput(e.target.value)}
                    placeholder={config.appName}
                    className="w-full min-h-[40px] rounded-xl border border-emerald-900/20 bg-white px-3 py-2 text-xs text-emerald-950 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                {qrisImageInput ? (
                  <div className="space-y-2.5">
                    <div className="rounded-xl border border-emerald-900/15 bg-white p-2 text-center">
                      <img
                        src={qrisImageInput}
                        alt="Pratinjau QRIS Owner"
                        className="mx-auto max-h-56 w-auto object-contain"
                      />
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#044E3B] px-3.5 py-2 text-xs font-semibold text-amber-100 cursor-pointer">
                        <span>{qrisUploading ? 'Memproses...' : 'Ganti Gambar QRIS'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          disabled={qrisUploading}
                          onChange={(e) => void handleUploadQris(e)}
                          className="sr-only"
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() => setQrisImageInput('')}
                        className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-red-200 bg-white px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer"
                      >
                        Hapus QRIS
                      </button>
                    </div>
                  </div>
                ) : (
                  <label className="flex min-h-[120px] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-emerald-900/20 bg-white p-4 text-center cursor-pointer hover:border-emerald-700/50">
                    <QrCode className="h-7 w-7 text-amber-600" />
                    <span className="text-xs font-semibold text-emerald-950">
                      {qrisUploading ? 'Mengompres QRIS...' : 'Klik untuk Upload Gambar QRIS'}
                    </span>
                    <span className="text-[11px] text-emerald-900/60">
                      Format JPG / PNG / WebP · otomatis jernih &amp; terkompres
                    </span>
                    <input
                      type="file"
                      accept="image/*"
                      disabled={qrisUploading}
                      onChange={(e) => void handleUploadQris(e)}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              {/* DANA Account */}
              <div className="space-y-3 rounded-2xl border border-emerald-900/10 bg-[#FAFBF9] p-4">
                <p className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-950">
                  <Wallet className="h-4 w-4 text-amber-700" />
                  <span>Akun DANA</span>
                </p>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    Nomor HP Akun DANA
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    value={danaNumberInput}
                    onChange={(e) => setDanaNumberInput(e.target.value)}
                    placeholder="Contoh: 081234567890"
                    className="w-full min-h-[42px] rounded-xl border border-emerald-900/20 bg-white px-3.5 py-2 font-mono text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1">
                    Nama Pemilik Akun DANA
                  </label>
                  <input
                    type="text"
                    maxLength={80}
                    value={danaAccountInput}
                    onChange={(e) => setDanaAccountInput(e.target.value)}
                    placeholder="Nama sesuai aplikasi DANA"
                    className="w-full min-h-[42px] rounded-xl border border-emerald-900/20 bg-white px-3.5 py-2 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                  />
                </div>
                <p className="text-[11px] text-emerald-900/65 leading-relaxed">
                  Setelah donatur memilih QRIS atau DANA dan mengirim nominal minimal Rp 10.000, mereka dapat mengunggah bukti transfer yang akan langsung masuk ke daftar verifikasi di bawah.
                </p>
              </div>
            </div>

            {donCfgMsg && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
                {donCfgMsg}
              </div>
            )}
            {donCfgErr && (
              <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
                {donCfgErr}
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={donCfgSaving || qrisUploading}
                className="inline-flex min-h-[46px] items-center gap-2 rounded-xl bg-[#044E3B] px-5 py-2.5 text-xs sm:text-sm font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{donCfgSaving ? 'Menyimpan...' : 'Simpan Pengaturan Donasi'}</span>
              </button>
            </div>
          </form>

          {/* Donation KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5">
              <p className="text-xs font-medium text-emerald-900/65">Total Terverifikasi</p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-950">
                {formatRupiah(verifiedTotal)}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5">
              <p className="text-xs font-medium text-emerald-900/65">Menunggu Verifikasi</p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-700">
                {pendingCount}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-900/10 bg-white p-5">
              <p className="text-xs font-medium text-emerald-900/65">Total Bukti Masuk</p>
              <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-900">
                {donations.length}
              </p>
            </div>
          </div>

          {/* Donation Proof Submissions List */}
          <div className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <h3 className="font-display text-2xl font-bold text-emerald-950">
                Bukti Transfer Masuk
              </h3>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1 rounded-xl bg-emerald-950/5 p-1">
                  {(['all', 'pending', 'verified', 'rejected'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setDonationFilter(st)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                        donationFilter === st
                          ? 'bg-white text-emerald-950 shadow-sm'
                          : 'text-emerald-900/70'
                      }`}
                    >
                      {st === 'all'
                        ? 'Semua'
                        : st === 'pending'
                          ? 'Menunggu'
                          : st === 'verified'
                            ? 'Terverifikasi'
                            : 'Ditolak'}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => void handleSyncDonorBoard()}
                  disabled={loadingDonations || !firebaseUser}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/60 bg-amber-50 px-3 py-2 text-xs font-semibold text-emerald-950 hover:bg-amber-100 cursor-pointer disabled:opacity-50"
                >
                  <Trophy className="h-3.5 w-3.5 text-amber-700" />
                  Sinkronkan Papan Top
                </button>
                <button
                  type="button"
                  onClick={() => void fetchAllDonations()}
                  disabled={loadingDonations}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white px-3 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingDonations ? 'animate-spin' : ''}`} />
                  Segarkan
                </button>
              </div>
            </div>

            {donationErr && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2.5 text-xs text-amber-900">
                {donationErr}
              </div>
            )}

            {filteredDonations.length === 0 ? (
              <p className="py-8 text-center text-sm text-emerald-900/60">
                {loadingDonations
                  ? 'Memuat daftar bukti transfer...'
                  : 'Belum ada bukti transfer donasi pada kategori ini.'}
              </p>
            ) : (
              <div className="divide-y divide-emerald-900/10">
                {filteredDonations.map((item) => {
                  const busy = donationActionId === item.id;
                  return (
                    <div key={item.id} className="py-4 flex flex-col gap-4 md:flex-row md:items-start">
                      <button
                        type="button"
                        onClick={() => setPreviewProof(item)}
                        className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-emerald-900/15 bg-[#FAFBF9] cursor-pointer"
                      >
                        <img
                          src={item.proofImageUrl}
                          alt={`Bukti ${item.donorName}`}
                          className="h-full w-full object-cover"
                        />
                      </button>

                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-base font-bold tabular-nums text-emerald-950">
                            {formatRupiah(item.amount)}
                          </span>
                          <span className="rounded bg-emerald-950/5 px-2 py-0.5 text-[10px] font-bold uppercase text-emerald-900">
                            {item.method}
                          </span>
                          {item.status === 'verified' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Terverifikasi
                            </span>
                          ) : item.status === 'rejected' ? (
                            <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-800">
                              <XCircle className="h-3.5 w-3.5" />
                              Ditolak
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                              <Clock className="h-3.5 w-3.5" />
                              Menunggu
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-emerald-900/80">
                          <strong>{item.donorName}</strong> · {formatReadable(item.createdAt)}
                        </p>
                        {item.message && (
                          <p className="text-xs italic text-emerald-900/70">&ldquo;{item.message}&rdquo;</p>
                        )}
                        <input
                          type="text"
                          maxLength={200}
                          value={donationNotes[item.id] ?? item.adminNote}
                          onChange={(e) =>
                            setDonationNotes((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          placeholder="Catatan balasan untuk donatur (opsional)..."
                          className="w-full max-w-md rounded-lg border border-emerald-900/15 px-3 py-1.5 text-xs text-emerald-950 focus:border-emerald-700 focus:outline-none"
                        />
                        <div className="flex flex-wrap items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateDonationStatus(item, 'verified')}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#044E3B] px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-[#065F46] cursor-pointer disabled:opacity-55"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Verifikasi</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleUpdateDonationStatus(item, 'rejected')}
                            className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 cursor-pointer disabled:opacity-55"
                          >
                            <XCircle className="h-3.5 w-3.5" />
                            <span>Tolak</span>
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => void handleDeleteDonation(item)}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-900/60 hover:bg-red-50 hover:text-red-700 cursor-pointer disabled:opacity-55"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Hapus</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: USERS DATABASE & APK RELEASE (Preserved) */}
      {activeTab === 'pengguna' && (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-emerald-900/75">
              {!firebaseUser
                ? 'Sedang masuk via @TOUWENGS (menampilkan akun Username & WhatsApp). Masuk juga via Google Owner jika ingin memuat daftar akun Google cloud.'
                : 'Menampilkan seluruh jamaah yang masuk melalui Username, Google/Gmail, maupun WhatsApp.'}
            </p>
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
                      apkStatus.fileName || `${config.appName.replace(/\s+/g, '-')}-Android.apk`,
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
        </div>
      )}

      {/* TAB 4: OWNER REAL-TIME PHONE NOTIFICATIONS */}
      {activeTab === 'notifikasi' && alertState && (
        <div className="space-y-5">
          <div className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <h3 className="font-display text-2xl font-bold text-emerald-950 flex items-center gap-2">
                  <Bell className="h-5 w-5 text-amber-600 shrink-0" />
                  <span>Notice HP Owner Real-Time</span>
                </h3>
                <p className="text-xs sm:text-sm text-emerald-900/75">
                  Terima pemberitahuan langsung di HP (APK &amp; Web) setiap ada jamaah baru masuk/mendaftar serta saat ada transfer donasi beserta bukti terkirim.
                </p>
              </div>
              <span
                className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold shrink-0 ${
                  alertState.permission === 'granted'
                    ? 'bg-emerald-100 text-emerald-900'
                    : 'bg-amber-100 text-amber-900'
                }`}
              >
                {alertState.permission === 'granted' ? 'Izin Notice Aktif' : 'Izin Notice Belum Aktif'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-900/15 bg-[#FAFBF9] p-4 cursor-pointer">
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-emerald-950">Notice Pengguna Login &amp; Daftar</p>
                  <p className="text-xs text-emerald-900/70">
                    Kirim notice otomatis ke HP saat jamaah login atau membuat akun baru.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={alertState.prefs.notifyLogin}
                  onChange={(e) => alertState.updatePrefs({ notifyLogin: e.target.checked })}
                  className="mt-1 h-4 w-4 accent-emerald-800 shrink-0"
                />
              </label>

              <label className="flex items-start justify-between gap-3 rounded-2xl border border-emerald-900/15 bg-[#FAFBF9] p-4 cursor-pointer">
                <div className="space-y-0.5">
                  <p className="text-sm font-bold text-emerald-950">Notice Donasi &amp; Bukti Transfer</p>
                  <p className="text-xs text-emerald-900/70">
                    Kirim notice otomatis lengkap dengan nominal &amp; metode (QRIS/DANA) saat bukti masuk.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={alertState.prefs.notifyDonation}
                  onChange={(e) => alertState.updatePrefs({ notifyDonation: e.target.checked })}
                  className="mt-1 h-4 w-4 accent-emerald-800 shrink-0"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {alertState.permission !== 'granted' && (
                <button
                  type="button"
                  onClick={() => void alertState.requestPermission()}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-xs font-bold text-emerald-950 hover:bg-amber-400 cursor-pointer"
                >
                  <Bell className="h-4 w-4" />
                  <span>Aktifkan Izin Notifikasi HP</span>
                </button>
              )}
              <button
                type="button"
                disabled={testAlertBusy !== null}
                onClick={async () => {
                  setTestAlertBusy('donation');
                  await alertState.sendTestAlert('donation');
                  setTestAlertBusy(null);
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#044E3B] px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] cursor-pointer disabled:opacity-60"
              >
                <HeartHandshake className="h-4 w-4" />
                <span>{testAlertBusy === 'donation' ? 'Mengirim...' : 'Uji Notice Donasi ke HP'}</span>
              </button>
              <button
                type="button"
                disabled={testAlertBusy !== null}
                onClick={async () => {
                  setTestAlertBusy('login');
                  await alertState.sendTestAlert('login');
                  setTestAlertBusy(null);
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-emerald-900/20 bg-white px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer disabled:opacity-60"
              >
                <Users className="h-4 w-4" />
                <span>{testAlertBusy === 'login' ? 'Mengirim...' : 'Uji Notice Login ke HP'}</span>
              </button>
            </div>

            <p className="rounded-xl border border-amber-300/60 bg-amber-50/70 px-3.5 py-2.5 text-[11px] text-emerald-900/80 leading-relaxed">
              <strong>Info penting:</strong> Notice HP real-time berjalan otomatis selama aplikasi/APK terbuka atau aktif di latar belakang dengan koneksi internet. Untuk pemberitahuan saat APK benar-benar ditutup paksa, diperlukan layanan push server tambahan.
            </p>
          </div>

          {/* Global Customizable Notice Audio Wording */}
          <form
            onSubmit={handleSaveAudioText}
            className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-4"
          >
            <div className="space-y-1">
              <h3 className="font-display text-2xl font-bold text-emerald-950 flex items-center gap-2">
                <Volume2 className="h-5 w-5 text-amber-600 shrink-0" />
                <span>Kata-Kata Audio Notice (Global)</span>
              </h3>
              <p className="text-xs sm:text-sm text-emerald-900/75">
                Ubah kalimat suara pengantar Adzan serta kalimat pembuka/akhiran untuk notice ibadah lain (mengaji, doa, hadits). Tersinkron otomatis ke semua pengguna Web &amp; APK.
              </p>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="text-xs font-semibold text-emerald-950">
                    Kata Pengantar Audio Adzan
                  </label>
                  <button
                    type="button"
                    disabled={testingAudioKind !== null}
                    onClick={() => void handlePreviewAdzanAudio()}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-900/15 bg-[#FAFBF9] px-2.5 py-1 text-[11px] font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer disabled:opacity-60"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-amber-600" />
                    <span>{testingAudioKind === 'adzan' ? 'Memutar...' : 'Dengarkan Tes Adzan'}</span>
                  </button>
                </div>
                <textarea
                  rows={2}
                  maxLength={180}
                  value={adzanIntroInput}
                  onChange={(e) => setAdzanIntroInput(e.target.value)}
                  placeholder="Kita akan mendengarkan kumandang adzan dari aplikasi LUTHFI HIJRAH"
                  className="w-full rounded-xl border border-emerald-900/20 px-4 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                />
                <p className="mt-1 text-[11px] text-emerald-900/65">
                  Dibacakan tenang setelah suara beduk dan sebelum kumandang adzan dimulai ({adzanIntroInput.length}/180).
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
                    Kalimat Pembuka Audio Notice Lain (Opsional)
                  </label>
                  <input
                    type="text"
                    maxLength={120}
                    value={noticePrefixInput}
                    onChange={(e) => setNoticePrefixInput(e.target.value)}
                    placeholder="Kosongkan jika langsung isi pengingat"
                    className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-emerald-900/65">
                    Contoh: &ldquo;Assalamualaikum sahabat hijrah&rdquo; ({noticePrefixInput.length}/120).
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
                    Kalimat Akhiran Audio Notice Lain
                  </label>
                  <input
                    type="text"
                    maxLength={100}
                    value={noticeSuffixInput}
                    onChange={(e) => setNoticeSuffixInput(e.target.value)}
                    placeholder="dari Aplikasi Luthfi Hijrah"
                    className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
                  />
                  <p className="mt-1 text-[11px] text-emerald-900/65">
                    Ditambahkan di akhir suara pengingat doa, mengaji &amp; hadits ({noticeSuffixInput.length}/100).
                  </p>
                </div>
              </div>

              <div className="rounded-xl border border-emerald-900/10 bg-[#FAFBF9] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-[11px] font-bold text-emerald-950">Pratinjau Kalimat yang Dibacakan:</p>
                  <button
                    type="button"
                    disabled={testingAudioKind !== null}
                    onClick={handlePreviewNoticeAudio}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1 text-[11px] font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer disabled:opacity-60"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-amber-600" />
                    <span>{testingAudioKind === 'notice' ? 'Memutar...' : 'Dengarkan Tes Notice'}</span>
                  </button>
                </div>
                <p className="text-xs text-emerald-900/80 leading-relaxed">
                  <strong>Adzan:</strong> &ldquo;{adzanIntroInput.trim() || DEFAULT_APP_CONFIG.adzanIntroText}&rdquo;
                </p>
                <p className="text-xs text-emerald-900/80 leading-relaxed">
                  <strong>Notice Lain:</strong> &ldquo;
                  {noticePrefixInput.trim() ? `${noticePrefixInput.trim().replace(/[.!?]+$/, '')}. ` : ''}
                  Pengingat Dzikir Pagi. Jangan lupa luangkan waktu sejenak membaca dzikir pagi
                  {noticeSuffixInput.trim() ? `, ${noticeSuffixInput.trim()}.` : '.'}
                  &rdquo;
                </p>
              </div>
            </div>

            {audioCfgMsg && (
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
                {audioCfgMsg}
              </div>
            )}
            {audioCfgErr && (
              <div className="rounded-xl border border-red-300 bg-red-50 px-4 py-3 text-xs font-medium text-red-800">
                {audioCfgErr}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  setAdzanIntroInput(DEFAULT_APP_CONFIG.adzanIntroText);
                  setNoticePrefixInput(DEFAULT_APP_CONFIG.noticeIntroPrefix);
                  setNoticeSuffixInput(DEFAULT_APP_CONFIG.noticeBrandSuffix);
                  setAudioCfgMsg('');
                  setAudioCfgErr('');
                }}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-emerald-900/20 bg-white px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Kembalikan Default</span>
              </button>

              <button
                type="submit"
                disabled={audioCfgSaving}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#044E3B] px-5 py-2.5 text-xs sm:text-sm font-bold text-white hover:bg-[#065F46] cursor-pointer disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                <span>{audioCfgSaving ? 'Menyimpan...' : 'Simpan Teks Audio Notice'}</span>
              </button>
            </div>
          </form>

          <div className="rounded-2xl border border-emerald-900/15 bg-white p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <h4 className="font-display text-xl font-bold text-emerald-950">
                Riwayat Notice Masuk ({alertState.recentAlerts.length})
              </h4>
              {alertState.recentAlerts.length > 0 && (
                <button
                  type="button"
                  onClick={() => alertState.clearAlerts()}
                  className="text-xs font-semibold text-red-700 hover:underline cursor-pointer"
                >
                  Bersihkan Riwayat
                </button>
              )}
            </div>

            {alertState.recentAlerts.length === 0 ? (
              <p className="py-8 text-center text-xs text-emerald-900/60">
                Belum ada notice masuk. Tekan tombol uji di atas untuk mencoba notifikasi di HP Anda.
              </p>
            ) : (
              <div className="divide-y divide-emerald-900/10">
                {alertState.recentAlerts.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                        {item.kind === 'donation' ? (
                          <HeartHandshake className="h-4 w-4 text-amber-600 shrink-0" />
                        ) : (
                          <Users className="h-4 w-4 text-emerald-700 shrink-0" />
                        )}
                        <span className="truncate">{item.title}</span>
                      </p>
                      <p className="text-xs text-emerald-900/75 leading-relaxed">{item.body}</p>
                      <p className="font-mono text-[10px] text-emerald-900/50">
                        {formatReadable(item.createdAt)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveTab(item.targetTab)}
                      className="w-fit inline-flex min-h-[34px] items-center rounded-lg border border-emerald-900/15 bg-[#FAFBF9] px-3 py-1.5 text-[11px] font-semibold text-emerald-950 hover:bg-emerald-50 cursor-pointer shrink-0"
                    >
                      {item.targetTab === 'donasi' ? 'Buka Donasi →' : 'Buka Pengguna →'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: FIRESTORE DATABASE MANAGER */}
      {activeTab === 'database' && <OwnerDatabasePanel />}

      {/* Proof Lightbox Modal */}
      {previewProof && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setPreviewProof(null)}
        >
          <div
            className="relative max-w-lg w-full rounded-2xl bg-white p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <div>
                <p className="font-mono text-base font-bold text-emerald-950">
                  {formatRupiah(previewProof.amount)} · {previewProof.method.toUpperCase()}
                </p>
                <p className="text-xs text-emerald-900/70">
                  {previewProof.donorName} · {formatReadable(previewProof.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewProof(null)}
                aria-label="Tutup"
                className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-950/10 text-emerald-950 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <img
              src={previewProof.proofImageUrl}
              alt="Bukti transfer donasi"
              className="mx-auto max-h-[65vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
};
