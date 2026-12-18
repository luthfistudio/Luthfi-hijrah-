package com.luthfihijrah.app.widgets;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class WidgetRefreshReceiver extends BroadcastReceiver {
  @Override
  public void onReceive(Context context, Intent intent) {
    IslamicWidgetHelper.updateAllWidgets(context);
    IslamicWidgetHelper.scheduleDailyRefresh(context);
  }
}
