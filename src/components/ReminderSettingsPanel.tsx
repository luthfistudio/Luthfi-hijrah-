import React, { useEffect, useMemo, useState } from 'react';
import { BatteryCharging, Bell, BellRing, CheckCircle2, Clock, LocateFixed, Play, Volume2 } from 'lucide-react';
import { ADZAN_TRACKS, CITIES, type CityOption } from '../data/cities';
import {
  getNativeNotificationPermission,
  isExactAlarmAllowed,
  isNativeMobileApp,
  openExactAlarmSettings,
} from '../lib/nativeAdzanScheduler';
import {
  dispatchIslamicNotification,
  dispatchRandomHadithNotification,
  requestBrowserNotificationPermission,
  type ReminderSettings,
} from '../lib/notifications';
import { MascotSticker, type MascotReaction } from './MascotSticker';

interface ReminderSettingsPanelProps {
  settings: ReminderSettings;
  onChange: (next: ReminderSettings) => void;
  onTestFullAdzan?: () => void;
  selectedCity: CityOption;
  onSelectCity: (city: CityOption) => void;
  onDetectGps: () => void;
  gpsLoading: boolean;
  selectedTrackId: string;
  onSelectTrack: (trackId: string) => void;
  bedukEnabled: boolean;
  onToggleBeduk: (val: boolean) => void;
  autoAdzanEnabled: boolean;
  onToggleAutoAdzan: (val: boolean) => void;
  onPlayAdzanTrack: (url: string) => void;
  batterySaver?: boolean;
  onToggleBatterySaver?: (val: boolean) => void;
}

export const ReminderSettingsPanel: React.FC<ReminderSettingsPanelProps> = ({
  settings,
  onChange,
  onTestFullAdzan,
  selectedCity,
  onSelectCity,
  onDetectGps,
  gpsLoading,
  selectedTrackId,
  onSelectTrack,
  bedukEnabled,
  onToggleBeduk,
  autoAdzanEnabled,
  onToggleAutoAdzan,
  onPlayAdzanTrack,
  batterySaver = false,
  onToggleBatterySaver,
}) => {
  const isNative = isNativeMobileApp();
  const [perm, setPerm] = useState<NotificationPermission | 'unsupported'>(() => {
    if (isNative) return 'default';
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });
  const [exactAllowed, setExactAllowed] = useState(true);
  const [feedback, setFeedback] = useState('');
  const [setupTab, setSetupTab] = useState<'adzan' | 'city'>('adzan');
  const [cityQuery, setCityQuery] = useState('');

  useEffect(() => {
    if (!isNative) return;
    void getNativeNotificationPermission().then((res) => setPerm(res));
    void isExactAlarmAllowed().then((ok) => setExactAllowed(ok));
  }, [isNative]);

  const filteredCities = useMemo(() => {
    const q = cityQuery.trim().toLowerCase();
    if (!q) return CITIES;
    return CITIES.filter(
      (c) => c.name.toLowerCase().includes(q) || c.province.toLowerCase().includes(q),
    );
  }, [cityQuery]);

  const handleEnableNotifications = async () => {
    const res = await requestBrowserNotificationPermission();
    setPerm(res);
    if (res === 'granted') {
      const sent = await dispatchIslamicNotification(
        'Luthfi Hijrah — Pengingat Aktif',
        'Notifikasi Adzan, Tilawah Subuh & Maghrib, Mengaji Harian, serta Doa Pagi & Sore telah aktif, dari Aplikasi Luthfi Hijrah.',
      );
      setFeedback(
        sent
          ? isNative
            ? 'Notifikasi HP aktif dan uji notifikasi bar atas sudah dikirim.'
            : 'Izin notifikasi browser aktif dan notifikasi uji telah dikirim.'
          : 'Izin aktif, namun sistem perangkat menahan pop-up notifikasi.',
      );
    } else if (res === 'denied') {
      setFeedback(
        isNative
          ? 'Izin notifikasi HP ditolak. Buka Pengaturan Aplikasi > Luthfi Hijrah > Notifikasi untuk mengaktifkan.'
          : 'Izin notifikasi ditolak browser. Aktifkan melalui ikon gembok di bilah alamat.',
      );
    } else {
      setFeedback('Perangkat ini tidak mendukung API notifikasi.');
    }
  };

  const handleRequestExactAlarm = async () => {
    const ok = await openExactAlarmSettings();
    setExactAllowed(ok);
    setFeedback(
      ok
        ? 'Izin Alarm & Pengingat tepat waktu aktif agar Adzan berbunyi tepat detik.'
        : 'Aktifkan opsi "Izinkan pengaturan alarm dan pengingat" di halaman pengaturan HP Anda.',
    );
  };

  const handleTestItem = async (
    title: string,
    body: string,
    silent = false,
    channel: 'adzan' | 'reminder' = 'reminder',
  ) => {
    if (perm !== 'granted') {
      const res = await requestBrowserNotificationPermission();
      setPerm(res);
    }
    const sent = await dispatchIslamicNotification(title, body, undefined, { silent, channel });
    setFeedback(
      sent
        ? `Notifikasi bar atas "${title}" berhasil dikirim.`
        : isNative
          ? 'Suara pengingat diputar (pastikan izin Notifikasi HP aktif di Pengaturan Aplikasi).'
          : 'Suara pengingat diputar (aktifkan izin notifikasi browser untuk pop-up sistem).',
    );
  };

  const handleTestRandomHadith = async (slot: 'Pagi' | 'Malam') => {
    if (perm !== 'granted') {
      const res = await requestBrowserNotificationPermission();
      setPerm(res);
    }
    const { sent, title, body } = await dispatchRandomHadithNotification(slot);
    setFeedback(
      sent
        ? `Terkirim ke bar atas: ${title} — ${body}`
        : `Contoh Hadits ${slot}: ${title} — ${body} (aktifkan izin notifikasi HP/browser untuk pop-up sistem).`,
    );
  };

  const schedules: Array<{
    key: 'quranSubuh' | 'quranMaghrib' | 'mengajiHarian' | 'doaPagi' | 'doaSore';
    timeKey: 'quranSubuhTime' | 'quranMaghribTime' | 'mengajiHarianTime' | 'doaPagiTime' | 'doaSoreTime';
    title: string;
    desc: string;
    sampleBody: string;
    reaction: MascotReaction;
  }> = [
    {
      key: 'quranSubuh',
      timeKey: 'quranSubuhTime',
      title: "Baca Al-Qur'an Ba'da Subuh",
      desc: 'Pengingat tilawah Al-Qur’an di waktu fajar yang penuh keberkahan.',
      sampleBody: "Waktunya tilawah Al-Qur'an Ba'da Subuh, dari Aplikasi Luthfi Hijrah.",
      reaction: 'quran',
    },
    {
      key: 'quranMaghrib',
      timeKey: 'quranMaghribTime',
      title: "Baca Al-Qur'an Ba'da Maghrib",
      desc: 'Pengingat membaca ayat suci Al-Qur’an antara Maghrib dan Isya.',
      sampleBody: "Saatnya melanjutkan bacaan Al-Qur'an Ba'da Maghrib Anda, dari Aplikasi Luthfi Hijrah.",
      reaction: 'quran',
    },
    {
      key: 'mengajiHarian',
      timeKey: 'mengajiHarianTime',
      title: 'Mengaji Harian (Iqra & Tajwid)',
      desc: 'Pengingat latihan makhraj huruf hijaiyah, Iqra, dan kaidah tajwid.',
      sampleBody: 'Ayo luangkan 10 menit belajar mengaji Iqra & Tajwid hari ini, dari Aplikasi Luthfi Hijrah.',
      reaction: 'spirit',
    },
    {
      key: 'doaPagi',
      timeKey: 'doaPagiTime',
      title: 'Dzikir & Doa Pagi',
      desc: 'Pengingat membaca doa perlindungan dan dzikir pagi sebelum beraktivitas.',
      sampleBody: 'Awali pagi dengan Dzikir & Doa Pagi agar senantiasa dalam lindungan Allah, dari Aplikasi Luthfi Hijrah.',
      reaction: 'doa',
    },
    {
      key: 'doaSore',
      timeKey: 'doaSoreTime',
      title: 'Dzikir & Doa Sore',
      desc: 'Pengingat membaca dzikir petang dan doa syukur menjelang malam.',
      sampleBody: 'Waktunya Dzikir & Doa Sore untuk ketenangan hati di penghujung hari, dari Aplikasi Luthfi Hijrah.',
      reaction: 'tasbih',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between rounded-2xl border border-emerald-900/15 bg-[#044E3B] p-6 text-white">
        <div className="flex items-center gap-3.5">
          <MascotSticker reaction="adzan" size="md" alt="Reaksi notifikasi adzan" />
          <div className="space-y-1">
            <h2 className="font-display text-3xl font-bold text-amber-100">
              Pengingat Ibadah &amp; Suara Adzan
            </h2>
            <p className="text-sm text-emerald-100/80 max-w-xl">
              Atur suara adzan MP3 &amp; alarm beduk 5 waktu, wilayah jadwal sholat, notifikasi
              tilawah Subuh &amp; Maghrib, mengaji harian, doa pagi-sore, serta hadits acak.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isNative && !exactAllowed && (
            <button
              type="button"
              onClick={() => void handleRequestExactAlarm()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-amber-300/60 bg-[#02382A] px-4 py-2.5 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Clock className="h-4 w-4 text-amber-300" />
              <span>Izinkan Alarm Tepat</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleEnableNotifications()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-xs font-semibold text-emerald-950 hover:bg-amber-400 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BellRing className="h-4 w-4" />
            <span>
              {perm === 'granted'
                ? isNative
                  ? 'Notifikasi HP Aktif'
                  : 'Notifikasi Browser Aktif'
                : isNative
                  ? 'Aktifkan Notifikasi HP'
                  : 'Aktifkan Notifikasi Browser'}
            </span>
          </button>
        </div>
      </div>

      {isNative && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-50/70 px-4 py-3 text-xs text-emerald-950 leading-relaxed">
          Tips Android: suara <strong>Beduk + Pengantar + Adzan</strong> diputar melalui jalur{' '}
          <strong>Alarm</strong> agar tetap berbunyi meski HP terkunci atau aplikasi ditutup. Pastikan{' '}
          <strong>Volume Alarm</strong> dinaikkan, izin <strong>Notifikasi</strong> &amp;{' '}
          <strong>Alarm &amp; Pengingat</strong> aktif, dan pembatasan baterai untuk{' '}
          <strong>Luthfi Hijrah</strong> dimatikan (terutama di HP vivo / Xiaomi / Oppo).
        </div>
      )}

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 text-emerald-700 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {onToggleBatterySaver && (
        <label className="flex items-center justify-between gap-4 rounded-2xl border border-emerald-900/10 bg-white p-5 cursor-pointer">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-950/5 text-emerald-800">
              <BatteryCharging className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-bold text-emerald-950">Mode Hemat Baterai APK</p>
              <p className="text-xs text-emerald-900/70">
                Menonaktifkan efek blur, mengurangi bayangan &amp; animasi, serta memperlambat detak jam agar baterai HP lebih awet.
              </p>
            </div>
          </div>
          <input
            type="checkbox"
            checked={batterySaver}
            onChange={(e) => onToggleBatterySaver(e.target.checked)}
            className="h-5 w-5 accent-emerald-800 cursor-pointer shrink-0"
          />
        </label>
      )}

      {/* Suara Adzan MP3, Alarm Beduk & Pilih Kota (pindahan dari Beranda) */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-medium text-amber-700">
              <Volume2 className="h-4 w-4" />
              <span>Pengaturan Suara Adzan &amp; Wilayah</span>
            </div>
            <h3 className="mt-0.5 font-display text-2xl font-bold text-emerald-950">
              {setupTab === 'adzan'
                ? 'Suara Adzan MP3 & Alarm Beduk'
                : 'Pilih Kota / Wilayah Jadwal Sholat'}
            </h3>
            <p className="text-xs text-emerald-900/70 mt-0.5">
              {setupTab === 'adzan'
                ? 'Aktif saat waktu sholat tiba (tersimpan offline di perangkat).'
                : `Kota aktif: ${selectedCity.name}, ${selectedCity.province}`}
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-emerald-950/5 p-1 self-start">
            <button
              type="button"
              onClick={() => setSetupTab('adzan')}
              className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                setupTab === 'adzan'
                  ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                  : 'text-emerald-900/75 hover:text-emerald-950'
              }`}
            >
              6 Suara Adzan
            </button>
            <button
              type="button"
              onClick={() => setSetupTab('city')}
              className={`min-h-[40px] rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                setupTab === 'city'
                  ? 'bg-[#044E3B] text-amber-100 shadow-sm'
                  : 'text-emerald-900/75 hover:text-emerald-950'
              }`}
            >
              Pilih Kota
            </button>
          </div>
        </div>

        {setupTab === 'adzan' ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex items-center justify-between rounded-xl border border-emerald-900/10 bg-emerald-50/50 p-3.5 cursor-pointer">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-emerald-950">Adzan Otomatis 5 Waktu</p>
                  <p className="text-[11px] text-emerald-900/70">Putar suara saat waktu sholat tiba</p>
                </div>
                <input
                  type="checkbox"
                  checked={autoAdzanEnabled}
                  onChange={(e) => onToggleAutoAdzan(e.target.checked)}
                  className="h-5 w-5 accent-emerald-800 cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between rounded-xl border border-emerald-900/10 bg-emerald-50/50 p-3.5 cursor-pointer">
                <div className="pr-3">
                  <p className="text-xs font-semibold text-emerald-950">Beduk + Suara Pengantar</p>
                  <p className="text-[11px] text-emerald-900/70">
                    Bunyi beduk &amp; pengantar sebelum adzan
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={bedukEnabled}
                  onChange={(e) => onToggleBeduk(e.target.checked)}
                  className="h-5 w-5 accent-emerald-800 cursor-pointer"
                />
              </label>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
              {ADZAN_TRACKS.map((track, idx) => {
                const selected = track.id === selectedTrackId;
                return (
                  <div
                    key={track.id}
                    className={`flex items-center justify-between gap-3 rounded-xl border p-3.5 transition-colors ${
                      selected
                        ? 'border-amber-500 bg-amber-50/60'
                        : 'border-emerald-900/10 hover:bg-emerald-50/40'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectTrack(track.id)}
                      className="flex flex-1 items-center gap-3 text-left cursor-pointer min-w-0"
                    >
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg font-mono text-xs font-bold ${
                          selected
                            ? 'bg-emerald-900 text-amber-300'
                            : 'bg-emerald-950/5 text-emerald-900'
                        }`}
                      >
                        0{idx + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-emerald-950 truncate">{track.name}</p>
                        <p className="text-xs text-emerald-900/65 truncate">
                          {track.muezzin} · {track.durationHint}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onSelectTrack(track.id);
                        onPlayAdzanTrack(track.url);
                      }}
                      className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-emerald-900/15 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-900 hover:text-white transition-colors shrink-0 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>Putar</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                value={cityQuery}
                onChange={(e) => setCityQuery(e.target.value)}
                placeholder="Cari kota (misal: Jakarta, Bandung, Surabaya, Makassar)..."
                className="flex-1 min-h-[44px] rounded-xl border border-emerald-900/15 px-3.5 py-2.5 text-sm text-emerald-950 focus:border-emerald-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={onDetectGps}
                disabled={gpsLoading}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#044E3B] px-4 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LocateFixed className={`h-4 w-4 ${gpsLoading ? 'animate-spin' : ''}`} />
                <span>{gpsLoading ? 'Deteksi GPS...' : 'Deteksi Lokasi GPS'}</span>
              </button>
            </div>
            <div className="max-h-64 overflow-y-auto divide-y divide-emerald-900/10 rounded-xl border border-emerald-900/10">
              {filteredCities.map((city) => {
                const active = city.id === selectedCity.id;
                return (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => onSelectCity(city)}
                    className={`flex w-full items-center justify-between px-4 py-3 text-left text-sm transition-colors cursor-pointer ${
                      active ? 'bg-emerald-900 text-white' : 'hover:bg-emerald-50 text-emerald-950'
                    }`}
                  >
                    <div>
                      <p className="font-semibold">{city.name}</p>
                      <p className={`text-xs ${active ? 'text-emerald-100/80' : 'text-emerald-900/60'}`}>
                        {city.province}
                      </p>
                    </div>
                    <span className={`font-mono text-xs ${active ? 'text-amber-300' : 'text-emerald-900/50'}`}>
                      {city.timeZone.replace('Asia/', '')}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Adzan 5 Waktu Notifikasi Card */}
      <div className="rounded-2xl border border-emerald-900/10 bg-white p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <MascotSticker reaction="adzan" size="sm" alt="Stiker notifikasi Adzan" />
          <div className="space-y-1">
            <h3 className="text-base font-bold text-emerald-950">Notifikasi &amp; Suara Adzan (5 Waktu)</h3>
            <p className="text-xs text-emerald-900/70">
              Mengirim notice dan memutar beduk + pengantar + suara adzan lengkap saat masuk waktu sholat.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {onTestFullAdzan && (
            <button
              type="button"
              onClick={() => {
                onTestFullAdzan();
                setFeedback('Notice bar atas dan suara Adzan uji telah dijalankan.');
              }}
              className="min-h-[40px] rounded-lg bg-[#044E3B] px-3 py-2 text-xs font-semibold text-amber-100 hover:bg-[#065F46] cursor-pointer"
            >
              Tes Notice + Adzan (HP)
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              void handleTestItem(
                'Waktu Sholat Telah Tiba — Luthfi Hijrah',
                'Mari bersiap menunaikan sholat fardhu tepat waktu.',
              )
            }
            className="min-h-[40px] rounded-lg border border-emerald-900/15 px-3 py-2 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
          >
            Tes Notice Saja
          </button>
          <input
            type="checkbox"
            checked={settings.adzanAlert}
            onChange={(e) => onChange({ ...settings, adzanAlert: e.target.checked })}
            className="h-5 w-5 accent-emerald-800 cursor-pointer"
          />
        </div>
      </div>

      {/* Custom Time Reminders */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {schedules.map((item) => (
          <div
            key={item.key}
            className="rounded-2xl border border-emerald-900/10 bg-white p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <MascotSticker reaction={item.reaction} size="sm" />
                <div>
                  <h3 className="text-base font-bold text-emerald-950">{item.title}</h3>
                  <p className="mt-1 text-xs text-emerald-900/70 leading-relaxed">{item.desc}</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings[item.key]}
                onChange={(e) => onChange({ ...settings, [item.key]: e.target.checked })}
                className="mt-1 h-5 w-5 accent-emerald-800 cursor-pointer shrink-0"
              />
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-emerald-900/10 pt-3.5">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-emerald-900">
                <Clock className="h-4 w-4 text-amber-600" />
                <span>Jam Pengingat:</span>
                <input
                  type="time"
                  value={settings[item.timeKey]}
                  onChange={(e) => onChange({ ...settings, [item.timeKey]: e.target.value })}
                  className="rounded-lg border border-emerald-900/15 px-2.5 py-1 font-mono text-xs text-emerald-950 focus:border-emerald-700 focus:outline-none"
                />
              </label>

              <button
                type="button"
                onClick={() => void handleTestItem(item.title, item.sampleBody)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-emerald-900/15 px-3 py-1.5 text-xs font-semibold text-emerald-900 hover:bg-emerald-50 cursor-pointer"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>Tes</span>
              </button>
            </div>
          </div>
        ))}

        {/* Random Pagi & Malam Hadith Reminders (Synced to 9 Kutubut Tis'ah Books) */}
        {(
          [
            {
              key: 'hadithPagi',
              timeKey: 'hadithPagiTime',
              slot: 'Pagi',
              title: 'Notice Hadits Acak Pagi',
              desc: 'Mengirimkan 1 riwayat hadits pilihan secara acak setiap pagi dari 9 kitab Kutubut Tis’ah.',
            },
            {
              key: 'hadithMalam',
              timeKey: 'hadithMalamTime',
              slot: 'Malam',
              title: 'Notice Hadits Acak Malam',
              desc: 'Mengirimkan 1 riwayat hadits pilihan secara acak setiap malam dari 9 kitab Kutubut Tis’ah.',
            },
          ] as const
        ).map((item) => (
          <div
            key={item.key}
            className="rounded-2xl border border-amber-500/35 bg-[#FCF9F0] p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3 min-w-0">
                <MascotSticker
                  reaction={item.slot === 'Pagi' ? 'grateful' : 'amazed'}
                  size="sm"
                />
                <div>
                  <h3 className="text-base font-bold text-emerald-950">{item.title}</h3>
                  <p className="mt-1 text-xs text-emerald-900/75 leading-relaxed">{item.desc}</p>
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings[item.key]}
                onChange={(e) => onChange({ ...settings, [item.key]: e.target.checked })}
                className="mt-1 h-5 w-5 accent-emerald-800 cursor-pointer shrink-0"
              />
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-amber-500/20 pt-3.5">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-emerald-900">
                <Clock className="h-4 w-4 text-amber-600" />
                <span>Jam Hadits {item.slot}:</span>
                <input
                  type="time"
                  value={settings[item.timeKey]}
                  onChange={(e) => onChange({ ...settings, [item.timeKey]: e.target.value })}
                  className="rounded-lg border border-emerald-900/15 bg-white px-2.5 py-1 font-mono text-xs text-emerald-950 focus:border-emerald-700 focus:outline-none"
                />
              </label>

              <button
                type="button"
                onClick={() => void handleTestRandomHadith(item.slot)}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#044E3B] px-3 py-1.5 text-xs font-semibold text-amber-100 hover:bg-[#065F46] cursor-pointer whitespace-nowrap"
              >
                <Bell className="h-3.5 w-3.5" />
                <span>Tes Hadits Acak</span>
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
