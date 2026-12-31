package com.luthfihijrah.app.widgets;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import android.os.PowerManager;
import com.luthfihijrah.app.MainActivity;
import com.luthfihijrah.app.R;

public class AdzanAlarmReceiver extends BroadcastReceiver {
  public static final String ACTION_TRIGGER_ADZAN = "com.luthfihijrah.app.ACTION_TRIGGER_ADZAN";
  public static final String ACTION_STOP_ADZAN = "com.luthfihijrah.app.ACTION_STOP_ADZAN";
  private static final String FALLBACK_CHANNEL_ID = "ayo-hijrah-adzan-alarm-v5";

  @Override
  public void onReceive(Context context, Intent intent) {
    if (context == null || intent == null) return;
    String action = intent.getAction();
    if (action == null) return;

    if (ACTION_STOP_ADZAN.equals(action)) {
      Intent stopIntent = new Intent(context, AdzanPlaybackService.class);
      stopIntent.setAction(AdzanPlaybackService.ACTION_STOP);
      try {
        context.startService(stopIntent);
      } catch (Exception ignored) {
      }
      NotificationManager nm = (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm != null) {
        nm.cancel(AdzanPlaybackService.NOTIFICATION_ID);
        nm.cancel(AdzanPlaybackService.NOTIFICATION_ID + 1);
      }
      return;
    }

    if (Intent.ACTION_BOOT_COMPLETED.equals(action)
        || Intent.ACTION_TIME_CHANGED.equals(action)
        || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
        || Intent.ACTION_DATE_CHANGED.equals(action)
        || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
      try {
        AdzanAlarmScheduler.scheduleUpcomingAlarms(context);
      } catch (Exception ignored) {
      }
      return;
    }

    if (!ACTION_TRIGGER_ADZAN.equals(action)) return;

    PowerManager.WakeLock wl = null;
    try {
      PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
      if (pm != null) {
        wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ayohijrah:adzan_receiver");
        wl.acquire(15000L);
      }
    } catch (Exception ignored) {
    }

    String prayerLabel = intent.getStringExtra(AdzanPlaybackService.EXTRA_PRAYER_LABEL);
    String cityName = intent.getStringExtra(AdzanPlaybackService.EXTRA_CITY_NAME);
    boolean withBeduk = intent.getBooleanExtra(AdzanPlaybackService.EXTRA_WITH_BEDUK, true);
    String trackFile = intent.getStringExtra(AdzanPlaybackService.EXTRA_TRACK_FILE);
    String introText = intent.getStringExtra(AdzanPlaybackService.EXTRA_INTRO_TEXT);
    boolean isTest = intent.getBooleanExtra(AdzanPlaybackService.EXTRA_IS_TEST, false);

    if (prayerLabel == null || prayerLabel.trim().isEmpty()) {
      prayerLabel = "Sholat";
    }
    if (cityName == null || cityName.trim().isEmpty()) {
      cityName = IslamicWidgetHelper.getSavedCity(context).name;
    }
    trackFile = AdzanAlarmScheduler.sanitizeTrackFile(trackFile);
    introText = (introText == null || introText.trim().isEmpty())
        ? AdzanAlarmScheduler.getIntroText(context)
        : AdzanAlarmScheduler.sanitizeIntroText(introText);

    // Reschedule upcoming prayer alarms right away so tomorrow continues automatically
    if (!isTest) {
      try {
        AdzanAlarmScheduler.scheduleUpcomingAlarms(context);
      } catch (Exception ignored) {
      }
    }

    Intent serviceIntent = new Intent(context, AdzanPlaybackService.class);
    serviceIntent.setAction(AdzanPlaybackService.ACTION_START);
    serviceIntent.putExtra(AdzanPlaybackService.EXTRA_PRAYER_LABEL, prayerLabel);
    serviceIntent.putExtra(AdzanPlaybackService.EXTRA_CITY_NAME, cityName);
    serviceIntent.putExtra(AdzanPlaybackService.EXTRA_WITH_BEDUK, withBeduk);
    serviceIntent.putExtra(AdzanPlaybackService.EXTRA_TRACK_FILE, trackFile);
    serviceIntent.putExtra(AdzanPlaybackService.EXTRA_INTRO_TEXT, introText);
    serviceIntent.putExtra(AdzanPlaybackService.EXTRA_IS_TEST, isTest);

    boolean started = false;
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        context.startForegroundService(serviceIntent);
      } else {
        context.startService(serviceIntent);
      }
      started = true;
    } catch (Exception ignored) {
    }

    if (!started) {
      postFallbackSoundNotification(context, prayerLabel, cityName, introText);
    }

    if (wl != null && wl.isHeld()) {
      try {
        wl.release();
      } catch (Exception ignored) {
      }
    }
  }

  private void postFallbackSoundNotification(
      Context ctx, String prayerLabel, String cityName, String introText) {
    try {
      NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm == null) return;

      Uri soundUri = Uri.parse(
          ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + ctx.getPackageName() + "/raw/adzan_alarm");

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        NotificationChannel ch = new NotificationChannel(
            FALLBACK_CHANNEL_ID,
            "Alarm Adzan & Beduk — Ayo Hijrah",
            NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Notifikasi dan suara adzan otomatis saat waktu sholat tiba.");
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        ch.setSound(soundUri, attrs);
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 500, 250, 500, 250, 500});
        ch.enableLights(true);
        ch.setLightColor(0xFFF59E0B);
        try {
          ch.setBypassDnd(true);
        } catch (Exception ignored) {
        }
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
      }

      Intent openIntent = new Intent(ctx, MainActivity.class);
      openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
      int flags = PendingIntent.FLAG_UPDATE_CURRENT;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        flags |= PendingIntent.FLAG_IMMUTABLE;
      }
      PendingIntent pi = PendingIntent.getActivity(ctx, 7702, openIntent, flags);

      Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
          ? new Notification.Builder(ctx, FALLBACK_CHANNEL_ID)
          : new Notification.Builder(ctx);

      builder
          .setSmallIcon(R.drawable.ic_stat_adzan)
          .setSubText("Ayo Hijrah")
          .setContentTitle("Waktu Sholat " + prayerLabel + " — " + cityName)
          .setContentText(introText)
          .setStyle(new Notification.BigTextStyle().bigText(introText))
          .setContentIntent(pi)
          .setFullScreenIntent(pi, true)
          .setAutoCancel(true)
          .setShowWhen(true)
          .setCategory(Notification.CATEGORY_ALARM);

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        builder.setVisibility(Notification.VISIBILITY_PUBLIC);
      }

      try {
        builder.setLargeIcon(
            BitmapFactory.decodeResource(ctx.getResources(), R.drawable.reaction_adzan));
      } catch (Exception ignored) {
        try {
          builder.setLargeIcon(
              BitmapFactory.decodeResource(ctx.getResources(), R.drawable.notif_logo_ayo_hijrah));
        } catch (Exception ignored2) {
        }
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        builder.setColor(0xFF073622);
      }

      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
        builder.setSound(soundUri);
        builder.setPriority(Notification.PRIORITY_MAX);
      } else {
        builder.setPriority(Notification.PRIORITY_MAX);
      }

      nm.notify(AdzanPlaybackService.NOTIFICATION_ID + 1, builder.build());
    } catch (Exception ignored) {
    }
  }
}
