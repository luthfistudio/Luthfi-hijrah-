package com.luthfihijrah.app.widgets;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import com.luthfihijrah.app.MainActivity;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import org.json.JSONArray;
import org.json.JSONObject;

public final class AdzanAlarmScheduler {
  public static final String KEY_ADZAN_ENABLED = "adzan_alarm_enabled";
  public static final String KEY_ADZAN_BEDUK = "adzan_alarm_beduk";
  public static final String KEY_ADZAN_TRACK_FILE = "adzan_alarm_track_file";
  public static final String KEY_ADZAN_INTRO_TEXT = "adzan_intro_text";
  public static final String KEY_ADZAN_CUSTOM_ALARMS = "adzan_alarm_custom_json";

  public static final String DEFAULT_TRACK_FILE = "mecca_56_22_43ade766.mp3";
  public static final String DEFAULT_INTRO_TEXT =
      "Kita akan mendengarkan kumandang adzan dari aplikasi AYO HIJRAH";

  private static final int ALARM_REQ_BASE = 7100;
  private static final int MAX_ALARM_SLOTS = 20;

  private static final Set<String> ALLOWED_TRACK_FILES = new HashSet<>(Arrays.asList(
      "mecca_56_22_43ade766.mp3",
      "Mecca-Adzan-2_25a42967.mp3",
      "alaqsa1_64_22_6bc2c26e.mp3",
      "fajr_128_44_106a7b2c.mp3",
      "Adzan-Shubuh-Abu-Hazim_b620c7c5.mp3",
      "athan_egypt_52135a06.mp3"
  ));

  private AdzanAlarmScheduler() {}

  public static String sanitizeTrackFile(String raw) {
    if (raw == null) return DEFAULT_TRACK_FILE;
    String trimmed = raw.trim();
    int slashIdx = trimmed.lastIndexOf('/');
    if (slashIdx >= 0 && slashIdx < trimmed.length() - 1) {
      trimmed = trimmed.substring(slashIdx + 1);
    }
    if (ALLOWED_TRACK_FILES.contains(trimmed)) {
      return trimmed;
    }
    return DEFAULT_TRACK_FILE;
  }

  public static String sanitizeIntroText(String raw) {
    if (raw == null) return DEFAULT_INTRO_TEXT;
    String cleaned = raw.replaceAll("\\s+", " ").trim();
    if (cleaned.isEmpty()) return DEFAULT_INTRO_TEXT;
    // Upgrade legacy brand string automatically if still cached on older phones
    cleaned = cleaned.replaceAll("(?i)LUTHFI HIJRAH", "AYO HIJRAH");
    if (cleaned.length() > 180) {
      cleaned = cleaned.substring(0, 180).trim();
    }
    return cleaned;
  }

  public static boolean isEnabled(Context ctx) {
    SharedPreferences prefs = ctx.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    return prefs.getBoolean(KEY_ADZAN_ENABLED, true);
  }

  public static boolean isBedukEnabled(Context ctx) {
    SharedPreferences prefs = ctx.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    return prefs.getBoolean(KEY_ADZAN_BEDUK, true);
  }

  public static String getTrackFile(Context ctx) {
    SharedPreferences prefs = ctx.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    return sanitizeTrackFile(prefs.getString(KEY_ADZAN_TRACK_FILE, DEFAULT_TRACK_FILE));
  }

  public static String getIntroText(Context ctx) {
    SharedPreferences prefs = ctx.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    return sanitizeIntroText(prefs.getString(KEY_ADZAN_INTRO_TEXT, DEFAULT_INTRO_TEXT));
  }

  public static void saveConfig(
      Context ctx,
      boolean enabled,
      boolean withBeduk,
      String trackFile,
      String customAlarmsJson) {
    saveConfig(ctx, enabled, withBeduk, trackFile, customAlarmsJson, null);
  }

  public static void saveConfig(
      Context ctx,
      boolean enabled,
      boolean withBeduk,
      String trackFile,
      String customAlarmsJson,
      String introText) {
    SharedPreferences prefs = ctx.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    SharedPreferences.Editor editor = prefs.edit()
        .putBoolean(KEY_ADZAN_ENABLED, enabled)
        .putBoolean(KEY_ADZAN_BEDUK, withBeduk)
        .putString(KEY_ADZAN_TRACK_FILE, sanitizeTrackFile(trackFile));
    if (customAlarmsJson != null) {
      editor.putString(KEY_ADZAN_CUSTOM_ALARMS, customAlarmsJson);
    }
    if (introText != null && !introText.trim().isEmpty()) {
      editor.putString(KEY_ADZAN_INTRO_TEXT, sanitizeIntroText(introText));
    }
    editor.apply();
  }

  public static void cancelAllAlarms(Context ctx) {
    AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
    if (am == null) return;
    int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_NO_CREATE;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }
    for (int i = 0; i < MAX_ALARM_SLOTS; i++) {
      Intent intent = new Intent(ctx, AdzanAlarmReceiver.class);
      intent.setAction(AdzanAlarmReceiver.ACTION_TRIGGER_ADZAN);
      PendingIntent pi = PendingIntent.getBroadcast(ctx, ALARM_REQ_BASE + i, intent, flags);
      if (pi != null) {
        am.cancel(pi);
        pi.cancel();
      }
    }
  }

  public static int scheduleUpcomingAlarms(Context ctx) {
    if (ctx == null) return 0;
    cancelAllAlarms(ctx);

    if (!isEnabled(ctx)) {
      return 0;
    }

    AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
    if (am == null) return 0;

    SharedPreferences prefs = ctx.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    IslamicWidgetHelper.CityConfig city = IslamicWidgetHelper.getSavedCity(ctx);
    boolean withBeduk = isBedukEnabled(ctx);
    String trackFile = getTrackFile(ctx);
    String introText = getIntroText(ctx);
    long nowMs = System.currentTimeMillis();
    int slot = 0;

    // 1. Prefer exact epoch timestamps synced from JS `adhan` library (matches UI 1:1)
    String customJson = prefs.getString(KEY_ADZAN_CUSTOM_ALARMS, null);
    if (customJson != null && !customJson.trim().isEmpty()) {
      try {
        JSONArray arr = new JSONArray(customJson);
        for (int i = 0; i < arr.length() && slot < MAX_ALARM_SLOTS; i++) {
          JSONObject obj = arr.optJSONObject(i);
          if (obj == null) continue;
          long atMs = obj.optLong("atMs", 0L);
          String label = obj.optString("label", "Sholat");
          if (atMs > nowMs + 5000L) {
            if (scheduleOne(ctx, am, slot, atMs, label, city.name, withBeduk, trackFile, introText)) {
              slot++;
            }
          }
        }
      } catch (Exception ignored) {
      }
    }

    // 2. Fallback to built-in astronomical calculator (e.g. after reboot or if custom list expired)
    if (slot == 0) {
      for (int dayOffset = 0; dayOffset <= 2 && slot < MAX_ALARM_SLOTS; dayOffset++) {
        List<IslamicWidgetHelper.PrayerEpoch> list =
            IslamicWidgetHelper.computePrayerEpochsForDayOffset(city, dayOffset);
        for (IslamicWidgetHelper.PrayerEpoch item : list) {
          if (slot >= MAX_ALARM_SLOTS) break;
          if (item.epochMs > nowMs + 5000L) {
            if (scheduleOne(ctx, am, slot, item.epochMs, item.label, city.name, withBeduk, trackFile, introText)) {
              slot++;
            }
          }
        }
      }
    }

    return slot;
  }

  private static boolean scheduleOne(
      Context ctx,
      AlarmManager am,
      int slotIndex,
      long triggerAtMs,
      String prayerLabel,
      String cityName,
      boolean withBeduk,
      String trackFile,
      String introText) {
    Intent fireIntent = new Intent(ctx, AdzanAlarmReceiver.class);
    fireIntent.setAction(AdzanAlarmReceiver.ACTION_TRIGGER_ADZAN);
    fireIntent.putExtra(AdzanPlaybackService.EXTRA_PRAYER_LABEL, prayerLabel);
    fireIntent.putExtra(AdzanPlaybackService.EXTRA_CITY_NAME, cityName);
    fireIntent.putExtra(AdzanPlaybackService.EXTRA_WITH_BEDUK, withBeduk);
    fireIntent.putExtra(AdzanPlaybackService.EXTRA_TRACK_FILE, sanitizeTrackFile(trackFile));
    fireIntent.putExtra(AdzanPlaybackService.EXTRA_INTRO_TEXT, sanitizeIntroText(introText));
    fireIntent.putExtra(AdzanPlaybackService.EXTRA_IS_TEST, false);

    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }
    PendingIntent operation = PendingIntent.getBroadcast(ctx, ALARM_REQ_BASE + slotIndex, fireIntent, flags);

    // Best reliability across Doze, lockscreen & OEM killers (Vivo/Xiaomi/Oppo/Samsung): setAlarmClock
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
      try {
        Intent showApp = new Intent(ctx, MainActivity.class);
        showApp.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent showIntent = PendingIntent.getActivity(ctx, ALARM_REQ_BASE + 100 + slotIndex, showApp, flags);
        AlarmManager.AlarmClockInfo info = new AlarmManager.AlarmClockInfo(triggerAtMs, showIntent);
        am.setAlarmClock(info, operation);
        return true;
      } catch (SecurityException ignored) {
      } catch (Exception ignored) {
      }
    }

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, operation);
      } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.KITKAT) {
        am.setExact(AlarmManager.RTC_WAKEUP, triggerAtMs, operation);
      } else {
        am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, operation);
      }
      return true;
    } catch (SecurityException ignored) {
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
          am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAtMs, operation);
        } else {
          am.set(AlarmManager.RTC_WAKEUP, triggerAtMs, operation);
        }
        return true;
      } catch (Exception ignored2) {
        return false;
      }
    } catch (Exception ignored) {
      return false;
    }
  }
}
