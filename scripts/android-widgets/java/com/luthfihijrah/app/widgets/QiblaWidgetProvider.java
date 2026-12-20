package com.luthfihijrah.app.widgets;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.widget.RemoteViews;
import com.luthfihijrah.app.R;
import java.util.Locale;

public class QiblaWidgetProvider extends AppWidgetProvider {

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
    views.setImageViewBitmap(
        R.id.widget_qibla_compass,
        IslamicWidgetHelper.createQiblaCompassBitmap(qi.bearingDeg));

    views.setOnClickPendingIntent(R.id.widget_qibla_root, IslamicWidgetHelper.createLaunchAppIntent(context, 4402));

    manager.updateAppWidget(widgetId, views);
  }
}
