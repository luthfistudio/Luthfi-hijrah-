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

public class ReminderAlarmReceiver extends BroadcastReceiver {
  public static final String ACTION_TRIGGER_REMINDER = "com.luthfihijrah.app.ACTION_TRIGGER_REMINDER";
  public static final String ACTION_STOP_REMINDER = "com.luthfihijrah.app.ACTION_STOP_REMINDER";
  public static final String FALLBACK_CHANNEL_ID = "ayo-hijrah-ibadah-reminder-v6";
  public static final String COPY_CHANNEL_ID = "ayo-hijrah-reminder-copy-v2";

  @Override
  public void onReceive(Context context, Intent intent) {
    if (context == null || intent == null) return;
    String action = intent.getAction();
    if (action == null) return;

    if (ACTION_STOP_REMINDER.equals(action)) {
      Intent stopIntent = new Intent(context, ReminderPlaybackService.class);
      stopIntent.setAction(ReminderPlaybackService.ACTION_STOP);
      try {
        context.startService(stopIntent);
      } catch (Exception ignored) {
      }
      return;
    }

    if (Intent.ACTION_BOOT_COMPLETED.equals(action)
        || Intent.ACTION_TIME_CHANGED.equals(action)
        || Intent.ACTION_TIMEZONE_CHANGED.equals(action)
        || Intent.ACTION_DATE_CHANGED.equals(action)
        || Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)) {
      try {
        ReminderAlarmScheduler.scheduleAll(context);
      } catch (Exception ignored) {
      }
      return;
    }

    if (!ACTION_TRIGGER_REMINDER.equals(action)) return;

    PowerManager.WakeLock wl = null;
    try {
      PowerManager pm = (PowerManager) context.getSystemService(Context.POWER_SERVICE);
      if (pm != null) {
        wl = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "luthfihijrah:reminder_receiver");
        wl.acquire(8000L);
      }
    } catch (Exception ignored) {
    }

    String title = intent.getStringExtra(ReminderPlaybackService.EXTRA_TITLE);
    String body = intent.getStringExtra(ReminderPlaybackService.EXTRA_BODY);
    String reaction = intent.getStringExtra(ReminderPlaybackService.EXTRA_REACTION);
    int notifId = intent.getIntExtra(ReminderPlaybackService.EXTRA_NOTIF_ID, 8801);

    if (title == null || title.trim().isEmpty()) title = "Pengingat Ibadah";
    if (body == null) body = "";
    body = ReminderPlaybackService.ensureBrandSuffix(body);
    if (reaction == null || reaction.trim().isEmpty()) reaction = "salam";

    // Reschedule remaining queued reminders right away so future days stay reliable
    try {
      ReminderAlarmScheduler.scheduleAll(context);
    } catch (Exception ignored) {
    }

    Intent serviceIntent = new Intent(context, ReminderPlaybackService.class);
    serviceIntent.setAction(ReminderPlaybackService.ACTION_START);
    serviceIntent.putExtra(ReminderPlaybackService.EXTRA_TITLE, title);
    serviceIntent.putExtra(ReminderPlaybackService.EXTRA_BODY, body);
    serviceIntent.putExtra(ReminderPlaybackService.EXTRA_REACTION, reaction);
    serviceIntent.putExtra(ReminderPlaybackService.EXTRA_NOTIF_ID, notifId);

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
      postFallbackChimeNotification(context, notifId, title, body, reaction);
    }

    if (wl != null && wl.isHeld()) {
      try {
        wl.release();
      } catch (Exception ignored) {
      }
    }
  }

  public static void postFallbackChimeNotification(
      Context ctx, int notifId, String title, String body, String reaction) {
    try {
      NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm == null) return;

      Uri soundUri = Uri.parse(
          ContentResolver.SCHEME_ANDROID_RESOURCE + "://" + ctx.getPackageName() + "/raw/reminder_chime");

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        NotificationChannel ch = new NotificationChannel(
            FALLBACK_CHANNEL_ID,
            "Pengingat Ibadah, Hadits & Doa — Ayo Hijrah",
            NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Notifikasi dan suara pengingat ibadah dari Aplikasi Ayo Hijrah.");
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build();
        ch.setSound(soundUri, attrs);
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[]{0, 250, 150, 250});
        ch.enableLights(true);
        ch.setLightColor(0xFFF59E0B);
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        nm.createNotificationChannel(ch);
      }

      Intent openIntent = new Intent(ctx, MainActivity.class);
      openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
      int flags = PendingIntent.FLAG_UPDATE_CURRENT;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        flags |= PendingIntent.FLAG_IMMUTABLE;
      }
      PendingIntent pi = PendingIntent.getActivity(ctx, notifId, openIntent, flags);

      Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
          ? new Notification.Builder(ctx, FALLBACK_CHANNEL_ID)
          : new Notification.Builder(ctx);

      builder
          .setSmallIcon(R.drawable.ic_stat_adzan)
          .setSubText("Ayo Hijrah")
          .setContentTitle(title)
          .setContentText(body)
          .setStyle(new Notification.BigTextStyle().bigText(body))
          .setContentIntent(pi)
          .setShowWhen(true)
          .setAutoCancel(true);

      try {
        builder.setLargeIcon(
            BitmapFactory.decodeResource(
                ctx.getResources(),
                ReminderPlaybackService.resolveReactionDrawable(ctx, reaction)));
      } catch (Exception ignored) {
        try {
          builder.setLargeIcon(
              BitmapFactory.decodeResource(ctx.getResources(), R.drawable.reaction_salam));
        } catch (Exception ignored2) {
        }
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        builder.setColor(0xFF073622);
        builder.setVisibility(Notification.VISIBILITY_PUBLIC);
      }

      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
        builder.setSound(soundUri);
        builder.setPriority(Notification.PRIORITY_HIGH);
      } else {
        builder.setPriority(Notification.PRIORITY_HIGH);
      }

      nm.notify(notifId, builder.build());
    } catch (Exception ignored) {
    }
  }

  public static void postSilentCopyNotification(
      Context ctx, int notifId, String title, String body, String reaction) {
    try {
      NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm == null) return;

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        if (nm.getNotificationChannel(COPY_CHANNEL_ID) == null) {
          NotificationChannel ch = new NotificationChannel(
              COPY_CHANNEL_ID,
              "Kartu Pengingat Ibadah — Ayo Hijrah",
              NotificationManager.IMPORTANCE_HIGH);
          ch.setDescription("Menampilkan kartu pengingat ibadah di layar atas saat audio pengingat dibacakan.");
          ch.setSound(null, null);
          ch.enableVibration(true);
          ch.setVibrationPattern(new long[]{0, 220, 120, 220});
          ch.enableLights(true);
          ch.setLightColor(0xFFF59E0B);
          ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
          nm.createNotificationChannel(ch);
        }
      }

      Intent openIntent = new Intent(ctx, MainActivity.class);
      openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
      int flags = PendingIntent.FLAG_UPDATE_CURRENT;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        flags |= PendingIntent.FLAG_IMMUTABLE;
      }
      PendingIntent pi = PendingIntent.getActivity(ctx, notifId, openIntent, flags);

      Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
          ? new Notification.Builder(ctx, COPY_CHANNEL_ID)
          : new Notification.Builder(ctx);

      builder
          .setSmallIcon(R.drawable.ic_stat_adzan)
          .setSubText("Ayo Hijrah")
          .setContentTitle(title)
          .setContentText(body)
          .setStyle(new Notification.BigTextStyle().bigText(body))
          .setContentIntent(pi)
          .setShowWhen(true)
          .setOnlyAlertOnce(false)
          .setAutoCancel(true);

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        builder.setVisibility(Notification.VISIBILITY_PUBLIC);
        builder.setVibrate(new long[]{0, 220, 120, 220});
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        builder.setColor(0xFF073622);
      }

      try {
        builder.setLargeIcon(
            BitmapFactory.decodeResource(
                ctx.getResources(),
                ReminderPlaybackService.resolveReactionDrawable(ctx, reaction)));
      } catch (Exception ignored) {
        try {
          builder.setLargeIcon(
              BitmapFactory.decodeResource(ctx.getResources(), R.drawable.reaction_salam));
        } catch (Exception ignored2) {
        }
      }

      builder.setPriority(Notification.PRIORITY_HIGH);
      nm.notify(notifId, builder.build());
    } catch (Exception ignored) {
    }
  }
}
