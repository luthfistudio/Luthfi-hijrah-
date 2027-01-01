package com.luthfihijrah.app.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.widget.RemoteViews;
import com.luthfihijrah.app.R;

public class QuranWidgetProvider extends AppWidgetProvider {
  public static final String ACTION_QURAN_PREV_SURAH = "com.luthfihijrah.app.ACTION_QURAN_PREV_SURAH";
  public static final String ACTION_QURAN_NEXT_SURAH = "com.luthfihijrah.app.ACTION_QURAN_NEXT_SURAH";
  public static final String ACTION_QURAN_PREV_AYAH = "com.luthfihijrah.app.ACTION_QURAN_PREV_AYAH";
  public static final String ACTION_QURAN_NEXT_AYAH = "com.luthfihijrah.app.ACTION_QURAN_NEXT_AYAH";
  public static final String ACTION_QURAN_TOGGLE_AUDIO = "com.luthfihijrah.app.ACTION_QURAN_TOGGLE_AUDIO";
  public static final String ACTION_QURAN_STOP_AUDIO = "com.luthfihijrah.app.ACTION_QURAN_STOP_AUDIO";
  public static final String ACTION_QURAN_PLAY_AYAH = "com.luthfihijrah.app.ACTION_QURAN_PLAY_AYAH";

  @Override
  public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
    try {
      IslamicWidgetHelper.scheduleDailyRefresh(context);
      for (int appWidgetId : appWidgetIds) {
        updateAppWidget(context, appWidgetManager, appWidgetId);
      }
      appWidgetManager.notifyAppWidgetViewDataChanged(appWidgetIds, R.id.widget_quran_list);
    } catch (Exception ignored) {
    }
  }

  @Override
  public void onReceive(Context context, Intent intent) {
    super.onReceive(context, intent);
    if (intent == null || intent.getAction() == null) return;
    String action = intent.getAction();
    if (ACTION_QURAN_PREV_SURAH.equals(action) || ACTION_QURAN_PREV_AYAH.equals(action)) {
      IslamicWidgetHelper.stepQuranWidgetSurah(context, -1);
    } else if (ACTION_QURAN_NEXT_SURAH.equals(action) || ACTION_QURAN_NEXT_AYAH.equals(action)) {
      IslamicWidgetHelper.stepQuranWidgetSurah(context, 1);
    } else if (ACTION_QURAN_TOGGLE_AUDIO.equals(action)) {
      QuranAudioWidgetService.sendAction(context, QuranAudioWidgetService.ACTION_TOGGLE);
    } else if (ACTION_QURAN_STOP_AUDIO.equals(action)) {
      QuranAudioWidgetService.sendAction(context, QuranAudioWidgetService.ACTION_STOP);
    } else if (ACTION_QURAN_PLAY_AYAH.equals(action)) {
      int ayah = intent.getIntExtra(QuranAudioWidgetService.EXTRA_AYAH, 1);
      QuranAudioWidgetService.playSpecificAyah(context, ayah);
    }
  }

  public static void updateAllQuranWidgets(Context context) {
    updateAllQuranWidgets(context, false);
  }

  public static void updateAllQuranWidgets(Context context, boolean scrollToActive) {
    try {
      AppWidgetManager manager = AppWidgetManager.getInstance(context);
      int[] ids = manager.getAppWidgetIds(new ComponentName(context, QuranWidgetProvider.class));
      for (int id : ids) {
        updateAppWidget(context, manager, id, scrollToActive);
      }
    } catch (Exception ignored) {
    }
  }

  public static void updateAppWidget(Context context, AppWidgetManager manager, int widgetId) {
    updateAppWidget(context, manager, widgetId, false);
  }

  public static void updateAppWidget(
      Context context, AppWidgetManager manager, int widgetId, boolean scrollToActive) {
    IslamicWidgetHelper.QuranLastRead last = IslamicWidgetHelper.getSavedQuranLastRead(context);

    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_quran);
    views.setImageViewResource(R.id.widget_quran_sticker, R.drawable.reaction_quran);
    views.setTextViewText(R.id.widget_quran_header, "Ayo Hijrah · Al-Qur'an");
    views.setTextViewText(
        R.id.widget_quran_surah,
        "QS. " + last.surahName + " · Semua Ayat");

    boolean audioActive = QuranAudioWidgetService.isServiceRunning
        && QuranAudioWidgetService.activeSurah == last.surahNumber;
    if (audioActive) {
      views.setTextViewText(
          R.id.widget_quran_audio,
          QuranAudioWidgetService.isPaused ? "▶ Lanjut" : "⏸ Jeda");
      views.setViewVisibility(R.id.widget_quran_audio_stop, View.VISIBLE);
      String statusLabel = QuranAudioWidgetService.playingBasmallah
          ? "Basmallah"
          : ("Ayat " + QuranAudioWidgetService.activeAyah);
      views.setTextViewText(
          R.id.widget_quran_footer,
          (QuranAudioWidgetService.isPaused ? "Dijeda · " : "Murottal · ") + statusLabel);
    } else {
      views.setTextViewText(R.id.widget_quran_audio, "▶ Murottal");
      views.setViewVisibility(R.id.widget_quran_audio_stop, View.GONE);
      views.setTextViewText(
          R.id.widget_quran_footer,
          "Ayo Hijrah · Surah " + last.surahNumber + "/114");
    }

    Intent serviceIntent = new Intent(context, QuranWidgetService.class);
    serviceIntent.putExtra(AppWidgetManager.EXTRA_APPWIDGET_ID, widgetId);
    serviceIntent.setData(Uri.parse(serviceIntent.toUri(Intent.URI_INTENT_SCHEME)));
    views.setRemoteAdapter(R.id.widget_quran_list, serviceIntent);
    views.setEmptyView(R.id.widget_quran_list, R.id.widget_quran_empty);

    PendingIntent launchPi = IslamicWidgetHelper.createLaunchAppIntent(context, 4601);
    views.setOnClickPendingIntent(R.id.widget_quran_root, launchPi);
    views.setOnClickPendingIntent(
        R.id.widget_quran_action,
        IslamicWidgetHelper.createLaunchAppIntent(context, 4602));
    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }

    int templateFlags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      templateFlags |= PendingIntent.FLAG_MUTABLE;
    }

    Intent playAyahIntent = new Intent(context, QuranWidgetProvider.class);
    playAyahIntent.setAction(ACTION_QURAN_PLAY_AYAH);
    views.setPendingIntentTemplate(
        R.id.widget_quran_list,
        PendingIntent.getBroadcast(context, 4607, playAyahIntent, templateFlags));

    Intent prevIntent = new Intent(context, QuranWidgetProvider.class);
    prevIntent.setAction(ACTION_QURAN_PREV_SURAH);
    views.setOnClickPendingIntent(
        R.id.widget_quran_prev,
        PendingIntent.getBroadcast(context, 4603, prevIntent, flags));

    Intent nextIntent = new Intent(context, QuranWidgetProvider.class);
    nextIntent.setAction(ACTION_QURAN_NEXT_SURAH);
    views.setOnClickPendingIntent(
        R.id.widget_quran_next,
        PendingIntent.getBroadcast(context, 4604, nextIntent, flags));

    Intent audioToggleIntent = new Intent(context, QuranWidgetProvider.class);
    audioToggleIntent.setAction(ACTION_QURAN_TOGGLE_AUDIO);
    views.setOnClickPendingIntent(
        R.id.widget_quran_audio,
        PendingIntent.getBroadcast(context, 4605, audioToggleIntent, flags));

    Intent audioStopIntent = new Intent(context, QuranWidgetProvider.class);
    audioStopIntent.setAction(ACTION_QURAN_STOP_AUDIO);
    views.setOnClickPendingIntent(
        R.id.widget_quran_audio_stop,
        PendingIntent.getBroadcast(context, 4606, audioStopIntent, flags));

    manager.updateAppWidget(widgetId, views);
    manager.notifyAppWidgetViewDataChanged(widgetId, R.id.widget_quran_list);

    if (scrollToActive && audioActive) {
      final int targetPos =
          QuranAudioWidgetService.playingBasmallah
              ? 0
              : Math.max(0, QuranAudioWidgetService.activeAyah - 1);
      final Context appCtx = context.getApplicationContext();
      new Handler(Looper.getMainLooper())
          .postDelayed(
              () -> {
                try {
                  AppWidgetManager mgr = AppWidgetManager.getInstance(appCtx);
                  RemoteViews scrollViews =
                      new RemoteViews(appCtx.getPackageName(), R.layout.widget_quran);
                  scrollViews.setScrollPosition(R.id.widget_quran_list, targetPos);
                  mgr.partiallyUpdateAppWidget(widgetId, scrollViews);
                } catch (Exception ignored) {
                }
              },
              260L);
    }
  }
}
