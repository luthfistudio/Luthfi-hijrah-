package com.luthfihijrah.app.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.widget.RemoteViews;
import com.luthfihijrah.app.R;

public class AdzanWidgetProvider extends AppWidgetProvider {
  public static final String ACTION_REFRESH_ADZAN = "com.luthfihijrah.app.ACTION_REFRESH_ADZAN";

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
    if (ACTION_REFRESH_ADZAN.equals(intent.getAction())) {
      IslamicWidgetHelper.updateAllWidgets(context);
    }
  }

  public static void updateAppWidget(Context context, AppWidgetManager manager, int widgetId) {
    IslamicWidgetHelper.CityConfig city = IslamicWidgetHelper.getSavedCity(context);
    IslamicWidgetHelper.PrayerSummary summary = IslamicWidgetHelper.computeTodayPrayers(city);

    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_adzan);
    views.setImageViewResource(R.id.widget_adzan_sticker, R.drawable.reaction_adzan);
    views.setTextViewText(R.id.widget_adzan_city, "Luthfi Hijrah · Adzan · " + city.name);
    views.setTextViewText(R.id.widget_adzan_next_title, "Berikutnya: " + summary.nextName);
    views.setTextViewText(R.id.widget_adzan_next_time, summary.nextTime);

    views.setTextViewText(R.id.widget_subuh_time, summary.fajr);
    views.setTextViewText(R.id.widget_dzuhur_time, summary.dhuhr);
    views.setTextViewText(R.id.widget_ashar_time, summary.asr);
    views.setTextViewText(R.id.widget_maghrib_time, summary.maghrib);
    views.setTextViewText(R.id.widget_isya_time, summary.isha);

    views.setOnClickPendingIntent(R.id.widget_adzan_root, IslamicWidgetHelper.createLaunchAppIntent(context, 4101));

    Intent refreshIntent = new Intent(context, AdzanWidgetProvider.class);
    refreshIntent.setAction(ACTION_REFRESH_ADZAN);
    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }
    PendingIntent refreshPi = PendingIntent.getBroadcast(context, 4102, refreshIntent, flags);
    views.setOnClickPendingIntent(R.id.widget_adzan_refresh, refreshPi);

    manager.updateAppWidget(widgetId, views);
  }
}
