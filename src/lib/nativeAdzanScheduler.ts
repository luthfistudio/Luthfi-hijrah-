import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import { CalculationMethod, Coordinates, Madhab, PrayerTimes } from 'adhan';
import type { CityOption } from '../data/cities';
import {
  getRandomHadithNoticeSample,
  type ReminderSettings,
} from './notifications';

const ADZAN_CHANNEL_ID = 'luthfi-adzan-alarm-v1';
const REMINDER_CHANNEL_ID = 'luthfi-ibadah-reminder-v1';

export function isNativeMobileApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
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

async function ensureChannelsCreated(): Promise<void> {
  if (Capacitor.getPlatform() !== 'android') return;
  try {
    await LocalNotifications.createChannel({
      id: ADZAN_CHANNEL_ID,
      name: 'Alarm Adzan & Beduk 5 Waktu',
      description: 'Pengingat waktu sholat otomatis beserta suara adzan saat aplikasi tertutup.',
      importance: 5,
      visibility: 1,
      sound: 'adzan_alarm.mp3',
      vibration: true,
    });
    await LocalNotifications.createChannel({
      id: REMINDER_CHANNEL_ID,
      name: 'Pengingat Tilawah, Mengaji, Hadits & Doa',
      description: 'Notifikasi harian baca Al-Quran, hadits acak pagi & malam, mengaji, dan doa.',
      importance: 4,
      visibility: 1,
      vibration: true,
    });
  } catch {
    // ignore channel errors on non-Android or older platforms
  }
}

function buildDailyDate(base: Date, hhmm: string): Date {
  const [hhStr, mmStr] = hhmm.split(':');
  const d = new Date(base.getFullYear(), base.getMonth(), base.getDate());
  d.setHours(Number.parseInt(hhStr || '0', 10), Number.parseInt(mmStr || '0', 10), 0, 0);
  return d;
}

export async function syncNativeAdzanSchedule(
  city: CityOption,
  reminders: ReminderSettings,
  autoAdzanActive: boolean,
): Promise<void> {
  if (!isNativeMobileApp()) return;

  try {
    const granted = await ensureNativeNotificationPermission();
    if (!granted) return;

    await ensureChannelsCreated();
    await LocalNotifications.cancelAll();

    const nowMs = Date.now();
    const notifications: LocalNotificationSchema[] = [];
    let nextId = 1001;

    const coords = new Coordinates(city.lat, city.lng);
    const params = CalculationMethod.Singapore();
    params.madhab = Madhab.Shafi;

    // Schedule today & next 2 days of prayer times + random morning/night Hadith so alarms persist offline/closed
    for (let dayOffset = 0; dayOffset < 3; dayOffset += 1) {
      const targetDay = new Date(nowMs + dayOffset * 86400000);
      const times = new PrayerTimes(coords, targetDay, params);

      if (reminders.adzanAlert || autoAdzanActive) {
        const prayerList = [
          { label: 'Subuh', at: times.fajr },
          { label: 'Dzuhur', at: times.dhuhr },
          { label: 'Ashar', at: times.asr },
          { label: 'Maghrib', at: times.maghrib },
          { label: 'Isya', at: times.isha },
        ];
        for (const p of prayerList) {
          if (p.at.getTime() > nowMs + 5000) {
            notifications.push({
              id: nextId++,
              title: `Waktu Sholat ${p.label} — ${city.name}`,
              body: 'Kita akan mendengarkan suara adzan dari Luthfi Hijrah.',
              channelId: ADZAN_CHANNEL_ID,
              sound: 'adzan_alarm.mp3',
              schedule: { at: p.at, allowWhileIdle: true },
              isExactNotification: true,
              autoCancel: true,
            });
          }
        }
      }

      const morningHadith = reminders.hadithPagi ? await getRandomHadithNoticeSample() : null;
      const nightHadith = reminders.hadithMalam ? await getRandomHadithNoticeSample() : null;

      const dailyReminders = [
        {
          enabled: reminders.quranSubuh,
          hhmm: reminders.quranSubuhTime,
          title: "Tilawah Al-Qur'an Ba'da Subuh",
          body: "Mari luangkan waktu membaca Al-Qur'an setelah Subuh.",
        },
        {
          enabled: reminders.quranMaghrib,
          hhmm: reminders.quranMaghribTime,
          title: "Tilawah Al-Qur'an Ba'da Maghrib",
          body: "Saatnya melanjutkan bacaan Al-Qur'an Ba'da Maghrib.",
        },
        {
          enabled: reminders.mengajiHarian,
          hhmm: reminders.mengajiHarianTime,
          title: 'Mengaji Harian — Luthfi Hijrah',
          body: 'Waktunya berlatih huruf Hijaiyah, Iqra, dan hukum Tajwid.',
        },
        {
          enabled: reminders.doaPagi,
          hhmm: reminders.doaPagiTime,
          title: 'Dzikir & Doa Pagi',
          body: 'Awali pagi Anda dengan dzikir dan doa perlindungan.',
        },
        {
          enabled: reminders.doaSore,
          hhmm: reminders.doaSoreTime,
          title: 'Dzikir & Doa Sore',
          body: 'Jangan lewatkan dzikir dan doa petang hari ini.',
        },
        ...(morningHadith
          ? [
              {
                enabled: reminders.hadithPagi,
                hhmm: reminders.hadithPagiTime,
                title: `Hadits Pagi — ${morningHadith.narrator}`,
                body: `"${morningHadith.translation.slice(0, 175)}" (${morningHadith.book})`,
              },
            ]
          : []),
        ...(nightHadith
          ? [
              {
                enabled: reminders.hadithMalam,
                hhmm: reminders.hadithMalamTime,
                title: `Hadits Malam — ${nightHadith.narrator}`,
                body: `"${nightHadith.translation.slice(0, 175)}" (${nightHadith.book})`,
              },
            ]
          : []),
      ];

      for (const item of dailyReminders) {
        if (!item.enabled) continue;
        const at = buildDailyDate(targetDay, item.hhmm);
        if (at.getTime() > nowMs + 5000) {
          notifications.push({
            id: nextId++,
            title: item.title,
            body: item.body,
            channelId: REMINDER_CHANNEL_ID,
            schedule: { at, allowWhileIdle: true },
            isExactNotification: true,
            autoCancel: true,
          });
        }
      }
    }

    if (notifications.length > 0) {
      await LocalNotifications.schedule({ notifications });
    }
  } catch {
    // ignore native scheduling errors when permissions are declined
  }
}
