import { buildApiUrl, isApiConfiguredForCurrentPlatform } from './apiClient';
import {
  acquirePlaybackWakeLock,
  clearMediaSession,
  releasePlaybackWakeLock,
  setMediaSessionPlaybackState,
  updateMediaSession,
} from './backgroundAudioKeepAlive';
import { isNativeTtsPlatform, speakViaNativeTts, stopNativeTts } from './nativeTtsBridge';

export interface StoryAudioSegment {
  id: string;
  text: string;
}

export interface StoryNarrationCallbacks {
  onSegmentChange?: (segmentIndex: number) => void;
  onStateChange?: (state: 'idle' | 'playing' | 'paused') => void;
  onComplete?: () => void;
}

let activeAudio: HTMLAudioElement | null = null;
let activeRunId = 0;
let activePaused = false;
let activeRate = 1.0;
let activeResolvePause: (() => void) | null = null;
let useBrowserSpeechFallback = false;
let useNativeTtsDisabledForRun = false;

function splitIndonesianChunks(text: string, maxLen = 175): string[] {
  const cleaned = text.replace(/\s+/g, ' ').trim();
  if (!cleaned) return [];
  if (cleaned.length <= maxLen) return [cleaned];

  const sentences = cleaned.split(/(?<=[.!?।;:])\s+/);
  const chunks: string[] = [];
  let current = '';

  for (const raw of sentences) {
    const part = raw.trim();
    if (!part) continue;
    if (!current) {
      if (part.length <= maxLen) {
        current = part;
      } else {
        const words = part.split(' ');
        let buf = '';
        for (const word of words) {
          if ((buf + ' ' + word).trim().length <= maxLen) {
            buf = (buf + ' ' + word).trim();
          } else {
            if (buf) chunks.push(buf);
            buf = word.slice(0, maxLen);
          }
        }
        current = buf;
      }
      continue;
    }

    if ((current + ' ' + part).length <= maxLen) {
      current = `${current} ${part}`;
    } else {
      chunks.push(current);
      if (part.length <= maxLen) {
        current = part;
      } else {
        const words = part.split(' ');
        let buf = '';
        for (const word of words) {
          if ((buf + ' ' + word).trim().length <= maxLen) {
            buf = (buf + ' ' + word).trim();
          } else {
            if (buf) chunks.push(buf);
            buf = word.slice(0, maxLen);
          }
        }
        current = buf;
      }
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function waitWhilePaused(runId: number): Promise<boolean> {
  if (!activePaused) return Promise.resolve(runId === activeRunId);
  return new Promise((resolve) => {
    activeResolvePause = () => resolve(runId === activeRunId);
  });
}

export function stopStoryNarration(): void {
  activeRunId += 1;
  activePaused = false;
  if (activeResolvePause) {
    const fn = activeResolvePause;
    activeResolvePause = null;
    fn();
  }
  stopNativeTts();
  if (activeAudio) {
    activeAudio.onended = null;
    activeAudio.onerror = null;
    activeAudio.pause();
    activeAudio.src = '';
    activeAudio = null;
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
  clearMediaSession();
  releasePlaybackWakeLock();
}

export function setStoryNarrationRate(rate: number): void {
  activeRate = Math.max(0.75, Math.min(1.5, rate));
  if (activeAudio) {
    try {
      activeAudio.playbackRate = activeRate;
    } catch {
      // ignore
    }
  }
}

export function pauseStoryNarration(): void {
  activePaused = true;
  stopNativeTts();
  if (activeAudio) {
    try {
      activeAudio.pause();
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.pause();
    } catch {
      // ignore
    }
  }
  setMediaSessionPlaybackState('paused');
}

export function resumeStoryNarration(): void {
  if (!activePaused) return;
  activePaused = false;
  if (activeResolvePause) {
    const fn = activeResolvePause;
    activeResolvePause = null;
    fn();
  }
  if (activeAudio) {
    try {
      activeAudio.playbackRate = activeRate;
      void activeAudio.play().catch(() => undefined);
    } catch {
      // ignore
    }
  }
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.resume();
    } catch {
      // ignore
    }
  }
  setMediaSessionPlaybackState('playing');
}

function playChunkViaProxy(chunk: string, runId: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (runId !== activeRunId || typeof window === 'undefined') {
      resolve(false);
      return;
    }
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      resolve(false);
      return;
    }

    const url = buildApiUrl(`/api/tts?text=${encodeURIComponent(chunk)}`);
    const audio = new Audio(url);
    audio.preload = 'auto';
    audio.setAttribute('playsinline', 'true');
    audio.playbackRate = activeRate;
    activeAudio = audio;

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (activeAudio === audio) {
        audio.onended = null;
        audio.onerror = null;
        activeAudio = null;
      }
      resolve(ok);
    };

    const timer = window.setTimeout(
      () => finish(false),
      Math.max(12000, Math.round((chunk.length * 145) / Math.max(0.75, activeRate))),
    );
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    void audio.play().catch(() => finish(false));
  });
}

function playSegmentViaSpeech(text: string, runId: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (
      runId !== activeRunId ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      resolve(false);
      return;
    }

    const clean = text.trim();
    if (!clean) {
      resolve(true);
      return;
    }

    let settled = false;
    let started = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(startTimer);
      window.clearTimeout(maxTimer);
      resolve(ok);
    };

    const startTimer = window.setTimeout(() => {
      if (!started) {
        try {
          window.speechSynthesis.cancel();
        } catch {
          // ignore
        }
        finish(false);
      }
    }, 1800);

    const maxTimer = window.setTimeout(
      () => finish(started),
      Math.min(60000, Math.max(9000, Math.round((clean.length * 145) / Math.max(0.75, activeRate)))),
    );

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'id-ID';
      utter.rate = Math.max(0.75, Math.min(1.4, activeRate * 0.96));
      const voices = window.speechSynthesis.getVoices();
      const idVoice = voices.find((v) => v.lang.toLowerCase().startsWith('id'));
      if (idVoice) utter.voice = idVoice;
      utter.onstart = () => {
        started = true;
      };
      utter.onend = () => finish(true);
      utter.onerror = () => finish(false);
      window.speechSynthesis.speak(utter);
    } catch {
      finish(false);
    }
  });
}

/**
 * Plays a multi-paragraph Indonesian prophet story sequentially like an audiobook.
 * Prefers /api/tts MP3 chunks when online and falls back smoothly to Web Speech API offline.
 */
export async function playStoryNarration(
  segments: StoryAudioSegment[],
  startIndex = 0,
  rate = 1.0,
  callbacks?: StoryNarrationCallbacks,
): Promise<boolean> {
  stopStoryNarration();
  const runId = ++activeRunId;
  activeRate = Math.max(0.75, Math.min(1.5, rate));
  activePaused = false;
  useBrowserSpeechFallback = false;
  useNativeTtsDisabledForRun = false;

  callbacks?.onStateChange?.('playing');
  acquirePlaybackWakeLock();
  updateMediaSession({
    title: segments[Math.max(0, startIndex)]?.text.slice(0, 60) || 'Narasi Audio',
    artist: 'Luthfi Hijrah',
    album: 'Audio Kisah & Hadits',
    isPlaying: true,
    onPause: () => {
      pauseStoryNarration();
      callbacks?.onStateChange?.('paused');
    },
    onPlay: () => {
      resumeStoryNarration();
      callbacks?.onStateChange?.('playing');
    },
    onStop: () => {
      stopStoryNarration();
      callbacks?.onStateChange?.('idle');
    },
  });

  let completedAll = true;

  for (let i = Math.max(0, startIndex); i < segments.length; i += 1) {
    if (runId !== activeRunId) return false;
    if (!(await waitWhilePaused(runId))) return false;

    const seg = segments[i];
    callbacks?.onSegmentChange?.(i);

    let segmentPlayed = false;

    // 1. Inside Android APK, speak directly via native Android TextToSpeech (offline & crisp)
    if (isNativeTtsPlatform() && !useNativeTtsDisabledForRun) {
      const chunks = splitIndonesianChunks(seg.text, 195);
      let nativeOk = chunks.length > 0;
      for (let c = 0; c < chunks.length; c += 1) {
        if (runId !== activeRunId) return false;
        if (!(await waitWhilePaused(runId))) return false;

        const res = await speakViaNativeTts(chunks[c], {
          lang: 'id-ID',
          rate: Math.max(0.72, Math.min(1.45, activeRate * 0.96)),
          pitch: 1.0,
        });

        if (runId !== activeRunId) return false;
        if (!res.ok) {
          if (activePaused || res.reason === 'stopped') {
            if (!(await waitWhilePaused(runId))) return false;
            c -= 1; // retry the paused chunk right after resume
            continue;
          }
          nativeOk = false;
          useNativeTtsDisabledForRun = true;
          break;
        }
      }
      if (nativeOk) segmentPlayed = true;
    }

    const canUseProxy =
      !segmentPlayed &&
      !useBrowserSpeechFallback &&
      isApiConfiguredForCurrentPlatform() &&
      typeof navigator !== 'undefined' &&
      navigator.onLine !== false;

    if (canUseProxy) {
      const chunks = splitIndonesianChunks(seg.text, 175);
      let proxyOk = true;
      for (const chunk of chunks) {
        if (runId !== activeRunId) return false;
        if (!(await waitWhilePaused(runId))) return false;
        const ok = await playChunkViaProxy(chunk, runId);
        if (!ok) {
          if (runId !== activeRunId) return false;
          // If paused mid-playback, wait for resume before declaring failure
          if (activePaused) {
            if (!(await waitWhilePaused(runId))) return false;
          }
          proxyOk = false;
          useBrowserSpeechFallback = true;
          break;
        }
      }
      if (proxyOk) segmentPlayed = true;
    }

    if (!segmentPlayed && runId === activeRunId) {
      if (!(await waitWhilePaused(runId))) return false;
      const speechOk = await playSegmentViaSpeech(seg.text, runId);
      if (!speechOk) {
        completedAll = false;
        break;
      }
    }
  }

  if (runId !== activeRunId) return false;
  callbacks?.onStateChange?.('idle');
  clearMediaSession();
  releasePlaybackWakeLock();
  if (completedAll) {
    callbacks?.onComplete?.();
  }
  return completedAll;
}
