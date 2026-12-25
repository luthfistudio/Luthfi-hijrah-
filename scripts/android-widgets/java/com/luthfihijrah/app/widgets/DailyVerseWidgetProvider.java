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

public class DailyVerseWidgetProvider extends AppWidgetProvider {
  public static final String ACTION_SHUFFLE_DAILY = "com.luthfihijrah.app.ACTION_SHUFFLE_DAILY";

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
    if (ACTION_SHUFFLE_DAILY.equals(intent.getAction())) {
      IslamicWidgetHelper.cycleDailyInspiration(context);
    }
  }

  public static void updateAppWidget(Context context, AppWidgetManager manager, int widgetId) {
    IslamicWidgetHelper.DailyInspiration item = IslamicWidgetHelper.getTodayInspiration(context);

    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_daily_verse);
    String lowerHeader = item.header != null ? item.header.toLowerCase(java.util.Locale.ROOT) : "";
    int stickerRes = R.drawable.reaction_quran;
    if (lowerHeader.contains("doa")) {
      stickerRes = R.drawable.reaction_doa;
    } else if (lowerHeader.contains("hadits") || lowerHeader.contains("hadith")) {
      stickerRes = R.drawable.reaction_grateful;
    }
    views.setImageViewResource(R.id.widget_daily_sticker, stickerRes);
    views.setTextViewText(R.id.widget_daily_header, item.header);
    views.setTextViewText(R.id.widget_daily_source, item.source);
    views.setTextViewText(R.id.widget_daily_translation, "\"" + item.translation + "\"");

    if (item.arabic != null && !item.arabic.trim().isEmpty()) {
      views.setViewVisibility(R.id.widget_daily_arabic, View.VISIBLE);
      views.setTextViewText(R.id.widget_daily_arabic, item.arabic);
    } else {
      views.setViewVisibility(R.id.widget_daily_arabic, View.GONE);
    }

    views.setOnClickPendingIntent(R.id.widget_daily_root, IslamicWidgetHelper.createLaunchAppIntent(context, 4301));

    Intent shuffleIntent = new Intent(context, DailyVerseWidgetProvider.class);
    shuffleIntent.setAction(ACTION_SHUFFLE_DAILY);
    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }
    PendingIntent shufflePi = PendingIntent.getBroadcast(context, 4302, shuffleIntent, flags);
    views.setOnClickPendingIntent(R.id.widget_daily_shuffle, shufflePi);

    manager.updateAppWidget(widgetId, views);
  }
}
