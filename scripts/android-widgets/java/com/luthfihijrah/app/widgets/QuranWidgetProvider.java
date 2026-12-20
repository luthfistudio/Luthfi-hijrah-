package com.luthfihijrah.app.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.view.View;
import android.widget.RemoteViews;
import com.luthfihijrah.app.R;

public class QuranWidgetProvider extends AppWidgetProvider {
  public static final String ACTION_QURAN_PREV_AYAH = "com.luthfihijrah.app.ACTION_QURAN_PREV_AYAH";
  public static final String ACTION_QURAN_NEXT_AYAH = "com.luthfihijrah.app.ACTION_QURAN_NEXT_AYAH";

  @Override
  public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
    try {
      IslamicWidgetHelper.scheduleDailyRefresh(context);
      for (int appWidgetId : appWidgetIds) {
        updateAppWidget(context, appWidgetManager, appWidgetId);
      }
    } catch (Exception ignored) {
    }
  }

  @Override
  public void onReceive(Context context, Intent intent) {
    super.onReceive(context, intent);
    if (intent == null || intent.getAction() == null) return;
    if (ACTION_QURAN_PREV_AYAH.equals(intent.getAction())) {
      IslamicWidgetHelper.stepQuranWidgetAyah(context, -1);
    } else if (ACTION_QURAN_NEXT_AYAH.equals(intent.getAction())) {
      IslamicWidgetHelper.stepQuranWidgetAyah(context, 1);
    }
  }

  public static void updateAppWidget(Context context, AppWidgetManager manager, int widgetId) {
    IslamicWidgetHelper.QuranLastRead last = IslamicWidgetHelper.getSavedQuranLastRead(context);

    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_quran);
    views.setTextViewText(R.id.widget_quran_header, "Luthfi Hijrah · Al-Qur'an");
    views.setTextViewText(
        R.id.widget_quran_surah,
        "QS. " + last.surahName + " · Ayat " + last.ayahNumber);

    if (last.arabic != null && !last.arabic.trim().isEmpty()) {
      views.setViewVisibility(R.id.widget_quran_arabic, View.VISIBLE);
      views.setTextViewText(R.id.widget_quran_arabic, IslamicWidgetHelper.toQuranicSukun(last.arabic));
    } else {
      views.setViewVisibility(R.id.widget_quran_arabic, View.GONE);
    }

    if (last.translation != null && !last.translation.trim().isEmpty()) {
      views.setViewVisibility(R.id.widget_quran_translation, View.VISIBLE);
      views.setTextViewText(R.id.widget_quran_translation, "\"" + last.translation + "\"");
    } else {
      views.setViewVisibility(R.id.widget_quran_translation, View.GONE);
    }

    views.setTextViewText(
        R.id.widget_quran_footer,
        "Luthfi Hijrah · Surah " + last.surahNumber + "/114");

    views.setOnClickPendingIntent(
        R.id.widget_quran_root,
        IslamicWidgetHelper.createLaunchAppIntent(context, 4601));
    views.setOnClickPendingIntent(
        R.id.widget_quran_action,
        IslamicWidgetHelper.createLaunchAppIntent(context, 4602));

    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }

    Intent prevIntent = new Intent(context, QuranWidgetProvider.class);
    prevIntent.setAction(ACTION_QURAN_PREV_AYAH);
    views.setOnClickPendingIntent(
        R.id.widget_quran_prev,
        PendingIntent.getBroadcast(context, 4603, prevIntent, flags));

    Intent nextIntent = new Intent(context, QuranWidgetProvider.class);
    nextIntent.setAction(ACTION_QURAN_NEXT_AYAH);
    views.setOnClickPendingIntent(
        R.id.widget_quran_next,
        PendingIntent.getBroadcast(context, 4604, nextIntent, flags));

    manager.updateAppWidget(widgetId, views);
  }
}
