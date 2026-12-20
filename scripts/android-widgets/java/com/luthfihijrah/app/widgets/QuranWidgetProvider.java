package com.luthfihijrah.app.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.view.View;
import android.widget.RemoteViews;
import com.luthfihijrah.app.R;

public class QuranWidgetProvider extends AppWidgetProvider {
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

  public static void updateAppWidget(Context context, AppWidgetManager manager, int widgetId) {
    IslamicWidgetHelper.QuranLastRead last = IslamicWidgetHelper.getSavedQuranLastRead(context);

    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_quran);
    views.setTextViewText(R.id.widget_quran_header, "Al-Qur'an · Terakhir Dibaca");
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
        "Surah " + last.surahNumber + " dari 114 · Ketuk untuk lanjut baca");

    views.setOnClickPendingIntent(
        R.id.widget_quran_root,
        IslamicWidgetHelper.createLaunchAppIntent(context, 4501));
    views.setOnClickPendingIntent(
        R.id.widget_quran_action,
        IslamicWidgetHelper.createLaunchAppIntent(context, 4502));

    manager.updateAppWidget(widgetId, views);
  }
}
