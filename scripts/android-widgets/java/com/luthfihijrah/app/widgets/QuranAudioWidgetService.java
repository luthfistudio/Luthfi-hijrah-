package com.luthfihijrah.app.widgets;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.IBinder;
import android.os.PowerManager;
import com.luthfihijrah.app.MainActivity;
import com.luthfihijrah.app.R;
import java.util.Locale;

public class QuranAudioWidgetService extends Service {
  public static final String ACTION_TOGGLE = "com.luthfihijrah.app.QURAN_AUDIO_TOGGLE";
  public static final String ACTION_PLAY_AYAH = "com.luthfihijrah.app.QURAN_AUDIO_PLAY_AYAH";
  public static final String ACTION_PAUSE_RESUME = "com.luthfihijrah.app.QURAN_AUDIO_PAUSE_RESUME";
  public static final String ACTION_NEXT_AYAH = "com.luthfihijrah.app.QURAN_AUDIO_NEXT_AYAH";
  public static final String ACTION_STOP = "com.luthfihijrah.app.QURAN_AUDIO_STOP";
  public static final String EXTRA_AYAH = "ayah_number";

  private static final int NOTIFICATION_ID = 7731;
  private static final String CHANNEL_ID = "ayo-hijrah-murottal-widget-v1";
  private static final String QARI_SLUG = "Misyari-Rasyid-Al-Afasi";

  private static final int[] SURAH_AYAH_COUNTS = {
    0, 7, 286, 200, 176, 120, 165, 206, 75, 129, 109, 123, 111, 43, 52, 99, 128, 111, 110, 98, 135,
    112, 78, 118, 64, 77, 227, 93, 88, 69, 60, 34, 30, 73, 54, 45, 83, 182, 88, 75, 85, 54, 53, 89,
    59, 37, 35, 38, 29, 18, 45, 60, 49, 62, 55, 78, 96, 29, 22, 24, 13, 14, 11, 11, 18, 12, 12, 30,
    52, 52, 44, 28, 28, 20, 56, 40, 31, 50, 40, 46, 42, 29, 19, 36, 25, 22, 17, 19, 26, 30, 20, 15,
    21, 11, 8, 8, 19, 5, 8, 8, 11, 11, 8, 3, 9, 5, 4, 7, 3, 6, 3, 5, 4, 5, 6
  };

  public static volatile boolean isServiceRunning = false;
  public static volatile boolean isPaused = false;
  public static volatile int activeSurah = 1;
  public static volatile int activeAyah = 1;
  public static volatile boolean playingBasmallah = false;

  private MediaPlayer mediaPlayer;
  private PowerManager.WakeLock wakeLock;
  private AudioManager audioManager;
  private AudioFocusRequest audioFocusRequest;
  private int playToken = 0;

  @Override
  public IBinder onBind(Intent intent) {
    return null;
  }

  public static void sendAction(Context ctx, String action) {
    sendAction(ctx, action, -1);
  }

  public static void playSpecificAyah(Context ctx, int ayahNumber) {
    sendAction(ctx, ACTION_PLAY_AYAH, ayahNumber);
  }

  private static void sendAction(Context ctx, String action, int ayahNumber) {
    try {
      Intent i = new Intent(ctx, QuranAudioWidgetService.class);
      i.setAction(action);
      if (ayahNumber > 0) {
        i.putExtra(EXTRA_AYAH, ayahNumber);
      }
      if (ACTION_STOP.equals(action)) {
        if (isServiceRunning) {
          ctx.startService(i);
        }
        return;
      }
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !isServiceRunning) {
        ctx.startForegroundService(i);
      } else {
        ctx.startService(i);
      }
    } catch (Exception ignored) {
    }
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    String action = intent != null ? intent.getAction() : ACTION_TOGGLE;
    if (ACTION_STOP.equals(action)) {
      stopPlaybackAndExit();
      return START_NOT_STICKY;
    }

    ensureChannel();
    IslamicWidgetHelper.QuranLastRead saved = IslamicWidgetHelper.getSavedQuranLastRead(this);

    if (ACTION_PAUSE_RESUME.equals(action) && isServiceRunning && mediaPlayer != null) {
      togglePauseResume();
      return START_NOT_STICKY;
    }

    if (ACTION_NEXT_AYAH.equals(action) && isServiceRunning) {
      advanceAyah();
      return START_NOT_STICKY;
    }

    if (ACTION_PLAY_AYAH.equals(action)) {
      int requestedAyah = intent != null ? intent.getIntExtra(EXTRA_AYAH, 1) : 1;
      if (requestedAyah < 1) requestedAyah = 1;
      if (isServiceRunning
          && activeSurah == saved.surahNumber
          && !playingBasmallah
          && activeAyah == requestedAyah
          && mediaPlayer != null) {
        togglePauseResume();
        return START_NOT_STICKY;
      }
      activeSurah = saved.surahNumber;
      if (activeSurah < 1 || activeSurah > 114) activeSurah = 1;
      int maxAyah = SURAH_AYAH_COUNTS[activeSurah];
      activeAyah = Math.min(requestedAyah, maxAyah);
      playingBasmallah = false;
      startForegroundNow(buildNotification(saved.surahName, false));
      startStreamCurrentTrack(saved.surahName);
      return START_NOT_STICKY;
    }

    if (ACTION_TOGGLE.equals(action)) {
      if (isServiceRunning && activeSurah == saved.surahNumber && mediaPlayer != null) {
        togglePauseResume();
        return START_NOT_STICKY;
      }
      activeSurah = saved.surahNumber;
      if (activeSurah < 1 || activeSurah > 114) activeSurah = 1;
      activeAyah = Math.max(1, saved.ayahNumber);
      int maxAyah = SURAH_AYAH_COUNTS[activeSurah];
      if (activeAyah > maxAyah) activeAyah = 1;
      playingBasmallah = (activeSurah != 1 && activeSurah != 9 && activeAyah == 1);
      startForegroundNow(buildNotification(saved.surahName, false));
      startStreamCurrentTrack(saved.surahName);
      return START_NOT_STICKY;
    }

    stopPlaybackAndExit();
    return START_NOT_STICKY;
  }

  private void startForegroundNow(Notification notification) {
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(
            NOTIFICATION_ID, notification, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
      } else {
        startForeground(NOTIFICATION_ID, notification);
      }
    } catch (Exception ignored) {
    }
  }

  private void togglePauseResume() {
    IslamicWidgetHelper.QuranLastRead saved = IslamicWidgetHelper.getSavedQuranLastRead(this);
    try {
      if (isPaused) {
        requestAudioFocus();
        mediaPlayer.start();
        isPaused = false;
      } else {
        if (mediaPlayer.isPlaying()) {
          mediaPlayer.pause();
        }
        isPaused = true;
      }
      updateNotification(saved.surahName, isPaused);
      QuranWidgetProvider.updateAllQuranWidgets(this, !isPaused);
    } catch (Exception ignored) {
    }
  }

  private void advanceAyah() {
    IslamicWidgetHelper.QuranLastRead saved = IslamicWidgetHelper.getSavedQuranLastRead(this);
    if (playingBasmallah) {
      playingBasmallah = false;
      activeAyah = 1;
      startStreamCurrentTrack(saved.surahName);
      return;
    }
    int maxAyah = (activeSurah >= 1 && activeSurah <= 114) ? SURAH_AYAH_COUNTS[activeSurah] : 7;
    if (activeAyah < maxAyah) {
      activeAyah += 1;
      startStreamCurrentTrack(saved.surahName);
    } else {
      stopPlaybackAndExit();
    }
  }

  private void startStreamCurrentTrack(final String surahName) {
    final int myToken = ++playToken;
    releaseMediaPlayer();
    acquireWakeLock();
    requestAudioFocus();

    isServiceRunning = true;
    isPaused = false;

    String url;
    if (playingBasmallah) {
      url = "https://cdn.equran.id/audio-partial/" + QARI_SLUG + "/001001.mp3";
    } else {
      url = String.format(
          Locale.US,
          "https://cdn.equran.id/audio-partial/%s/%03d%03d.mp3",
          QARI_SLUG,
          activeSurah,
          activeAyah);
    }

    updateNotification(surahName, false);
    QuranWidgetProvider.updateAllQuranWidgets(this, true);

    try {
      mediaPlayer = new MediaPlayer();
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        mediaPlayer.setAudioAttributes(
            new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                .build());
      } else {
        mediaPlayer.setAudioStreamType(AudioManager.STREAM_MUSIC);
      }
      mediaPlayer.setDataSource(url);
      mediaPlayer.setOnPreparedListener(mp -> {
        if (myToken != playToken) return;
        try {
          mp.start();
          isPaused = false;
          updateNotification(surahName, false);
          QuranWidgetProvider.updateAllQuranWidgets(QuranAudioWidgetService.this, true);
        } catch (Exception ignored) {
          stopPlaybackAndExit();
        }
      });
      mediaPlayer.setOnCompletionListener(mp -> {
        if (myToken != playToken) return;
        advanceAyah();
      });
      mediaPlayer.setOnErrorListener((mp, what, extra) -> {
        if (myToken != playToken) return true;
        stopPlaybackAndExit();
        return true;
      });
      mediaPlayer.prepareAsync();
    } catch (Exception e) {
      stopPlaybackAndExit();
    }
  }

  private void stopPlaybackAndExit() {
    playToken++;
    isServiceRunning = false;
    isPaused = false;
    playingBasmallah = false;
    releaseMediaPlayer();
    abandonAudioFocus();
    releaseWakeLock();
    QuranWidgetProvider.updateAllQuranWidgets(this, false);
    try {
      stopForeground(true);
    } catch (Exception ignored) {
    }
    stopSelf();
  }

  private void releaseMediaPlayer() {
    if (mediaPlayer != null) {
      try {
        mediaPlayer.setOnPreparedListener(null);
        mediaPlayer.setOnCompletionListener(null);
        mediaPlayer.setOnErrorListener(null);
        if (mediaPlayer.isPlaying()) mediaPlayer.stop();
      } catch (Exception ignored) {
      }
      try {
        mediaPlayer.release();
      } catch (Exception ignored) {
      }
      mediaPlayer = null;
    }
  }

  private void acquireWakeLock() {
    try {
      if (wakeLock == null) {
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
          wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "AyoHijrah:QuranMurottal");
          wakeLock.setReferenceCounted(false);
        }
      }
      if (wakeLock != null && !wakeLock.isHeld()) {
        wakeLock.acquire(20 * 60 * 1000L);
      }
    } catch (Exception ignored) {
    }
  }

  private void releaseWakeLock() {
    try {
      if (wakeLock != null && wakeLock.isHeld()) {
        wakeLock.release();
      }
    } catch (Exception ignored) {
    }
  }

  private void requestAudioFocus() {
    try {
      if (audioManager == null) {
        audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
      }
      if (audioManager == null) return;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        AudioAttributes attrs = new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_MEDIA)
            .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
            .build();
        audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
            .setAudioAttributes(attrs)
            .build();
        audioManager.requestAudioFocus(audioFocusRequest);
      } else {
        audioManager.requestAudioFocus(null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN);
      }
    } catch (Exception ignored) {
    }
  }

  private void abandonAudioFocus() {
    try {
      if (audioManager == null) return;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
        audioManager.abandonAudioFocusRequest(audioFocusRequest);
      }
    } catch (Exception ignored) {
    }
  }

  private void ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
    NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
    if (nm == null) return;
    NotificationChannel ch = new NotificationChannel(
        CHANNEL_ID, "Murottal Al-Qur'an Widget", NotificationManager.IMPORTANCE_LOW);
    ch.setDescription("Kontrol audio Murottal Al-Qur'an dari Widget Ayo Hijrah");
    ch.setShowBadge(false);
    nm.createNotificationChannel(ch);
  }

  private void updateNotification(String surahName, boolean paused) {
    try {
      NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm != null) {
        nm.notify(NOTIFICATION_ID, buildNotification(surahName, paused));
      }
    } catch (Exception ignored) {
    }
  }

  private Notification buildNotification(String surahName, boolean paused) {
    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }

    Intent openIntent = new Intent(this, MainActivity.class);
    openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    PendingIntent openPi = PendingIntent.getActivity(this, 4801, openIntent, flags);

    Intent pauseIntent = new Intent(this, QuranAudioWidgetService.class);
    pauseIntent.setAction(ACTION_PAUSE_RESUME);
    PendingIntent pausePi = PendingIntent.getService(this, 4802, pauseIntent, flags);

    Intent nextIntent = new Intent(this, QuranAudioWidgetService.class);
    nextIntent.setAction(ACTION_NEXT_AYAH);
    PendingIntent nextPi = PendingIntent.getService(this, 4803, nextIntent, flags);

    Intent stopIntent = new Intent(this, QuranAudioWidgetService.class);
    stopIntent.setAction(ACTION_STOP);
    PendingIntent stopPi = PendingIntent.getService(this, 4804, stopIntent, flags);

    String statusLine = playingBasmallah
        ? "Basmallah · Misyari Rasyid Al-Afasi"
        : ("Ayat " + activeAyah + " · Misyari Rasyid Al-Afasi");

    Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
        ? new Notification.Builder(this, CHANNEL_ID)
        : new Notification.Builder(this);

    builder
        .setSmallIcon(R.drawable.ic_stat_adzan)
        .setLargeIcon(BitmapFactory.decodeResource(getResources(), R.drawable.reaction_quran))
        .setContentTitle("QS. " + (surahName != null ? surahName : "Al-Fatihah"))
        .setContentText((paused ? "Dijeda · " : "Memutar · ") + statusLine)
        .setSubText("Ayo Hijrah")
        .setContentIntent(openPi)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .addAction(0, paused ? "Lanjut" : "Jeda", pausePi)
        .addAction(0, "Ayat +", nextPi)
        .addAction(0, "Stop", stopPi);

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
      builder.setColor(0xFF073622);
    }

    return builder.build();
  }

  @Override
  public void onDestroy() {
    playToken++;
    isServiceRunning = false;
    isPaused = false;
    releaseMediaPlayer();
    abandonAudioFocus();
    releaseWakeLock();
    super.onDestroy();
  }
}
