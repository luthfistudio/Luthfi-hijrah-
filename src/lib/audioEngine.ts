let sharedAdzanAudio: HTMLAudioElement | null = null;
let sharedAudioCtx: AudioContext | null = null;
let activeBedukTimer: ReturnType<typeof globalThis.setTimeout>[] = [];
let sequenceCancelled = false;
let isAdzanAudioPlaying = false;
let isMediaElementUnlocked = false;
let unlockListenerInstalled = false;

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
      }, 3200);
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

export function speakAdzanAnnouncement(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      const t = globalThis.setTimeout(resolve, 1200);
      activeBedukTimer.push(t);
      return;
    }

    try {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(
        'Kita akan mendengarkan suara adzan dari Luthfi Hijrah',
      );
      const voices = window.speechSynthesis.getVoices();
      const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
      if (idVoice) {
        utterance.voice = idVoice;
      }
      utterance.lang = 'id-ID';
      utterance.rate = 0.96;
      utterance.pitch = 1.0;

      let settled = false;
      const finish = () => {
        if (!settled) {
          settled = true;
          resolve();
        }
      };

      utterance.onend = finish;
      utterance.onerror = finish;
      window.speechSynthesis.speak(utterance);

      // Keep delay well under mobile gesture window & never hang if Android TTS stalls
      const fallbackTimer = globalThis.setTimeout(finish, voices.length === 0 ? 1800 : 3800);
      activeBedukTimer.push(fallbackTimer);
    } catch {
      resolve();
    }
  });
}

export function stopAdzanSequence(): void {
  sequenceCancelled = true;
  isAdzanAudioPlaying = false;
  for (const id of activeBedukTimer) {
    globalThis.clearTimeout(id);
  }
  activeBedukTimer = [];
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
  audio.volume = 1;
  audio.setAttribute('data-track-url', trackUrl);
  audio.src = trackUrl;
  audio.currentTime = 0;
  audio.load();

  audio.onended = () => {
    isAdzanAudioPlaying = false;
    options?.onPhaseChange?.('idle');
    options?.onEnded?.();
  };
  audio.onerror = () => {
    if (!isFallbackAttempt && trackUrl !== FALLBACK_ADZAN_URL) {
      void startSharedAdzanPlayback(FALLBACK_ADZAN_URL, options, true);
      return;
    }
    isAdzanAudioPlaying = false;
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

      options?.onPhaseChange?.('voice');
      await speakAdzanAnnouncement();
      if (sequenceCancelled) return;
    }

    await startSharedAdzanPlayback(trackUrl, options);
  } catch {
    isAdzanAudioPlaying = false;
    options?.onPhaseChange?.('idle');
    options?.onAutoplayBlocked?.();
    options?.onError?.('Ketuk tombol putar untuk memutar suara adzan di perangkat Anda.');
  }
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

export function speakArabicLesson(arabicText: string, phoneticFallback?: string): void {
  if (typeof window === 'undefined') return;
  unlockMobileAudio();
  if ('speechSynthesis' in window) {
    window.speechSynthesis.cancel();
    const voices = window.speechSynthesis.getVoices();
    const arVoice = voices.find((v) => v.lang.toLowerCase().startsWith('ar'));
    const utterance = new SpeechSynthesisUtterance(
      arVoice ? arabicText : phoneticFallback || arabicText,
    );
    if (arVoice) {
      utterance.voice = arVoice;
      utterance.lang = arVoice.lang;
    } else {
      utterance.lang = phoneticFallback ? 'id-ID' : 'ar-SA';
    }
    utterance.rate = 0.82;
    utterance.pitch = 1.0;
    window.speechSynthesis.speak(utterance);
  }
  playSoftReminderChime();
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
