import { Capacitor, registerPlugin } from '@capacitor/core';
import type { CityOption } from '../data/cities';

export type NativeWidgetKind = 'adzan' | 'calendar' | 'daily' | 'qibla' | 'quran' | 'pegon';

export interface NativeWidgetStatus {
  isNativeAndroid: boolean;
  supported: boolean;
  canPin: boolean;
  packageName?: string;
  adzanCount?: number;
  calendarCount?: number;
  dailyCount?: number;
  qiblaCount?: number;
  quranCount?: number;
  pegonCount?: number;
}

export interface PinWidgetResult {
  requested: boolean;
  reason:
    | 'dialog_shown'
    | 'launcher_rejected'
    | 'unsupported_launcher'
    | 'not_native_apk'
    | 'plugin_missing';
}

interface WidgetBridgePlugin {
  syncCity(options: {
    id: string;
    name: string;
    province: string;
    lat: number;
    lng: number;
    timeZone: string;
  }): Promise<{ updated: boolean }>;
  syncQuranLastRead(options: {
    surahNumber: number;
    surahName: string;
    ayahNumber: number;
    arabicSnippet: string;
    translationSnippet: string;
  }): Promise<{ updated: boolean }>;
  refreshAllWidgets(): Promise<{ updated: boolean }>;
  getWidgetStatus(): Promise<{
    supported: boolean;
    canPin: boolean;
    packageName?: string;
    adzanCount?: number;
    calendarCount?: number;
    dailyCount?: number;
    qiblaCount?: number;
    quranCount?: number;
    pegonCount?: number;
  }>;
  pinWidget(options: { kind: NativeWidgetKind }): Promise<{
    requested: boolean;
    reason: 'dialog_shown' | 'launcher_rejected' | 'unsupported_launcher';
  }>;
  syncAdzanAlarm(options: {
    enabled: boolean;
    withBeduk: boolean;
    trackFile: string;
    introText?: string;
    alarmsJson?: string;
  }): Promise<{ synced: boolean; scheduled: number; error?: string }>;
  testNativeAdzan(options: {
    withBeduk: boolean;
    trackFile: string;
    introText?: string;
    cityName: string;
  }): Promise<{ started: boolean; error?: string }>;
  stopNativeAdzan(): Promise<{ stopped: boolean }>;
  syncReminders(options: {
    remindersJson: string;
  }): Promise<{ synced: boolean; scheduled: number; error?: string }>;
  stopNativeReminder(): Promise<{ stopped: boolean }>;
}

const WidgetBridge = registerPlugin<WidgetBridgePlugin>('WidgetBridge');

export function isNativeAndroidApp(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function syncCityToNativeWidgets(city: CityOption): Promise<void> {
  try {
    if (!isNativeAndroidApp()) {
      return;
    }
    await WidgetBridge.syncCity({
      id: city.id,
      name: city.name,
      province: city.province,
      lat: city.lat,
      lng: city.lng,
      timeZone: city.timeZone,
    });
  } catch {
    // Web/PWA or older build without native widget plugin: safely ignore
  }
}

export async function syncQuranLastReadToNativeWidgets(payload: {
  surahNumber: number;
  surahName: string;
  ayahNumber: number;
  arabicSnippet?: string;
  translationSnippet?: string;
}): Promise<void> {
  try {
    if (!isNativeAndroidApp()) {
      return;
    }
    await WidgetBridge.syncQuranLastRead({
      surahNumber: payload.surahNumber,
      surahName: payload.surahName,
      ayahNumber: payload.ayahNumber,
      arabicSnippet: payload.arabicSnippet || '',
      translationSnippet: payload.translationSnippet || '',
    });
  } catch {
    // Web/PWA or older build without native widget plugin: safely ignore
  }
}

export async function refreshNativeAndroidWidgets(): Promise<void> {
  try {
    if (!isNativeAndroidApp()) {
      return;
    }
    await WidgetBridge.refreshAllWidgets();
  } catch {
    // safely ignore
  }
}

export async function getNativeWidgetStatus(): Promise<NativeWidgetStatus> {
  const isNativeAndroid = isNativeAndroidApp();
  if (!isNativeAndroid) {
    return { isNativeAndroid: false, supported: false, canPin: false };
  }
  try {
    const res = await WidgetBridge.getWidgetStatus();
    return {
      isNativeAndroid: true,
      supported: Boolean(res?.supported),
      canPin: Boolean(res?.canPin),
      packageName: res?.packageName,
      adzanCount: res?.adzanCount,
      calendarCount: res?.calendarCount,
      dailyCount: res?.dailyCount,
      qiblaCount: res?.qiblaCount,
      quranCount: res?.quranCount,
      pegonCount: res?.pegonCount,
    };
  } catch {
    return { isNativeAndroid: true, supported: false, canPin: false };
  }
}

export async function pinNativeAndroidWidget(kind: NativeWidgetKind): Promise<PinWidgetResult> {
  if (!isNativeAndroidApp()) {
    return { requested: false, reason: 'not_native_apk' };
  }
  try {
    const res = await WidgetBridge.pinWidget({ kind });
    return {
      requested: Boolean(res?.requested),
      reason: res?.reason || 'launcher_rejected',
    };
  } catch {
    return { requested: false, reason: 'plugin_missing' };
  }
}

export function extractAdzanTrackFilename(trackUrl: string): string {
  const parts = trackUrl.split('/');
  return parts[parts.length - 1] || 'mecca_56_22_43ade766.mp3';
}

export async function syncAdzanAlarmToNative(options: {
  enabled: boolean;
  withBeduk: boolean;
  trackUrl: string;
  introText?: string;
  alarms: Array<{ label: string; atMs: number }>;
}): Promise<boolean> {
  if (!isNativeAndroidApp()) {
    return false;
  }
  try {
    const res = await WidgetBridge.syncAdzanAlarm({
      enabled: options.enabled,
      withBeduk: options.withBeduk,
      trackFile: extractAdzanTrackFilename(options.trackUrl),
      introText: options.introText,
      alarmsJson: JSON.stringify(options.alarms),
    });
    return Boolean(res?.synced);
  } catch {
    return false;
  }
}

export async function testNativeAdzanPlayback(options: {
  withBeduk: boolean;
  trackUrl: string;
  introText?: string;
  cityName: string;
}): Promise<boolean> {
  if (!isNativeAndroidApp()) {
    return false;
  }
  try {
    const res = await WidgetBridge.testNativeAdzan({
      withBeduk: options.withBeduk,
      trackFile: extractAdzanTrackFilename(options.trackUrl),
      introText: options.introText,
      cityName: options.cityName,
    });
    return Boolean(res?.started);
  } catch {
    return false;
  }
}

export async function stopNativeAdzanPlayback(): Promise<void> {
  if (!isNativeAndroidApp()) {
    return;
  }
  try {
    await WidgetBridge.stopNativeAdzan();
  } catch {
    // older APK without native adzan service: safely ignore
  }
}

export interface NativeReminderItem {
  atMs: number;
  title: string;
  body: string;
  reaction: string;
}

export async function syncRemindersToNative(reminders: NativeReminderItem[]): Promise<boolean> {
  if (!isNativeAndroidApp()) {
    return false;
  }
  try {
    const res = await WidgetBridge.syncReminders({
      remindersJson: JSON.stringify(reminders),
    });
    return Boolean(res?.synced);
  } catch {
    return false;
  }
}

export async function stopNativeReminderPlayback(): Promise<void> {
  if (!isNativeAndroidApp()) {
    return;
  }
  try {
    await WidgetBridge.stopNativeReminder();
  } catch {
    // older APK without native reminder service: safely ignore
  }
}
