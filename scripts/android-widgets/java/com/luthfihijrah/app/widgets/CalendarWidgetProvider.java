package com.luthfihijrah.app.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;
import com.luthfihijrah.app.R;

public class CalendarWidgetProvider extends AppWidgetProvider {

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
    IslamicWidgetHelper.CalendarInfo info = IslamicWidgetHelper.getTodayCalendarInfo();

    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_calendar);
    String lowerNote = info.note != null ? info.note.toLowerCase(java.util.Locale.ROOT) : "";
    int stickerRes = R.drawable.reaction_salam;
    if (lowerNote.contains("hari raya") || lowerNote.contains("idul") || lowerNote.contains("maulid")) {
      stickerRes = R.drawable.reaction_happy;
    } else if (lowerNote.contains("puasa") || lowerNote.contains("jumat") || lowerNote.contains("ramadhan")) {
      stickerRes = R.drawable.reaction_spirit;
    }
    views.setImageViewResource(R.id.widget_cal_sticker, stickerRes);
    views.setTextViewText(R.id.widget_cal_hijri_day, info.hijriDayStr);
    views.setTextViewText(R.id.widget_cal_hijri_month, info.hijriMonthShort);
    views.setTextViewText(R.id.widget_cal_hijri_full, info.hijriFormatted);
    views.setTextViewText(R.id.widget_cal_indo_date, info.indoDate);
    views.setTextViewText(R.id.widget_cal_note, info.note);

    views.setOnClickPendingIntent(R.id.widget_calendar_root, IslamicWidgetHelper.createLaunchAppIntent(context, 4201));

    manager.updateAppWidget(widgetId, views);
  }
}
