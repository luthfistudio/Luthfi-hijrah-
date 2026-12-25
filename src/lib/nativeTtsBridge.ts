import { Capacitor, registerPlugin } from '@capacitor/core';

interface NativeTtsSpeakOptions {
  text: string;
  lang?: string;
  rate?: number;
  pitch?: number;
  fallbackText?: string;
}

interface NativeTtsSpeakResult {
  ok: boolean;
  reason?: string;
}

interface NativeTtsPluginInterface {
  isAvailable(): Promise<{ available: boolean; ready?: boolean }>;
  speak(options: NativeTtsSpeakOptions): Promise<NativeTtsSpeakResult>;
  stop(): Promise<{ stopped: boolean }>;
}

const NativeTts = registerPlugin<NativeTtsPluginInterface>('NativeTts');

export function isNativeTtsPlatform(): boolean {
  try {
    return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
  } catch {
    return false;
  }
}

export async function speakViaNativeTts(
  text: string,
  options?: {
    lang?: string;
    rate?: number;
    pitch?: number;
    fallbackText?: string;
  },
): Promise<NativeTtsSpeakResult> {
  if (!isNativeTtsPlatform()) {
    return { ok: false, reason: 'not_native' };
  }
  const cleanText = text.replace(/\s+/g, ' ').trim();
  const cleanFallback = options?.fallbackText?.replace(/\s+/g, ' ').trim() || '';
  if (!cleanText && !cleanFallback) {
    return { ok: false, reason: 'empty_text' };
  }
  try {
    const res = await NativeTts.speak({
      text: cleanText,
      lang: options?.lang || 'id-ID',
      rate: options?.rate ?? 0.96,
      pitch: options?.pitch ?? 1.0,
      fallbackText: cleanFallback || undefined,
    });
    return res ?? { ok: false, reason: 'empty_response' };
  } catch {
    return { ok: false, reason: 'plugin_error' };
  }
}

export function stopNativeTts(): void {
  if (!isNativeTtsPlatform()) return;
  try {
    void NativeTts.stop().catch(() => undefined);
  } catch {
    // ignore
  }
}
