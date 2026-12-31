package com.luthfihijrah.app.widgets;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ServiceInfo;
import android.content.res.AssetFileDescriptor;
import android.graphics.BitmapFactory;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.media.MediaPlayer;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.luthfihijrah.app.MainActivity;
import com.luthfihijrah.app.R;
import java.util.Locale;

public class ReminderPlaybackService extends Service {
  public static final String ACTION_START = "com.luthfihijrah.app.REMINDER_SERVICE_START";
  public static final String ACTION_STOP = "com.luthfihijrah.app.REMINDER_SERVICE_STOP";

  public static final String EXTRA_TITLE = "title";
  public static final String EXTRA_BODY = "body";
  public static final String EXTRA_REACTION = "reaction";
  public static final String EXTRA_NOTIF_ID = "notifId";

  private static final int FG_NOTIFICATION_ID = 8799;
  private static final String SILENT_CHANNEL_ID = "ayo-hijrah-reminder-audio-playing-v2";
  private static final String BRAND_SUFFIX = "dari Aplikasi Ayo Hijrah";
  private static final long CHIME_SAFETY_TIMEOUT_MS = 3500L;
  private static final long POST_CHIME_PAUSE_MS = 900L;
  private static final long TTS_INIT_TIMEOUT_MS = 7000L;
  private static final long TTS_SPEAK_TIMEOUT_MS = 22000L;

  private final Handler mainHandler = new Handler(Looper.getMainLooper());
  private MediaPlayer mediaPlayer;
  private TextToSpeech tts;
  private volatile boolean ttsReady = false;
  private volatile boolean ttsInitializing = false;
  private volatile boolean ttsInitFailed = false;
  private Runnable pendingTtsAction;

  private PowerManager.WakeLock wakeLock;
  private AudioManager audioManager;
  private AudioFocusRequest audioFocusRequest;
  private volatile boolean stopped = false;
  private volatile int sessionToken = 0;

  @Override
  public IBinder onBind(Intent intent) {
    return null;
  }

  public static String ensureBrandSuffix(String rawBody) {
    String clean = rawBody != null ? rawBody.replaceAll("\\s+", " ").trim() : "";
    if (clean.isEmpty()) {
      return "Pengingat ibadah, " + BRAND_SUFFIX + ".";
    }
    return clean;
  }

  public static int resolveReactionDrawable(Context ctx, String reaction) {
    String safe = reaction != null ? reaction.toLowerCase(Locale.US).trim() : "salam";
    if (!safe.matches("^[a-z]+$")) safe = "salam";
    int resId = ctx.getResources().getIdentifier("reaction_" + safe, "drawable", ctx.getPackageName());
    return resId != 0 ? resId : R.drawable.reaction_salam;
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    String action = intent != null ? intent.getAction() : null;
    if (ACTION_STOP.equals(action)) {
      stopPlaybackAndExit(true);
      return START_NOT_STICKY;
    }

    String title = intent != null ? intent.getStringExtra(EXTRA_TITLE) : "Pengingat Ibadah";
    String body = intent != null ? intent.getStringExtra(EXTRA_BODY) : "";
    String reaction = intent != null ? intent.getStringExtra(EXTRA_REACTION) : "salam";
    int notifId = intent != null ? intent.getIntExtra(EXTRA_NOTIF_ID, 8801) : 8801;

    if (title == null || title.trim().isEmpty()) title = "Pengingat Ibadah";
    body = ensureBrandSuffix(body);
    if (reaction == null || reaction.trim().isEmpty()) reaction = "salam";

    ensureSilentChannel();
    Notification fgNotif = buildForegroundNotification(title, body, reaction);
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(FG_NOTIFICATION_ID, fgNotif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
      } else {
        startForeground(FG_NOTIFICATION_ID, fgNotif);
      }
    } catch (Exception ignored) {
    }

    // Post silent persistent copy so reminder stays visible without fighting MediaPlayer/TTS audio focus
    ReminderAlarmReceiver.postSilentCopyNotification(this, notifId, title, body, reaction);

    cleanupPlayersOnly();
    stopped = false;
    final int myToken = ++sessionToken;

    audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
    boolean strictSilent = audioManager != null
        && audioManager.getRingerMode() == AudioManager.RINGER_MODE_SILENT
        && audioManager.getStreamVolume(AudioManager.STREAM_ALARM) <= 0
        && audioManager.getStreamVolume(AudioManager.STREAM_MUSIC) <= 0;
    if (strictSilent) {
      // Respect strict Silent mode only when all audio streams are muted
      stopPlaybackAndExit(false);
      return START_NOT_STICKY;
    }

    acquireWakeLockAndFocus();
    warmUpTts(myToken);
    playChimeThenSpeak(myToken, title + ". " + body);

    return START_NOT_STICKY;
  }

  private void ensureSilentChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
    NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
    if (nm == null || nm.getNotificationChannel(SILENT_CHANNEL_ID) != null) return;
    NotificationChannel ch = new NotificationChannel(
        SILENT_CHANNEL_ID,
        "Pemutar Audio Pengingat",
        NotificationManager.IMPORTANCE_LOW);
    ch.setSound(null, null);
    ch.enableVibration(false);
    nm.createNotificationChannel(ch);
  }

  private Notification buildForegroundNotification(String title, String body, String reaction) {
    Intent openIntent = new Intent(this, MainActivity.class);
    openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      piFlags |= PendingIntent.FLAG_IMMUTABLE;
    }
    PendingIntent contentIntent = PendingIntent.getActivity(this, 8791, openIntent, piFlags);

    Intent stopIntent = new Intent(this, ReminderAlarmReceiver.class);
    stopIntent.setAction(ReminderAlarmReceiver.ACTION_STOP_REMINDER);
    PendingIntent stopPending = PendingIntent.getBroadcast(this, 8792, stopIntent, piFlags);

    Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
        ? new Notification.Builder(this, SILENT_CHANNEL_ID)
        : new Notification.Builder(this);

    builder
        .setSmallIcon(R.drawable.ic_stat_adzan)
        .setSubText("Ayo Hijrah")
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(new Notification.BigTextStyle().bigText(body))
        .setContentIntent(contentIntent)
        .setOnlyAlertOnce(true)
        .setOngoing(true);

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
      builder.setColor(0xFF073622);
    }

    try {
      builder.setLargeIcon(
          BitmapFactory.decodeResource(getResources(), resolveReactionDrawable(this, reaction)));
    } catch (Exception ignored) {
      try {
        builder.setLargeIcon(
            BitmapFactory.decodeResource(getResources(), R.drawable.reaction_salam));
      } catch (Exception ignored2) {
      }
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      builder.addAction(new Notification.Action.Builder(null, "Hentikan", stopPending).build());
    }

    return builder.build();
  }

  private boolean shouldUseAlarmStream() {
    if (audioManager == null) return true;
    try {
      int musicVol = audioManager.getStreamVolume(AudioManager.STREAM_MUSIC);
      return musicVol <= 0;
    } catch (Exception ignored) {
      return false;
    }
  }

  private AudioAttributes buildMediaSpeechAttrs() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
      int usage = shouldUseAlarmStream()
          ? AudioAttributes.USAGE_ALARM
          : AudioAttributes.USAGE_MEDIA;
      return new AudioAttributes.Builder()
          .setUsage(usage)
          .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
          .build();
    }
    return null;
  }

  private void acquireWakeLockAndFocus() {
    try {
      if (wakeLock == null) {
        PowerManager pm = (PowerManager) getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
          wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ayohijrah:reminder_audio");
          wakeLock.setReferenceCounted(false);
        }
      }
      if (wakeLock != null && !wakeLock.isHeld()) {
        wakeLock.acquire(90 * 1000L);
      }
    } catch (Exception ignored) {
    }

    try {
      if (audioManager == null) return;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
            .setAudioAttributes(buildMediaSpeechAttrs())
            .setWillPauseWhenDucked(false)
            .build();
        audioManager.requestAudioFocus(audioFocusRequest);
      } else {
        audioManager.requestAudioFocus(
            null, AudioManager.STREAM_MUSIC, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
      }
    } catch (Exception ignored) {
    }
  }

  private void warmUpTts(final int token) {
    if (stopped || token != sessionToken || ttsReady || ttsInitializing) return;
    ttsInitializing = true;
    ttsInitFailed = false;

    try {
      tts = new TextToSpeech(getApplicationContext(), status -> mainHandler.post(() -> {
        if (stopped || token != sessionToken) {
          ttsInitializing = false;
          return;
        }
        ttsInitializing = false;
        if (status == TextToSpeech.SUCCESS && tts != null) {
          try {
            int idRes = tts.setLanguage(new Locale("id", "ID"));
            if (idRes == TextToSpeech.LANG_MISSING_DATA || idRes == TextToSpeech.LANG_NOT_SUPPORTED) {
              int msRes = tts.setLanguage(new Locale("ms", "MY"));
              if (msRes == TextToSpeech.LANG_MISSING_DATA || msRes == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts.setLanguage(Locale.getDefault());
              }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
              tts.setAudioAttributes(buildMediaSpeechAttrs());
            }
            tts.setSpeechRate(0.92f);
            tts.setPitch(1.0f);
            ttsReady = true;
            ttsInitFailed = false;
          } catch (Exception ignored) {
            ttsReady = false;
            ttsInitFailed = true;
          }
        } else {
          ttsReady = false;
          ttsInitFailed = true;
        }

        if (pendingTtsAction != null) {
          Runnable r = pendingTtsAction;
          pendingTtsAction = null;
          r.run();
        }
      }));
    } catch (Throwable ignored) {
      ttsInitializing = false;
      ttsReady = false;
      ttsInitFailed = true;
      if (pendingTtsAction != null) {
        Runnable r = pendingTtsAction;
        pendingTtsAction = null;
        r.run();
      }
    }
  }

  private void playChimeThenSpeak(final int token, final String spokenText) {
    final boolean[] advanced = new boolean[]{false};
    final Runnable nextStep = () -> {
      if (stopped || token != sessionToken || advanced[0]) return;
      advanced[0] = true;
      releaseMediaPlayer();
      mainHandler.postDelayed(() -> {
        if (!stopped && token == sessionToken) {
          speakReminderText(token, spokenText);
        }
      }, POST_CHIME_PAUSE_MS);
    };

    mainHandler.postDelayed(nextStep, CHIME_SAFETY_TIMEOUT_MS);

    try {
      MediaPlayer mp = new MediaPlayer();
      mediaPlayer = mp;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        int usage = shouldUseAlarmStream()
            ? AudioAttributes.USAGE_ALARM
            : AudioAttributes.USAGE_MEDIA;
        mp.setAudioAttributes(new AudioAttributes.Builder()
            .setUsage(usage)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
            .build());
      } else {
        mp.setAudioStreamType(
            shouldUseAlarmStream() ? AudioManager.STREAM_ALARM : AudioManager.STREAM_MUSIC);
      }
      AssetFileDescriptor afd = getResources().openRawResourceFd(R.raw.reminder_chime);
      if (afd == null) {
        nextStep.run();
        return;
      }
      mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
      afd.close();
      mp.setVolume(0.95f, 0.95f);
      mp.setOnCompletionListener(player -> mainHandler.post(nextStep));
      mp.setOnErrorListener((player, what, extra) -> {
        mainHandler.post(nextStep);
        return true;
      });
      mp.prepare();
      if (stopped || token != sessionToken) {
        releaseMediaPlayer();
        return;
      }
      mp.start();
    } catch (Exception ignored) {
      mainHandler.post(nextStep);
    }
  }

  private void speakReminderText(final int token, final String rawText) {
    if (stopped || token != sessionToken) return;
    final String clean = rawText.replaceAll("[“”\"…]", " ").replaceAll("\\s+", " ").trim();
    if (clean.isEmpty()) {
      stopPlaybackAndExit(true);
      return;
    }

    final boolean[] finished = new boolean[]{false};
    final Runnable[] initTimeoutHolder = new Runnable[1];
    final Runnable finishNow = () -> {
      if (stopped || token != sessionToken || finished[0]) return;
      finished[0] = true;
      if (initTimeoutHolder[0] != null) mainHandler.removeCallbacks(initTimeoutHolder[0]);
      stopPlaybackAndExit(true);
    };

    final Runnable startSpeak = () -> {
      if (stopped || token != sessionToken || finished[0]) return;
      if (initTimeoutHolder[0] != null) mainHandler.removeCallbacks(initTimeoutHolder[0]);
      if (!ttsReady || tts == null || ttsInitFailed) {
        finishNow.run();
        return;
      }
      try {
        mainHandler.postDelayed(finishNow, TTS_SPEAK_TIMEOUT_MS);
        final String utteranceId = "lh_rem_" + token;
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
          @Override
          public void onStart(String id) {}

          @Override
          public void onDone(String id) {
            if (utteranceId.equals(id)) mainHandler.postDelayed(finishNow, 350L);
          }

          @Override
          public void onStop(String id, boolean interrupted) {
            if (utteranceId.equals(id)) mainHandler.post(finishNow);
          }

          @Override
          @SuppressWarnings("deprecation")
          public void onError(String id) {
            if (utteranceId.equals(id)) mainHandler.post(finishNow);
          }

          @Override
          public void onError(String id, int errorCode) {
            if (utteranceId.equals(id)) mainHandler.post(finishNow);
          }
        });

        Bundle params = new Bundle();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) {
          params.putString(TextToSpeech.Engine.KEY_PARAM_STREAM, String.valueOf(AudioManager.STREAM_MUSIC));
        } else {
          params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
        }
        int res = tts.speak(clean, TextToSpeech.QUEUE_FLUSH, params, utteranceId);
        if (res != TextToSpeech.SUCCESS) {
          finishNow.run();
        }
      } catch (Throwable ignored) {
        finishNow.run();
      }
    };

    if (ttsReady && tts != null) {
      startSpeak.run();
      return;
    }

    final Runnable initTimeout = () -> {
      pendingTtsAction = null;
      finishNow.run();
    };
    initTimeoutHolder[0] = initTimeout;
    mainHandler.postDelayed(initTimeout, TTS_INIT_TIMEOUT_MS);
    pendingTtsAction = startSpeak;
    if (!ttsInitializing) {
      warmUpTts(token);
    }
  }

  private void releaseMediaPlayer() {
    if (mediaPlayer != null) {
      try {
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

  private void releaseTts() {
    pendingTtsAction = null;
    ttsReady = false;
    ttsInitializing = false;
    if (tts != null) {
      try {
        tts.stop();
      } catch (Exception ignored) {
      }
      try {
        tts.shutdown();
      } catch (Exception ignored) {
      }
      tts = null;
    }
  }

  private void cleanupPlayersOnly() {
    mainHandler.removeCallbacksAndMessages(null);
    releaseMediaPlayer();
    releaseTts();
  }

  private void stopPlaybackAndExit(boolean removeFg) {
    stopped = true;
    sessionToken++;
    cleanupPlayersOnly();

    if (audioManager != null) {
      try {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && audioFocusRequest != null) {
          audioManager.abandonAudioFocusRequest(audioFocusRequest);
        } else {
          audioManager.abandonAudioFocus(null);
        }
      } catch (Exception ignored) {
      }
      audioFocusRequest = null;
    }

    if (wakeLock != null && wakeLock.isHeld()) {
      try {
        wakeLock.release();
      } catch (Exception ignored) {
      }
    }

    if (removeFg) {
      try {
        stopForeground(true);
      } catch (Exception ignored) {
      }
    }
    stopSelf();
  }

  @Override
  public void onDestroy() {
    stopped = true;
    sessionToken++;
    cleanupPlayersOnly();
    if (wakeLock != null && wakeLock.isHeld()) {
      try {
        wakeLock.release();
      } catch (Exception ignored) {
      }
    }
    super.onDestroy();
  }
}
