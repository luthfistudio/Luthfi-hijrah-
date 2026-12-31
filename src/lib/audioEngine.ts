import { buildApiUrl, isApiConfiguredForCurrentPlatform } from './apiClient';
import {
  acquirePlaybackWakeLock,
  clearMediaSession,
  releasePlaybackWakeLock,
  updateMediaSession,
} from './backgroundAudioKeepAlive';
import { isNativeTtsPlatform, speakViaNativeTts, stopNativeTts } from './nativeTtsBridge';

let sharedAdzanAudio: HTMLAudioElement | null = null;
let sharedAudioCtx: AudioContext | null = null;
let activeBedukTimer: ReturnType<typeof globalThis.setTimeout>[] = [];
let activeIntroAudio: HTMLAudioElement | null = null;
let activeLessonAudio: HTMLAudioElement | null = null;
let activeLessonRunId = 0;

export type LessonAudioMode = 'arab' | 'meaning' | 'both' | null;
export interface LessonAudioState {
  key: string | null;
  mode: LessonAudioMode;
  stage: 'idle' | 'arab' | 'meaning';
}

let currentLessonState: LessonAudioState = { key: null, mode: null, stage: 'idle' };
const lessonListeners = new Set<(state: LessonAudioState) => void>();

function emitLessonState(next: LessonAudioState): void {
  currentLessonState = next;
  lessonListeners.forEach((cb) => {
    try {
      cb(next);
    } catch {
      // ignore listener errors
    }
  });
}

export function getLessonAudioState(): LessonAudioState {
  return currentLessonState;
}

export function subscribeLessonAudioState(listener: (state: LessonAudioState) => void): () => void {
  lessonListeners.add(listener);
  listener(currentLessonState);
  return () => {
    lessonListeners.delete(listener);
  };
}
let sequenceCancelled = false;
let isAdzanAudioPlaying = false;
let isMediaElementUnlocked = false;
let unlockListenerInstalled = false;

export const ADZAN_INTRO_TEXT =
  'Kita akan mendengarkan kumandang adzan dari aplikasi LUTHFI HIJRAH';

let customAdzanIntroText = ADZAN_INTRO_TEXT;

export function setCustomAdzanIntroText(text?: string): void {
  const clean = (text || '').replace(/\s+/g, ' ').trim();
  customAdzanIntroText = clean ? clean.slice(0, 180) : ADZAN_INTRO_TEXT;
}

export function getAdzanIntroText(): string {
  return customAdzanIntroText || ADZAN_INTRO_TEXT;
}

export type AdzanPhase = 'idle' | 'beduk' | 'voice' | 'adzan';

// Valid 46-byte silent PCM WAV so mobile browsers bless the singleton HTMLAudioElement
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';
const FALLBACK_ADZAN_URL = '/assets/aistudio/mecca_56_22_43ade766.mp3';

export function isAudioContextActive(): boolean {
  return Boolean(sharedAudioCtx && sharedAudioCtx.state === 'running');
}

function getOrCreateAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAudioCtx || sharedAudioCtx.state === 'closed') {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    sharedAudioCtx = Ctx ? new Ctx() : null;
  }
  return sharedAudioCtx;
}

function getOrCreateAdzanAudio(): HTMLAudioElement | null {
  if (typeof window === 'undefined') return null;
  if (!sharedAdzanAudio) {
    const audio = new Audio();
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    sharedAdzanAudio = audio;
  }
  return sharedAdzanAudio;
}

/**
 * Call synchronously inside user gestures (click/touch/pointerdown) so Android Chrome
 * and iOS Safari allow WebAudio (beduk) AND HTMLAudioElement (Adzan MP3) playback
 * even after async delays.
 */
export function unlockMobileAudio(preloadUrl?: string): void {
  if (typeof window === 'undefined') return;

  try {
    const ctx = getOrCreateAudioContext();
    if (ctx) {
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => undefined);
      }
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    }
  } catch {
    // ignore WebAudio unlock error
  }

  try {
    const audio = getOrCreateAdzanAudio();
    if (!audio) return;

    if (!isMediaElementUnlocked && !isAdzanAudioPlaying) {
      audio.volume = 0;
      audio.src = SILENT_WAV_DATA_URI;
      const primePromise = audio.play();
      if (primePromise && typeof primePromise.then === 'function') {
        void primePromise
          .then(() => {
            if (!isAdzanAudioPlaying) {
              audio.pause();
              audio.currentTime = 0;
              audio.volume = 1;
              isMediaElementUnlocked = true;
              if (preloadUrl) {
                audio.src = preloadUrl;
                audio.load();
              }
            }
          })
          .catch(() => {
            audio.volume = 1;
          });
      } else {
        audio.volume = 1;
      }
    } else if (preloadUrl && !isAdzanAudioPlaying && audio.getAttribute('data-track-url') !== preloadUrl) {
      audio.setAttribute('data-track-url', preloadUrl);
      audio.src = preloadUrl;
      audio.load();
    }
  } catch {
    // ignore HTMLAudioElement unlock error
  }
}

export function initMobileAudioUnlockListener(): () => void {
  if (typeof window === 'undefined' || unlockListenerInstalled) {
    return () => undefined;
  }
  unlockListenerInstalled = true;

  const handleFirstGesture = () => {
    unlockMobileAudio();
    if (isMediaElementUnlocked) {
      window.removeEventListener('pointerdown', handleFirstGesture);
      window.removeEventListener('touchstart', handleFirstGesture);
      window.removeEventListener('click', handleFirstGesture);
    }
  };

  window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
  window.addEventListener('touchstart', handleFirstGesture, { passive: true });
  window.addEventListener('click', handleFirstGesture, { passive: true });

  return () => {
    unlockListenerInstalled = false;
    window.removeEventListener('pointerdown', handleFirstGesture);
    window.removeEventListener('touchstart', handleFirstGesture);
    window.removeEventListener('click', handleFirstGesture);
  };
}

function triggerBedukStrike(ctx: AudioContext, startTime: number, accent = 1): void {
  const osc = ctx.createOscillator();
  const sub = ctx.createOscillator();
  const gain = ctx.createGain();
  const subGain = ctx.createGain();

  osc.type = 'sine';
  osc.frequency.setValueAtTime(118 * accent, startTime);
  osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.48);

  sub.type = 'triangle';
  sub.frequency.setValueAtTime(75, startTime);
  sub.frequency.exponentialRampToValueAtTime(34, startTime + 0.55);

  gain.gain.setValueAtTime(0.001, startTime);
  gain.gain.linearRampToValueAtTime(0.85 * accent, startTime + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.72);

  subGain.gain.setValueAtTime(0.001, startTime);
  subGain.gain.linearRampToValueAtTime(0.45 * accent, startTime + 0.02);
  subGain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.65);

  osc.connect(gain);
  sub.connect(subGain);
  gain.connect(ctx.destination);
  subGain.connect(ctx.destination);

  osc.start(startTime);
  sub.start(startTime);
  osc.stop(startTime + 0.75);
  sub.stop(startTime + 0.7);
}

export function playBedukPattern(): Promise<void> {
  return new Promise((resolve) => {
    const ctx = getOrCreateAudioContext();
    if (!ctx) {
      const t = globalThis.setTimeout(resolve, 600);
      activeBedukTimer.push(t);
      return;
    }

    const scheduleStrikes = () => {
      if (sequenceCancelled) {
        resolve();
        return;
      }
      const now = ctx.currentTime + 0.05;
      // Traditional Indonesian Mosque Beduk cadence: DUM ... DUM ... DUM-DUM-DUM!
      const strikes = [
        { offset: 0.0, accent: 1.0 },
        { offset: 0.85, accent: 1.05 },
        { offset: 1.7, accent: 0.95 },
        { offset: 2.1, accent: 1.0 },
        { offset: 2.5, accent: 1.15 },
      ];
      try {
        for (const s of strikes) {
          triggerBedukStrike(ctx, now + s.offset, s.accent);
        }
      } catch {
        // ignore synth failure
      }
      const doneTimer = globalThis.setTimeout(() => {
        resolve();
      }, 3600);
      activeBedukTimer.push(doneTimer);
    };

    if (ctx.state === 'suspended') {
      let started = false;
      const runOnce = () => {
        if (started) return;
        started = true;
        scheduleStrikes();
      };
      const safetyTimer = globalThis.setTimeout(runOnce, 250);
      activeBedukTimer.push(safetyTimer);
      void ctx
        .resume()
        .then(() => {
          globalThis.clearTimeout(safetyTimer);
          runOnce();
        })
        .catch(() => {
          globalThis.clearTimeout(safetyTimer);
          runOnce();
        });
      return;
    }

    scheduleStrikes();
  });
}

const POST_BEDUK_PAUSE_MS = 1300;
const POST_INTRO_PAUSE_MS = 1600;

function delayWithCancel(ms: number): Promise<void> {
  return new Promise((resolve) => {
    if (sequenceCancelled) {
      resolve();
      return;
    }
    const timer = globalThis.setTimeout(() => {
      resolve();
    }, ms);
    activeBedukTimer.push(timer);
  });
}

function playWebIntroMp3(text: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (
      sequenceCancelled ||
      typeof window === 'undefined' ||
      !isApiConfiguredForCurrentPlatform() ||
      (typeof navigator !== 'undefined' && navigator.onLine === false)
    ) {
      resolve(false);
      return;
    }

    const audio = new Audio(buildApiUrl(`/api/tts?lang=id&text=${encodeURIComponent(text)}`));
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    activeIntroAudio = audio;

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      globalThis.clearTimeout(timer);
      if (activeIntroAudio === audio) {
        audio.onended = null;
        audio.onerror = null;
        activeIntroAudio = null;
      }
      resolve(ok);
    };

    // Generous timeout so the full spoken intro never cuts off on slower mobile networks
    const timer = globalThis.setTimeout(() => finish(false), 14000);
    activeBedukTimer.push(timer);
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    void audio.play().catch(() => finish(false));
  });
}

export async function speakAdzanAnnouncement(): Promise<void> {
  if (typeof window === 'undefined' || sequenceCancelled) return;
  const spokenText = getAdzanIntroText();

  // On Android APK, speak calmly & offline via native Android TextToSpeech
  if (isNativeTtsPlatform()) {
    const res = await speakViaNativeTts(spokenText, {
      lang: 'id-ID',
      rate: 0.88,
      pitch: 1.0,
    });
    if (res.ok || sequenceCancelled) return;
  }

  // On web (or native fallback), try server MP3 TTS first for crisp Indonesian voice
  const playedMp3 = await playWebIntroMp3(spokenText);
  if (playedMp3 || sequenceCancelled) return;

  await new Promise<void>((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      const t = globalThis.setTimeout(resolve, 1200);
      activeBedukTimer.push(t);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(spokenText);
      const voices = window.speechSynthesis.getVoices();
      const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
      if (idVoice) {
        utterance.voice = idVoice;
      }
      utterance.lang = 'id-ID';
      utterance.rate = 0.88;
      utterance.pitch = 1.0;

      let settled = false;
      let started = false;
      const finish = () => {
        if (!settled) {
          settled = true;
          globalThis.clearTimeout(startTimer);
          globalThis.clearTimeout(maxTimer);
          resolve();
        }
      };

      // Two-stage timeout: wait calmly for speech to start, then give full window to finish
      const startTimer = globalThis.setTimeout(() => {
        if (!started) finish();
      }, 4500);
      const maxTimer = globalThis.setTimeout(finish, 15000);
      activeBedukTimer.push(startTimer, maxTimer);

      utterance.onstart = () => {
        started = true;
        globalThis.clearTimeout(startTimer);
      };
      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);
    } catch {
      resolve();
    }
  });
}

export async function previewAdzanIntroAnnouncement(text: string): Promise<void> {
  const prev = customAdzanIntroText;
  stopAdzanSequence();
  sequenceCancelled = false;
  unlockMobileAudio();
  setCustomAdzanIntroText(text);
  try {
    await speakAdzanAnnouncement();
  } finally {
    customAdzanIntroText = prev;
  }
}

export function stopAdzanSequence(): void {
  sequenceCancelled = true;
  isAdzanAudioPlaying = false;
  for (const id of activeBedukTimer) {
    globalThis.clearTimeout(id);
  }
  activeBedukTimer = [];
  stopNativeTts();
  if (activeIntroAudio) {
    activeIntroAudio.onended = null;
    activeIntroAudio.onerror = null;
    activeIntroAudio.pause();
    activeIntroAudio.src = '';
    activeIntroAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  if (sharedAdzanAudio) {
    sharedAdzanAudio.onended = null;
    sharedAdzanAudio.onerror = null;
    sharedAdzanAudio.pause();
    sharedAdzanAudio.currentTime = 0;
  }
  clearMediaSession();
  releasePlaybackWakeLock();
}

async function startSharedAdzanPlayback(
  trackUrl: string,
  options?: {
    onPhaseChange?: (phase: AdzanPhase) => void;
    onEnded?: () => void;
    onError?: (msg: string) => void;
    onAutoplayBlocked?: () => void;
  },
  isFallbackAttempt = false,
): Promise<void> {
  const audio = getOrCreateAdzanAudio();
  if (!audio) {
    options?.onPhaseChange?.('idle');
    options?.onAutoplayBlocked?.();
    options?.onError?.('Perangkat tidak mendukung pemutaran audio.');
    return;
  }

  options?.onPhaseChange?.('adzan');
  isAdzanAudioPlaying = true;
  acquirePlaybackWakeLock();
  updateMediaSession({
    title: 'Kumandang Adzan',
    artist: 'Luthfi Hijrah',
    album: 'Pengingat Sholat',
    isPlaying: true,
    onStop: () => {
      stopAdzanSequence();
      options?.onPhaseChange?.('idle');
    },
  });
  audio.volume = 1;
  audio.setAttribute('data-track-url', trackUrl);
  audio.src = trackUrl;
  audio.currentTime = 0;
  audio.load();

  audio.onended = () => {
    isAdzanAudioPlaying = false;
    clearMediaSession();
    releasePlaybackWakeLock();
    options?.onPhaseChange?.('idle');
    options?.onEnded?.();
  };
  audio.onerror = () => {
    if (!isFallbackAttempt && trackUrl !== FALLBACK_ADZAN_URL) {
      void startSharedAdzanPlayback(FALLBACK_ADZAN_URL, options, true);
      return;
    }
    isAdzanAudioPlaying = false;
    clearMediaSession();
    releasePlaybackWakeLock();
    options?.onPhaseChange?.('idle');
    options?.onAutoplayBlocked?.();
    options?.onError?.('Gagal memuat berkas suara adzan. Pastikan file audio tersedia.');
  };

  try {
    await audio.play();
    isMediaElementUnlocked = true;
  } catch (err) {
    if (!isFallbackAttempt && trackUrl !== FALLBACK_ADZAN_URL && !(err instanceof DOMException && err.name === 'NotAllowedError')) {
      await startSharedAdzanPlayback(FALLBACK_ADZAN_URL, options, true);
      return;
    }
    isAdzanAudioPlaying = false;
    options?.onPhaseChange?.('idle');
    options?.onAutoplayBlocked?.();
    const name = err instanceof DOMException ? err.name : '';
    if (name === 'NotAllowedError' || name === 'AbortError') {
      options?.onError?.(
        'Sistem HP menahan pemutaran otomatis Adzan. Ketuk tombol "Putar Suara Adzan Sekarang".',
      );
    } else {
      options?.onError?.('Ketuk sekali tombol Putar untuk mengizinkan suara adzan di HP.');
    }
  }
}

export async function playAdzanNowOnly(
  trackUrl: string,
  options?: {
    onPhaseChange?: (phase: AdzanPhase) => void;
    onEnded?: () => void;
    onError?: (msg: string) => void;
    onAutoplayBlocked?: () => void;
  },
): Promise<void> {
  stopAdzanSequence();
  sequenceCancelled = false;
  unlockMobileAudio(trackUrl);
  await startSharedAdzanPlayback(trackUrl, options);
}

export async function triggerFullAdzanSequence(
  trackUrl: string,
  options?: {
    withBeduk?: boolean;
    onPhaseChange?: (phase: AdzanPhase) => void;
    onEnded?: () => void;
    onError?: (msg: string) => void;
    onAutoplayBlocked?: () => void;
  },
): Promise<void> {
  stopAdzanSequence();
  sequenceCancelled = false;
  const withBeduk = options?.withBeduk ?? true;

  // Bless singleton AudioContext + HTMLAudioElement synchronously BEFORE any await
  unlockMobileAudio(trackUrl);

  try {
    if (withBeduk) {
      options?.onPhaseChange?.('beduk');
      await playBedukPattern();
      if (sequenceCancelled) return;

      // Calm pause so beduk resonates completely before voice intro begins
      await delayWithCancel(POST_BEDUK_PAUSE_MS);
      if (sequenceCancelled) return;
    }

    options?.onPhaseChange?.('voice');
    await speakAdzanAnnouncement();
    if (sequenceCancelled) return;

    // Calm pause after intro sentence before the adzan begins
    await delayWithCancel(POST_INTRO_PAUSE_MS);
    if (sequenceCancelled) return;

    await startSharedAdzanPlayback(trackUrl, options);
  } catch {
    isAdzanAudioPlaying = false;
    options?.onPhaseChange?.('idle');
    options?.onAutoplayBlocked?.();
    options?.onError?.('Ketuk tombol putar untuk memutar suara adzan di perangkat Anda.');
  }
}

let activeNoticeTimer: ReturnType<typeof globalThis.setTimeout> | null = null;

export function stopNoticeAnnouncement(): void {
  if (activeNoticeTimer !== null) {
    globalThis.clearTimeout(activeNoticeTimer);
    activeNoticeTimer = null;
  }
  stopActiveLessonAudio();
}

/**
 * Plays a gentle reminder chime, waits calmly, then reads non-adzan notification text aloud.
 * Safely skips if adzan sequence is currently playing so adzan audio is never interrupted.
 */
export function speakNoticeAnnouncement(text: string): void {
  if (typeof window === 'undefined' || isAdzanAudioPlaying) return;
  const clean = text.replace(/[“”"…]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!clean) return;

  stopNoticeAnnouncement();
  playSoftReminderChime();
  activeNoticeTimer = globalThis.setTimeout(() => {
    activeNoticeTimer = null;
    if (isAdzanAudioPlaying) return;
    speakArabicLesson('', clean);
  }, 950);
}

export function playSoftReminderChime(): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }

  const notes = [523.25, 659.25, 783.99];
  const now = ctx.currentTime + 0.02;
  notes.forEach((freq, idx) => {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now + idx * 0.14);
    gain.gain.setValueAtTime(0.001, now + idx * 0.14);
    gain.gain.linearRampToValueAtTime(0.18, now + idx * 0.14 + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.14 + 0.55);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + idx * 0.14);
    osc.stop(now + idx * 0.14 + 0.6);
  });
}

function stopActiveLessonAudio(): void {
  activeLessonRunId += 1;
  if (activeLessonAudio) {
    activeLessonAudio.onended = null;
    activeLessonAudio.onerror = null;
    activeLessonAudio.pause();
    activeLessonAudio.src = '';
    activeLessonAudio = null;
  }
  stopNativeTts();
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  emitLessonState({ key: null, mode: null, stage: 'idle' });
  clearMediaSession();
  releasePlaybackWakeLock();
}

export function stopAllLessonAudio(): void {
  stopActiveLessonAudio();
}

function playLessonChunkViaProxy(text: string, lang: 'ar' | 'id', runId: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (
      runId !== activeLessonRunId ||
      typeof window === 'undefined' ||
      !isApiConfiguredForCurrentPlatform() ||
      (typeof navigator !== 'undefined' && navigator.onLine === false)
    ) {
      resolve(false);
      return;
    }

    const url = buildApiUrl(`/api/tts?lang=${lang}&text=${encodeURIComponent(text)}`);
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    activeLessonAudio = audio;

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      globalThis.clearTimeout(timer);
      if (activeLessonAudio === audio) {
        audio.onended = null;
        audio.onerror = null;
        activeLessonAudio = null;
      }
      resolve(ok);
    };

    const timer = globalThis.setTimeout(() => finish(false), Math.max(9000, text.length * 140));
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    void audio.play().catch(() => finish(false));
  });
}

function splitShortLessonChunks(text: string, maxLen = 175): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const parts = cleaned.split(/(?<=[.!?।;:,،؟])\s+/);
  const chunks: string[] = [];
  let buf = '';
  for (const part of parts) {
    const p = part.trim();
    if (!p) continue;
    if ((buf + ' ' + p).trim().length <= maxLen) {
      buf = (buf + ' ' + p).trim();
    } else {
      if (buf) chunks.push(buf);
      if (p.length <= maxLen) {
        buf = p;
      } else {
        const words = p.split(' ');
        let wBuf = '';
        for (const w of words) {
          if ((wBuf + ' ' + w).trim().length <= maxLen) {
            wBuf = (wBuf + ' ' + w).trim();
          } else {
            if (wBuf) chunks.push(wBuf);
            wBuf = w.slice(0, maxLen);
          }
        }
        buf = wBuf;
      }
    }
  }
  if (buf) chunks.push(buf);
  return chunks;
}

function playLessonViaBrowserSpeechAsync(
  text: string,
  lang: 'ar' | 'id',
  fallbackText: string,
  runId: number,
): Promise<boolean> {
  return new Promise((resolve) => {
    if (
      runId !== activeLessonRunId ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      resolve(false);
      return;
    }

    let settled = false;
    let started = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      globalThis.clearTimeout(startTimer);
      globalThis.clearTimeout(maxTimer);
      resolve(ok);
    };

    const startTimer = globalThis.setTimeout(() => {
      if (!started) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
        finish(false);
      }
    }, 1800);

    const maxTimer = globalThis.setTimeout(
      () => finish(started),
      Math.min(45000, Math.max(8000, text.length * 155)),
    );

    try {
      window.speechSynthesis.cancel();
      const voices = window.speechSynthesis.getVoices();
      const arVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
      const speakText =
        lang === 'ar' ? (arVoice ? text : fallbackText || text) : text;
      const utterance = new SpeechSynthesisUtterance(speakText);
      if (lang === 'ar' && arVoice) {
        utterance.voice = arVoice;
        utterance.lang = arVoice.lang;
      } else {
        const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
        if (idVoice) utterance.voice = idVoice;
        utterance.lang = lang === 'ar' && !fallbackText ? 'ar-SA' : 'id-ID';
      }
      utterance.rate = lang === 'ar' ? 0.82 : 0.94;
      utterance.pitch = 1.0;
      utterance.onstart = () => {
        started = true;
      };
      utterance.onend = () => finish(true);
      utterance.onerror = () => finish(false);
      window.speechSynthesis.speak(utterance);
    } catch {
      finish(false);
    }
  });
}

async function speakLessonSegmentAsync(
  text: string,
  lang: 'ar' | 'id',
  runId: number,
  fallbackText = '',
): Promise<boolean> {
  const cleanText = (text || '').replace(/\s+/g, ' ').trim();
  const cleanFallback = (fallbackText || '').replace(/\s+/g, ' ').trim();
  if (!cleanText && !cleanFallback) return false;

  const targetText = cleanText || cleanFallback;
  const targetLang: 'ar' | 'id' = cleanText ? lang : 'id';

  // 1. Native Android TTS (offline & background-safe with WakeLock)
  if (isNativeTtsPlatform()) {
    const chunks = splitShortLessonChunks(targetText, 190);
    const fallbackChunks = cleanFallback ? splitShortLessonChunks(cleanFallback, 190) : [];
    let nativeOk = chunks.length > 0;
    for (let i = 0; i < chunks.length; i += 1) {
      if (runId !== activeLessonRunId) return false;
      const res = await speakViaNativeTts(chunks[i], {
        lang: targetLang === 'ar' ? 'ar-SA' : 'id-ID',
        rate: targetLang === 'ar' ? 0.84 : 0.94,
        pitch: 1.0,
        fallbackText: targetLang === 'ar' ? (fallbackChunks[i] || cleanFallback || undefined) : undefined,
      });
      if (!res.ok) {
        if (res.reason === 'replaced' || res.reason === 'stopped') return false;
        nativeOk = false;
        break;
      }
    }
    if (nativeOk) return true;
  }

  // 2. Server MP3 proxy (/api/tts?lang=ar|id) when online (also cached by SW for offline replay)
  if (
    isApiConfiguredForCurrentPlatform() &&
    (typeof navigator === 'undefined' || navigator.onLine !== false)
  ) {
    const chunks = splitShortLessonChunks(targetText, 175);
    let proxyOk = chunks.length > 0;
    for (const chunk of chunks) {
      if (runId !== activeLessonRunId) return false;
      const ok = await playLessonChunkViaProxy(chunk, targetLang, runId);
      if (!ok) {
        proxyOk = false;
        break;
      }
    }
    if (proxyOk) return true;
  }

  // 3. Browser Web Speech API fallback (works offline on supported browsers)
  if (runId !== activeLessonRunId) return false;
  return playLessonViaBrowserSpeechAsync(targetText, targetLang, cleanFallback, runId);
}

function waitLessonPause(ms: number, runId: number): Promise<boolean> {
  return new Promise((resolve) => {
    const timer = globalThis.setTimeout(() => {
      resolve(runId === activeLessonRunId);
    }, ms);
    if (runId !== activeLessonRunId) {
      globalThis.clearTimeout(timer);
      resolve(false);
    }
  });
}

export function speakArabicLesson(
  arabicText: string,
  phoneticFallback?: string,
  key?: string,
  title = 'Bacaan Arab',
): void {
  if (typeof window === 'undefined') return;
  unlockMobileAudio();
  stopActiveLessonAudio();
  const runId = ++activeLessonRunId;

  const cleanArabic = (arabicText || '').replace(/\s+/g, ' ').trim();
  const cleanFallback = (phoneticFallback || '').replace(/\s+/g, ' ').trim();
  if (!cleanArabic && !cleanFallback) return;

  const primaryText = cleanArabic || cleanFallback;
  const primaryLang: 'ar' | 'id' = cleanArabic ? 'ar' : 'id';
  const mode: LessonAudioMode = primaryLang === 'ar' ? 'arab' : 'meaning';

  emitLessonState({ key: key || null, mode, stage: primaryLang === 'ar' ? 'arab' : 'meaning' });
  acquirePlaybackWakeLock();
  updateMediaSession({
    title,
    artist: 'Luthfi Hijrah',
    album: primaryLang === 'ar' ? 'Audio Bacaan Arab' : 'Audio Terjemahan',
    isPlaying: true,
    onStop: () => stopActiveLessonAudio(),
  });

  void (async () => {
    try {
      const ok = await speakLessonSegmentAsync(
        primaryText,
        primaryLang,
        runId,
        primaryLang === 'ar' ? cleanFallback : '',
      );
      if (!ok && runId === activeLessonRunId) {
        playSoftReminderChime();
      }
    } finally {
      if (runId === activeLessonRunId) {
        emitLessonState({ key: null, mode: null, stage: 'idle' });
        clearMediaSession();
        releasePlaybackWakeLock();
      }
    }
  })();
}

export function speakMeaningOnlyLesson(
  meaningText: string,
  key?: string,
  title = 'Terjemahan Bahasa Indonesia',
): void {
  speakArabicLesson('', meaningText, key, title);
}

export function speakArabicAndMeaning(
  arabicText: string,
  meaningText: string,
  phoneticFallback?: string,
  key?: string,
  title = 'Bacaan Arab & Terjemahan',
): void {
  if (typeof window === 'undefined') return;
  unlockMobileAudio();
  stopActiveLessonAudio();
  const runId = ++activeLessonRunId;

  const cleanArabic = (arabicText || '').replace(/\s+/g, ' ').trim();
  const cleanMeaning = (meaningText || '').replace(/\s+/g, ' ').trim();
  const cleanFallback = (phoneticFallback || '').replace(/\s+/g, ' ').trim();
  if (!cleanArabic && !cleanMeaning && !cleanFallback) return;

  emitLessonState({
    key: key || null,
    mode: 'both',
    stage: cleanArabic || cleanFallback ? 'arab' : 'meaning',
  });
  acquirePlaybackWakeLock();
  updateMediaSession({
    title,
    artist: 'Luthfi Hijrah',
    album: 'Audio Arab & Artinya',
    isPlaying: true,
    onStop: () => stopActiveLessonAudio(),
  });

  void (async () => {
    try {
      let playedAnything = false;

      if (cleanArabic || cleanFallback) {
        const arabOk = await speakLessonSegmentAsync(
          cleanArabic || cleanFallback,
          cleanArabic ? 'ar' : 'id',
          runId,
          cleanArabic ? cleanFallback : '',
        );
        if (arabOk) playedAnything = true;
      }

      if (runId !== activeLessonRunId) return;

      if (cleanMeaning) {
        const shouldContinue = await waitLessonPause(cleanArabic || cleanFallback ? 650 : 0, runId);
        if (!shouldContinue) return;
        emitLessonState({ key: key || null, mode: 'both', stage: 'meaning' });
        updateMediaSession({
          title: `${title} — Artinya`,
          artist: 'Luthfi Hijrah',
          album: 'Audio Arab & Artinya',
          isPlaying: true,
          onStop: () => stopActiveLessonAudio(),
        });
        const meaningOk = await speakLessonSegmentAsync(cleanMeaning, 'id', runId, '');
        if (meaningOk) playedAnything = true;
      }

      if (!playedAnything && runId === activeLessonRunId) {
        playSoftReminderChime();
      }
    } finally {
      if (runId === activeLessonRunId) {
        emitLessonState({ key: null, mode: null, stage: 'idle' });
        clearMediaSession();
        releasePlaybackWakeLock();
      }
    }
  })();
}

export function playTasbihTick(completedTarget = false): void {
  const ctx = getOrCreateAudioContext();
  if (!ctx) return;
  if (ctx.state === 'suspended') {
    void ctx.resume().catch(() => undefined);
  }

  const now = ctx.currentTime + 0.005;
  if (completedTarget) {
    const chord = [523.25, 659.25, 783.99, 1046.5];
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.16, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 0.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.5);
    });
    return;
  }

  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(640, now);
  osc.frequency.exponentialRampToValueAtTime(220, now + 0.045);
  gain.gain.setValueAtTime(0.001, now);
  gain.gain.linearRampToValueAtTime(0.14, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.065);
}
