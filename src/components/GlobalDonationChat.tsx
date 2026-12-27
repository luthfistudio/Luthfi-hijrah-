import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from 'firebase/firestore';
import { CheckCircle2, Crown, Heart, Lock, MessageCircle, RefreshCw, Send, Trash2 } from 'lucide-react';
import { useAppConfig } from '../contexts/AppConfigContext';
import { useAuth } from '../contexts/AuthContext';
import { buildApiUrl, buildAuthHeaders, isApiConfiguredForCurrentPlatform } from '../lib/apiClient';
import { formatRupiah, type GlobalChatMessage, MIN_DONATION_AMOUNT } from '../lib/appConfig';
import { db } from '../lib/firebase';

const QUICK_CHIPS = [
  "Assalamu'alaikum",
  'Aamiin ya Rabbal alamin',
  'Semoga berkah & jariyah',
  'Jazakallahu khairan',
];

function parseIso(val: unknown): string {
  if (val instanceof Timestamp) return val.toDate().toISOString();
  if (typeof val === 'string' && val) return val;
  return new Date().toISOString();
}

function formatClock(iso: string): string {
  try {
    return new Intl.DateTimeFormat('id-ID', {
      hour: '2-digit',
      minute: '2-digit',
      day: '2-digit',
      month: 'short',
    }).format(new Date(iso));
  } catch {
    return '';
  }
}

interface GlobalDonationChatProps {
  hasSubmittedDonation?: boolean;
  hasVerifiedDonation?: boolean;
  unlockingDonationId?: string;
  onJumpToDonationForm?: () => void;
}

export const GlobalDonationChat: React.FC<GlobalDonationChatProps> = ({
  hasSubmittedDonation = false,
  hasVerifiedDonation = false,
  unlockingDonationId = '',
  onJumpToDonationForm,
}) => {
  const { config, leaderboard } = useAppConfig();
  const { user, firebaseUser, isOwner } = useAuth();
  const minAmount = Math.max(MIN_DONATION_AMOUNT, config.donationMinAmount || MIN_DONATION_AMOUNT);
  const canSendMessage = Boolean(isOwner || hasSubmittedDonation);

  const [firestoreMessages, setFirestoreMessages] = useState<GlobalChatMessage[]>([]);
  const [serverMessages, setServerMessages] = useState<GlobalChatMessage[]>([]);
  const [textInput, setTextInput] = useState('');
  const [sending, setSending] = useState(false);
  const [loadingServer, setLoadingServer] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const isUserDonor = useMemo(() => {
    const cleanName = (user?.displayName || '').trim().toLowerCase();
    if (!cleanName) return false;
    return leaderboard.some((r) => r.donorName.trim().toLowerCase() === cleanName);
  }, [leaderboard, user?.displayName]);

  const fetchServerMessages = useCallback(async () => {
    if (!isApiConfiguredForCurrentPlatform()) return;
    setLoadingServer(true);
    try {
      const resp = await fetch(buildApiUrl('/api/chat/global'), {
        credentials: 'include',
        headers: { 'X-Requested-With': 'LuthfiHijrahApp' },
      });
      if (!resp.ok) return;
      const data = (await resp.json()) as { messages?: GlobalChatMessage[] };
      if (Array.isArray(data.messages)) {
        setServerMessages(data.messages.map((m) => ({ ...m, source: 'server' })));
      }
    } catch {
      // ignore offline
    } finally {
      setLoadingServer(false);
    }
  }, []);

  // Realtime Cloud Firestore listener (bounded to latest 60 messages)
  useEffect(() => {
    let unsub: (() => void) | undefined;
    try {
      const q = query(
        collection(db, 'globalChat'),
        orderBy('createdAt', 'desc'),
        limit(60),
      );
      unsub = onSnapshot(
        q,
        (snap) => {
          const list: GlobalChatMessage[] = [];
          snap.forEach((docSnap) => {
            const d = docSnap.data();
            list.push({
              id: docSnap.id,
              uid: String(d.uid || ''),
              authorName: String(d.authorName || 'Jamaah').slice(0, 60),
              authorBadge:
                d.authorBadge === 'owner' || d.authorBadge === 'donor'
                  ? d.authorBadge
                  : 'member',
              text: String(d.text || '').slice(0, 300),
              createdAt: parseIso(d.createdAt),
              source: 'firestore',
            });
          });
          setFirestoreMessages(list);
        },
        () => {
          // Gracefully fall back to Express API if offline or rules not deployed yet
        },
      );
    } catch {
      // ignore
    }
    return () => {
      if (unsub) unsub();
    };
  }, []);

  // Fetch server messages on mount & every 15s for @username / WA users without Firebase socket
  useEffect(() => {
    void fetchServerMessages();
    const timer = window.setInterval(() => {
      void fetchServerMessages();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [fetchServerMessages]);

  const messages = useMemo(() => {
    const byId = new Map<string, GlobalChatMessage>();
    for (const m of serverMessages) byId.set(m.id, m);
    for (const m of firestoreMessages) byId.set(m.id, m);
    return Array.from(byId.values())
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .slice(-80);
  }, [firestoreMessages, serverMessages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length]);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    const cleanText = textInput.trim().slice(0, 300);
    if (!cleanText) return;
    if (!user) {
      setErrorMsg('Silakan masuk terlebih dahulu untuk ikut chat global.');
      return;
    }
    if (!canSendMessage) {
      setErrorMsg(
        `Kirim Chat Global belum terbuka. Silakan berdonasi minimal ${formatRupiah(minAmount)} dan unggah bukti transfer terlebih dahulu.`,
      );
      return;
    }

    setSending(true);
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const authorName = (user.displayName || user.username || 'Jamaah').trim().slice(0, 60);
    const badge: 'owner' | 'donor' | 'member' = isOwner
      ? 'owner'
      : isUserDonor || hasVerifiedDonation
        ? 'donor'
        : 'member';

    let savedFirestore = false;
    let savedServer = false;
    let lastError = '';

    try {
      if (firebaseUser && (isOwner || unlockingDonationId)) {
        try {
          const payload: Record<string, unknown> = {
            uid: firebaseUser.uid,
            authorName,
            authorBadge: badge,
            text: cleanText,
            createdAt: serverTimestamp(),
          };
          if (unlockingDonationId && !isOwner) {
            payload.donationId = unlockingDonationId;
          }
          await setDoc(doc(db, 'globalChat', msgId), payload);
          savedFirestore = true;
        } catch (err) {
          lastError = err instanceof Error ? err.message : 'Gagal mengirim ke chat cloud.';
        }
      }

      if (isApiConfiguredForCurrentPlatform()) {
        try {
          const headers = buildAuthHeaders({ 'Content-Type': 'application/json' });
          if (firebaseUser) {
            headers.Authorization = `Bearer ${await firebaseUser.getIdToken()}`;
          }
          const resp = await fetch(buildApiUrl('/api/chat/global'), {
            method: 'POST',
            credentials: 'include',
            headers,
            body: JSON.stringify({
              id: msgId,
              authorName,
              text: cleanText,
            }),
          });
          if (resp.ok) {
            const data = (await resp.json()) as { message?: GlobalChatMessage };
            if (data.message) {
              setServerMessages((prev) => [
                ...prev.filter((m) => m.id !== data.message!.id),
                { ...data.message!, source: 'server' },
              ]);
            }
            savedServer = true;
          } else {
            const errData = (await resp.json().catch(() => ({}))) as { error?: string };
            lastError = errData.error || lastError || 'Gagal mengirim pesan.';
          }
        } catch (err) {
          lastError = err instanceof Error ? err.message : lastError;
        }
      }

      if (!savedFirestore && !savedServer) {
        setErrorMsg(lastError || 'Tidak dapat mengirim pesan saat ini. Coba lagi nanti.');
        return;
      }

      setTextInput('');
    } finally {
      setSending(false);
    }
  };

  const handleDelete = async (item: GlobalChatMessage) => {
    if (!isOwner) return;
    setDeletingId(item.id);
    setErrorMsg('');
    try {
      if (item.source === 'firestore' && firebaseUser) {
        await deleteDoc(doc(db, 'globalChat', item.id));
      }
      if (isApiConfiguredForCurrentPlatform()) {
        const headers = buildAuthHeaders();
        if (firebaseUser) {
          headers.Authorization = `Bearer ${await firebaseUser.getIdToken()}`;
        }
        await fetch(buildApiUrl(`/api/owner/chat/global/${encodeURIComponent(item.id)}`), {
          method: 'DELETE',
          credentials: 'include',
          headers,
        }).catch(() => {});
      }
      setFirestoreMessages((prev) => prev.filter((m) => m.id !== item.id));
      setServerMessages((prev) => prev.filter((m) => m.id !== item.id));
    } catch {
      setErrorMsg('Gagal menghapus pesan.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div
      id="donasi-chat-global"
      className="rounded-2xl border border-emerald-900/15 bg-white overflow-hidden flex flex-col"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-emerald-900/10 bg-[#044E3B] px-5 py-4 text-white">
        <div className="min-w-0">
          <h3 className="font-display text-xl sm:text-2xl font-bold text-amber-100 flex items-center gap-2">
            <MessageCircle className="h-5 w-5 text-amber-300 shrink-0" />
            <span>Chat Global Jamaah {config.appName}</span>
          </h3>
          <p className="text-xs text-emerald-100/80 mt-0.5">
            Sapa sesama pengguna, saling mendoakan, dan berbagi semangat kebaikan
          </p>
        </div>
        <button
          type="button"
          onClick={() => void fetchServerMessages()}
          disabled={loadingServer}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-amber-400/35 bg-[#022C22]/70 px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-[#022C22] cursor-pointer shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loadingServer ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">Segarkan</span>
        </button>
      </div>

      {/* Messages Stream */}
      <div className="h-[340px] overflow-y-auto bg-[#FAFBF9] p-4 space-y-3">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-emerald-900/60 space-y-2 px-4">
            <MessageCircle className="h-8 w-8 text-emerald-900/30" />
            <p className="text-sm font-semibold text-emerald-950">Belum ada pesan di Chat Global</p>
            <p className="text-xs max-w-xs">
              Jadilah yang pertama menyapa atau mengirim doa kebaikan untuk seluruh jamaah!
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isMine =
              (firebaseUser && msg.uid === firebaseUser.uid) ||
              (user && msg.uid === user.uid);
            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[88%] sm:max-w-[76%] rounded-2xl px-3.5 py-2.5 text-sm shadow-xs border ${
                    isMine
                      ? 'bg-[#044E3B] text-white border-emerald-900/20 rounded-br-md'
                      : 'bg-white text-emerald-950 border-emerald-900/10 rounded-bl-md'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                      <span
                        className={`text-[11px] font-bold truncate ${
                          isMine ? 'text-amber-200' : 'text-emerald-900'
                        }`}
                      >
                        {msg.authorName}
                      </span>
                      {msg.authorBadge === 'owner' && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-950">
                          <Crown className="h-2.5 w-2.5" />
                          Owner
                        </span>
                      )}
                      {msg.authorBadge === 'donor' && (
                        <span className="inline-flex items-center gap-0.5 rounded bg-emerald-100 px-1.5 py-0.5 text-[9px] font-bold uppercase text-emerald-900">
                          <Heart className="h-2.5 w-2.5 text-amber-600" />
                          Donatur
                        </span>
                      )}
                    </div>
                    {isOwner && (
                      <button
                        type="button"
                        disabled={deletingId === msg.id}
                        onClick={() => void handleDelete(msg)}
                        aria-label="Hapus pesan"
                        className={`rounded p-0.5 cursor-pointer transition-colors ${
                          isMine
                            ? 'text-emerald-100/70 hover:text-amber-200'
                            : 'text-emerald-900/45 hover:text-red-600'
                        }`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <p className="text-[13px] leading-relaxed whitespace-pre-wrap break-words">
                    {msg.text}
                  </p>
                  <p
                    className={`mt-1 text-[10px] tabular-nums ${
                      isMine ? 'text-emerald-100/70 text-right' : 'text-emerald-900/50'
                    }`}
                  >
                    {formatClock(msg.createdAt)}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {/* Composer Area or Locked Notice */}
      {!canSendMessage ? (
        <div className="border-t border-amber-400/35 bg-amber-50/75 p-4 sm:p-5 space-y-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-200/80 text-amber-900 shrink-0">
              <Lock className="h-5 w-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-bold text-emerald-950">
                Kirim Chat Global Belum Terbuka
              </p>
              <p className="text-xs text-emerald-900/80 leading-relaxed">
                Anda tetap dapat membaca seluruh pesan jamaah di atas. Untuk mengirim salam atau doa, silakan berdonasi minimal{' '}
                <strong className="tabular-nums">{formatRupiah(minAmount)}</strong> dan unggah bukti transfer terlebih dahulu.
              </p>
            </div>
          </div>
          {onJumpToDonationForm && (
            <button
              type="button"
              onClick={onJumpToDonationForm}
              className="w-full sm:w-auto min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#044E3B] px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer"
            >
              <span>Donasi &amp; Kirim Bukti Sekarang →</span>
            </button>
          )}
        </div>
      ) : (
        <>
          {hasSubmittedDonation && !hasVerifiedDonation && !isOwner && (
            <div className="flex items-center gap-2 border-t border-emerald-200 bg-emerald-50 px-4 py-2 text-[11px] font-medium text-emerald-900">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700 shrink-0" />
              <span>
                Akses kirim terbuka! Bukti donasi Anda sudah diterima dan sedang menunggu verifikasi Owner.
              </span>
            </div>
          )}

          {/* Quick Greeting Chips */}
          <div className="flex items-center gap-1.5 overflow-x-auto border-t border-emerald-900/10 bg-white px-4 py-2">
            {QUICK_CHIPS.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => setTextInput((prev) => (prev ? `${prev} ${chip}` : chip).slice(0, 300))}
                className="rounded-full border border-emerald-900/15 bg-[#FAFBF9] px-3 py-1 text-[11px] font-medium text-emerald-900 hover:bg-emerald-50 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {chip}
              </button>
            ))}
          </div>

          {/* Input Composer */}
          <form
            onSubmit={handleSend}
            className="border-t border-emerald-900/10 bg-white p-3 sm:p-4 space-y-2"
          >
            {errorMsg && (
              <p className="text-xs font-medium text-red-700">{errorMsg}</p>
            )}
            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={300}
                value={textInput}
                onChange={(e) => setTextInput(e.target.value)}
                placeholder="Tulis salam, doa, atau pesan kebaikan..."
                className="flex-1 min-h-[44px] rounded-xl border border-emerald-900/20 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
              />
              <button
                type="submit"
                disabled={sending || !textInput.trim()}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-[#044E3B] px-4 py-2.5 text-xs sm:text-sm font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer disabled:opacity-50 shrink-0"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Kirim</span>
              </button>
            </div>
            <div className="flex items-center justify-between text-[11px] text-emerald-900/55">
              <span>Gunakan bahasa yang sopan &amp; saling menghormati</span>
              <span className="tabular-nums">{textInput.length}/300</span>
            </div>
          </form>
        </>
      )}
    </div>
  );
};
