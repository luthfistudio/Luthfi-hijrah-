package com.luthfihijrah.app.widgets;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import java.util.Arrays;
import java.util.HashSet;
import java.util.Set;

public class WidgetRefreshReceiver extends BroadcastReceiver {
  private static final Set<String> ALLOWED_ACTIONS = new HashSet<>(Arrays.asList(
      IslamicWidgetHelper.ACTION_DAILY_WIDGET_UPDATE,
      Intent.ACTION_DATE_CHANGED,
      Intent.ACTION_TIME_CHANGED,
      Intent.ACTION_TIMEZONE_CHANGED,
      Intent.ACTION_BOOT_COMPLETED));

  @Override
  public void onReceive(Context context, Intent intent) {
    if (context == null || intent == null) {
      return;
    }
    String action = intent.getAction();
    if (action == null || !ALLOWED_ACTIONS.contains(action)) {
      return;
    }
    try {
      IslamicWidgetHelper.updateAllWidgets(context);
      IslamicWidgetHelper.scheduleDailyRefresh(context);
      AdzanAlarmScheduler.scheduleUpcomingAlarms(context);
    } catch (Exception ignored) {
    }
  }
}
