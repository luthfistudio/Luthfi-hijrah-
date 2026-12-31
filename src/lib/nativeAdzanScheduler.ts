import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import type { CityOption } from '../data/cities';
import { getAdzanIntroText } from './audioEngine';
import {
  appendBrandSuffix,
  getNoticeIntroPrefix,
  getRandomHadithNoticeSample,
  pickReactionForNotice,
  type MascotReactionName,
  type ReminderSettings,
} from './notifications';

export const ADZAN_CHANNEL_ID = 'ayo-hijrah-adzan-alarm-v5';
export const REMINDER_CHANNEL_ID = 'ayo-hijrah-ibadah-reminder-v6';
export const OWNER_ALERT_CHANNEL_ID = 'ayo-hijrah-owner-alerts-v2';

const SCHEDULED_ID_MIN = 1001;
const SCHEDULED_ID_MAX = 8999;
let immediateNoticeSeq = 9001;
let channelsReady = false;

export interface NativeScheduleSyncResult {
  scheduledCount: number;
  permissionGranted: boolean;
  exactAlarmGranted: boolean;
  error?: string;
}

export function isNativeMobileApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export async function getNativeNotificationPermission(): Promise<
  'granted' | 'denied' | 'default' | 'unsupported'
> {
  if (!isNativeMobileApp()) return 'unsupported';
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') return 'granted';
    if (status.display === 'denied') return 'denied';
    return 'default';
  } catch {
    return 'unsupported';
  }
}

export async function ensureNativeNotificationPermission(): Promise<boolean> {
  if (!isNativeMobileApp()) return false;
  try {
    const status = await LocalNotifications.checkPermissions();
    if (status.display === 'granted') return true;
    const req = await LocalNotifications.requestPermissions();
    return req.display === 'granted';
  } catch {
    return false;
  }
}

export async function openExactAlarmSettings(): Promise<boolean> {
  if (!isNativeMobileApp() || Capacitor.getPlatform() !== 'android') return false;
  try {
    const res = await LocalNotifications.changeExactNotificationSetting();
    return res.exact_alarm === 'granted';
  } catch {
    return false;
  }
}

export async function isExactAlarmAllowed(): Promise<boolean> {
  if (!isNativeMobileApp() || Capacitor.getPlatform() !== 'android') return true;
  try {
    const res = await LocalNotifications.checkExactNotificationSetting();
    return res.exact_alarm === 'granted';
  } catch {
    return false;
  }
}

async function ensureChannelsCreated(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return;
  if (channelsReady) return;
  try {
    await LocalNotifications.createChannel({
      id: ADZAN_CHANNEL_ID,
      name: 'Alarm Adzan & Beduk 5 Waktu',
      description: 'Notifikasi dan suara adzan otomatis saat waktu sholat tiba.',
      importance: 5,
      visibility: 1,
      sound: 'adzan_alarm.mp3',
      vibration: true,
      lights: true,
      lightColor: '#F59E0B',
    });
    await LocalNotifications.createChannel({
      id: REMINDER_CHANNEL_ID,
      name: 'Pengingat Ibadah, Hadits & Doa',
      description: 'Notifikasi dan suara pengingat ibadah dari Aplikasi Ayo Hijrah.',
      importance: 5,
      visibility: 1,
      sound: 'reminder_chime.wav',
      vibration: true,
      lights: true,
      lightColor: '#F59E0B',
    });
    await LocalNotifications.createChannel({
      id: OWNER_ALERT_CHANNEL_ID,
      name: 'Notifikasi Owner (Login & Donasi)',
      description: 'Pemberitahuan langsung saat ada jamaah login atau mengirim bukti transfer donasi.',
      importance: 5,
      visibility: 1,
      sound: 'reminder_chime.wav',
      vibration: true,
      lights: true,
      lightColor: '#F59E0B',
    });
    channelsReady = true;
  } catch {
    // will retry on next notification call
  }
}

function nextImmediateId(): number {
  const id = immediateNoticeSeq;
  immediateNoticeSeq = immediateNoticeSeq >= 9990 ? 9001 : immediateNoticeSeq + 1;
  return id;
}

export async function sendImmediateNativeNotification(
  title: string,
  body: string,
  options?: {
    channel?: 'adzan' | 'reminder' | 'owner';
    silent?: boolean;
    reaction?: MascotReactionName;
    extra?: Record<string, string>;
  },
): Promise<boolean> {
  if (!isNativeMobileApp()) return false;
  try {
    const granted = await ensureNativeNotificationPermission();
    if (!granted) return false;

    await ensureChannelsCreated();

    const isOwnerChannel = options?.channel === 'owner';
    const useAdzanSound = options?.channel === 'adzan' && !options?.silent;
    const isReminderSound = options?.channel !== 'adzan' && !options?.silent;
    const channelId =
      options?.channel === 'adzan'
        ? ADZAN_CHANNEL_ID
        : isOwnerChannel
          ? OWNER_ALERT_CHANNEL_ID
          : REMINDER_CHANNEL_ID;
    const rawCleanBody = body.replace(/\s+/g, ' ').trim();
    const cleanBody =
      options?.channel === 'adzan' || isOwnerChannel
        ? rawCleanBody
        : appendBrandSuffix(rawCleanBody);
    const reaction = pickReactionForNotice(
      title,
      undefined,
      options?.reaction || (options?.channel === 'adzan' ? 'adzan' : undefined),
    );

    const payload: LocalNotificationSchema = {
      id: nextImmediateId(),
      title: title.slice(0, 120),
      body: cleanBody.slice(0, 240),
      largeBody: cleanBody.slice(0, 500),
      channelId,
      smallIcon: 'ic_stat_adzan',
      largeIcon: `reaction_${reaction}`,
      iconColor: '#073622',
      ...(useAdzanSound ? { sound: 'adzan_alarm.mp3' } : isReminderSound ? { sound: 'reminder_chime.wav' } : {}),
      ...(options?.extra ? { extra: options.extra } : {}),
      schedule: { at: new Date(Date.now() + 400), allowWhileIdle: true },
      foreground: true,
      isExactNotification: false,
      isExactMandatory: false,
      autoCancel: true,
    };

    await LocalNotifications.schedule({ notifications: [payload] });
    return true;
  } catch (err) {
    console.warn('Gagal mengirim notifikasi Android:', err);
    return false;
  }
}

function buildDailyDate(base: Date, hhmm: string): Date {
  const [hhStr, mmStr] = hhmm.split(':');
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setHours(Number.parseInt(hhStr || '0', 10), Number.parseInt(mmStr || '0', 10), 0, 0);
  return d;
}

async function cancelPreviousScheduledAlarms(): Promise<void> {
  try {
    const pending = await LocalNotifications.getPending();
    const toCancel = (pending.notifications || [])
      .filter((n) => n.id >= SCHEDULED_ID_MIN && n.id <= SCHEDULED_ID_MAX)
      .map((n) => ({ id: n.id }));
    if (toCancel.length > 0) {
      await LocalNotifications.cancel({ notifications: toCancel });
    }
  } catch {
    // ignore cancel errors on first run
  }
}

export interface ScheduledReminderEntry {
  atMs: number;
  title: string;
  body: string;
  reaction: MascotReactionName;
}

export async function buildUpcomingReminderEntries(
  reminders: ReminderSettings,
  days = 3,
): Promise<ScheduledReminderEntry[]> {
  const nowMs = Date.now();
  const list: ScheduledReminderEntry[] = [];

  for (let dayOffset = 0; dayOffset < days; dayOffset += 1) {
    const targetDay = new Date(nowMs + dayOffset * 86400000);
    const morningHadith = reminders.hadithPagi ? await getRandomHadithNoticeSample() : null;
    const nightHadith = reminders.hadithMalam ? await getRandomHadithNoticeSample() : null;

    const dailyReminders: Array<{
      enabled: boolean;
      hhmm: string;
      title: string;
      body: string;
      reaction: MascotReactionName;
    }> = [
      {
        enabled: reminders.quranSubuh,
        hhmm: reminders.quranSubuhTime,
        title: "Tilawah Al-Qur'an Ba'da Subuh",
        body: appendBrandSuffix("Mari luangkan waktu membaca Al-Qur'an setelah Subuh"),
        reaction: 'quran',
      },
      {
        enabled: reminders.quranMaghrib,
        hhmm: reminders.quranMaghribTime,
        title: "Tilawah Al-Qur'an Ba'da Maghrib",
        body: appendBrandSuffix("Saatnya melanjutkan bacaan Al-Qur'an Ba'da Maghrib"),
        reaction: 'quran',
      },
      {
        enabled: reminders.mengajiHarian,
        hhmm: reminders.mengajiHarianTime,
        title: 'Mengaji Harian',
        body: appendBrandSuffix('Waktunya berlatih huruf Hijaiyah, Iqra, dan hukum Tajwid'),
        reaction: 'quran',
      },
      {
        enabled: reminders.doaPagi,
        hhmm: reminders.doaPagiTime,
        title: 'Dzikir & Doa Pagi',
        body: appendBrandSuffix('Awali pagi Anda dengan dzikir dan doa perlindungan'),
        reaction: 'doa',
      },
      {
        enabled: reminders.doaSore,
        hhmm: reminders.doaSoreTime,
        title: 'Dzikir & Doa Sore',
        body: appendBrandSuffix('Jangan lewatkan dzikir dan doa petang hari ini'),
        reaction: 'tasbih',
      },
      ...(morningHadith
        ? [
            {
              enabled: reminders.hadithPagi,
              hhmm: reminders.hadithPagiTime,
              title: `Hadits Pagi — ${morningHadith.narrator}`,
              body: appendBrandSuffix(
                `"${morningHadith.translation.slice(0, 175)}" (${morningHadith.book})`,
              ),
              reaction: 'grateful' as MascotReactionName,
            },
          ]
        : []),
      ...(nightHadith
        ? [
            {
              enabled: reminders.hadithMalam,
              hhmm: reminders.hadithMalamTime,
              title: `Hadits Malam — ${nightHadith.narrator}`,
              body: appendBrandSuffix(
                `"${nightHadith.translation.slice(0, 175)}" (${nightHadith.book})`,
              ),
              reaction: 'amazed' as MascotReactionName,
            },
          ]
        : []),
    ];

    const customPrefix = getNoticeIntroPrefix();
    for (const item of dailyReminders) {
      if (!item.enabled) continue;
      const at = buildDailyDate(targetDay, item.hhmm);
      if (at.getTime() > nowMs + 5000) {
        const fullBody = customPrefix
          ? `${customPrefix.replace(/[.!?]+$/, '')}. ${item.body}`
          : item.body;
        list.push({
          atMs: at.getTime(),
          title: item.title,
          body: fullBody,
          reaction: item.reaction,
        });
      }
    }
  }

  return list;
}

export async function syncNativeAdzanSchedule(
  city: CityOption,
  reminders: ReminderSettings,
  autoAdzanActive: boolean,
  options?: { skipAdzanLocalNotif?: boolean; skipReminderLocalNotif?: boolean },
): Promise<NativeScheduleSyncResult> {
  if (!isNativeMobileApp()) {
    return { scheduledCount: 0, permissionGranted: false, exactAlarmGranted: false };
  }

  try {
    const granted = await ensureNativeNotificationPermission();
    if (!granted) {
      return {
        scheduledCount: 0,
        permissionGranted: false,
        exactAlarmGranted: false,
        error: 'Izin notifikasi Android belum diberikan.',
      };
    }

    await ensureChannelsCreated();
    await cancelPreviousScheduledAlarms();

    const exactAlarmGranted = await isExactAlarmAllowed();
    const nowMs = Date.now();
    const notifications: LocalNotificationSchema[] = [];
    let nextId = SCHEDULED_ID_MIN;

    const coords = new Coordinates(city.lat, city.lng);
    const params = CalculationMethod.Singapore();
    params.madhab = Madhab.Shafi;

    if (!options?.skipAdzanLocalNotif && (reminders.adzanAlert || autoAdzanActive)) {
      for (let dayOffset = 0; dayOffset < 3; dayOffset += 1) {
        const targetDay = new Date(nowMs + dayOffset * 86400000);
        const times = new PrayerTimes(coords, targetDay, params);
        const prayerList = [
          { label: 'Subuh', at: times.fajr },
          { label: 'Dzuhur', at: times.dhuhr },
          { label: 'Ashar', at: times.asr },
          { label: 'Maghrib', at: times.maghrib },
          { label: 'Isya', at: times.isha },
        ];
        for (const p of prayerList) {
          if (p.at.getTime() > nowMs + 5000) {
            const adzanBody = `${getAdzanIntroText().replace(/[.!?]+$/, '')}.`;
            notifications.push({
              id: nextId++,
              title: `Waktu Sholat ${p.label} — ${city.name}`,
              body: adzanBody,
              largeBody: adzanBody,
              channelId: ADZAN_CHANNEL_ID,
              smallIcon: 'ic_stat_adzan',
              largeIcon: 'reaction_adzan',
              iconColor: '#073622',
              sound: 'adzan_alarm.mp3',
              schedule: { at: p.at, allowWhileIdle: true },
              foreground: true,
              isExactNotification: exactAlarmGranted,
              isExactMandatory: false,
              autoCancel: true,
            });
          }
        }
      }
    }

    if (!options?.skipReminderLocalNotif) {
      const reminderItems = await buildUpcomingReminderEntries(reminders, 3);
      for (const item of reminderItems) {
        notifications.push({
          id: nextId++,
          title: item.title,
          body: item.body,
          largeBody: item.body,
          channelId: REMINDER_CHANNEL_ID,
          smallIcon: 'ic_stat_adzan',
          largeIcon: `reaction_${item.reaction || 'salam'}`,
          iconColor: '#073622',
          sound: 'reminder_chime.wav',
          schedule: { at: new Date(item.atMs), allowWhileIdle: true },
          foreground: true,
          isExactNotification: exactAlarmGranted,
          isExactMandatory: false,
          autoCancel: true,
        });
      }
    }

    if (notifications.length > 0) {
      try {
        await LocalNotifications.schedule({ notifications });
      } catch {
        // Retry without exact alarm flag if Android 12–16 restricts exact scheduling
        const fallback = notifications.map((n) => ({
          ...n,
          isExactNotification: false,
          isExactMandatory: false,
        }));
        await LocalNotifications.schedule({ notifications: fallback });
        return {
          scheduledCount: fallback.length,
          permissionGranted: true,
          exactAlarmGranted: false,
        };
      }
    }

    return {
      scheduledCount: notifications.length,
      permissionGranted: true,
      exactAlarmGranted,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal menjadwalkan notifikasi Android.';
    console.warn('syncNativeAdzanSchedule error:', message);
    return {
      scheduledCount: 0,
      permissionGranted: false,
      exactAlarmGranted: false,
      error: message,
    };
  }
}
