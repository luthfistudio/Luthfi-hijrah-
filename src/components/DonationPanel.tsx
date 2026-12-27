import React, { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  where,
} from 'firebase/firestore';
import {
  Award,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Download,
  HeartHandshake,
  ImagePlus,
  Lock,
  Medal,
  MessageCircle,
  QrCode,
  Send,
  Trophy,
  Wallet,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import { GlobalDonationChat } from './GlobalDonationChat';
import { useAppConfig } from '../contexts/AppConfigContext';
import { useAuth } from '../contexts/AuthContext';
import { buildApiUrl, buildAuthHeaders, isApiConfiguredForCurrentPlatform } from '../lib/apiClient';
import {
  compressImageToDataUrl,
  DONATION_PRESET_AMOUNTS,
  type DonationMethod,
  type DonationRecord,
  type DonationStatus,
  formatRupiah,
  MIN_DONATION_AMOUNT,
} from '../lib/appConfig';
import { db } from '../lib/firebase';

function parseIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function renderStatusBadge(status: DonationStatus) {
  if (status === 'verified') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-900">
        <CheckCircle2 className="h-3.5 w-3.5" />
        Terverifikasi
      </span>
    );
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2.5 py-0.5 text-[11px] font-semibold text-red-800">
        <XCircle className="h-3.5 w-3.5" />
        Ditolak
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
      <Clock className="h-3.5 w-3.5" />
      Menunggu Verifikasi
    </span>
  );
}

export const DonationPanel: React.FC = () => {
  const { config, leaderboard, totalVerifiedDonation } = useAppConfig();
  const { user, firebaseUser, isOwner } = useAuth();

  const minAmount = Math.max(MIN_DONATION_AMOUNT, config.donationMinAmount || MIN_DONATION_AMOUNT);
  const [method, setMethod] = useState<DonationMethod>(
    config.qrisImageUrl ? 'qris' : config.danaNumber ? 'dana' : 'qris',
  );
  const [amountInput, setAmountInput] = useState<string>(String(Math.max(25000, minAmount)));
  const [donorName, setDonorName] = useState<string>(user?.displayName || '');
  const [message, setMessage] = useState<string>('');
  const [proofDataUrl, setProofDataUrl] = useState<string>('');
  const [proofFileName, setProofFileName] = useState<string>('');
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [copiedDana, setCopiedDana] = useState(false);
  const [zoomImage, setZoomImage] = useState<string | null>(null);
  const [showTutorial, setShowTutorial] = useState(true);

  const [history, setHistory] = useState<DonationRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const hasSubmittedDonation = history.some((h) => Boolean(h.proofImageUrl) && h.proofImageUrl.trim().length >= 10);
  const hasVerifiedDonation = history.some((h) => h.status === 'verified');
  const unlockingDonationId =
    history.find((h) => h.source === 'firestore' && Boolean(h.proofImageUrl))?.id ||
    history.find((h) => Boolean(h.proofImageUrl))?.id ||
    '';

  useEffect(() => {
    if (!donorName && user?.displayName) {
      setDonorName(user.displayName);
    }
  }, [donorName, user?.displayName]);

  useEffect(() => {
    const num = Number(amountInput.replace(/\D/g, ''));
    if (!num || num < minAmount) {
      setAmountInput(String(minAmount));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [minAmount]);

  const parsedAmount = Math.max(0, Number(amountInput.replace(/\D/g, '')) || 0);

  const fetchMyDonations = useCallback(async () => {
    if (!user) return;
    setLoadingHistory(true);
    const byId = new Map<string, DonationRecord>();

    if (firebaseUser) {
      try {
        const q = query(
          collection(db, 'donations'),
          where('uid', '==', firebaseUser.uid),
          limit(50),
        );
        const snap = await getDocs(q);
        snap.forEach((docSnap) => {
          const d = docSnap.data();
          byId.set(docSnap.id, {
            id: docSnap.id,
            uid: String(d.uid || firebaseUser.uid),
            donorName: String(d.donorName || '-'),
            amount: Number(d.amount || 0),
            method: d.method === 'dana' ? 'dana' : 'qris',
            message: String(d.message || ''),
            proofImageUrl: String(d.proofImageUrl || ''),
            status:
              d.status === 'verified' || d.status === 'rejected' ? d.status : 'pending',
            adminNote: String(d.adminNote || ''),
            createdAt: parseIso(d.createdAt),
            updatedAt: parseIso(d.updatedAt),
            source: 'firestore',
          });
        });
      } catch {
        // fallback gracefully
      }
    }

    if (isApiConfiguredForCurrentPlatform()) {
      try {
        const headers = buildAuthHeaders();
        if (firebaseUser) {
          headers.Authorization = `Bearer ${await firebaseUser.getIdToken()}`;
        }
        const resp = await fetch(buildApiUrl('/api/donations/mine'), {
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
        // ignore
      }
    }

    const merged = Array.from(byId.values()).sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
    setHistory(merged);
    setLoadingHistory(false);
  }, [firebaseUser, user]);

  useEffect(() => {
    void fetchMyDonations();
  }, [fetchMyDonations]);

  const handleCopyDana = async () => {
    if (!config.danaNumber) return;
    try {
      await navigator.clipboard.writeText(config.danaNumber.replace(/\s+/g, ''));
      setCopiedDana(true);
      window.setTimeout(() => setCopiedDana(false), 2200);
    } catch {
      setErrorMsg('Gagal menyalin nomor DANA. Silakan salin secara manual.');
    }
  };

  const handleDownloadQris = () => {
    if (!config.qrisImageUrl) return;
    const a = document.createElement('a');
    a.href = config.qrisImageUrl;
    a.download = `QRIS-${config.appName.replace(/\s+/g, '-')}.png`;
    a.click();
  };

  const handleSelectProof = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setErrorMsg('');
    setSuccessMsg('');
    setCompressing(true);
    try {
      const dataUrl = await compressImageToDataUrl(file, {
        maxDimension: 920,
        maxChars: 270000,
        preferCrispQr: false,
      });
      setProofDataUrl(dataUrl);
      setProofFileName(file.name);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal memproses gambar bukti transfer.',
      );
    } finally {
      setCompressing(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');

    const cleanName = donorName.trim();
    if (!cleanName) {
      setErrorMsg('Silakan isi nama donatur terlebih dahulu.');
      return;
    }
    if (parsedAmount < minAmount) {
      setErrorMsg(`Nominal donasi minimal adalah ${formatRupiah(minAmount)}.`);
      return;
    }
    if (!proofDataUrl) {
      setErrorMsg('Silakan unggah foto atau tangkapan layar bukti transfer terlebih dahulu.');
      return;
    }

    setSubmitting(true);
    const donationId = `don_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let savedFirestore = false;
    let savedServer = false;
    let lastError = '';

    try {
      if (firebaseUser) {
        try {
          await setDoc(doc(db, 'donations', donationId), {
            uid: firebaseUser.uid,
            donorName: cleanName.slice(0, 80),
            amount: parsedAmount,
            method,
            message: message.trim().slice(0, 300),
            proofImageUrl: proofDataUrl,
            status: 'pending',
            adminNote: '',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          savedFirestore = true;
        } catch (err) {
          lastError =
            err instanceof Error ? err.message : 'Gagal mengirim bukti donasi ke database cloud.';
        }
      }

      if (isApiConfiguredForCurrentPlatform()) {
        try {
          const headers = buildAuthHeaders({ 'Content-Type': 'application/json' });
          if (firebaseUser) {
            headers.Authorization = `Bearer ${await firebaseUser.getIdToken()}`;
          }
          const resp = await fetch(buildApiUrl('/api/donations'), {
            method: 'POST',
            credentials: 'include',
            headers,
            body: JSON.stringify({
              id: donationId,
              donorName: cleanName.slice(0, 80),
              amount: parsedAmount,
              method,
              message: message.trim().slice(0, 300),
              proofImageUrl: proofDataUrl,
            }),
          });
          if (resp.ok) {
            savedServer = true;
          } else {
            const errData = (await resp.json().catch(() => ({}))) as { error?: string };
            lastError = errData.error || lastError || 'Gagal mengirim bukti ke server.';
          }
        } catch (err) {
          lastError = err instanceof Error ? err.message : lastError;
        }
      }

      if (!savedFirestore && !savedServer) {
        setErrorMsg(lastError || 'Gagal mengirim bukti donasi. Periksa koneksi internet Anda.');
        return;
      }

      setHistory((prev) => [
        {
          id: donationId,
          uid: firebaseUser?.uid || user?.uid || '',
          donorName: cleanName.slice(0, 80),
          amount: parsedAmount,
          method,
          message: message.trim().slice(0, 300),
          proofImageUrl: proofDataUrl,
          status: 'pending',
          adminNote: '',
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          source: savedFirestore ? 'firestore' : 'server',
        },
        ...prev.filter((d) => d.id !== donationId),
      ]);
      setSuccessMsg(
        `Jazakallahu khairan! Bukti donasi sebesar ${formatRupiah(parsedAmount)} berhasil dikirim dan akses kirim Chat Global kini sudah terbuka. Menunggu verifikasi Owner ${config.appName}.`,
      );
      setMessage('');
      setProofDataUrl('');
      setProofFileName('');
      await fetchMyDonations();
    } finally {
      setSubmitting(false);
    }
  };

  if (!config.donationEnabled) {
    return (
      <section className="mx-auto max-w-2xl rounded-2xl border border-emerald-900/10 bg-white p-8 text-center space-y-3">
        <HeartHandshake className="mx-auto h-10 w-10 text-amber-600" />
        <h2 className="font-display text-3xl font-bold text-emerald-950">
          Donasi {config.appName}
        </h2>
        <p className="text-sm text-emerald-900/75 leading-relaxed">
          Program donasi sedang ditutup sementara oleh Owner. Terima kasih atas niat baik dan doa Anda.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      {/* Header Banner */}
      <div className="rounded-3xl bg-gradient-to-br from-[#022C22] via-[#044E3B] to-[#021D15] p-6 sm:p-8 text-white shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2 max-w-2xl">
            <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300">
              <HeartHandshake className="h-4 w-4" />
              <span>Dukung {config.appName}</span>
            </p>
            <h2 className="font-display text-3xl sm:text-4xl font-bold text-amber-100 leading-tight">
              {config.donationTitle}
            </h2>
            <p className="text-sm text-emerald-100/85 leading-relaxed">
              {config.donationDescription}
            </p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-1 gap-2.5 shrink-0">
            <div className="rounded-2xl border border-amber-400/30 bg-[#02241B]/65 px-4 py-3 text-left sm:text-right">
              <p className="text-[11px] font-medium text-emerald-100/75">Total Terkumpul</p>
              <p className="mt-0.5 font-mono text-lg sm:text-xl font-bold tabular-nums text-amber-300">
                {formatRupiah(totalVerifiedDonation)}
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-400/20 bg-[#02241B]/50 px-4 py-2.5 text-left sm:text-right">
              <p className="text-[11px] font-medium text-emerald-100/75">Minimal Donasi</p>
              <p className="mt-0.5 font-mono text-base font-bold tabular-nums text-white">
                {formatRupiah(minAmount)}
              </p>
            </div>
          </div>
        </div>

        {/* Quick Jump Actions */}
        <div className="mt-5 flex flex-wrap items-center gap-2 border-t border-white/10 pt-4">
          <button
            type="button"
            onClick={() =>
              document.getElementById('donasi-form-section')?.scrollIntoView({ behavior: 'smooth' })
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-emerald-950 hover:bg-amber-300 cursor-pointer"
          >
            <HeartHandshake className="h-3.5 w-3.5" />
            <span>Kirim Donasi</span>
          </button>
          <button
            type="button"
            onClick={() =>
              document.getElementById('donasi-top-board')?.scrollIntoView({ behavior: 'smooth' })
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-300/35 bg-[#02241B]/65 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-[#02241B] cursor-pointer"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-300" />
            <span>Top Papan Donasi ({leaderboard.length})</span>
          </button>
          <button
            type="button"
            onClick={() =>
              document.getElementById('donasi-chat-global')?.scrollIntoView({ behavior: 'smooth' })
            }
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-emerald-200/30 bg-[#02241B]/65 px-3.5 py-2 text-xs font-semibold text-emerald-50 hover:bg-[#02241B] cursor-pointer"
          >
            {isOwner || hasSubmittedDonation ? (
              <MessageCircle className="h-3.5 w-3.5 text-amber-300" />
            ) : (
              <Lock className="h-3.5 w-3.5 text-amber-300" />
            )}
            <span>
              {isOwner || hasSubmittedDonation ? 'Chat Global (Terbuka)' : 'Chat Global (Baca)'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowTutorial(true);
              window.setTimeout(() => {
                document
                  .getElementById('donasi-tutorial-section')
                  ?.scrollIntoView({ behavior: 'smooth' });
              }, 60);
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-amber-200/30 bg-[#02241B]/65 px-3.5 py-2 text-xs font-semibold text-amber-100 hover:bg-[#02241B] cursor-pointer"
          >
            <BookOpen className="h-3.5 w-3.5 text-amber-300" />
            <span>Panduan Donasi</span>
          </button>
        </div>
      </div>

      {/* Step-by-step Tutorial Guide: From Initial Donation to Sending Global Chat */}
      <div
        id="donasi-tutorial-section"
        className="rounded-2xl border border-emerald-900/15 bg-white overflow-hidden"
      >
        <button
          type="button"
          onClick={() => setShowTutorial((prev) => !prev)}
          className="w-full flex items-center justify-between gap-3 px-5 py-4 sm:px-6 text-left hover:bg-[#FAFBF9] transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-amber-800 shrink-0">
              <BookOpen className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h3 className="font-display text-xl sm:text-2xl font-bold text-emerald-950 leading-tight">
                Tutorial Lengkap Donasi &amp; Chat Global
              </h3>
              <p className="text-xs text-emerald-900/70 mt-0.5">
                Ikuti 6 langkah mudah dari transfer awal sampai pesan Anda tampil di Chat Global
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-emerald-900 shrink-0">
            <span>{showTutorial ? 'Sembunyikan' : 'Buka Panduan'}</span>
            {showTutorial ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
          </span>
        </button>

        {showTutorial && (
          <div className="border-t border-emerald-900/10 bg-[#FAFBF9] p-5 sm:p-6 space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  step: '1',
                  title: 'Pilih Nominal Donasi',
                  desc: `Pilih nominal cepat atau ketik jumlah sendiri minimal ${formatRupiah(minAmount)} tanpa batas maksimal.`,
                  actionLabel: 'Pilih Nominal',
                  targetId: 'donasi-form-section',
                },
                {
                  step: '2',
                  title: 'Pilih Metode QRIS / DANA',
                  desc: 'Klik tab QRIS untuk melihat/menyimpan kode QR, atau klik tab DANA lalu tekan tombol "Salin Nomor DANA".',
                  actionLabel: 'Lihat Metode',
                  targetId: 'donasi-form-section',
                },
                {
                  step: '3',
                  title: 'Transfer & Simpan Bukti',
                  desc: 'Bayar melalui aplikasi DANA, e-wallet, atau m-banking Anda, lalu screenshot / simpan bukti transfer yang berhasil.',
                  actionLabel: 'Siapkan Bukti',
                  targetId: 'donasi-form-section',
                },
                {
                  step: '4',
                  title: 'Isi Form & Unggah Bukti',
                  desc: 'Isi Nama Donatur dan doa (opsional), pilih gambar bukti transfer, lalu tekan tombol "Kirim Bukti Donasi".',
                  actionLabel: 'Ke Form Kirim',
                  targetId: 'donasi-form-section',
                },
                {
                  step: '5',
                  title: 'Verifikasi & Top Papan Donasi',
                  desc: 'Setelah dicek & diverifikasi Owner, status berubah hijau "Terverifikasi", nama Anda masuk Top Papan Donasi, dan tampil di teks running atas.',
                  actionLabel: 'Lihat Papan Top',
                  targetId: 'donasi-top-board',
                },
                {
                  step: '6',
                  title: 'Chat Global Terbuka Otomatis',
                  desc: 'Setelah donasi & bukti transfer terkirim, kolom kirim pesan di Chat Global langsung terbuka agar Anda dapat mengirim salam atau doa kepada semua jamaah.',
                  actionLabel: 'Buka Chat Global',
                  targetId: 'donasi-chat-global',
                },
              ].map((item) => (
                <div
                  key={item.step}
                  className="flex flex-col justify-between rounded-2xl border border-emerald-900/10 bg-white p-4 space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center gap-2.5">
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#044E3B] font-mono text-xs font-bold text-amber-200 shrink-0">
                        {item.step}
                      </span>
                      <p className="text-sm font-bold text-emerald-950 leading-snug">
                        {item.title}
                      </p>
                    </div>
                    <p className="text-xs text-emerald-900/75 leading-relaxed">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      document
                        .getElementById(item.targetId)
                        ?.scrollIntoView({ behavior: 'smooth' })
                    }
                    className="self-start text-[11px] font-semibold text-amber-700 hover:text-emerald-950 underline underline-offset-2 cursor-pointer"
                  >
                    {item.actionLabel} →
                  </button>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-emerald-900/70 leading-relaxed rounded-xl border border-amber-300/60 bg-amber-50/70 px-3.5 py-2.5">
              <strong>Penting:</strong> Sebelum berdonasi &amp; mengirim bukti transfer, Anda tetap bisa <strong>membaca</strong> seluruh pesan di Chat Global, tetapi tombol <strong>kirim pesan masih terkunci</strong>. Begitu bukti transfer berhasil dikirim, akses kirim Chat Global langsung terbuka—dan lencana <strong>Donatur</strong> muncul otomatis setelah diverifikasi Owner!
            </p>
          </div>
        )}
      </div>

      {/* Top Papan Donasi (Leaderboard) */}
      <div
        id="donasi-top-board"
        className="rounded-2xl border border-amber-500/30 bg-white p-5 sm:p-6 space-y-5"
      >
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="font-display text-2xl font-bold text-emerald-950 flex items-center gap-2">
              <Trophy className="h-5 w-5 text-amber-600 shrink-0" />
              <span>Top Papan Donasi Terbanyak</span>
            </h3>
            <p className="text-xs text-emerald-900/70 mt-0.5">
              Daftar donatur terverifikasi dengan total donasi terbesar. Semoga Allah membalas kebaikan mereka berlipat ganda.
            </p>
          </div>
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-amber-100 px-3 py-1 text-[11px] font-bold text-amber-900">
            {leaderboard.length} Donatur Terverifikasi
          </span>
        </div>

        {leaderboard.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-emerald-900/20 bg-[#FAFBF9] py-8 px-4 text-center space-y-1.5">
            <Trophy className="mx-auto h-8 w-8 text-amber-500/60" />
            <p className="text-sm font-semibold text-emerald-950">
              Belum ada donasi yang terverifikasi
            </p>
            <p className="text-xs text-emerald-900/65">
              Jadilah yang pertama tercatat di peringkat #1 Papan Top Donasi {config.appName}!
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {/* Top 3 Podium Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {leaderboard.slice(0, 3).map((row) => {
                const isFirst = row.rank === 1;
                const isSecond = row.rank === 2;
                const RankIcon = isFirst ? Trophy : isSecond ? Medal : Award;
                return (
                  <div
                    key={row.donorName}
                    className={`rounded-2xl border p-4 space-y-2 ${
                      isFirst
                        ? 'border-amber-400 bg-gradient-to-br from-amber-50 to-white shadow-sm'
                        : isSecond
                          ? 'border-slate-300 bg-gradient-to-br from-slate-50 to-white'
                          : 'border-orange-300/70 bg-gradient-to-br from-orange-50/70 to-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          isFirst
                            ? 'bg-amber-400 text-emerald-950'
                            : isSecond
                              ? 'bg-slate-200 text-slate-900'
                              : 'bg-orange-200 text-orange-950'
                        }`}
                      >
                        <RankIcon className="h-3.5 w-3.5" />
                        <span>#{row.rank}</span>
                      </span>
                      <span className="text-[11px] font-medium text-emerald-900/60 tabular-nums">
                        {row.donationCount}x donasi
                      </span>
                    </div>
                    <p className="font-display text-lg font-bold text-emerald-950 truncate">
                      {row.donorName}
                    </p>
                    <p className="font-mono text-lg font-bold tabular-nums text-emerald-900">
                      {formatRupiah(row.totalAmount)}
                    </p>
                    {row.latestMessage && (
                      <p className="text-[11px] italic text-emerald-900/70 line-clamp-2">
                        &ldquo;{row.latestMessage}&rdquo;
                      </p>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Ranks 4..10 List */}
            {leaderboard.length > 3 && (
              <div className="divide-y divide-emerald-900/10 rounded-xl border border-emerald-900/10 bg-[#FAFBF9]">
                {leaderboard.slice(3, 10).map((row) => (
                  <div
                    key={row.donorName}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs sm:text-sm"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs font-bold text-emerald-900/60 w-6 shrink-0 tabular-nums">
                        #{row.rank}
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-emerald-950 truncate">{row.donorName}</p>
                        {row.latestMessage && (
                          <p className="text-[11px] italic text-emerald-900/60 truncate">
                            &ldquo;{row.latestMessage}&rdquo;
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <p className="font-mono text-xs sm:text-sm font-bold tabular-nums text-emerald-900">
                        {formatRupiah(row.totalAmount)}
                      </p>
                      <p className="text-[10px] text-emerald-900/55">{row.donationCount}x donasi</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Donation Payment & Proof Grid */}
      <div id="donasi-form-section" className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left: Choose amount & Payment Method */}
        <div className="lg:col-span-6 space-y-5">
          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-emerald-950">
              1. Pilih Nominal Donasi
            </h3>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {DONATION_PRESET_AMOUNTS.filter((amt) => amt >= minAmount).map((amt) => {
                const active = parsedAmount === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setAmountInput(String(amt))}
                    className={`min-h-[44px] rounded-xl border px-3 py-2 text-xs sm:text-sm font-semibold tabular-nums transition-colors cursor-pointer ${
                      active
                        ? 'border-amber-500 bg-[#044E3B] text-amber-100 shadow-sm'
                        : 'border-emerald-900/15 bg-white text-emerald-950 hover:bg-emerald-50'
                    }`}
                  >
                    {formatRupiah(amt)}
                  </button>
                );
              })}
            </div>

            <div>
              <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
                Atau masukkan nominal sendiri (minimal {formatRupiah(minAmount)})
              </label>
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-emerald-900/60">
                  Rp
                </span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={parsedAmount > 0 ? parsedAmount.toLocaleString('id-ID') : ''}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '');
                    setAmountInput(digits.slice(0, 10));
                  }}
                  placeholder="10.000"
                  className="w-full min-h-[46px] rounded-xl border border-emerald-900/20 pl-10 pr-4 py-2.5 font-mono text-base font-semibold tabular-nums text-emerald-950 focus:border-emerald-700 focus:outline-none"
                />
              </div>
              {parsedAmount > 0 && parsedAmount < minAmount && (
                <p className="mt-1.5 text-xs font-medium text-red-700">
                  Minimal donasi adalah {formatRupiah(minAmount)}.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-4">
            <h3 className="font-display text-xl font-bold text-emerald-950">
              2. Pilih Metode Pembayaran
            </h3>

            <div className="grid grid-cols-2 gap-2 rounded-xl bg-emerald-950/5 p-1">
              <button
                type="button"
                onClick={() => setMethod('qris')}
                className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  method === 'qris'
                    ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                    : 'text-emerald-900/75 hover:text-emerald-950'
                }`}
              >
                <QrCode className="h-4 w-4" />
                <span>QRIS</span>
              </button>
              <button
                type="button"
                onClick={() => setMethod('dana')}
                className={`inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg px-3 text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  method === 'dana'
                    ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                    : 'text-emerald-900/75 hover:text-emerald-950'
                }`}
              >
                <Wallet className="h-4 w-4" />
                <span>DANA</span>
              </button>
            </div>

            {method === 'qris' ? (
              <div className="rounded-2xl border border-emerald-900/10 bg-[#FAFBF9] p-5 text-center space-y-3">
                {config.qrisImageUrl ? (
                  <>
                    <p className="text-xs font-semibold text-emerald-900">
                      Scan QRIS · {config.qrisMerchantName || config.appName}
                    </p>
                    <button
                      type="button"
                      onClick={() => setZoomImage(config.qrisImageUrl)}
                      className="group relative mx-auto block overflow-hidden rounded-2xl border border-emerald-900/15 bg-white p-3 shadow-sm cursor-pointer"
                    >
                      <img
                        src={config.qrisImageUrl}
                        alt={`Kode QRIS ${config.appName}`}
                        className="mx-auto max-h-72 w-auto object-contain"
                      />
                      <span className="mt-2 inline-flex items-center gap-1 text-[11px] font-medium text-emerald-800/80">
                        <ZoomIn className="h-3.5 w-3.5" />
                        Ketuk untuk memperbesar
                      </span>
                    </button>
                    <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleDownloadQris}
                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-900/15 bg-white px-4 py-2 text-xs font-semibold text-emerald-950 hover:bg-emerald-50 transition-colors cursor-pointer"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Simpan QRIS</span>
                      </button>
                    </div>
                    <p className="text-xs text-emerald-900/70">
                      Mendukung DANA, GoPay, OVO, ShopeePay, LinkAja, dan semua Mobile Banking.
                    </p>
                  </>
                ) : (
                  <div className="py-8 space-y-2">
                    <QrCode className="mx-auto h-10 w-10 text-emerald-900/35" />
                    <p className="text-sm font-semibold text-emerald-950">
                      Kode QRIS belum diunggah Owner
                    </p>
                    <p className="text-xs text-emerald-900/65">
                      Silakan gunakan metode DANA atau hubungi Owner {config.appName}.
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-2xl border border-emerald-900/10 bg-[#FAFBF9] p-5 space-y-4">
                {config.danaNumber ? (
                  <>
                    <div className="space-y-1">
                      <p className="text-xs font-semibold text-emerald-900/70">Nomor DANA Tujuan</p>
                      <p className="font-mono text-2xl font-bold tracking-wider text-emerald-950 tabular-nums">
                        {config.danaNumber}
                      </p>
                      <p className="text-xs font-medium text-emerald-900/80">
                        a.n. <strong>{config.danaAccountName || config.appName}</strong>
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => void handleCopyDana()}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#044E3B] px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer"
                      >
                        {copiedDana ? (
                          <>
                            <Check className="h-4 w-4 text-amber-300" />
                            <span>Nomor Tersalin</span>
                          </>
                        ) : (
                          <>
                            <Copy className="h-4 w-4" />
                            <span>Salin Nomor DANA</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-emerald-900/70">
                      Transfer sebesar <strong>{formatRupiah(Math.max(parsedAmount, minAmount))}</strong>, lalu unggah tangkapan layar bukti transfer pada formulir di samping.
                    </p>
                  </>
                ) : (
                  <div className="py-8 text-center space-y-2">
                    <Wallet className="mx-auto h-10 w-10 text-emerald-900/35" />
                    <p className="text-sm font-semibold text-emerald-950">
                      Nomor DANA belum diatur Owner
                    </p>
                    <p className="text-xs text-emerald-900/65">
                      Silakan gunakan metode QRIS atau cek kembali beberapa saat lagi.
                    </p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Right: Upload Transfer Proof Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-6 rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-4 h-fit"
        >
          <div>
            <h3 className="font-display text-xl font-bold text-emerald-950">
              3. Kirim Bukti Transfer
            </h3>
            <p className="mt-1 text-xs text-emerald-900/70">
              Unggah bukti pembayaran agar dapat diverifikasi oleh Owner {config.appName}.
            </p>
          </div>

          <div className="rounded-xl border border-emerald-900/10 bg-[#FAFBF9] px-4 py-3 flex items-center justify-between text-xs">
            <span className="text-emerald-900/75">Ringkasan</span>
            <span className="font-semibold text-emerald-950">
              {method.toUpperCase()} · {formatRupiah(parsedAmount)}
            </span>
          </div>

          <div>
            <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
              Nama Donatur
            </label>
            <input
              type="text"
              required
              maxLength={80}
              value={donorName}
              onChange={(e) => setDonorName(e.target.value)}
              placeholder="Contoh: Hamba Allah / Ahmad"
              className="w-full min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
              Doa atau Pesan (Opsional)
            </label>
            <textarea
              rows={2}
              maxLength={300}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="Semoga berkah dan menjadi amal jariyah..."
              className="w-full rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-emerald-950 mb-1.5">
              Unggah Foto / Screenshot Bukti Transfer *
            </label>
            {proofDataUrl ? (
              <div className="rounded-2xl border border-emerald-900/15 bg-[#FAFBF9] p-3 space-y-2.5">
                <img
                  src={proofDataUrl}
                  alt="Pratinjau bukti transfer"
                  className="mx-auto max-h-60 rounded-xl object-contain"
                />
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="truncate text-emerald-900/75">
                    {proofFileName || 'Bukti transfer siap dikirim'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setProofDataUrl('');
                      setProofFileName('');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold text-red-700 hover:bg-red-50 cursor-pointer shrink-0"
                  >
                    <X className="h-3.5 w-3.5" />
                    Ganti
                  </button>
                </div>
              </div>
            ) : (
              <label className="flex min-h-[120px] flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-emerald-900/20 bg-[#FAFBF9] px-4 py-6 text-center cursor-pointer hover:border-emerald-700/50 transition-colors">
                <ImagePlus className="h-7 w-7 text-amber-600" />
                <span className="text-xs font-semibold text-emerald-950">
                  {compressing ? 'Mengompres gambar...' : 'Pilih gambar bukti transfer (JPG / PNG)'}
                </span>
                <span className="text-[11px] text-emerald-900/60">
                  Otomatis diperkecil agar cepat terkirim &amp; tetap jelas terbaca
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={compressing}
                  onChange={(e) => void handleSelectProof(e)}
                  className="sr-only"
                />
              </label>
            )}
          </div>

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-800">
              {errorMsg}
            </div>
          )}

          {successMsg && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-900">
              {successMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || compressing || parsedAmount < minAmount || !proofDataUrl}
            className="w-full min-h-[48px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#044E3B] px-5 py-3 text-sm font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer disabled:opacity-55"
          >
            <Send className="h-4 w-4" />
            <span>{submitting ? 'Mengirim Bukti...' : 'Kirim Bukti Donasi'}</span>
          </button>
        </form>
      </div>

      {/* Live Global Community Chat */}
      <GlobalDonationChat
        hasSubmittedDonation={hasSubmittedDonation}
        hasVerifiedDonation={hasVerifiedDonation}
        unlockingDonationId={unlockingDonationId}
        onJumpToDonationForm={() =>
          document.getElementById('donasi-form-section')?.scrollIntoView({ behavior: 'smooth' })
        }
      />

      {/* My Donation History */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-display text-xl font-bold text-emerald-950">
            Riwayat Donasi Saya
          </h3>
          <button
            type="button"
            onClick={() => void fetchMyDonations()}
            disabled={loadingHistory}
            className="text-xs font-semibold text-emerald-800 hover:underline cursor-pointer"
          >
            {loadingHistory ? 'Memuat...' : 'Segarkan'}
          </button>
        </div>

        {history.length === 0 ? (
          <p className="text-xs text-emerald-900/65 py-4 text-center">
            Belum ada riwayat pengiriman bukti donasi dari akun ini.
          </p>
        ) : (
          <div className="divide-y divide-emerald-900/10">
            {history.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex items-start gap-3">
                  {item.proofImageUrl && (
                    <button
                      type="button"
                      onClick={() => setZoomImage(item.proofImageUrl)}
                      className="h-14 w-14 overflow-hidden rounded-xl border border-emerald-900/15 bg-white shrink-0 cursor-pointer"
                    >
                      <img
                        src={item.proofImageUrl}
                        alt="Bukti transfer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  )}
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-sm font-bold tabular-nums text-emerald-950">
                        {formatRupiah(item.amount)}
                      </span>
                      <span className="rounded bg-emerald-950/5 px-1.5 py-0.5 text-[10px] font-bold uppercase text-emerald-900">
                        {item.method}
                      </span>
                      {renderStatusBadge(item.status)}
                    </div>
                    <p className="text-xs text-emerald-900/75">
                      {item.donorName} · {formatDate(item.createdAt)}
                    </p>
                    {item.message && (
                      <p className="text-xs italic text-emerald-900/65">&ldquo;{item.message}&rdquo;</p>
                    )}
                    {item.adminNote && (
                      <p className="text-xs font-medium text-amber-800">
                        Catatan Owner: {item.adminNote}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Image Lightbox */}
      {zoomImage && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          onClick={() => setZoomImage(null)}
        >
          <div
            className="relative max-w-lg w-full rounded-2xl bg-white p-3"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setZoomImage(null)}
              aria-label="Tutup pratinjau"
              className="absolute right-3 top-3 flex h-9 w-9 items-center justify-center rounded-full bg-emerald-950/85 text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
            <img
              src={zoomImage}
              alt="Pratinjau gambar"
              className="mx-auto max-h-[80vh] w-auto rounded-xl object-contain"
            />
          </div>
        </div>
      )}
    </section>
  );
};
