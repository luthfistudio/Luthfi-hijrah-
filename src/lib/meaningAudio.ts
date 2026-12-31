import { buildApiUrl, isApiConfiguredForCurrentPlatform } from './apiClient';
import {
  acquirePlaybackWakeLock,
  clearMediaSession,
  releasePlaybackWakeLock,
  updateMediaSession,
} from './backgroundAudioKeepAlive';
import { isNativeTtsPlatform, speakViaNativeTts, stopNativeTts } from './nativeTtsBridge';

let activeTtsAudio: HTMLAudioElement | null = null;
let activeTtsRunId = 0;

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

export function stopIndonesianMeaningAudio(): void {
  activeTtsRunId += 1;
  stopNativeTts();
  if (activeTtsAudio) {
    activeTtsAudio.onended = null;
    activeTtsAudio.onerror = null;
    activeTtsAudio.pause();
    activeTtsAudio.src = '';
    activeTtsAudio = null;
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

function playSingleChunkViaProxy(chunk: string, runId: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (runId !== activeTtsRunId || typeof window === 'undefined') {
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
    activeTtsAudio = audio;

    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (activeTtsAudio === audio) {
        audio.onended = null;
        audio.onerror = null;
        activeTtsAudio = null;
      }
      resolve(ok);
    };

    const timer = window.setTimeout(() => finish(false), Math.max(9000, chunk.length * 130));
    audio.onended = () => finish(true);
    audio.onerror = () => finish(false);
    void audio.play().catch(() => finish(false));
  });
}

function playWithBrowserSpeech(text: string, runId: number): Promise<boolean> {
  return new Promise((resolve) => {
    if (
      runId !== activeTtsRunId ||
      typeof window === 'undefined' ||
      !('speechSynthesis' in window)
    ) {
      resolve(false);
      return;
    }

    const clean = text.trim();
    if (!clean) {
      resolve(false);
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
    }, 1500);

    const maxTimer = window.setTimeout(
      () => finish(started),
      Math.min(35000, Math.max(7000, clean.length * 145)),
    );

    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      utter.lang = 'id-ID';
      utter.rate = 0.96;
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
 * Reads Indonesian translation aloud reliably on both web and Android APK WebView.
 * Uses native Android TextToSpeech directly inside the APK (instant & offline),
 * and server-side /api/tts MP3 chunks on web with Web Speech fallback.
 */
export async function speakIndonesianMeaningAudio(
  text: string,
  title = 'Terjemahan Bahasa Indonesia',
): Promise<boolean> {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) return false;

  stopIndonesianMeaningAudio();
  const runId = ++activeTtsRunId;
  const chunks = splitIndonesianChunks(clean, 175);

  acquirePlaybackWakeLock();
  updateMediaSession({
    title,
    artist: 'Luthfi Hijrah',
    album: 'Audio Terjemahan',
    isPlaying: true,
    onStop: () => stopIndonesianMeaningAudio(),
  });

  const finishCleanup = () => {
    if (runId === activeTtsRunId) {
      clearMediaSession();
      releasePlaybackWakeLock();
    }
  };

  try {
    if (isNativeTtsPlatform() && chunks.length > 0) {
      let anyNativePlayed = false;
      let nativeFailed = false;
      for (const chunk of chunks) {
        if (runId !== activeTtsRunId) return anyNativePlayed;
        const res = await speakViaNativeTts(chunk, {
          lang: 'id-ID',
          rate: 0.96,
          pitch: 1.0,
        });
        if (res.ok) {
          anyNativePlayed = true;
        } else {
          if (res.reason === 'stopped' || res.reason === 'replaced') return anyNativePlayed;
          nativeFailed = true;
          break;
        }
      }
      if (anyNativePlayed && !nativeFailed) return true;
    }

    const canTryServerProxy =
      isApiConfiguredForCurrentPlatform() &&
      typeof navigator !== 'undefined' &&
      navigator.onLine !== false;

    if (canTryServerProxy && chunks.length > 0) {
      let anyPlayed = false;
      let proxyFailed = false;
      for (const chunk of chunks) {
        if (runId !== activeTtsRunId) return anyPlayed;
        const ok = await playSingleChunkViaProxy(chunk, runId);
        if (ok) {
          anyPlayed = true;
        } else {
          proxyFailed = true;
          break;
        }
      }
      if (anyPlayed && !proxyFailed) return true;
    }

    if (runId !== activeTtsRunId) return false;
    return await playWithBrowserSpeech(clean, runId);
  } finally {
    finishCleanup();
  }
}
