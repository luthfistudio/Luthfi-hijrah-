package com.luthfihijrah.app.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

  @PluginMethod
  public void syncCity(PluginCall call) {
    String name = call.getString("name", "DKI Jakarta");
    String province = call.getString("province", "Jakarta");
    Double lat = call.getDouble("lat", -6.2088);
    Double lng = call.getDouble("lng", 106.8456);
    String timeZone = call.getString("timeZone", "Asia/Jakarta");

    Context ctx = getContext();
    SharedPreferences prefs = ctx.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    prefs.edit()
        .putString(IslamicWidgetHelper.KEY_CITY_NAME, name)
        .putString(IslamicWidgetHelper.KEY_CITY_PROVINCE, province)
        .putFloat(IslamicWidgetHelper.KEY_LAT, lat != null ? lat.floatValue() : -6.2088f)
        .putFloat(IslamicWidgetHelper.KEY_LNG, lng != null ? lng.floatValue() : 106.8456f)
        .putString(IslamicWidgetHelper.KEY_TZ, timeZone)
        .apply();

    IslamicWidgetHelper.updateAllWidgets(ctx);

    JSObject res = new JSObject();
    res.put("updated", true);
    call.resolve(res);
  }

  @PluginMethod
  public void syncQuranLastRead(PluginCall call) {
    int surahNumber = call.getInt("surahNumber", 1);
    String surahName = call.getString("surahName", "Al-Fatihah");
    int ayahNumber = call.getInt("ayahNumber", 1);
    String arabicSnippet = call.getString("arabicSnippet", "");
    String translationSnippet = call.getString("translationSnippet", "");

    Context ctx = getContext();
    SharedPreferences prefs = ctx.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    prefs.edit()
        .putInt(IslamicWidgetHelper.KEY_QURAN_SURAH_NUM, Math.max(1, Math.min(114, surahNumber)))
        .putString(IslamicWidgetHelper.KEY_QURAN_SURAH_NAME, surahName != null && !surahName.trim().isEmpty() ? surahName : "Al-Fatihah")
        .putInt(IslamicWidgetHelper.KEY_QURAN_AYAH_NUM, Math.max(1, ayahNumber))
        .putString(IslamicWidgetHelper.KEY_QURAN_ARABIC, arabicSnippet != null ? arabicSnippet : "")
        .putString(IslamicWidgetHelper.KEY_QURAN_TRANSLATION, translationSnippet != null ? translationSnippet : "")
        .apply();

    IslamicWidgetHelper.updateAllWidgets(ctx);

    JSObject res = new JSObject();
    res.put("updated", true);
    call.resolve(res);
  }

  @PluginMethod
  public void refreshAllWidgets(PluginCall call) {
    IslamicWidgetHelper.updateAllWidgets(getContext());
    JSObject res = new JSObject();
    res.put("updated", true);
    call.resolve(res);
  }

  @PluginMethod
  public void getWidgetStatus(PluginCall call) {
    Context ctx = getContext();
    AppWidgetManager manager = AppWidgetManager.getInstance(ctx);
    boolean canPin =
        Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && manager.isRequestPinAppWidgetSupported();

    int adzanCount = manager.getAppWidgetIds(new ComponentName(ctx, AdzanWidgetProvider.class)).length;
    int calendarCount = manager.getAppWidgetIds(new ComponentName(ctx, CalendarWidgetProvider.class)).length;
    int dailyCount = manager.getAppWidgetIds(new ComponentName(ctx, DailyVerseWidgetProvider.class)).length;
    int qiblaCount = manager.getAppWidgetIds(new ComponentName(ctx, QiblaWidgetProvider.class)).length;
    int quranCount = manager.getAppWidgetIds(new ComponentName(ctx, QuranWidgetProvider.class)).length;
    int pegonCount = manager.getAppWidgetIds(new ComponentName(ctx, PegonWidgetProvider.class)).length;

    JSObject res = new JSObject();
    res.put("supported", true);
    res.put("canPin", canPin);
    res.put("packageName", ctx.getPackageName());
    res.put("adzanCount", adzanCount);
    res.put("calendarCount", calendarCount);
    res.put("dailyCount", dailyCount);
    res.put("qiblaCount", qiblaCount);
    res.put("quranCount", quranCount);
    res.put("pegonCount", pegonCount);
    call.resolve(res);
  }

  @PluginMethod
  public void pinWidget(PluginCall call) {
    String kind = call.getString("kind", "adzan");
    Context ctx = getContext();
    AppWidgetManager manager = AppWidgetManager.getInstance(ctx);

    Class<?> providerClass;
    int reqCode;
    if ("calendar".equals(kind)) {
      providerClass = CalendarWidgetProvider.class;
      reqCode = 4502;
    } else if ("daily".equals(kind)) {
      providerClass = DailyVerseWidgetProvider.class;
      reqCode = 4503;
    } else if ("qibla".equals(kind)) {
      providerClass = QiblaWidgetProvider.class;
      reqCode = 4504;
    } else if ("quran".equals(kind)) {
      providerClass = QuranWidgetProvider.class;
      reqCode = 4505;
    } else if ("pegon".equals(kind)) {
      providerClass = PegonWidgetProvider.class;
      reqCode = 4506;
    } else {
      providerClass = AdzanWidgetProvider.class;
      reqCode = 4501;
    }

    JSObject res = new JSObject();
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !manager.isRequestPinAppWidgetSupported()) {
      res.put("requested", false);
      res.put("reason", "unsupported_launcher");
      call.resolve(res);
      return;
    }

    ComponentName provider = new ComponentName(ctx, providerClass);
    Intent callbackIntent = new Intent(ctx, WidgetRefreshReceiver.class);
    callbackIntent.setAction(IslamicWidgetHelper.ACTION_DAILY_WIDGET_UPDATE);
    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }
    PendingIntent successCallback = PendingIntent.getBroadcast(ctx, reqCode, callbackIntent, flags);

    boolean requested = manager.requestPinAppWidget(provider, null, successCallback);
    res.put("requested", requested);
    res.put("reason", requested ? "dialog_shown" : "launcher_rejected");
    call.resolve(res);
  }

  @PluginMethod
  public void syncAdzanAlarm(PluginCall call) {
    try {
      Context ctx = getContext();
      boolean enabled = Boolean.TRUE.equals(call.getBoolean("enabled", true));
      boolean withBeduk = Boolean.TRUE.equals(call.getBoolean("withBeduk", true));
      String trackFile = call.getString("trackFile", AdzanAlarmScheduler.DEFAULT_TRACK_FILE);
      String introText = call.getString("introText", AdzanAlarmScheduler.DEFAULT_INTRO_TEXT);
      String alarmsJson = call.getString("alarmsJson", null);

      AdzanAlarmScheduler.saveConfig(ctx, enabled, withBeduk, trackFile, alarmsJson, introText);
      int scheduled = AdzanAlarmScheduler.scheduleUpcomingAlarms(ctx);

      JSObject res = new JSObject();
      res.put("synced", true);
      res.put("scheduled", scheduled);
      call.resolve(res);
    } catch (Exception e) {
      JSObject res = new JSObject();
      res.put("synced", false);
      res.put("scheduled", 0);
      res.put("error", e.getMessage());
      call.resolve(res);
    }
  }

  @PluginMethod
  public void testNativeAdzan(PluginCall call) {
    try {
      Context ctx = getContext();
      boolean withBeduk = Boolean.TRUE.equals(call.getBoolean("withBeduk", true));
      String trackFile = call.getString("trackFile", AdzanAlarmScheduler.DEFAULT_TRACK_FILE);
      String introText = call.getString("introText", AdzanAlarmScheduler.getIntroText(ctx));
      String cityName = call.getString("cityName", IslamicWidgetHelper.getSavedCity(ctx).name);

      Intent serviceIntent = new Intent(ctx, AdzanPlaybackService.class);
      serviceIntent.setAction(AdzanPlaybackService.ACTION_START);
      serviceIntent.putExtra(AdzanPlaybackService.EXTRA_PRAYER_LABEL, "Tes");
      serviceIntent.putExtra(AdzanPlaybackService.EXTRA_CITY_NAME, cityName);
      serviceIntent.putExtra(AdzanPlaybackService.EXTRA_WITH_BEDUK, withBeduk);
      serviceIntent.putExtra(AdzanPlaybackService.EXTRA_TRACK_FILE, AdzanAlarmScheduler.sanitizeTrackFile(trackFile));
      serviceIntent.putExtra(AdzanPlaybackService.EXTRA_INTRO_TEXT, AdzanAlarmScheduler.sanitizeIntroText(introText));
      serviceIntent.putExtra(AdzanPlaybackService.EXTRA_IS_TEST, true);

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        ctx.startForegroundService(serviceIntent);
      } else {
        ctx.startService(serviceIntent);
      }

      JSObject res = new JSObject();
      res.put("started", true);
      call.resolve(res);
    } catch (Exception e) {
      JSObject res = new JSObject();
      res.put("started", false);
      res.put("error", e.getMessage());
      call.resolve(res);
    }
  }

  @PluginMethod
  public void stopNativeAdzan(PluginCall call) {
    try {
      Context ctx = getContext();
      Intent stopIntent = new Intent(ctx, AdzanPlaybackService.class);
      stopIntent.setAction(AdzanPlaybackService.ACTION_STOP);
      ctx.startService(stopIntent);
      JSObject res = new JSObject();
      res.put("stopped", true);
      call.resolve(res);
    } catch (Exception e) {
      JSObject res = new JSObject();
      res.put("stopped", false);
      call.resolve(res);
    }
  }

  @PluginMethod
  public void syncReminders(PluginCall call) {
    try {
      Context ctx = getContext();
      String remindersJson = call.getString("remindersJson", "[]");
      ReminderAlarmScheduler.saveRemindersJson(ctx, remindersJson);
      int scheduled = ReminderAlarmScheduler.scheduleAll(ctx);

      JSObject res = new JSObject();
      res.put("synced", true);
      res.put("scheduled", scheduled);
      call.resolve(res);
    } catch (Exception e) {
      JSObject res = new JSObject();
      res.put("synced", false);
      res.put("scheduled", 0);
      res.put("error", e.getMessage());
      call.resolve(res);
    }
  }

  @PluginMethod
  public void stopNativeReminder(PluginCall call) {
    try {
      Context ctx = getContext();
      Intent stopIntent = new Intent(ctx, ReminderPlaybackService.class);
      stopIntent.setAction(ReminderPlaybackService.ACTION_STOP);
      ctx.startService(stopIntent);
      JSObject res = new JSObject();
      res.put("stopped", true);
      call.resolve(res);
    } catch (Exception e) {
      JSObject res = new JSObject();
      res.put("stopped", false);
      call.resolve(res);
    }
  }
}
