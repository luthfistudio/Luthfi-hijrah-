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
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

public class AdzanPlaybackService extends Service {
  public static final String ACTION_START = "com.luthfihijrah.app.ADZAN_SERVICE_START";
  public static final String ACTION_STOP = "com.luthfihijrah.app.ADZAN_SERVICE_STOP";

  public static final String EXTRA_PRAYER_LABEL = "prayerLabel";
  public static final String EXTRA_CITY_NAME = "cityName";
  public static final String EXTRA_WITH_BEDUK = "withBeduk";
  public static final String EXTRA_TRACK_FILE = "trackFile";
  public static final String EXTRA_IS_TEST = "isTest";

  public static final int NOTIFICATION_ID = 7701;
  private static final String CHANNEL_ID = "luthfi-adzan-playing-v3";
  private static final String INTRO_TEXT =
      "Kita akan mendengarkan kumandang adzan dari aplikasi LUTHFI HIJRAH";

  // Calm, dignified breathing pauses so beduk, voice intro, and adzan never rush or cut off
  private static final long BEDUK_SAFETY_TIMEOUT_MS = 5800L;
  private static final long POST_BEDUK_PAUSE_MS = 1300L;
  private static final long TTS_INIT_TIMEOUT_MS = 7500L;
  private static final long TTS_SPEAK_TIMEOUT_MS = 16500L;
  private static final long POST_INTRO_PAUSE_MS = 1600L;

  private final Handler mainHandler = new Handler(Looper.getMainLooper());
  private final List<Runnable> ttsReadyWaiters = new ArrayList<>();

  private MediaPlayer mediaPlayer;
  private TextToSpeech tts;
  private volatile boolean ttsReady = false;
  private volatile boolean ttsInitializing = false;
  private volatile boolean ttsInitFailed = false;

  private PowerManager.WakeLock wakeLock;
  private AudioManager audioManager;
  private AudioFocusRequest audioFocusRequest;

  private volatile boolean stopped = false;
  private volatile int sessionToken = 0;

  private String currentTitle = "Waktu Sholat — Luthfi Hijrah";
  private String currentTrackFile = AdzanAlarmScheduler.DEFAULT_TRACK_FILE;

  @Override
  public IBinder onBind(Intent intent) {
    return null;
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    String action = intent != null ? intent.getAction() : null;
    if (ACTION_STOP.equals(action)) {
      stopPlaybackAndExit();
      return START_NOT_STICKY;
    }

    String prayerLabel = intent != null ? intent.getStringExtra(EXTRA_PRAYER_LABEL) : "Sholat";
    String cityName = intent != null ? intent.getStringExtra(EXTRA_CITY_NAME) : "";
    boolean withBeduk = intent == null || intent.getBooleanExtra(EXTRA_WITH_BEDUK, true);
    String trackFile =
        intent != null ? intent.getStringExtra(EXTRA_TRACK_FILE) : AdzanAlarmScheduler.DEFAULT_TRACK_FILE;
    boolean isTest = intent != null && intent.getBooleanExtra(EXTRA_IS_TEST, false);

    if (prayerLabel == null || prayerLabel.trim().isEmpty()) {
      prayerLabel = "Sholat";
    }
    if (cityName == null || cityName.trim().isEmpty()) {
      cityName = IslamicWidgetHelper.getSavedCity(this).name;
    }

    currentTitle = isTest
        ? "Tes Adzan — " + cityName
        : "Waktu Sholat " + prayerLabel + " — " + cityName;
    currentTrackFile = AdzanAlarmScheduler.sanitizeTrackFile(trackFile);

    // Must enter foreground immediately on Android 8–16 to prevent ForegroundServiceDidNotStartInTimeException
    ensureChannel();
    Notification initialNotif = buildNotification(
        currentTitle,
        withBeduk
            ? "Menyiapkan beduk, jeda tenang, suara pengantar, dan adzan..."
            : "Menyiapkan suara pengantar dan kumandang adzan...");
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
        startForeground(NOTIFICATION_ID, initialNotif, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK);
      } else {
        startForeground(NOTIFICATION_ID, initialNotif);
      }
    } catch (Exception ignored) {
    }

    cleanupPlayersOnly();
    stopped = false;
    final int myToken = ++sessionToken;

    acquireWakeLockAndFocus();

    // Pre-warm TextToSpeech immediately so it is ready without delay or cut-off when intro begins
    warmUpTts(myToken);

    if (withBeduk) {
      playBedukStep(myToken);
    } else {
      playVoiceIntroStep(myToken);
    }

    return START_NOT_STICKY;
  }

  private void ensureChannel() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
    NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
    if (nm == null) return;
    NotificationChannel existing = nm.getNotificationChannel(CHANNEL_ID);
    if (existing != null) return;

    NotificationChannel ch = new NotificationChannel(
        CHANNEL_ID,
        "Pemutar Adzan Aktif (Beduk & Pengantar)",
        NotificationManager.IMPORTANCE_HIGH);
    ch.setDescription("Menampilkan kontrol penghentian saat beduk, pengantar, dan adzan diputar.");
    // Silent channel because AdzanPlaybackService plays crisp sequential audio itself on USAGE_ALARM
    ch.setSound(null, null);
    ch.enableVibration(true);
    ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
    nm.createNotificationChannel(ch);
  }

  private Notification buildNotification(String title, String body) {
    Intent openIntent = new Intent(this, MainActivity.class);
    openIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
    int piFlags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      piFlags |= PendingIntent.FLAG_IMMUTABLE;
    }
    PendingIntent contentIntent = PendingIntent.getActivity(this, 7710, openIntent, piFlags);

    Intent stopIntent = new Intent(this, AdzanAlarmReceiver.class);
    stopIntent.setAction(AdzanAlarmReceiver.ACTION_STOP_ADZAN);
    PendingIntent stopPending = PendingIntent.getBroadcast(this, 7711, stopIntent, piFlags);

    Notification.Builder builder = Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
        ? new Notification.Builder(this, CHANNEL_ID)
        : new Notification.Builder(this);

    builder
        .setSmallIcon(R.drawable.ic_stat_adzan)
        .setContentTitle(title)
        .setContentText(body)
        .setStyle(new Notification.BigTextStyle().bigText(body))
        .setContentIntent(contentIntent)
        .setOngoing(true)
        .setOnlyAlertOnce(true)
        .setCategory(Notification.CATEGORY_ALARM);

    try {
      builder.setLargeIcon(
          BitmapFactory.decodeResource(getResources(), R.drawable.reaction_adzan));
    } catch (Exception ignored) {
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
      builder.setVisibility(Notification.VISIBILITY_PUBLIC);
    }

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      Notification.Action stopAction = new Notification.Action.Builder(
          null, "Hentikan Adzan", stopPending).build();
      builder.addAction(stopAction);
    } else if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.JELLY_BEAN) {
      builder.addAction(0, "Hentikan Adzan", stopPending);
    }

    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
      builder.setPriority(Notification.PRIORITY_MAX);
    }

    return builder.build();
  }

  private void updateNotificationText(String body) {
    try {
      NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm != null) {
        nm.notify(NOTIFICATION_ID, buildNotification(currentTitle, body));
      }
    } catch (Exception ignored) {
    }
  }

  private AudioAttributes buildAlarmMusicAttributes() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
      return new AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
          .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
          .build();
    }
    return null;
  }

  private AudioAttributes buildAlarmSpeechAttributes() {
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
      return new AudioAttributes.Builder()
          .setUsage(AudioAttributes.USAGE_ALARM)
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
          wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "luthfihijrah:adzan_playback");
          wakeLock.setReferenceCounted(false);
        }
      }
      if (wakeLock != null && !wakeLock.isHeld()) {
        wakeLock.acquire(6 * 60 * 1000L);
      }
    } catch (Exception ignored) {
    }

    try {
      audioManager = (AudioManager) getSystemService(Context.AUDIO_SERVICE);
      if (audioManager == null) return;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        AudioAttributes attrs = buildAlarmMusicAttributes();
        audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
            .setAudioAttributes(attrs)
            .setWillPauseWhenDucked(false)
            .build();
        audioManager.requestAudioFocus(audioFocusRequest);
      } else {
        audioManager.requestAudioFocus(
            null, AudioManager.STREAM_ALARM, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
      }
    } catch (Exception ignored) {
    }
  }

  private boolean isLangUsable(int res) {
    return res != TextToSpeech.LANG_MISSING_DATA && res != TextToSpeech.LANG_NOT_SUPPORTED;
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
            if (!isLangUsable(idRes)) {
              int msRes = tts.setLanguage(new Locale("ms", "MY"));
              if (!isLangUsable(msRes)) {
                tts.setLanguage(Locale.getDefault());
              }
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
              tts.setAudioAttributes(buildAlarmSpeechAttributes());
            }
            tts.setSpeechRate(0.88f);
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

        List<Runnable> waiters = new ArrayList<>(ttsReadyWaiters);
        ttsReadyWaiters.clear();
        for (Runnable r : waiters) {
          r.run();
        }
      }));
    } catch (Throwable ignored) {
      ttsInitializing = false;
      ttsReady = false;
      ttsInitFailed = true;
      List<Runnable> waiters = new ArrayList<>(ttsReadyWaiters);
      ttsReadyWaiters.clear();
      for (Runnable r : waiters) {
        r.run();
      }
    }
  }

  private void playBedukStep(final int token) {
    if (stopped || token != sessionToken) return;
    updateNotificationText("1/3 · Membunyikan beduk panggilan sholat...");

    final boolean[] advanced = new boolean[]{false};
    final Runnable nextStep = () -> {
      if (stopped || token != sessionToken || advanced[0]) return;
      advanced[0] = true;
      releaseMediaPlayer();
      updateNotificationText("Jeda sejenak sebelum suara pengantar...");
      mainHandler.postDelayed(() -> {
        if (!stopped && token == sessionToken) {
          playVoiceIntroStep(token);
        }
      }, POST_BEDUK_PAUSE_MS);
    };

    // Generous safety timeout so beduk always finishes smoothly without stalling
    mainHandler.postDelayed(nextStep, BEDUK_SAFETY_TIMEOUT_MS);

    try {
      MediaPlayer mp = new MediaPlayer();
      mediaPlayer = mp;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        mp.setAudioAttributes(buildAlarmMusicAttributes());
      } else {
        mp.setAudioStreamType(AudioManager.STREAM_ALARM);
      }
      AssetFileDescriptor afd = getResources().openRawResourceFd(R.raw.bedug_pattern);
      if (afd == null) {
        nextStep.run();
        return;
      }
      mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
      afd.close();
      mp.setVolume(1.0f, 1.0f);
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

  private void playVoiceIntroStep(final int token) {
    if (stopped || token != sessionToken) return;
    updateNotificationText("2/3 · Suara pengantar: \"" + INTRO_TEXT + "\"");

    final boolean[] advanced = new boolean[]{false};
    final Runnable[] activeSpeakTimeoutHolder = new Runnable[1];
    final Runnable[] activeInitTimeoutHolder = new Runnable[1];

    final Runnable advanceWithPause = () -> {
      if (stopped || token != sessionToken || advanced[0]) return;
      advanced[0] = true;
      if (activeInitTimeoutHolder[0] != null) {
        mainHandler.removeCallbacks(activeInitTimeoutHolder[0]);
      }
      if (activeSpeakTimeoutHolder[0] != null) {
        mainHandler.removeCallbacks(activeSpeakTimeoutHolder[0]);
      }
      releaseTts();
      updateNotificationText("Jeda sejenak sebelum kumandang adzan...");
      mainHandler.postDelayed(() -> {
        if (!stopped && token == sessionToken) {
          playAdzanStep(token);
        }
      }, POST_INTRO_PAUSE_MS);
    };

    final Runnable advanceOnTtsFailure = () -> {
      if (stopped || token != sessionToken || advanced[0]) return;
      advanced[0] = true;
      if (activeInitTimeoutHolder[0] != null) {
        mainHandler.removeCallbacks(activeInitTimeoutHolder[0]);
      }
      if (activeSpeakTimeoutHolder[0] != null) {
        mainHandler.removeCallbacks(activeSpeakTimeoutHolder[0]);
      }
      releaseTts();
      mainHandler.postDelayed(() -> {
        if (!stopped && token == sessionToken) {
          playAdzanStep(token);
        }
      }, 650L);
    };

    final Runnable startSpeaking = () -> {
      if (stopped || token != sessionToken || advanced[0]) return;
      if (activeInitTimeoutHolder[0] != null) {
        mainHandler.removeCallbacks(activeInitTimeoutHolder[0]);
      }
      if (!ttsReady || tts == null || ttsInitFailed) {
        advanceOnTtsFailure.run();
        return;
      }

      try {
        // Two-stage timeout: generous full-sentence speak window started ONLY once speech starts
        final Runnable speakTimeout = () -> advanceWithPause.run();
        activeSpeakTimeoutHolder[0] = speakTimeout;
        mainHandler.postDelayed(speakTimeout, TTS_SPEAK_TIMEOUT_MS);

        final String utteranceId = "lh_adzan_intro_" + token;
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
          @Override
          public void onStart(String id) {
            if (!utteranceId.equals(id)) return;
            mainHandler.post(() -> {
              if (activeInitTimeoutHolder[0] != null) {
                mainHandler.removeCallbacks(activeInitTimeoutHolder[0]);
              }
            });
          }

          @Override
          public void onDone(String id) {
            if (!utteranceId.equals(id)) return;
            mainHandler.post(advanceWithPause);
          }

          @Override
          public void onStop(String id, boolean interrupted) {
            if (!utteranceId.equals(id)) return;
            mainHandler.post(advanceOnTtsFailure);
          }

          @Override
          @SuppressWarnings("deprecation")
          public void onError(String id) {
            if (!utteranceId.equals(id)) return;
            mainHandler.post(advanceOnTtsFailure);
          }

          @Override
          public void onError(String id, int errorCode) {
            if (!utteranceId.equals(id)) return;
            mainHandler.post(advanceOnTtsFailure);
          }
        });

        Bundle params = new Bundle();
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) {
          params.putString(
              TextToSpeech.Engine.KEY_PARAM_STREAM, String.valueOf(AudioManager.STREAM_ALARM));
        } else {
          params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
        }

        int res = tts.speak(INTRO_TEXT, TextToSpeech.QUEUE_FLUSH, params, utteranceId);
        if (res != TextToSpeech.SUCCESS) {
          advanceOnTtsFailure.run();
        }
      } catch (Throwable ignored) {
        advanceOnTtsFailure.run();
      }
    };

    if (ttsReady && tts != null) {
      startSpeaking.run();
      return;
    }

    // Stage 1: Wait patiently for TTS engine warm-up (up to 7.5s) before ever skipping intro
    final Runnable initTimeout = () -> {
      if (stopped || token != sessionToken || advanced[0]) return;
      ttsReadyWaiters.clear();
      advanceOnTtsFailure.run();
    };
    activeInitTimeoutHolder[0] = initTimeout;
    mainHandler.postDelayed(initTimeout, TTS_INIT_TIMEOUT_MS);

    ttsReadyWaiters.add(startSpeaking);
    if (!ttsInitializing) {
      warmUpTts(token);
    }
  }

  private void playAdzanStep(final int token) {
    if (stopped || token != sessionToken) return;
    updateNotificationText("3/3 · Sedang mengumandangkan Adzan Luthfi Hijrah...");

    // Try selected MP3 from assets first, then fall back to res/raw/adzan_alarm.mp3
    if (startAdzanFromAssets(token, currentTrackFile)) {
      return;
    }
    if (startAdzanFromRawFallback(token)) {
      return;
    }
    stopPlaybackAndExit();
  }

  private boolean startAdzanFromAssets(final int token, String trackFile) {
    AssetFileDescriptor afd = null;
    try {
      afd = getAssets().openFd(
          "public/assets/aistudio/" + AdzanAlarmScheduler.sanitizeTrackFile(trackFile));
      MediaPlayer mp = new MediaPlayer();
      mediaPlayer = mp;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        mp.setAudioAttributes(buildAlarmMusicAttributes());
      } else {
        mp.setAudioStreamType(AudioManager.STREAM_ALARM);
      }
      mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
      afd.close();
      afd = null;
      mp.setVolume(1.0f, 1.0f);
      mp.setOnCompletionListener(player -> mainHandler.post(() -> {
        if (token == sessionToken) stopPlaybackAndExit();
      }));
      mp.setOnErrorListener((player, what, extra) -> {
        mainHandler.post(() -> {
          if (stopped || token != sessionToken) return;
          releaseMediaPlayer();
          if (!startAdzanFromRawFallback(token)) {
            stopPlaybackAndExit();
          }
        });
        return true;
      });
      mp.prepare();
      if (stopped || token != sessionToken) {
        releaseMediaPlayer();
        return true;
      }
      mp.start();
      return true;
    } catch (Exception ignored) {
      if (afd != null) {
        try {
          afd.close();
        } catch (Exception ignored2) {
        }
      }
      releaseMediaPlayer();
      return false;
    }
  }

  private boolean startAdzanFromRawFallback(final int token) {
    AssetFileDescriptor afd = null;
    try {
      afd = getResources().openRawResourceFd(R.raw.adzan_alarm);
      if (afd == null) return false;
      MediaPlayer mp = new MediaPlayer();
      mediaPlayer = mp;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        mp.setAudioAttributes(buildAlarmMusicAttributes());
      } else {
        mp.setAudioStreamType(AudioManager.STREAM_ALARM);
      }
      mp.setDataSource(afd.getFileDescriptor(), afd.getStartOffset(), afd.getLength());
      afd.close();
      afd = null;
      mp.setVolume(1.0f, 1.0f);
      mp.setOnCompletionListener(player -> mainHandler.post(() -> {
        if (token == sessionToken) stopPlaybackAndExit();
      }));
      mp.setOnErrorListener((player, what, extra) -> {
        mainHandler.post(() -> {
          if (token == sessionToken) stopPlaybackAndExit();
        });
        return true;
      });
      mp.prepare();
      if (stopped || token != sessionToken) {
        releaseMediaPlayer();
        return true;
      }
      mp.start();
      return true;
    } catch (Exception ignored) {
      if (afd != null) {
        try {
          afd.close();
        } catch (Exception ignored2) {
        }
      }
      releaseMediaPlayer();
      return false;
    }
  }

  private void releaseMediaPlayer() {
    if (mediaPlayer != null) {
      try {
        if (mediaPlayer.isPlaying()) {
          mediaPlayer.stop();
        }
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
    ttsReadyWaiters.clear();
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

  private void stopPlaybackAndExit() {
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

    try {
      stopForeground(true);
    } catch (Exception ignored) {
    }
    try {
      NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm != null) {
        nm.cancel(NOTIFICATION_ID);
      }
    } catch (Exception ignored) {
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
