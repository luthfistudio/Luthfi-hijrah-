import { playSoftReminderChime, speakNoticeAnnouncement } from './audioEngine';
import {
  ensureNativeNotificationPermission,
  isNativeMobileApp,
  sendImmediateNativeNotification,
} from './nativeAdzanScheduler';

export const NOTICE_BRAND_SUFFIX = 'dari Aplikasi Ayo Hijrah';

export const DEFAULT_NOTICE_LOGO_URL = '/ayo-hijrah-logo.png';

let customNoticeBrandSuffix = NOTICE_BRAND_SUFFIX;
let customNoticeIntroPrefix = '';
let customNoticeLogoUrl = DEFAULT_NOTICE_LOGO_URL;

export function setCustomNoticeAudioText(opts: {
  brandSuffix?: string;
  introPrefix?: string;
  logoUrl?: string;
}): void {
  if (typeof opts.brandSuffix === 'string') {
    const cleanSuffix = opts.brandSuffix.replace(/\s+/g, ' ').trim();
    customNoticeBrandSuffix = cleanSuffix.slice(0, 100);
  }
  if (typeof opts.introPrefix === 'string') {
    const cleanPrefix = opts.introPrefix.replace(/\s+/g, ' ').trim();
    customNoticeIntroPrefix = cleanPrefix.slice(0, 120);
  }
  if (typeof opts.logoUrl === 'string') {
    const cleanLogo = opts.logoUrl.trim();
    const isSafe =
      /^\/[a-zA-Z0-9._\-/]+$/.test(cleanLogo) ||
      /^https:\/\/[^\s<>"]+$/i.test(cleanLogo) ||
      /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(cleanLogo);
    customNoticeLogoUrl = isSafe ? cleanLogo : DEFAULT_NOTICE_LOGO_URL;
  }
}

export function getNoticeBrandSuffix(): string {
  return customNoticeBrandSuffix;
}

export function getNoticeIntroPrefix(): string {
  return customNoticeIntroPrefix;
}

export function appendBrandSuffix(body: string): string {
  const clean = body.replace(/\s+/g, ' ').trim();
  const suffix = customNoticeBrandSuffix;
  if (!clean) {
    return suffix ? `Pengingat ibadah, ${suffix}.` : 'Pengingat ibadah.';
  }
  if (!suffix) return clean;
  const escaped = suffix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  if (new RegExp(escaped, 'i').test(clean)) return clean;
  const withoutTrailing = clean.replace(/[.!?]+$/, '');
  return `${withoutTrailing}, ${suffix}.`;
}

export type MascotReactionName =
  | 'adzan'
  | 'salam'
  | 'happy'
  | 'thumbsup'
  | 'doa'
  | 'quran'
  | 'tasbih'
  | 'grateful'
  | 'sorry'
  | 'thinking'
  | 'amazed'
  | 'spirit';

export function pickReactionForNotice(
  title: string,
  tag?: string,
  explicit?: MascotReactionName,
): MascotReactionName {
  if (explicit) return explicit;
  const hay = `${title} ${tag || ''}`.toLowerCase();
  if (hay.includes('adzan') || hay.includes('sholat') || hay.includes('shalat')) return 'adzan';
  if (hay.includes('tilawah') || hay.includes('quran') || hay.includes("qur'an") || hay.includes('mengaji')) {
    return 'quran';
  }
  if (hay.includes('tasbih') || hay.includes('dzikir')) return 'tasbih';
  if (hay.includes('doa')) return 'doa';
  if (hay.includes('hadits malam') || hay.includes('hadith-malam')) return 'amazed';
  if (hay.includes('hadits') || hay.includes('hadith')) return 'grateful';
  if (hay.includes('kisah') || hay.includes('nabi')) return 'quran';
  if (hay.includes('kiblat') || hay.includes('qibla')) return 'thinking';
  if (hay.includes('puasa') || hay.includes('semangat') || hay.includes('jumat')) return 'spirit';
  if (hay.includes('berhasil') || hay.includes('selesai')) return 'thumbsup';
  if (hay.includes('target')) return 'happy';
  return 'salam';
}

export interface ReminderSettings {
  adzanAlert: boolean;
  quranSubuh: boolean;
  quranSubuhTime: string;
  quranMaghrib: boolean;
  quranMaghribTime: string;
  mengajiHarian: boolean;
  mengajiHarianTime: string;
  doaPagi: boolean;
  doaPagiTime: string;
  doaSore: boolean;
  doaSoreTime: string;
  hadithPagi: boolean;
  hadithPagiTime: string;
  hadithMalam: boolean;
  hadithMalamTime: string;
}

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  adzanAlert: true,
  quranSubuh: true,
  quranSubuhTime: '05:15',
  quranMaghrib: true,
  quranMaghribTime: '18:20',
  mengajiHarian: true,
  mengajiHarianTime: '19:30',
  doaPagi: true,
  doaPagiTime: '06:00',
  doaSore: true,
  doaSoreTime: '17:00',
  hadithPagi: true,
  hadithPagiTime: '06:30',
  hadithMalam: true,
  hadithMalamTime: '20:00',
};

export interface NoticeHadithSample {
  id: string;
  book: string;
  narrator: string;
  category?: string;
  translation: string;
}

const FALLBACK_HADITH_POOL: NoticeHadithSample[] = [
  {
    id: 'hrbukhari-1',
    book: 'Shahih al-Bukhari',
    narrator: 'HR. Bukhari No. 1',
    translation:
      'Semua perbuatan tergantung niatnya, dan bagi tiap-tiap orang tergantung apa yang diniatkan.',
  },
  {
    id: 'hrmuslim-1',
    book: 'Shahih Muslim',
    narrator: 'HR. Muslim No. 1',
    translation:
      'Bertakwalah kepada Allah, tunaikan shalat lima waktu, berpuasalah di bulan Ramadhan, dan berbuat baiklah kepada sesama.',
  },
  {
    id: 'hrabudaud-4941',
    book: 'Sunan Abu Dawud',
    narrator: 'HR. Abu Dawud',
    translation:
      'Orang-orang yang penyayang akan disayangi oleh Ar-Rahman. Sayangilah yang di bumi, niscaya yang di langit akan menyayangimu.',
  },
  {
    id: 'hrtirmidzi-1987',
    book: 'Sunan at-Tirmidzi',
    narrator: 'HR. at-Tirmidzi',
    translation:
      'Bertakwalah kepada Allah di mana saja engkau berada, ikutilah keburukan dengan kebaikan, dan pergaulilah manusia dengan akhlak mulia.',
  },
  {
    id: 'hrnasai-4998',
    book: "Sunan an-Nasa'i",
    narrator: "HR. an-Nasa'i",
    translation:
      'Seorang muslim adalah orang yang kaum muslimin selamat dari gangguan lisan dan tangannya.',
  },
  {
    id: 'hribnumajah-224',
    book: 'Sunan Ibnu Majah',
    narrator: 'HR. Ibnu Majah',
    translation: 'Menuntut ilmu itu wajib atas setiap muslim.',
  },
  {
    id: 'hrmalik-1616',
    book: "Al-Muwaththa'",
    narrator: 'HR. Malik',
    translation:
      'Aku tinggalkan kepada kalian dua perkara, kalian tidak akan tersesat selama berpegang teguh kepada keduanya: Kitabullah dan Sunnah Nabi-Nya.',
  },
  {
    id: 'hrahmad-8595',
    book: 'Musnad Ahmad',
    narrator: 'HR. Ahmad',
    translation:
      'Sesungguhnya aku diutus hanya untuk menyempurnakan akhlak yang mulia.',
  },
  {
    id: 'hrdarimi-3310',
    book: 'Sunan ad-Darimi',
    narrator: 'HR. ad-Darimi',
    translation:
      'Sebaik-baik kalian adalah orang yang mempelajari Al-Qur’an dan mengajarkannya.',
  },
];

let cachedHadithPool: NoticeHadithSample[] | null = null;

export async function getRandomHadithNoticeSample(): Promise<NoticeHadithSample> {
  // Check if user already downloaded any full Kutubut Tis'ah books in CacheStorage to draw across all 38,102 hadiths
  try {
    if (typeof caches !== 'undefined') {
      const cache = await caches.open('hadith-9-books-cache');
      const keys = await cache.keys();
      if (keys.length > 0 && Math.random() < 0.65) {
        const pickedReq = keys[Math.floor(Math.random() * keys.length)];
        const matched = await cache.match(pickedReq);
        if (matched) {
          const items = (await matched.clone().json()) as Array<{
            n?: number;
            t?: string;
          }>;
          const validItems = items.filter(
            (x) => x && typeof x.t === 'string' && x.t.trim().length >= 40,
          );
          if (validItems.length > 0) {
            const chosen = validItems[Math.floor(Math.random() * validItems.length)];
            const urlSlug = pickedReq.url.split('/').pop()?.replace('.json', '') || 'bukhari';
            const slugToBook: Record<string, { book: string; short: string }> = {
              bukhari: { book: 'Shahih al-Bukhari', short: 'HR. Bukhari' },
              muslim: { book: 'Shahih Muslim', short: 'HR. Muslim' },
              'abu-daud': { book: 'Sunan Abu Dawud', short: 'HR. Abu Dawud' },
              tirmidzi: { book: 'Sunan at-Tirmidzi', short: 'HR. at-Tirmidzi' },
              nasai: { book: "Sunan an-Nasa'i", short: "HR. an-Nasa'i" },
              'ibnu-majah': { book: 'Sunan Ibnu Majah', short: 'HR. Ibnu Majah' },
              malik: { book: "Al-Muwaththa'", short: 'HR. Malik' },
              ahmad: { book: 'Musnad Ahmad', short: 'HR. Ahmad' },
              darimi: { book: 'Sunan ad-Darimi', short: 'HR. ad-Darimi' },
            };
            const meta = slugToBook[urlSlug] || { book: 'Kutubut Tis’ah', short: 'Hadits' };
            return {
              id: `${urlSlug}-${chosen.n || 0}`,
              book: meta.book,
              narrator: `${meta.short} No. ${chosen.n || 1}`,
              translation: String(chosen.t || ''),
            };
          }
        }
      }
    }
  } catch {
    // ignore cache errors and use 9-book notice pool
  }

  try {
    if (!cachedHadithPool || cachedHadithPool.length === 0) {
      const resp = await fetch('/data/hadith-notice-pool.json');
      if (resp.ok) {
        const parsed = (await resp.json()) as Array<{
          id?: string;
          book?: string;
          narrator?: string;
          translation?: string;
        }>;
        const valid = parsed.filter(
          (item): item is NoticeHadithSample =>
            Boolean(item && item.translation && item.narrator && item.book),
        );
        if (valid.length > 0) {
          cachedHadithPool = valid;
        }
      }
    }
  } catch {
    // fallback safely below
  }

  const pool =
    cachedHadithPool && cachedHadithPool.length > 0 ? cachedHadithPool : FALLBACK_HADITH_POOL;
  const picked = pool[Math.floor(Math.random() * pool.length)] || FALLBACK_HADITH_POOL[0];
  return picked;
}

function truncateNoticeText(text: string, maxLen = 190): string {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= maxLen) return clean;
  return `${clean.slice(0, maxLen - 1).trimEnd()}…`;
}

export async function dispatchRandomHadithNotification(
  slot: 'Pagi' | 'Malam',
  tag?: string,
): Promise<{ sent: boolean; title: string; body: string }> {
  const sample = await getRandomHadithNoticeSample();
  const title = `Hadits ${slot} — ${sample.narrator}`;
  const body = appendBrandSuffix(`"${truncateNoticeText(sample.translation)}" (${sample.book})`);
  const sent = await dispatchIslamicNotification(
    title,
    body,
    tag || `ayo-hijrah-hadith-${slot.toLowerCase()}`,
    { reaction: slot === 'Pagi' ? 'grateful' : 'amazed' },
  );
  return { sent, title, body };
}

export async function requestBrowserNotificationPermission(): Promise<
  NotificationPermission | 'unsupported'
> {
  if (isNativeMobileApp()) {
    const ok = await ensureNativeNotificationPermission();
    return ok ? 'granted' : 'denied';
  }
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  try {
    const res = await Notification.requestPermission();
    return res;
  } catch {
    return 'default';
  }
}

export async function dispatchIslamicNotification(
  title: string,
  body: string,
  tag?: string,
  options?: {
    silent?: boolean;
    channel?: 'adzan' | 'reminder' | 'owner';
    reaction?: MascotReactionName;
    extra?: Record<string, string>;
  },
): Promise<boolean> {
  const isAdzan = options?.channel === 'adzan';
  const isOwnerAlert = options?.channel === 'owner';
  const finalBody =
    isAdzan || isOwnerAlert ? body.replace(/\s+/g, ' ').trim() : appendBrandSuffix(body);

  if (!options?.silent) {
    if (isAdzan || isOwnerAlert) {
      playSoftReminderChime();
    } else {
      const prefix = customNoticeIntroPrefix;
      const spokenLine = prefix
        ? `${prefix.replace(/[.!?]+$/, '')}. ${title}. ${finalBody}`
        : `${title}. ${finalBody}`;
      speakNoticeAnnouncement(spokenLine);
    }
  }

  const reaction = pickReactionForNotice(
    title,
    tag,
    options?.reaction || (isAdzan ? 'adzan' : undefined),
  );
  const iconUrl = customNoticeLogoUrl || DEFAULT_NOTICE_LOGO_URL;

  // Inside native Android APK (where Web Service Worker is stripped), post a real Android status-bar/heads-up notification
  if (isNativeMobileApp()) {
    return sendImmediateNativeNotification(title, finalBody, {
      channel: options?.channel || 'reminder',
      silent: options?.silent,
      reaction,
      extra: options?.extra,
    });
  }

  if (typeof window === 'undefined' || !('Notification' in window)) {
    return false;
  }
  if (Notification.permission !== 'granted') {
    return false;
  }

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg) {
        await reg.showNotification(title, {
          body: finalBody,
          icon: iconUrl,
          badge: '/pwa-192x192.png',
          tag: tag || 'ayo-hijrah-reminder',
          renotify: true,
          vibrate: [200, 100, 200],
        } as NotificationOptions);
        return true;
      }
    }
    new Notification(title, {
      body: finalBody,
      icon: iconUrl,
      badge: '/pwa-192x192.png',
      tag: tag || 'ayo-hijrah-reminder',
    });
    return true;
  } catch {
    return false;
  }
}
