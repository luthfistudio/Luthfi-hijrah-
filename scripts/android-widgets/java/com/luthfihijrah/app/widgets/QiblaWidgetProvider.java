package com.luthfihijrah.app.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.os.Build;
import android.widget.RemoteViews;
import com.luthfihijrah.app.R;
import java.util.Locale;

public class QiblaWidgetProvider extends AppWidgetProvider {

  @Override
  public void onEnabled(Context context) {
    super.onEnabled(context);
    try {
      context.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE)
          .edit()
          .putBoolean(IslamicWidgetHelper.KEY_QIBLA_LIVE_ENABLED, true)
          .apply();
      IslamicWidgetHelper.scheduleDailyRefresh(context);
      QiblaCompassService.startSafely(context);
    } catch (Exception ignored) {
    }
  }

  @Override
  public void onDisabled(Context context) {
    super.onDisabled(context);
    try {
      QiblaCompassService.stopSafely(context, false);
    } catch (Exception ignored) {
    }
  }

  @Override
  public void onReceive(Context context, Intent intent) {
    super.onReceive(context, intent);
    if (context == null || intent == null || intent.getAction() == null) return;
    String action = intent.getAction();
    if (IslamicWidgetHelper.ACTION_TOGGLE_QIBLA_LIVE.equals(action)) {
      boolean currentlyOn = IslamicWidgetHelper.isQiblaLiveEnabled(context);
      if (currentlyOn) {
        QiblaCompassService.stopSafely(context, true);
      } else {
        context.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(IslamicWidgetHelper.KEY_QIBLA_LIVE_ENABLED, true)
            .apply();
        updateAllQiblaWidgets(context, true, 0.0, false);
        QiblaCompassService.startSafely(context);
      }
    } else if (IslamicWidgetHelper.ACTION_REFRESH_QIBLA.equals(action)) {
      boolean live = IslamicWidgetHelper.isQiblaLiveEnabled(context);
      SharedPreferences prefs = context.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
      float lastH = prefs.getFloat(IslamicWidgetHelper.KEY_QIBLA_LAST_HEADING, -1f);
      updateAllQiblaWidgets(context, live, lastH >= 0f ? lastH : 0.0, live && lastH >= 0f);
      if (live) {
        QiblaCompassService.startSafely(context);
      }
    }
  }

  @Override
  public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
    try {
      IslamicWidgetHelper.scheduleDailyRefresh(context);
      boolean live = IslamicWidgetHelper.isQiblaLiveEnabled(context);
      SharedPreferences prefs = context.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
      float lastH = prefs.getFloat(IslamicWidgetHelper.KEY_QIBLA_LAST_HEADING, -1f);
      for (int appWidgetId : appWidgetIds) {
        updateAppWidget(context, appWidgetManager, appWidgetId, live, lastH >= 0f ? lastH : 0.0, live && lastH >= 0f);
      }
      if (live) {
        QiblaCompassService.startSafely(context);
      }
    } catch (Exception ignored) {
    }
  }

  private static PendingIntent createToggleLiveIntent(Context ctx) {
    Intent intent = new Intent(ctx, QiblaWidgetProvider.class);
    intent.setAction(IslamicWidgetHelper.ACTION_TOGGLE_QIBLA_LIVE);
    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }
    return PendingIntent.getBroadcast(ctx, 4412, intent, flags);
  }

  private static String buildHintText(IslamicWidgetHelper.QiblaInfo qi, boolean liveEnabled, double headingDeg, boolean hasHeading) {
    if (!liveEnabled) {
      return "Ketuk ▶ Gerak agar kompas bergerak";
    }
    if (!hasHeading) {
      return "Kalibrasi sensor · putar ponsel perlahan";
    }
    double diff = IslamicWidgetHelper.normalizeSigned180(qi.bearingDeg - headingDeg);
    if (Math.abs(diff) <= 6.0) {
      return "Tepat menghadap Kiblat!";
    }
    int turn = (int) Math.round(Math.abs(diff));
    return String.format(Locale.US, "Putar %d° ke %s", turn, diff > 0 ? "kanan" : "kiri");
  }

  private static int pickQiblaSticker(
      IslamicWidgetHelper.QiblaInfo qi, boolean liveEnabled, double headingDeg, boolean hasHeading) {
    if (!liveEnabled) {
      return R.drawable.reaction_salam;
    }
    if (!hasHeading) {
      return R.drawable.reaction_thinking;
    }
    double diff = IslamicWidgetHelper.normalizeSigned180(qi.bearingDeg - headingDeg);
    return Math.abs(diff) <= 6.0 ? R.drawable.reaction_thumbsup : R.drawable.reaction_thinking;
  }

  public static void updateAppWidget(Context context, AppWidgetManager manager, int widgetId) {
    boolean live = IslamicWidgetHelper.isQiblaLiveEnabled(context);
    SharedPreferences prefs = context.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    float lastH = prefs.getFloat(IslamicWidgetHelper.KEY_QIBLA_LAST_HEADING, -1f);
    updateAppWidget(context, manager, widgetId, live, lastH >= 0f ? lastH : 0.0, live && lastH >= 0f);
  }

  public static void updateAppWidget(
      Context context,
      AppWidgetManager manager,
      int widgetId,
      boolean liveEnabled,
      double headingDeg,
      boolean hasHeading) {
    IslamicWidgetHelper.CityConfig city = IslamicWidgetHelper.getSavedCity(context);
    IslamicWidgetHelper.QiblaInfo qi = IslamicWidgetHelper.computeQibla(city.lat, city.lng);

    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_qibla);
    views.setTextViewText(R.id.widget_qibla_city, "Luthfi Hijrah · Kiblat · " + city.name);
    views.setTextViewText(
        R.id.widget_qibla_bearing,
        String.format(Locale.US, "%.1f° · %s", qi.bearingDeg, qi.cardinal));
    views.setTextViewText(
        R.id.widget_qibla_distance,
        String.format(Locale.forLanguageTag("id-ID"), "Jarak ke Ka'bah: %,d km", qi.distanceKm));

    boolean isAligned = hasHeading && Math.abs(IslamicWidgetHelper.normalizeSigned180(qi.bearingDeg - headingDeg)) <= 6.0;
    views.setTextViewText(R.id.widget_qibla_hint, buildHintText(qi, liveEnabled, headingDeg, hasHeading));
    views.setTextColor(R.id.widget_qibla_hint, Color.parseColor(isAligned ? "#34D399" : "#A7F3D0"));
    views.setTextViewText(R.id.widget_qibla_live_btn, liveEnabled ? "● LIVE" : "▶ Gerak");
    views.setTextColor(R.id.widget_qibla_live_btn, Color.parseColor(liveEnabled ? "#34D399" : "#FEF3C7"));
    views.setImageViewResource(
        R.id.widget_qibla_sticker,
        pickQiblaSticker(qi, liveEnabled, headingDeg, hasHeading));

    views.setImageViewBitmap(
        R.id.widget_qibla_compass,
        IslamicWidgetHelper.createQiblaCompassBitmap(qi.bearingDeg, headingDeg, hasHeading));

    views.setOnClickPendingIntent(R.id.widget_qibla_root, IslamicWidgetHelper.createLaunchAppIntent(context, 4402));
    views.setOnClickPendingIntent(R.id.widget_qibla_live_btn, createToggleLiveIntent(context));

    manager.updateAppWidget(widgetId, views);
  }

  public static void updateAllQiblaWidgets(
      Context context,
      boolean liveEnabled,
      double headingDeg,
      boolean hasHeading) {
    AppWidgetManager manager = AppWidgetManager.getInstance(context);
    int[] ids = manager.getAppWidgetIds(new ComponentName(context, QiblaWidgetProvider.class));
    for (int id : ids) {
      updateAppWidget(context, manager, id, liveEnabled, headingDeg, hasHeading);
    }
  }

  public static void partiallyUpdateAllQiblaWidgets(
      Context context,
      AppWidgetManager manager,
      IslamicWidgetHelper.QiblaInfo qi,
      double headingDeg,
      boolean hasHeading) {
    int[] ids = manager.getAppWidgetIds(new ComponentName(context, QiblaWidgetProvider.class));
    if (ids == null || ids.length == 0) return;

    boolean isAligned = hasHeading && Math.abs(IslamicWidgetHelper.normalizeSigned180(qi.bearingDeg - headingDeg)) <= 6.0;
    RemoteViews partial = new RemoteViews(context.getPackageName(), R.layout.widget_qibla);
    partial.setTextViewText(R.id.widget_qibla_hint, buildHintText(qi, true, headingDeg, hasHeading));
    partial.setTextColor(R.id.widget_qibla_hint, Color.parseColor(isAligned ? "#34D399" : "#A7F3D0"));
    partial.setTextViewText(R.id.widget_qibla_live_btn, "● LIVE");
    partial.setTextColor(R.id.widget_qibla_live_btn, Color.parseColor("#34D399"));
    partial.setImageViewResource(
        R.id.widget_qibla_sticker,
        pickQiblaSticker(qi, true, headingDeg, hasHeading));
    partial.setImageViewBitmap(
        R.id.widget_qibla_compass,
        IslamicWidgetHelper.createQiblaCompassBitmap(qi.bearingDeg, headingDeg, hasHeading));
    partial.setOnClickPendingIntent(R.id.widget_qibla_live_btn, createToggleLiveIntent(context));

    manager.partiallyUpdateAppWidget(ids, partial);
  }
}
