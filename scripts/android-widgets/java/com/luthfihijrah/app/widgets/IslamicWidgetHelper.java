package com.luthfihijrah.app.widgets;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Path;
import android.os.Build;
import com.luthfihijrah.app.MainActivity;
import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.TimeZone;
import org.json.JSONArray;
import org.json.JSONObject;

public final class IslamicWidgetHelper {
  public static final String PREFS_NAME = "luthfi_widget_prefs";
  public static final String KEY_CITY_NAME = "city_name";
  public static final String KEY_CITY_PROVINCE = "city_province";
  public static final String KEY_LAT = "city_lat";
  public static final String KEY_LNG = "city_lng";
  public static final String KEY_TZ = "city_tz";
  public static final String KEY_DAILY_MODE = "daily_mode";
  public static final String KEY_DAILY_SALT = "daily_salt";
  public static final String KEY_DAILY_DATE = "daily_date";
  public static final String KEY_QURAN_SURAH_NUM = "quran_surah_num";
  public static final String KEY_QURAN_SURAH_NAME = "quran_surah_name";
  public static final String KEY_QURAN_AYAH_NUM = "quran_ayah_num";
  public static final String KEY_QURAN_ARABIC = "quran_arabic";
  public static final String KEY_QURAN_TRANSLATION = "quran_translation";
  public static final String KEY_QIBLA_LIVE_ENABLED = "qibla_live_enabled";
  public static final String KEY_QIBLA_LAST_HEADING = "qibla_last_heading";

  public static final String ACTION_DAILY_WIDGET_UPDATE = "com.luthfihijrah.app.ACTION_DAILY_WIDGET_UPDATE";
  public static final String ACTION_TOGGLE_QIBLA_LIVE = "com.luthfihijrah.app.ACTION_TOGGLE_QIBLA_LIVE";
  public static final String ACTION_REFRESH_QIBLA = "com.luthfihijrah.app.ACTION_REFRESH_QIBLA";

  private static final double KAABA_LAT = 21.422487;
  private static final double KAABA_LNG = 39.826206;

  private static final String[] HIJRI_MONTHS = {
    "Muharram", "Safar", "Rabi'ul Awal", "Rabi'ul Akhir",
    "Jumadil Awal", "Jumadil Akhir", "Rajab", "Sya'ban",
    "Ramadhan", "Syawal", "Dzulqa'dah", "Dzulhijjah"
  };

  private static final String[] INDO_WEEKDAYS = {
    "Minggu", "Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu"
  };

  private static final String[] INDO_MONTHS = {
    "Januari", "Februari", "Maret", "April", "Mei", "Juni",
    "Juli", "Agustus", "September", "Oktober", "November", "Desember"
  };

  private static final String[] SURAH_NAMES = {
    "", "Al-Fatihah", "Al-Baqarah", "Ali Imran", "An-Nisa", "Al-Maidah", "Al-An'am", "Al-A'raf",
    "Al-Anfal", "At-Taubah", "Yunus", "Hud", "Yusuf", "Ar-Ra'd", "Ibrahim", "Al-Hijr", "An-Nahl",
    "Al-Isra", "Al-Kahfi", "Maryam", "Taha", "Al-Anbiya", "Al-Hajj", "Al-Mu'minun", "An-Nur",
    "Al-Furqan", "Asy-Syu'ara", "An-Naml", "Al-Qashash", "Al-'Ankabut", "Ar-Rum", "Luqman",
    "As-Sajdah", "Al-Ahzab", "Saba'", "Fathir", "Yasin", "Ash-Shaffat", "Shad", "Az-Zumar",
    "Ghafir", "Fushshilat", "Asy-Syura", "Az-Zukhruf", "Ad-Dukhan", "Al-Jatsiyah", "Al-Ahqaf",
    "Muhammad", "Al-Fath", "Al-Hujurat", "Qaf", "Adz-Dzariyat", "Ath-Thur", "An-Najm",
    "Al-Qamar", "Ar-Rahman", "Al-Waqi'ah", "Al-Hadid", "Al-Mujadilah", "Al-Hasyr",
    "Al-Mumtahanah", "Ash-Shaff", "Al-Jumu'ah", "Al-Munafiqun", "At-Taghabun", "Ath-Thalaq",
    "At-Tahrim", "Al-Mulk", "Al-Qalam", "Al-Haqqah", "Al-Ma'arij", "Nuh", "Al-Jin",
    "Al-Muzzammil", "Al-Muddatstsir", "Al-Qiyamah", "Al-Insan", "Al-Mursalat", "An-Naba'",
    "An-Nazi'at", "'Abasa", "At-Takwir", "Al-Infithar", "Al-Muthaffifin", "Al-Insyiqaq",
    "Al-Buruj", "Ath-Thariq", "Al-A'la", "Al-Ghasyiyah", "Al-Fajr", "Al-Balad", "Asy-Syams",
    "Al-Lail", "Adh-Dhuha", "Al-Insyirah", "At-Tin", "Al-'Alaq", "Al-Qadr", "Al-Bayyinah",
    "Az-Zalzalah", "Al-'Adiyat", "Al-Qari'ah", "At-Takatsur", "Al-'Ashr", "Al-Humazah",
    "Al-Fil", "Quraisy", "Al-Ma'un", "Al-Kautsar", "Al-Kafirun", "An-Nashr", "Al-Lahab",
    "Al-Ikhlas", "Al-Falaq", "An-Nas"
  };

  private IslamicWidgetHelper() {}

  public static String toQuranicSukun(String text) {
    if (text == null) return "";
    return text.replace('\u0652', '\u06E1');
  }

  public static PendingIntent createLaunchAppIntent(Context ctx, int requestCode) {
    Intent intent = new Intent(ctx, MainActivity.class);
    intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }
    return PendingIntent.getActivity(ctx, requestCode, intent, flags);
  }

  public static void updateAllWidgets(Context ctx) {
    AppWidgetManager manager = AppWidgetManager.getInstance(ctx);
    int[] adzanIds = manager.getAppWidgetIds(new ComponentName(ctx, AdzanWidgetProvider.class));
    for (int id : adzanIds) {
      AdzanWidgetProvider.updateAppWidget(ctx, manager, id);
    }
    int[] calIds = manager.getAppWidgetIds(new ComponentName(ctx, CalendarWidgetProvider.class));
    for (int id : calIds) {
      CalendarWidgetProvider.updateAppWidget(ctx, manager, id);
    }
    int[] dailyIds = manager.getAppWidgetIds(new ComponentName(ctx, DailyVerseWidgetProvider.class));
    for (int id : dailyIds) {
      DailyVerseWidgetProvider.updateAppWidget(ctx, manager, id);
    }
    int[] qiblaIds = manager.getAppWidgetIds(new ComponentName(ctx, QiblaWidgetProvider.class));
    for (int id : qiblaIds) {
      QiblaWidgetProvider.updateAppWidget(ctx, manager, id);
    }
    int[] quranIds = manager.getAppWidgetIds(new ComponentName(ctx, QuranWidgetProvider.class));
    for (int id : quranIds) {
      QuranWidgetProvider.updateAppWidget(ctx, manager, id);
    }
    int[] pegonIds = manager.getAppWidgetIds(new ComponentName(ctx, PegonWidgetProvider.class));
    for (int id : pegonIds) {
      PegonWidgetProvider.updateAppWidget(ctx, manager, id);
    }
  }

  public static void scheduleDailyRefresh(Context ctx) {
    try {
      AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
      if (am == null) return;
      Intent intent = new Intent(ctx, WidgetRefreshReceiver.class);
      intent.setAction(ACTION_DAILY_WIDGET_UPDATE);
      int flags = PendingIntent.FLAG_UPDATE_CURRENT;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        flags |= PendingIntent.FLAG_IMMUTABLE;
      }
      PendingIntent pi = PendingIntent.getBroadcast(ctx, 4401, intent, flags);

      Calendar next = Calendar.getInstance();
      next.add(Calendar.DAY_OF_YEAR, 1);
      next.set(Calendar.HOUR_OF_DAY, 0);
      next.set(Calendar.MINUTE, 1);
      next.set(Calendar.SECOND, 0);

      am.setInexactRepeating(
          AlarmManager.RTC,
          next.getTimeInMillis(),
          AlarmManager.INTERVAL_HALF_HOUR,
          pi);
    } catch (Exception ignored) {
    }
  }

  public static class CityConfig {
    public final String name;
    public final double lat;
    public final double lng;
    public final String timeZone;

    public CityConfig(String name, double lat, double lng, String timeZone) {
      this.name = name;
      this.lat = lat;
      this.lng = lng;
      this.timeZone = timeZone;
    }
  }

  public static CityConfig getSavedCity(Context ctx) {
    SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    String name = prefs.getString(KEY_CITY_NAME, "DKI Jakarta");
    double lat = prefs.getFloat(KEY_LAT, -6.2088f);
    double lng = prefs.getFloat(KEY_LNG, 106.8456f);
    String tz = prefs.getString(KEY_TZ, "Asia/Jakarta");
    return new CityConfig(name, lat, lng, tz);
  }

  // ---- Prayer Time Astronomical Calculator (Singapore / Kemenag: Fajr 20°, Isha 18°, Shafi Asr) ----

  public static class PrayerSummary {
    public String fajr;
    public String dhuhr;
    public String asr;
    public String maghrib;
    public String isha;
    public String nextName;
    public String nextTime;
    public int nextIndex; // 0..4 or -1 if tomorrow fajr
  }

  private static double fixAngle(double a) {
    a = a - 360.0 * Math.floor(a / 360.0);
    return a < 0 ? a + 360.0 : a;
  }

  private static double fixHour(double a) {
    a = a - 24.0 * Math.floor(a / 24.0);
    return a < 0 ? a + 24.0 : a;
  }

  private static String formatDecimalHour(double hours) {
    double fixed = fixHour(hours + 0.5 / 60.0);
    int h = (int) Math.floor(fixed);
    int m = (int) Math.floor((fixed - h) * 60.0);
    return String.format(Locale.US, "%02d:%02d", h, m);
  }

  private static double computeMidDay(double jd, double t) {
    double d = jd - 2451545.0 + t;
    double g = Math.toRadians(fixAngle(357.529 + 0.98560028 * d));
    double q = fixAngle(280.459 + 0.98564736 * d);
    double L = Math.toRadians(fixAngle(q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)));
    double e = Math.toRadians(23.439 - 0.00000036 * d);
    double ra = Math.toDegrees(Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L))) / 15.0;
    return fixHour(q / 15.0 - fixHour(ra));
  }

  private static double sunDeclination(double jd, double t) {
    double d = jd - 2451545.0 + t;
    double g = Math.toRadians(fixAngle(357.529 + 0.98560028 * d));
    double q = fixAngle(280.459 + 0.98564736 * d);
    double L = Math.toRadians(fixAngle(q + 1.915 * Math.sin(g) + 0.020 * Math.sin(2 * g)));
    double e = Math.toRadians(23.439 - 0.00000036 * d);
    return Math.toDegrees(Math.asin(Math.sin(e) * Math.sin(L)));
  }

  private static double sunAngleTime(double jd, double t, double lat, double angle, boolean ccw) {
    double decl = Math.toRadians(sunDeclination(jd, t));
    double latRad = Math.toRadians(lat);
    double noon = 12.0 + computeMidDay(jd, t);
    double num = -Math.sin(Math.toRadians(angle)) - Math.sin(decl) * Math.sin(latRad);
    double den = Math.cos(decl) * Math.cos(latRad);
    double cosVal = Math.max(-1.0, Math.min(1.0, num / den));
    double tDiff = Math.toDegrees(Math.acos(cosVal)) / 15.0;
    return noon + (ccw ? -tDiff : tDiff);
  }

  private static double asrTime(double jd, double t, double lat) {
    double decl = Math.toRadians(sunDeclination(jd, t));
    double latRad = Math.toRadians(lat);
    double angle = -Math.toDegrees(Math.atan(1.0 / (1.0 + Math.tan(Math.abs(latRad - decl)))));
    return sunAngleTime(jd, t, lat, angle, false);
  }

  private static double toJulianDate(int year, int month, int day) {
    if (month <= 2) {
      year -= 1;
      month += 12;
    }
    double A = Math.floor(year / 100.0);
    double B = 2 - A + Math.floor(A / 4.0);
    return Math.floor(365.25 * (year + 4716)) + Math.floor(30.6001 * (month + 1)) + day + B - 1524.5;
  }

  public static PrayerSummary computeTodayPrayers(CityConfig city) {
    TimeZone tz = TimeZone.getTimeZone(city.timeZone);
    Calendar cal = Calendar.getInstance(tz);
    double tzHours = tz.getOffset(cal.getTimeInMillis()) / 3600000.0;
    double jd = toJulianDate(cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1, cal.get(Calendar.DAY_OF_MONTH))
        - city.lng / (15.0 * 24.0);

    double shift = tzHours - city.lng / 15.0;
    double ihtiyat = 2.0 / 60.0; // standard 2-minute Indonesian precaution

    double fajrH = sunAngleTime(jd, 5.0 / 24.0, city.lat, 20.0, true) + shift + ihtiyat;
    double dhuhrH = 12.0 + computeMidDay(jd, 12.0 / 24.0) + shift + ihtiyat;
    double asrH = asrTime(jd, 15.0 / 24.0, city.lat) + shift + ihtiyat;
    double maghribH = sunAngleTime(jd, 18.0 / 24.0, city.lat, 0.833, false) + shift + ihtiyat;
    double ishaH = sunAngleTime(jd, 19.5 / 24.0, city.lat, 18.0, false) + shift + ihtiyat;

    PrayerSummary s = new PrayerSummary();
    s.fajr = formatDecimalHour(fajrH);
    s.dhuhr = formatDecimalHour(dhuhrH);
    s.asr = formatDecimalHour(asrH);
    s.maghrib = formatDecimalHour(maghribH);
    s.isha = formatDecimalHour(ishaH);

    double nowHours = cal.get(Calendar.HOUR_OF_DAY) + cal.get(Calendar.MINUTE) / 60.0;
    double[] times = {fixHour(fajrH), fixHour(dhuhrH), fixHour(asrH), fixHour(maghribH), fixHour(ishaH)};
    String[] names = {"Subuh", "Dzuhur", "Ashar", "Maghrib", "Isya"};
    String[] strs = {s.fajr, s.dhuhr, s.asr, s.maghrib, s.isha};

    s.nextName = "Subuh";
    s.nextTime = s.fajr;
    s.nextIndex = 0;
    for (int i = 0; i < times.length; i++) {
      if (times[i] > nowHours) {
        s.nextName = names[i];
        s.nextTime = strs[i];
        s.nextIndex = i;
        return s;
      }
    }
    return s;
  }

  public static class PrayerEpoch {
    public final String label;
    public final long epochMs;

    public PrayerEpoch(String label, long epochMs) {
      this.label = label;
      this.epochMs = epochMs;
    }
  }

  public static List<PrayerEpoch> computePrayerEpochsForDayOffset(CityConfig city, int dayOffset) {
    List<PrayerEpoch> results = new ArrayList<>();
    TimeZone tz = TimeZone.getTimeZone(city.timeZone);
    Calendar cal = Calendar.getInstance(tz);
    cal.add(Calendar.DAY_OF_YEAR, dayOffset);
    double tzHours = tz.getOffset(cal.getTimeInMillis()) / 3600000.0;
    double jd = toJulianDate(cal.get(Calendar.YEAR), cal.get(Calendar.MONTH) + 1, cal.get(Calendar.DAY_OF_MONTH))
        - city.lng / (15.0 * 24.0);

    double shift = tzHours - city.lng / 15.0;
    double ihtiyat = 2.0 / 60.0;

    double fajrH = fixHour(sunAngleTime(jd, 5.0 / 24.0, city.lat, 20.0, true) + shift + ihtiyat);
    double dhuhrH = fixHour(12.0 + computeMidDay(jd, 12.0 / 24.0) + shift + ihtiyat);
    double asrH = fixHour(asrTime(jd, 15.0 / 24.0, city.lat) + shift + ihtiyat);
    double maghribH = fixHour(sunAngleTime(jd, 18.0 / 24.0, city.lat, 0.833, false) + shift + ihtiyat);
    double ishaH = fixHour(sunAngleTime(jd, 19.5 / 24.0, city.lat, 18.0, false) + shift + ihtiyat);

    String[] names = {"Subuh", "Dzuhur", "Ashar", "Maghrib", "Isya"};
    double[] hoursArr = {fajrH, dhuhrH, asrH, maghribH, ishaH};

    for (int i = 0; i < names.length; i++) {
      double fixed = fixHour(hoursArr[i] + 0.5 / 60.0);
      int hh = (int) Math.floor(fixed);
      int mm = (int) Math.floor((fixed - hh) * 60.0);
      Calendar tCal = Calendar.getInstance(tz);
      tCal.set(Calendar.YEAR, cal.get(Calendar.YEAR));
      tCal.set(Calendar.MONTH, cal.get(Calendar.MONTH));
      tCal.set(Calendar.DAY_OF_MONTH, cal.get(Calendar.DAY_OF_MONTH));
      tCal.set(Calendar.HOUR_OF_DAY, hh);
      tCal.set(Calendar.MINUTE, mm);
      tCal.set(Calendar.SECOND, 0);
      tCal.set(Calendar.MILLISECOND, 0);
      results.add(new PrayerEpoch(names[i], tCal.getTimeInMillis()));
    }
    return results;
  }

  // ---- Hijri & Masehi Calendar ----

  public static class CalendarInfo {
    public String indoDate;
    public String hijriFormatted;
    public String hijriDayStr;
    public String hijriMonthShort;
    public String note;
  }

  public static CalendarInfo getTodayCalendarInfo() {
    Calendar cal = Calendar.getInstance(TimeZone.getTimeZone("Asia/Jakarta"));
    int dow = cal.get(Calendar.DAY_OF_WEEK); // 1=Sun .. 7=Sat
    String weekday = INDO_WEEKDAYS[Math.max(0, Math.min(6, dow - 1))];
    String monthIndo = INDO_MONTHS[cal.get(Calendar.MONTH)];
    int gDay = cal.get(Calendar.DAY_OF_MONTH);
    int gYear = cal.get(Calendar.YEAR);

    CalendarInfo info = new CalendarInfo();
    info.indoDate = weekday + ", " + gDay + " " + monthIndo + " " + gYear;

    int hDay;
    int hMonth;
    int hYear;

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
      android.icu.util.Calendar ic = android.icu.util.Calendar.getInstance(
          android.icu.util.TimeZone.getTimeZone("Asia/Jakarta"),
          new android.icu.util.ULocale("en@calendar=islamic-umalqura"));
      ic.setTimeInMillis(cal.getTimeInMillis());
      hDay = ic.get(android.icu.util.Calendar.DAY_OF_MONTH);
      hMonth = ic.get(android.icu.util.Calendar.MONTH) + 1;
      hYear = ic.get(android.icu.util.Calendar.YEAR);
    } else {
      int[] fallback = gregorianToHijriFallback(gYear, cal.get(Calendar.MONTH) + 1, gDay);
      hYear = fallback[0];
      hMonth = fallback[1];
      hDay = fallback[2];
    }

    String hMonthName = HIJRI_MONTHS[Math.max(0, Math.min(11, hMonth - 1))];
    info.hijriDayStr = String.valueOf(hDay);
    info.hijriMonthShort = hMonthName.length() > 6 ? hMonthName.substring(0, 6) : hMonthName;
    info.hijriFormatted = hDay + " " + hMonthName + " " + hYear + " H";

    if (hMonth == 9 && hDay == 1) {
      info.note = "Awal Bulan Ramadhan · Selamat Menunaikan Ibadah Puasa";
    } else if (hMonth == 10 && hDay == 1) {
      info.note = "Hari Raya Idul Fitri 1 Syawal";
    } else if (hMonth == 12 && hDay == 9) {
      info.note = "Puasa Sunnah Arafah 9 Dzulhijjah";
    } else if (hMonth == 12 && hDay == 10) {
      info.note = "Hari Raya Idul Adha 10 Dzulhijjah";
    } else if (hDay >= 13 && hDay <= 15) {
      info.note = "Jadwal Puasa Sunnah Ayyamul Bidh";
    } else if (dow == Calendar.MONDAY) {
      info.note = "Puasa Sunnah Hari Senin";
    } else if (dow == Calendar.THURSDAY) {
      info.note = "Puasa Sunnah Hari Kamis";
    } else if (dow == Calendar.FRIDAY) {
      info.note = "Hari Jumat · Perbanyak Shalawat & Surah Al-Kahfi";
    } else {
      info.note = "Jaga sholat lima waktu, dzikir pagi-petang & tilawah";
    }

    return info;
  }

  private static int[] gregorianToHijriFallback(int y, int m, int d) {
    if (m < 3) {
      y -= 1;
      m += 12;
    }
    int a = y / 100;
    int b = 2 - a + (a / 4);
    if (y < 1583) b = 0;
    int jd = (int) (Math.floor(365.25 * (y + 4716)) + Math.floor(30.6001 * (m + 1)) + d + b - 1524);
    int l = jd - 1948440 + 10632;
    int n = (l - 1) / 10631;
    int l2 = l - 10631 * n + 354;
    int j = ((10985 - l2) / 5316) * ((50 * l2) / 17719) + (l2 / 5670) * ((43 * l2) / 15238);
    int l3 = l2 - ((30 - j) / 15) * ((17719 * j) / 50) - (j / 16) * ((15238 * j) / 43) + 29;
    int hMonth = (24 * l3) / 709;
    int hDay = l3 - (709 * hMonth) / 24;
    int hYear = 30 * n + j - 30;
    return new int[]{hYear, hMonth, hDay};
  }

  // ---- Qibla Bearing & Compass Bitmap ----

  public static class QiblaInfo {
    public double bearingDeg;
    public long distanceKm;
    public String cardinal;
  }

  public static QiblaInfo computeQibla(double lat, double lng) {
    double phiK = Math.toRadians(KAABA_LAT);
    double lamK = Math.toRadians(KAABA_LNG);
    double phi = Math.toRadians(lat);
    double lam = Math.toRadians(lng);
    double psi = Math.atan2(
        Math.sin(lamK - lam),
        Math.cos(phi) * Math.tan(phiK) - Math.sin(phi) * Math.cos(lamK - lam));
    double deg = fixAngle(Math.toDegrees(psi));

    double dLat = phiK - phi;
    double dLng = lamK - lam;
    double a = Math.pow(Math.sin(dLat / 2.0), 2)
        + Math.cos(phi) * Math.cos(phiK) * Math.pow(Math.sin(dLng / 2.0), 2);
    double dist = 6371.0 * 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(1.0 - a));

    String[] dirs = {"Utara", "Timur Laut", "Timur", "Tenggara", "Selatan", "Barat Daya", "Barat", "Barat Laut"};
    QiblaInfo qi = new QiblaInfo();
    qi.bearingDeg = deg;
    qi.distanceKm = Math.round(dist);
    qi.cardinal = dirs[((int) Math.round(deg / 45.0)) % 8];
    return qi;
  }

  public static double normalizeSigned180(double deg) {
    double d = ((deg + 180.0) % 360.0 + 360.0) % 360.0 - 180.0;
    return d;
  }

  public static boolean isQiblaLiveEnabled(Context ctx) {
    SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    return prefs.getBoolean(KEY_QIBLA_LIVE_ENABLED, true);
  }

  public static boolean hasQiblaWidgets(Context ctx) {
    try {
      AppWidgetManager manager = AppWidgetManager.getInstance(ctx);
      int[] ids = manager.getAppWidgetIds(new ComponentName(ctx, QiblaWidgetProvider.class));
      return ids != null && ids.length > 0;
    } catch (Exception ignored) {
      return false;
    }
  }

  public static Bitmap createQiblaCompassBitmap(double bearingDeg) {
    return createQiblaCompassBitmap(bearingDeg, 0.0, false);
  }

  public static Bitmap createQiblaCompassBitmap(double bearingDeg, double headingDeg, boolean hasHeading) {
    int size = 220;
    Bitmap bmp = Bitmap.createBitmap(size, size, Bitmap.Config.ARGB_8888);
    Canvas canvas = new Canvas(bmp);
    float cx = size / 2f;
    float cy = size / 2f;
    float r = size * 0.43f;

    boolean isAligned = hasHeading && Math.abs(normalizeSigned180(bearingDeg - headingDeg)) <= 6.0;
    int ringColor = Color.parseColor(isAligned ? "#34D399" : "#D4AF37");
    int needleColor = Color.parseColor(isAligned ? "#34D399" : "#FBBF24");

    // Static top phone-heading reference marker
    Paint topRefPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    topRefPaint.setColor(Color.parseColor(isAligned ? "#34D399" : "#FEF3C7"));
    Path topRef = new Path();
    topRef.moveTo(cx, cy - r - 12f);
    topRef.lineTo(cx - 7f, cy - r - 2f);
    topRef.lineTo(cx + 7f, cy - r - 2f);
    topRef.close();
    canvas.drawPath(topRef, topRefPaint);

    // Compass dial background
    Paint bgPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    bgPaint.setColor(Color.parseColor("#022C22"));
    canvas.drawCircle(cx, cy, r, bgPaint);

    // Outer & inner decorative rings
    Paint ringPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    ringPaint.setStyle(Paint.Style.STROKE);
    ringPaint.setStrokeWidth(5f);
    ringPaint.setColor(ringColor);
    canvas.drawCircle(cx, cy, r, ringPaint);

    Paint innerRingPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    innerRingPaint.setStyle(Paint.Style.STROKE);
    innerRingPaint.setStrokeWidth(1.6f);
    innerRingPaint.setColor(Color.parseColor("#1D5E4C"));
    canvas.drawCircle(cx, cy, r * 0.72f, innerRingPaint);

    // Layer 1: Rotating North-Up Compass Rose (rotates by -headingDeg so U points to physical North)
    float dialRotation = hasHeading ? (float) (-headingDeg) : 0f;
    canvas.save();
    canvas.rotate(dialRotation, cx, cy);

    Paint tickPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    tickPaint.setColor(Color.parseColor("#6EE7B7"));
    tickPaint.setStrokeWidth(2f);
    for (int deg = 0; deg < 360; deg += 30) {
      if (deg % 90 == 0) continue;
      canvas.save();
      canvas.rotate(deg, cx, cy);
      canvas.drawLine(cx, cy - r + 5f, cx, cy - r + 13f, tickPaint);
      canvas.restore();
    }

    Paint northTrianglePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    northTrianglePaint.setColor(Color.parseColor("#F87171"));
    Path nTri = new Path();
    nTri.moveTo(cx, cy - r + 4f);
    nTri.lineTo(cx - 6f, cy - r + 14f);
    nTri.lineTo(cx + 6f, cy - r + 14f);
    nTri.close();
    canvas.drawPath(nTri, northTrianglePaint);

    Paint textPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    textPaint.setColor(Color.parseColor("#FCA5A5"));
    textPaint.setTextSize(20f);
    textPaint.setTextAlign(Paint.Align.CENTER);
    textPaint.setFakeBoldText(true);
    canvas.drawText("U", cx, cy - r + 33f, textPaint);

    textPaint.setColor(Color.parseColor("#D1FAE5"));
    textPaint.setTextSize(17f);
    canvas.drawText("S", cx, cy + r - 13f, textPaint);
    canvas.drawText("T", cx + r - 19f, cy + 6f, textPaint);
    canvas.drawText("B", cx - r + 19f, cy + 6f, textPaint);
    canvas.restore();

    // Layer 2: Direct Qibla Needle (rotates to bearingDeg - headingDeg so arrow always points to Ka'bah)
    float arrowRotation = hasHeading ? (float) (bearingDeg - headingDeg) : (float) bearingDeg;
    canvas.save();
    canvas.rotate(arrowRotation, cx, cy);

    Paint tailPaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    tailPaint.setColor(Color.parseColor("#1D5E4C"));
    tailPaint.setStrokeWidth(5f);
    tailPaint.setStrokeCap(Paint.Cap.ROUND);
    canvas.drawLine(cx, cy, cx, cy + r * 0.42f, tailPaint);

    Paint needlePaint = new Paint(Paint.ANTI_ALIAS_FLAG);
    needlePaint.setColor(needleColor);
    needlePaint.setStrokeWidth(7f);
    needlePaint.setStrokeCap(Paint.Cap.ROUND);
    canvas.drawLine(cx, cy, cx, cy - r + 34f, needlePaint);

    Path arrow = new Path();
    arrow.moveTo(cx, cy - r + 14f);
    arrow.lineTo(cx - 14f, cy - r + 40f);
    arrow.lineTo(cx + 14f, cy - r + 40f);
    arrow.close();
    canvas.drawPath(arrow, needlePaint);
    canvas.restore();

    // Center pivot cap
    Paint dotOuter = new Paint(Paint.ANTI_ALIAS_FLAG);
    dotOuter.setColor(needleColor);
    canvas.drawCircle(cx, cy, 10f, dotOuter);
    Paint dotInner = new Paint(Paint.ANTI_ALIAS_FLAG);
    dotInner.setColor(Color.parseColor("#022C22"));
    canvas.drawCircle(cx, cy, 4f, dotInner);

    return bmp;
  }

  // ---- Daily Random Ayat Al-Qur'an / Hadits / Doa ----

  public static class DailyInspiration {
    public String header;
    public String source;
    public String arabic;
    public String translation;
  }

  private static String readAssetText(Context ctx, String assetPath) {
    try (InputStream is = ctx.getAssets().open(assetPath);
         BufferedReader reader = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
      StringBuilder sb = new StringBuilder();
      String line;
      while ((line = reader.readLine()) != null) {
        sb.append(line);
      }
      return sb.toString();
    } catch (Exception e) {
      return null;
    }
  }

  private static int stableHash(String s) {
    int h = 0x811c9dc5;
    for (int i = 0; i < s.length(); i++) {
      h ^= s.charAt(i);
      h *= 0x01000193;
    }
    return h & 0x7fffffff;
  }

  public static DailyInspiration getTodayInspiration(Context ctx) {
    SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    String todayKey = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
    String storedDate = prefs.getString(KEY_DAILY_DATE, "");
    int mode;
    int salt;
    if (!todayKey.equals(storedDate)) {
      mode = stableHash("mode-" + todayKey) % 3;
      salt = 0;
      prefs.edit()
          .putString(KEY_DAILY_DATE, todayKey)
          .putInt(KEY_DAILY_MODE, mode)
          .putInt(KEY_DAILY_SALT, 0)
          .apply();
    } else {
      mode = prefs.getInt(KEY_DAILY_MODE, stableHash("mode-" + todayKey) % 3);
      salt = prefs.getInt(KEY_DAILY_SALT, 0);
    }

    int pickSeed = stableHash(todayKey + "-" + mode + "-" + salt);

    if (mode == 0) {
      String raw = readAssetText(ctx, "public/data/quran-core.json");
      if (raw != null) {
        try {
          JSONObject obj = new JSONObject(raw);
          List<DailyInspiration> pool = new ArrayList<>();
          Iterator<String> keys = obj.keys();
          while (keys.hasNext()) {
            String surahStr = keys.next();
            int sNum = Integer.parseInt(surahStr);
            String sName = (sNum >= 1 && sNum < SURAH_NAMES.length) ? SURAH_NAMES[sNum] : ("Surah " + sNum);
            JSONArray ayahs = obj.getJSONArray(surahStr);
            for (int i = 0; i < ayahs.length(); i++) {
              JSONObject a = ayahs.getJSONObject(i);
              String ind = a.optString("teksIndonesia", "");
              String arb = a.optString("teksArab", "");
              if (!ind.isEmpty() && !arb.isEmpty() && ind.length() <= 220) {
                DailyInspiration item = new DailyInspiration();
                item.header = "Ayat Harian · Al-Qur'an";
                item.source = "QS. " + sName + ": " + a.optInt("nomorAyat", 1);
                item.arabic = toQuranicSukun(arb);
                item.translation = ind;
                pool.add(item);
              }
            }
          }
          if (!pool.isEmpty()) {
            return pool.get(pickSeed % pool.size());
          }
        } catch (Exception ignored) {
        }
      }
      DailyInspiration fb = new DailyInspiration();
      fb.header = "Ayat Harian · Al-Qur'an";
      fb.source = "QS. Al-Insyirah: 5";
      fb.arabic = toQuranicSukun("فَاِنَّ مَعَ الْعُسْرِ يُسْرًاۙ");
      fb.translation = "Maka, sesungguhnya beserta kesulitan ada kemudahan.";
      return fb;
    } else if (mode == 1) {
      String raw = readAssetText(ctx, "public/data/hadith-notice-pool.json");
      if (raw != null) {
        try {
          JSONArray arr = new JSONArray(raw);
          if (arr.length() > 0) {
            JSONObject h = arr.getJSONObject(pickSeed % arr.length());
            DailyInspiration item = new DailyInspiration();
            item.header = "Hadits Harian · Kutubut Tis'ah";
            item.source = h.optString("narrator", "Hadits Pilihan") + " · " + h.optString("book", "");
            item.arabic = "";
            String tr = h.optString("translation", "");
            item.translation = tr.length() > 210 ? tr.substring(0, 207) + "…" : tr;
            return item;
          }
        } catch (Exception ignored) {
        }
      }
      DailyInspiration fb = new DailyInspiration();
      fb.header = "Hadits Harian · Kutubut Tis'ah";
      fb.source = "HR. Bukhari No. 1";
      fb.arabic = "";
      fb.translation = "Semua perbuatan tergantung niatnya, dan setiap orang tergantung apa yang diniatkannya.";
      return fb;
    } else {
      String raw = readAssetText(ctx, "public/data/doa-1000.json");
      if (raw != null) {
        try {
          JSONArray arr = new JSONArray(raw);
          List<DailyInspiration> pool = new ArrayList<>();
          for (int i = 0; i < arr.length(); i++) {
            JSONObject d = arr.getJSONObject(i);
            String tr = d.optString("translation", "");
            String arb = d.optString("arabic", "");
            if (!tr.isEmpty() && !arb.isEmpty() && tr.length() <= 210) {
              DailyInspiration item = new DailyInspiration();
              item.header = "Doa Harian · " + d.optString("title", "Doa Pilihan");
              item.source = d.optString("source", "Doa Mustajab");
              item.arabic = toQuranicSukun(arb);
              item.translation = tr;
              pool.add(item);
            }
          }
          if (!pool.isEmpty()) {
            return pool.get(pickSeed % pool.size());
          }
        } catch (Exception ignored) {
        }
      }
      DailyInspiration fb = new DailyInspiration();
      fb.header = "Doa Harian · Kebaikan Dunia Akhirat";
      fb.source = "QS. Al-Baqarah: 201";
      fb.arabic = toQuranicSukun("رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ");
      fb.translation = "Ya Tuhan kami, berilah kami kebaikan di dunia dan akhirat, serta lindungi kami dari siksa neraka.";
      return fb;
    }
  }

  public static void cycleDailyInspiration(Context ctx) {
    SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    int curMode = prefs.getInt(KEY_DAILY_MODE, 0);
    int curSalt = prefs.getInt(KEY_DAILY_SALT, 0);
    int nextMode = (curMode + 1) % 3;
    int nextSalt = nextMode == 0 ? curSalt + 1 : curSalt + 1;
    prefs.edit()
        .putInt(KEY_DAILY_MODE, nextMode)
        .putInt(KEY_DAILY_SALT, nextSalt)
        .apply();
    updateAllWidgets(ctx);
  }

  // ---- Al-Qur'an Last Read Widget Data ----

  public static class QuranLastRead {
    public int surahNumber;
    public String surahName;
    public int ayahNumber;
    public String arabic;
    public String translation;
  }

  public static QuranLastRead getSavedQuranLastRead(Context ctx) {
    SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    QuranLastRead q = new QuranLastRead();
    q.surahNumber = prefs.getInt(KEY_QURAN_SURAH_NUM, 1);
    if (q.surahNumber < 1 || q.surahNumber > 114) {
      q.surahNumber = 1;
    }
    String fallbackName = (q.surahNumber >= 1 && q.surahNumber < SURAH_NAMES.length)
        ? SURAH_NAMES[q.surahNumber]
        : "Al-Fatihah";
    q.surahName = prefs.getString(KEY_QURAN_SURAH_NAME, fallbackName);
    q.ayahNumber = prefs.getInt(KEY_QURAN_AYAH_NUM, 1);
    if (q.ayahNumber < 1) {
      q.ayahNumber = 1;
    }
    q.arabic = prefs.getString(
        KEY_QURAN_ARABIC,
        toQuranicSukun("بِسْمِ اللّٰهِ الرَّحْمٰنِ الرَّحِيْمِ"));
    q.translation = prefs.getString(
        KEY_QURAN_TRANSLATION,
        "Dengan nama Allah Yang Maha Pengasih lagi Maha Penyayang.");
    return q;
  }

  public static void stepQuranWidgetAyah(Context ctx, int delta) {
    SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    int curSurah = prefs.getInt(KEY_QURAN_SURAH_NUM, 1);
    int curAyah = prefs.getInt(KEY_QURAN_AYAH_NUM, 1);

    String raw = readAssetText(ctx, "public/data/quran-core.json");
    if (raw != null) {
      try {
        JSONObject obj = new JSONObject(raw);
        List<int[]> indexList = new ArrayList<>();
        List<JSONObject> ayahObjs = new ArrayList<>();

        List<Integer> surahKeys = new ArrayList<>();
        Iterator<String> it = obj.keys();
        while (it.hasNext()) {
          try {
            surahKeys.add(Integer.parseInt(it.next()));
          } catch (Exception ignored) {
          }
        }
        java.util.Collections.sort(surahKeys);

        int foundPos = -1;
        for (int sNum : surahKeys) {
          JSONArray arr = obj.getJSONArray(String.valueOf(sNum));
          for (int i = 0; i < arr.length(); i++) {
            JSONObject a = arr.getJSONObject(i);
            int aNum = a.optInt("nomorAyat", i + 1);
            if (sNum == curSurah && aNum == curAyah) {
              foundPos = ayahObjs.size();
            }
            indexList.add(new int[]{sNum, aNum});
            ayahObjs.add(a);
          }
        }

        if (!ayahObjs.isEmpty()) {
          int nextPos;
          if (foundPos < 0) {
            nextPos = delta >= 0 ? 0 : ayahObjs.size() - 1;
          } else {
            nextPos = (foundPos + delta + ayahObjs.size()) % ayahObjs.size();
          }
          int[] meta = indexList.get(nextPos);
          JSONObject target = ayahObjs.get(nextPos);
          int nextSurah = meta[0];
          int nextAyah = meta[1];
          String nextName = (nextSurah >= 1 && nextSurah < SURAH_NAMES.length)
              ? SURAH_NAMES[nextSurah]
              : ("Surah " + nextSurah);
          String arabic = toQuranicSukun(target.optString("teksArab", ""));
          String translation = target.optString("teksIndonesia", "");

          prefs.edit()
              .putInt(KEY_QURAN_SURAH_NUM, nextSurah)
              .putString(KEY_QURAN_SURAH_NAME, nextName)
              .putInt(KEY_QURAN_AYAH_NUM, nextAyah)
              .putString(KEY_QURAN_ARABIC, arabic)
              .putString(KEY_QURAN_TRANSLATION, translation)
              .apply();
          updateAllWidgets(ctx);
          return;
        }
      } catch (Exception ignored) {
      }
    }

    int fallbackAyah = Math.max(1, curAyah + delta);
    prefs.edit().putInt(KEY_QURAN_AYAH_NUM, fallbackAyah).apply();
    updateAllWidgets(ctx);
  }

  public static class QuranAyahItem {
    public final int ayahNumber;
    public final String arabic;
    public final String translation;

    public QuranAyahItem(int ayahNumber, String arabic, String translation) {
      this.ayahNumber = ayahNumber;
      this.arabic = arabic;
      this.translation = translation;
    }
  }

  public static List<QuranAyahItem> getSurahAyahsForWidget(Context ctx, int surahNumber) {
    List<QuranAyahItem> out = new ArrayList<>();
    String raw = readAssetText(ctx, "public/data/quran-core.json");
    if (raw == null) return out;
    try {
      JSONObject obj = new JSONObject(raw);
      String key = String.valueOf(surahNumber);
      if (!obj.has(key)) return out;
      JSONArray arr = obj.getJSONArray(key);
      for (int i = 0; i < arr.length(); i++) {
        JSONObject a = arr.getJSONObject(i);
        int aNum = a.optInt("nomorAyat", i + 1);
        String arb = toQuranicSukun(a.optString("teksArab", ""));
        String tr = a.optString("teksIndonesia", "");
        out.add(new QuranAyahItem(aNum, arb, tr));
      }
    } catch (Exception ignored) {
    }
    return out;
  }

  public static void stepQuranWidgetSurah(Context ctx, int delta) {
    SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    int curSurah = prefs.getInt(KEY_QURAN_SURAH_NUM, 1);

    String raw = readAssetText(ctx, "public/data/quran-core.json");
    if (raw != null) {
      try {
        JSONObject obj = new JSONObject(raw);
        List<Integer> surahKeys = new ArrayList<>();
        Iterator<String> it = obj.keys();
        while (it.hasNext()) {
          try {
            surahKeys.add(Integer.parseInt(it.next()));
          } catch (Exception ignored) {
          }
        }
        java.util.Collections.sort(surahKeys);
        if (!surahKeys.isEmpty()) {
          int curIdx = surahKeys.indexOf(curSurah);
          int nextIdx;
          if (curIdx < 0) {
            nextIdx = delta >= 0 ? 0 : surahKeys.size() - 1;
          } else {
            nextIdx = (curIdx + delta + surahKeys.size()) % surahKeys.size();
          }
          int nextSurah = surahKeys.get(nextIdx);
          String nextName = (nextSurah >= 1 && nextSurah < SURAH_NAMES.length)
              ? SURAH_NAMES[nextSurah]
              : ("Surah " + nextSurah);
          JSONArray arr = obj.getJSONArray(String.valueOf(nextSurah));
          String firstArabic = "";
          String firstTranslation = "";
          if (arr.length() > 0) {
            JSONObject first = arr.getJSONObject(0);
            firstArabic = toQuranicSukun(first.optString("teksArab", ""));
            firstTranslation = first.optString("teksIndonesia", "");
          }
          prefs.edit()
              .putInt(KEY_QURAN_SURAH_NUM, nextSurah)
              .putString(KEY_QURAN_SURAH_NAME, nextName)
              .putInt(KEY_QURAN_AYAH_NUM, 1)
              .putString(KEY_QURAN_ARABIC, firstArabic)
              .putString(KEY_QURAN_TRANSLATION, firstTranslation)
              .apply();
          updateAllWidgets(ctx);
          return;
        }
      } catch (Exception ignored) {
      }
    }

    stepQuranWidgetAyah(ctx, delta);
  }
}
