package com.luthfihijrah.app.widgets;

import android.content.Context;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

@CapacitorPlugin(name = "NativeTts")
public class NativeTtsPlugin extends Plugin {
  private final Handler mainHandler = new Handler(Looper.getMainLooper());
  private final List<Runnable> pendingInitCallbacks = new ArrayList<>();

  private TextToSpeech tts;
  private volatile boolean ttsReady = false;
  private volatile boolean ttsInitializing = false;
  private volatile boolean ttsFailed = false;
  private volatile long sessionSeq = 0L;

  private PluginCall activeCall;
  private Runnable activeTimeout;
  private PowerManager.WakeLock wakeLock;
  private AudioManager audioManager;
  private AudioFocusRequest audioFocusRequest;
  private final AudioManager.OnAudioFocusChangeListener focusChangeListener = focusChange -> {
    // Keep speaking even on transient focus changes so playback stays reliable
  };

  private void acquirePlaybackResources() {
    try {
      Context ctx = getContext() != null ? getContext().getApplicationContext() : null;
      if (ctx == null) return;

      if (wakeLock == null) {
        PowerManager pm = (PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        if (pm != null) {
          wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "LuthfiHijrah:NativeTtsWakeLock");
          wakeLock.setReferenceCounted(false);
        }
      }
      if (wakeLock != null && !wakeLock.isHeld()) {
        wakeLock.acquire(180000L);
      }

      if (audioManager == null) {
        audioManager = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
      }
      if (audioManager != null) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          if (audioFocusRequest == null) {
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                .build();
            audioFocusRequest = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                .setAudioAttributes(attrs)
                .setOnAudioFocusChangeListener(focusChangeListener)
                .setAcceptsDelayedFocusGain(false)
                .build();
          }
          audioManager.requestAudioFocus(audioFocusRequest);
        } else {
          audioManager.requestAudioFocus(
              focusChangeListener,
              AudioManager.STREAM_MUSIC,
              AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
        }
      }
    } catch (Throwable ignored) {
    }
  }

  private void releasePlaybackResources() {
    try {
      if (audioManager != null) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
          if (audioFocusRequest != null) {
            audioManager.abandonAudioFocusRequest(audioFocusRequest);
          }
        } else {
          audioManager.abandonAudioFocus(focusChangeListener);
        }
      }
    } catch (Throwable ignored) {
    }
    try {
      if (wakeLock != null && wakeLock.isHeld()) {
        wakeLock.release();
      }
    } catch (Throwable ignored) {
    }
  }

  private void ensureTtsInitialized(final Runnable callback) {
    mainHandler.post(() -> {
      if (ttsReady && tts != null) {
        callback.run();
        return;
      }
      if (ttsFailed) {
        // Retry once cleanly in case speech service was installed or woke up
        ttsFailed = false;
      }
      pendingInitCallbacks.add(callback);
      if (ttsInitializing) {
        return;
      }
      ttsInitializing = true;

      try {
        tts = new TextToSpeech(getContext().getApplicationContext(), status -> mainHandler.post(() -> {
          ttsInitializing = false;
          if (status == TextToSpeech.SUCCESS && tts != null) {
            ttsReady = true;
            ttsFailed = false;
            try {
              if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                AudioAttributes attrs = new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_MEDIA)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
                    .build();
                tts.setAudioAttributes(attrs);
              }
            } catch (Exception ignored) {
            }
          } else {
            ttsReady = false;
            ttsFailed = true;
            releaseTtsEngine();
          }

          List<Runnable> toRun = new ArrayList<>(pendingInitCallbacks);
          pendingInitCallbacks.clear();
          for (Runnable r : toRun) {
            r.run();
          }
        }));
      } catch (Throwable ignored) {
        ttsInitializing = false;
        ttsReady = false;
        ttsFailed = true;
        releaseTtsEngine();
        List<Runnable> toRun = new ArrayList<>(pendingInitCallbacks);
        pendingInitCallbacks.clear();
        for (Runnable r : toRun) {
          r.run();
        }
      }
    });
  }

  private void clearActiveTimeout() {
    if (activeTimeout != null) {
      mainHandler.removeCallbacks(activeTimeout);
      activeTimeout = null;
    }
  }

  private void resolveCall(PluginCall call, boolean ok, String reason) {
    if (call == null) return;
    JSObject res = new JSObject();
    res.put("ok", ok);
    if (reason != null && !reason.isEmpty()) {
      res.put("reason", reason);
    }
    try {
      call.resolve(res);
    } catch (Exception ignored) {
    }
  }

  private void finishActiveCall(long token, boolean ok, String reason) {
    mainHandler.post(() -> {
      if (token != sessionSeq) return;
      clearActiveTimeout();
      releasePlaybackResources();
      PluginCall call = activeCall;
      activeCall = null;
      resolveCall(call, ok, reason);
    });
  }

  private void cancelActiveCall(String reason) {
    sessionSeq++;
    clearActiveTimeout();
    releasePlaybackResources();
    PluginCall previous = activeCall;
    activeCall = null;
    resolveCall(previous, false, reason);
    if (tts != null && ttsReady) {
      try {
        tts.stop();
      } catch (Exception ignored) {
      }
    }
  }

  private boolean isLangUsable(int result) {
    return result != TextToSpeech.LANG_MISSING_DATA && result != TextToSpeech.LANG_NOT_SUPPORTED;
  }

  private String selectLanguageAndText(TextToSpeech engine, String requestedLang, String text, String fallbackText) {
    String cleanLang = requestedLang != null ? requestedLang.toLowerCase(Locale.US) : "id-id";
    if (cleanLang.startsWith("ar")) {
      int arSa = engine.setLanguage(new Locale("ar", "SA"));
      if (isLangUsable(arSa)) return text;
      int ar = engine.setLanguage(new Locale("ar"));
      if (isLangUsable(ar)) return text;
      // Arabic TTS voice missing on device: fall back to Indonesian phonetic text when provided
      if (fallbackText != null && !fallbackText.trim().isEmpty()) {
        int idRes = engine.setLanguage(new Locale("id", "ID"));
        if (!isLangUsable(idRes)) {
          int msRes = engine.setLanguage(new Locale("ms", "MY"));
          if (!isLangUsable(msRes)) {
            engine.setLanguage(Locale.getDefault());
          }
        }
        return fallbackText.trim();
      }
      engine.setLanguage(Locale.getDefault());
      return text;
    }

    int idRes = engine.setLanguage(new Locale("id", "ID"));
    if (!isLangUsable(idRes)) {
      int msRes = engine.setLanguage(new Locale("ms", "MY"));
      if (!isLangUsable(msRes)) {
        engine.setLanguage(Locale.getDefault());
      }
    }
    return text;
  }

  @PluginMethod
  public void isAvailable(PluginCall call) {
    JSObject res = new JSObject();
    res.put("available", true);
    res.put("ready", ttsReady);
    call.resolve(res);
  }

  @PluginMethod
  public void stop(PluginCall call) {
    mainHandler.post(() -> {
      cancelActiveCall("stopped");
      JSObject res = new JSObject();
      res.put("stopped", true);
      call.resolve(res);
    });
  }

  @PluginMethod
  public void speak(final PluginCall call) {
    final String rawText = call.getString("text", "");
    final String fallbackText = call.getString("fallbackText", "");
    final String lang = call.getString("lang", "id-ID");
    final float rate = call.getFloat("rate", 0.96f);
    final float pitch = call.getFloat("pitch", 1.0f);

    final String cleanText = rawText != null ? rawText.replaceAll("\\s+", " ").trim() : "";
    final String cleanFallback = fallbackText != null ? fallbackText.replaceAll("\\s+", " ").trim() : "";
    if (cleanText.isEmpty() && cleanFallback.isEmpty()) {
      resolveCall(call, false, "empty_text");
      return;
    }

    mainHandler.post(() -> {
      cancelActiveCall("replaced");
      final long myToken = sessionSeq;
      activeCall = call;

      final Runnable initTimeout = () -> {
        if (myToken == sessionSeq && !ttsReady) {
          finishActiveCall(myToken, false, "init_timeout");
        }
      };
      mainHandler.postDelayed(initTimeout, 4000L);

      ensureTtsInitialized(() -> {
        mainHandler.removeCallbacks(initTimeout);
        if (myToken != sessionSeq) {
          return;
        }
        if (!ttsReady || tts == null) {
          finishActiveCall(myToken, false, "tts_unavailable");
          return;
        }

        try {
          String speakText = selectLanguageAndText(
              tts,
              lang,
              cleanText.isEmpty() ? cleanFallback : cleanText,
              cleanFallback);
          if (speakText == null || speakText.trim().isEmpty()) {
            finishActiveCall(myToken, false, "empty_text");
            return;
          }

          float safeRate = Math.max(0.6f, Math.min(1.6f, rate));
          float safePitch = Math.max(0.75f, Math.min(1.35f, pitch));
          tts.setSpeechRate(safeRate);
          tts.setPitch(safePitch);

          final String utteranceId = "lh_tts_" + myToken;
          tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override
            public void onStart(String id) {}

            @Override
            public void onDone(String id) {
              if (utteranceId.equals(id)) {
                finishActiveCall(myToken, true, "done");
              }
            }

            @Override
            public void onStop(String id, boolean interrupted) {
              if (utteranceId.equals(id)) {
                finishActiveCall(myToken, false, interrupted ? "stopped" : "cancelled");
              }
            }

            @Override
            @SuppressWarnings("deprecation")
            public void onError(String id) {
              if (utteranceId.equals(id)) {
                finishActiveCall(myToken, false, "tts_error");
              }
            }

            @Override
            public void onError(String id, int errorCode) {
              if (utteranceId.equals(id)) {
                finishActiveCall(myToken, false, "tts_error_" + errorCode);
              }
            }
          });

          Bundle params = new Bundle();
          if (Build.VERSION.SDK_INT < Build.VERSION_CODES.LOLLIPOP) {
            params.putString(TextToSpeech.Engine.KEY_PARAM_STREAM, String.valueOf(AudioManager.STREAM_MUSIC));
          } else {
            params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);
          }

          long maxDurationMs = Math.min(
              120000L,
              Math.max(9000L, Math.round((speakText.length() * 195.0) / Math.max(0.6f, safeRate))));
          activeTimeout = () -> finishActiveCall(myToken, true, "timeout_completed");
          mainHandler.postDelayed(activeTimeout, maxDurationMs);

          acquirePlaybackResources();
          int speakResult = tts.speak(speakText, TextToSpeech.QUEUE_FLUSH, params, utteranceId);
          if (speakResult != TextToSpeech.SUCCESS) {
            finishActiveCall(myToken, false, "speak_failed");
          }
        } catch (Throwable t) {
          finishActiveCall(myToken, false, "exception");
        }
      });
    });
  }

  private void releaseTtsEngine() {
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
    ttsReady = false;
  }

  @Override
  protected void handleOnDestroy() {
    mainHandler.removeCallbacksAndMessages(null);
    cancelActiveCall("destroyed");
    pendingInitCallbacks.clear();
    releasePlaybackResources();
    releaseTtsEngine();
    super.handleOnDestroy();
  }
}
