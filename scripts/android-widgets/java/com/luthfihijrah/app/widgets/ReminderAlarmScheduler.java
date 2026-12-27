package com.luthfihijrah.app.widgets;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

public final class ReminderAlarmScheduler {
  public static final String KEY_REMINDERS_JSON = "reminder_alarms_json";
  private static final int REMINDER_REQ_BASE = 8100;
  private static final int MAX_SLOTS = 36;

  private ReminderAlarmScheduler() {}

  public static void saveRemindersJson(Context ctx, String remindersJson) {
    SharedPreferences prefs = ctx.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    prefs.edit()
        .putString(KEY_REMINDERS_JSON, remindersJson != null ? remindersJson : "[]")
        .apply();
  }

  public static void cancelAll(Context ctx) {
    AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
    if (am == null) return;
    int flags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_NO_CREATE;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }
    for (int i = 0; i < MAX_SLOTS; i++) {
      Intent intent = new Intent(ctx, ReminderAlarmReceiver.class);
      intent.setAction(ReminderAlarmReceiver.ACTION_TRIGGER_REMINDER);
      PendingIntent pi = PendingIntent.getBroadcast(ctx, REMINDER_REQ_BASE + i, intent, flags);
      if (pi != null) {
        am.cancel(pi);
        pi.cancel();
      }
    }
  }

  public static int scheduleAll(Context ctx) {
    if (ctx == null) return 0;
    cancelAll(ctx);

    AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
    if (am == null) return 0;

    SharedPreferences prefs = ctx.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    String rawJson = prefs.getString(KEY_REMINDERS_JSON, "[]");
    if (rawJson == null || rawJson.trim().isEmpty()) return 0;

    long nowMs = System.currentTimeMillis();
    int slot = 0;

    try {
      JSONArray arr = new JSONArray(rawJson);
      for (int i = 0; i < arr.length() && slot < MAX_SLOTS; i++) {
        JSONObject obj = arr.optJSONObject(i);
        if (obj == null) continue;
        long atMs = obj.optLong("atMs", 0L);
        String title = obj.optString("title", "Pengingat Ibadah");
        String body = obj.optString("body", "");
        String reaction = obj.optString("reaction", "salam");
        if (atMs <= nowMs + 5000L) continue;

        if (scheduleOne(ctx, am, slot, atMs, title, body, reaction)) {
          slot++;
        }
      }
    } catch (Exception ignored) {
    }

    return slot;
  }

  private static boolean scheduleOne(
      Context ctx,
      AlarmManager am,
      int slotIndex,
      long triggerAtMs,
      String title,
      String body,
      String reaction) {
    Intent fireIntent = new Intent(ctx, ReminderAlarmReceiver.class);
    fireIntent.setAction(ReminderAlarmReceiver.ACTION_TRIGGER_REMINDER);
    fireIntent.putExtra(ReminderPlaybackService.EXTRA_TITLE, title);
    fireIntent.putExtra(ReminderPlaybackService.EXTRA_BODY, body);
    fireIntent.putExtra(ReminderPlaybackService.EXTRA_REACTION, reaction);
    fireIntent.putExtra(ReminderPlaybackService.EXTRA_NOTIF_ID, 8800 + slotIndex);

    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }
    PendingIntent operation = PendingIntent.getBroadcast(
        ctx, REMINDER_REQ_BASE + slotIndex, fireIntent, flags);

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
