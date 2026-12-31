export interface MediaSessionOptions {
  title: string;
  artist?: string;
  album?: string;
  isPlaying: boolean;
  onPlay?: () => void;
  onPause?: () => void;
  onStop?: () => void;
  onNext?: () => void;
  onPrev?: () => void;
}

interface WakeLockSentinelLike {
  released?: boolean;
  release: () => Promise<void>;
  addEventListener?: (type: 'release', listener: () => void) => void;
}

let activeWakeLock: WakeLockSentinelLike | null = null;
let wakeLockUsers = 0;
let visibilityListenerAttached = false;

function hasMediaSession(): boolean {
  return typeof navigator !== 'undefined' && 'mediaSession' in navigator;
}

function setActionHandlerSafe(
  action: MediaSessionAction,
  handler: MediaSessionActionHandler | null,
): void {
  if (!hasMediaSession()) return;
  try {
    navigator.mediaSession.setActionHandler(action, handler);
  } catch {
    // Some WebViews do not implement every MediaSession action
  }
}

export function updateMediaSession(opts: MediaSessionOptions): void {
  if (!hasMediaSession()) return;
  try {
    if (typeof MediaMetadata !== 'undefined') {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: opts.title,
        artist: opts.artist || 'Ayo Hijrah',
        album: opts.album || 'Audio Ibadah',
        artwork: [
          { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: '/ayo-hijrah-logo.png', sizes: '512x512', type: 'image/png' },
        ],
      });
    }
    navigator.mediaSession.playbackState = opts.isPlaying ? 'playing' : 'paused';
  } catch {
    // ignore unsupported browsers
  }

  setActionHandlerSafe('play', opts.onPlay ? () => opts.onPlay?.() : null);
  setActionHandlerSafe('pause', opts.onPause ? () => opts.onPause?.() : null);
  setActionHandlerSafe('stop', opts.onStop ? () => opts.onStop?.() : null);
  setActionHandlerSafe('nexttrack', opts.onNext ? () => opts.onNext?.() : null);
  setActionHandlerSafe('previoustrack', opts.onPrev ? () => opts.onPrev?.() : null);
}

export function setMediaSessionPlaybackState(state: 'playing' | 'paused' | 'none'): void {
  if (!hasMediaSession()) return;
  try {
    navigator.mediaSession.playbackState = state;
  } catch {
    // ignore
  }
}

export function clearMediaSession(): void {
  if (!hasMediaSession()) return;
  try {
    navigator.mediaSession.playbackState = 'none';
    navigator.mediaSession.metadata = null;
  } catch {
    // ignore
  }
  setActionHandlerSafe('play', null);
  setActionHandlerSafe('pause', null);
  setActionHandlerSafe('stop', null);
  setActionHandlerSafe('nexttrack', null);
  setActionHandlerSafe('previoustrack', null);
}

async function requestWakeLockInternal(): Promise<void> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
  if (typeof document !== 'undefined' && document.visibilityState !== 'visible') return;
  if (activeWakeLock && !activeWakeLock.released) return;

  try {
    const wakeLockApi = (
      navigator as Navigator & {
        wakeLock?: { request: (type: 'screen') => Promise<WakeLockSentinelLike> };
      }
    ).wakeLock;
    if (!wakeLockApi) return;
    const sentinel = await wakeLockApi.request('screen');
    activeWakeLock = sentinel;
    sentinel.addEventListener?.('release', () => {
      if (activeWakeLock === sentinel) {
        activeWakeLock = null;
      }
    });
  } catch {
    // Wake Lock can be denied in battery-saver or unsupported WebViews — audio continues anyway
  }
}

function handleVisibilityChange(): void {
  if (
    typeof document !== 'undefined' &&
    document.visibilityState === 'visible' &&
    wakeLockUsers > 0
  ) {
    void requestWakeLockInternal();
  }
}

export function acquirePlaybackWakeLock(): void {
  wakeLockUsers += 1;
  if (typeof document !== 'undefined' && !visibilityListenerAttached) {
    visibilityListenerAttached = true;
    document.addEventListener('visibilitychange', handleVisibilityChange);
  }
  void requestWakeLockInternal();
}

export function releasePlaybackWakeLock(): void {
  wakeLockUsers = Math.max(0, wakeLockUsers - 1);
  if (wakeLockUsers > 0) return;

  if (activeWakeLock) {
    const lock = activeWakeLock;
    activeWakeLock = null;
    void lock.release().catch(() => undefined);
  }
}
