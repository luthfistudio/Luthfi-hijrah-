package com.luthfihijrah.app.widgets;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.appwidget.AppWidgetManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.content.pm.ServiceInfo;
import android.graphics.BitmapFactory;
import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.IBinder;
import android.view.Display;
import android.view.Surface;
import android.view.WindowManager;
import com.luthfihijrah.app.MainActivity;
import com.luthfihijrah.app.R;

public class QiblaCompassService extends Service implements SensorEventListener {
  public static final String ACTION_START = "com.luthfihijrah.app.QIBLA_LIVE_START";
  public static final String ACTION_STOP = "com.luthfihijrah.app.QIBLA_LIVE_STOP";
  public static final String EXTRA_DISABLE_PREF = "disablePref";

  private static final int NOTIFICATION_ID = 7712;
  private static final String CHANNEL_ID = "luthfi-qibla-live-v1";
  private static final long MIN_UPDATE_INTERVAL_MS = 220L;
  private static final float MIN_ANGLE_DELTA_DEG = 1.5f;
  private static final float SMOOTH_ALPHA = 0.25f;

  private SensorManager sensorManager;
  private Sensor rotationSensor;
  private Sensor accelSensor;
  private Sensor magnetSensor;

  private final float[] gravity = new float[3];
  private final float[] geomagnetic = new float[3];
  private boolean hasGravity = false;
  private boolean hasMagnet = false;

  private final float[] rotationMatrix = new float[9];
  private final float[] remappedMatrix = new float[9];
  private final float[] orientationAngles = new float[3];

  private boolean hasSmoothedHeading = false;
  private float smoothedHeadingDeg = 0f;
  private float lastPushedHeadingDeg = -999f;
  private boolean lastPushedAligned = false;
  private long lastUpdateMs = 0L;
  private boolean sensorsRegistered = false;
  private boolean screenReceiverRegistered = false;

  private final BroadcastReceiver screenStateReceiver = new BroadcastReceiver() {
    @Override
    public void onReceive(Context context, Intent intent) {
      if (intent == null || intent.getAction() == null) return;
      String action = intent.getAction();
      if (Intent.ACTION_SCREEN_OFF.equals(action)) {
        unregisterSensors();
      } else if (Intent.ACTION_SCREEN_ON.equals(action) || Intent.ACTION_USER_PRESENT.equals(action)) {
        if (!IslamicWidgetHelper.hasQiblaWidgets(QiblaCompassService.this)
            || !IslamicWidgetHelper.isQiblaLiveEnabled(QiblaCompassService.this)) {
          stopServiceCleanly(false);
          return;
        }
        registerSensors();
      }
    }
  };

  public static void startSafely(Context ctx) {
    try {
      if (!IslamicWidgetHelper.hasQiblaWidgets(ctx)) return;
      Intent intent = new Intent(ctx, QiblaCompassService.class);
      intent.setAction(ACTION_START);
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        ctx.startForegroundService(intent);
      } else {
        ctx.startService(intent);
      }
    } catch (Exception ignored) {
    }
  }

  public static void stopSafely(Context ctx, boolean disablePref) {
    try {
      if (disablePref) {
        ctx.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putBoolean(IslamicWidgetHelper.KEY_QIBLA_LIVE_ENABLED, false)
            .apply();
      }
      Intent intent = new Intent(ctx, QiblaCompassService.class);
      intent.setAction(ACTION_STOP);
      intent.putExtra(EXTRA_DISABLE_PREF, disablePref);
      ctx.stopService(intent);
    } catch (Exception ignored) {
    }
    try {
      QiblaWidgetProvider.updateAllQiblaWidgets(ctx, false, 0.0, false);
    } catch (Exception ignored) {
    }
  }

  @Override
  public IBinder onBind(Intent intent) {
    return null;
  }

  @Override
  public void onCreate() {
    super.onCreate();
    sensorManager = (SensorManager) getSystemService(Context.SENSOR_SERVICE);
    if (sensorManager != null) {
      rotationSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
      if (rotationSensor == null) {
        accelSensor = sensorManager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        magnetSensor = sensorManager.getDefaultSensor(Sensor.TYPE_MAGNETIC_FIELD);
      }
    }
  }

  @Override
  public int onStartCommand(Intent intent, int flags, int startId) {
    String action = intent != null ? intent.getAction() : ACTION_START;
    if (ACTION_STOP.equals(action)) {
      boolean disablePref = intent == null || intent.getBooleanExtra(EXTRA_DISABLE_PREF, true);
      stopServiceCleanly(disablePref);
      return START_NOT_STICKY;
    }

    if (!IslamicWidgetHelper.hasQiblaWidgets(this)) {
      stopServiceCleanly(false);
      return START_NOT_STICKY;
    }

    getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putBoolean(IslamicWidgetHelper.KEY_QIBLA_LIVE_ENABLED, true)
        .apply();

    enterForegroundSafely();
    registerScreenReceiver();
    registerSensors();

    // Push immediate live badge state
    SharedPreferences prefs = getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    float lastH = prefs.getFloat(IslamicWidgetHelper.KEY_QIBLA_LAST_HEADING, -1f);
    QiblaWidgetProvider.updateAllQiblaWidgets(this, true, lastH >= 0f ? lastH : 0.0, lastH >= 0f);

    return START_STICKY;
  }

  @Override
  public void onDestroy() {
    unregisterSensors();
    unregisterScreenReceiver();
    super.onDestroy();
  }

  private void stopServiceCleanly(boolean disablePref) {
    if (disablePref) {
      getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE)
          .edit()
          .putBoolean(IslamicWidgetHelper.KEY_QIBLA_LIVE_ENABLED, false)
          .apply();
    }
    unregisterSensors();
    unregisterScreenReceiver();
    try {
      QiblaWidgetProvider.updateAllQiblaWidgets(this, false, 0.0, false);
    } catch (Exception ignored) {
    }
    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N) {
        stopForeground(STOP_FOREGROUND_REMOVE);
      } else {
        stopForeground(true);
      }
    } catch (Exception ignored) {
    }
    stopSelf();
  }

  private void enterForegroundSafely() {
    try {
      NotificationManager nm = (NotificationManager) getSystemService(Context.NOTIFICATION_SERVICE);
      if (nm != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        NotificationChannel ch = new NotificationChannel(
            CHANNEL_ID,
            "Kompas Kiblat Live (Widget)",
            NotificationManager.IMPORTANCE_MIN);
        ch.setDescription("Menjaga jarum kompas widget layar utama bergerak mengikuti arah HP.");
        ch.setShowBadge(false);
        ch.setSound(null, null);
        ch.enableVibration(false);
        nm.createNotificationChannel(ch);
      }

      Intent openApp = new Intent(this, MainActivity.class);
      openApp.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
      int pFlags = PendingIntent.FLAG_UPDATE_CURRENT;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
        pFlags |= PendingIntent.FLAG_IMMUTABLE;
      }
      PendingIntent openPi = PendingIntent.getActivity(this, 7713, openApp, pFlags);

      Intent stopIntent = new Intent(this, QiblaCompassService.class);
      stopIntent.setAction(ACTION_STOP);
      stopIntent.putExtra(EXTRA_DISABLE_PREF, true);
      PendingIntent stopPi = PendingIntent.getService(this, 7714, stopIntent, pFlags);

      Notification.Builder builder;
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        builder = new Notification.Builder(this, CHANNEL_ID);
      } else {
        builder = new Notification.Builder(this);
      }

      builder
          .setSmallIcon(R.drawable.ic_stat_adzan)
          .setSubText("Ayo Hijrah")
          .setContentTitle("Kompas Kiblat Live · Ayo Hijrah")
          .setContentText("Widget kompas bergerak mengikuti arah ponsel (jeda otomatis saat layar mati).")
          .setContentIntent(openPi)
          .setOngoing(true)
          .setOnlyAlertOnce(true)
          .addAction(0, "Matikan", stopPi);

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
        builder.setColor(0xFF073622);
      }

      try {
        builder.setLargeIcon(
            BitmapFactory.decodeResource(getResources(), R.drawable.reaction_thinking));
      } catch (Exception ignored) {
        try {
          builder.setLargeIcon(
              BitmapFactory.decodeResource(getResources(), R.drawable.reaction_salam));
        } catch (Exception ignored2) {
        }
      }

      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
        builder.setForegroundServiceBehavior(Notification.FOREGROUND_SERVICE_IMMEDIATE);
      }

      Notification notif = builder.build();
      if (Build.VERSION.SDK_INT >= 34) {
        startForeground(NOTIFICATION_ID, notif, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE);
      } else {
        startForeground(NOTIFICATION_ID, notif);
      }
    } catch (Exception ignored) {
    }
  }

  private void registerScreenReceiver() {
    if (screenReceiverRegistered) return;
    try {
      IntentFilter filter = new IntentFilter();
      filter.addAction(Intent.ACTION_SCREEN_OFF);
      filter.addAction(Intent.ACTION_SCREEN_ON);
      filter.addAction(Intent.ACTION_USER_PRESENT);
      if (Build.VERSION.SDK_INT >= 33) {
        registerReceiver(screenStateReceiver, filter, Context.RECEIVER_NOT_EXPORTED);
      } else {
        registerReceiver(screenStateReceiver, filter);
      }
      screenReceiverRegistered = true;
    } catch (Exception ignored) {
    }
  }

  private void unregisterScreenReceiver() {
    if (!screenReceiverRegistered) return;
    try {
      unregisterReceiver(screenStateReceiver);
    } catch (Exception ignored) {
    }
    screenReceiverRegistered = false;
  }

  private void registerSensors() {
    if (sensorsRegistered || sensorManager == null) return;
    try {
      if (rotationSensor != null) {
        sensorManager.registerListener(this, rotationSensor, SensorManager.SENSOR_DELAY_UI);
        sensorsRegistered = true;
      } else if (accelSensor != null && magnetSensor != null) {
        sensorManager.registerListener(this, accelSensor, SensorManager.SENSOR_DELAY_UI);
        sensorManager.registerListener(this, magnetSensor, SensorManager.SENSOR_DELAY_UI);
        sensorsRegistered = true;
      }
    } catch (Exception ignored) {
    }
  }

  private void unregisterSensors() {
    if (!sensorsRegistered || sensorManager == null) return;
    try {
      sensorManager.unregisterListener(this);
    } catch (Exception ignored) {
    }
    sensorsRegistered = false;
  }

  @Override
  public void onAccuracyChanged(Sensor sensor, int accuracy) {
    // No action needed
  }

  @Override
  public void onSensorChanged(SensorEvent event) {
    if (event == null || event.sensor == null) return;

    boolean computed = false;
    if (event.sensor.getType() == Sensor.TYPE_ROTATION_VECTOR) {
      SensorManager.getRotationMatrixFromVector(rotationMatrix, event.values);
      computed = true;
    } else if (event.sensor.getType() == Sensor.TYPE_ACCELEROMETER) {
      System.arraycopy(event.values, 0, gravity, 0, 3);
      hasGravity = true;
      if (hasMagnet) {
        computed = SensorManager.getRotationMatrix(rotationMatrix, null, gravity, geomagnetic);
      }
    } else if (event.sensor.getType() == Sensor.TYPE_MAGNETIC_FIELD) {
      System.arraycopy(event.values, 0, geomagnetic, 0, 3);
      hasMagnet = true;
      if (hasGravity) {
        computed = SensorManager.getRotationMatrix(rotationMatrix, null, gravity, geomagnetic);
      }
    }

    if (!computed) return;

    int axisX = SensorManager.AXIS_X;
    int axisY = SensorManager.AXIS_Y;
    try {
      WindowManager wm = (WindowManager) getSystemService(Context.WINDOW_SERVICE);
      if (wm != null) {
        Display display = wm.getDefaultDisplay();
        if (display != null) {
          int rotation = display.getRotation();
          if (rotation == Surface.ROTATION_90) {
            axisX = SensorManager.AXIS_Y;
            axisY = SensorManager.AXIS_MINUS_X;
          } else if (rotation == Surface.ROTATION_180) {
            axisX = SensorManager.AXIS_MINUS_X;
            axisY = SensorManager.AXIS_MINUS_Y;
          } else if (rotation == Surface.ROTATION_270) {
            axisX = SensorManager.AXIS_MINUS_Y;
            axisY = SensorManager.AXIS_X;
          }
        }
      }
    } catch (Exception ignored) {
    }

    float[] activeMatrix = rotationMatrix;
    if (axisX != SensorManager.AXIS_X || axisY != SensorManager.AXIS_Y) {
      if (SensorManager.remapCoordinateSystem(rotationMatrix, axisX, axisY, remappedMatrix)) {
        activeMatrix = remappedMatrix;
      }
    }

    SensorManager.getOrientation(activeMatrix, orientationAngles);
    float rawDeg = (float) Math.toDegrees(orientationAngles[0]);
    if (rawDeg < 0f) rawDeg += 360f;

    if (!hasSmoothedHeading) {
      smoothedHeadingDeg = rawDeg;
      hasSmoothedHeading = true;
    } else {
      float delta = (float) IslamicWidgetHelper.normalizeSigned180(rawDeg - smoothedHeadingDeg);
      smoothedHeadingDeg = (smoothedHeadingDeg + SMOOTH_ALPHA * delta + 360f) % 360f;
    }

    long now = System.currentTimeMillis();
    if (now - lastUpdateMs < MIN_UPDATE_INTERVAL_MS) return;

    IslamicWidgetHelper.CityConfig city = IslamicWidgetHelper.getSavedCity(this);
    IslamicWidgetHelper.QiblaInfo qi = IslamicWidgetHelper.computeQibla(city.lat, city.lng);
    double diff = IslamicWidgetHelper.normalizeSigned180(qi.bearingDeg - smoothedHeadingDeg);
    boolean isAligned = Math.abs(diff) <= 6.0;

    float pushedDelta = Math.abs((float) IslamicWidgetHelper.normalizeSigned180(smoothedHeadingDeg - lastPushedHeadingDeg));
    if (lastPushedHeadingDeg >= 0f && pushedDelta < MIN_ANGLE_DELTA_DEG && isAligned == lastPushedAligned) {
      return;
    }

    lastUpdateMs = now;
    lastPushedHeadingDeg = smoothedHeadingDeg;
    lastPushedAligned = isAligned;

    getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE)
        .edit()
        .putFloat(IslamicWidgetHelper.KEY_QIBLA_LAST_HEADING, smoothedHeadingDeg)
        .apply();

    if (!IslamicWidgetHelper.hasQiblaWidgets(this)) {
      stopServiceCleanly(false);
      return;
    }

    QiblaWidgetProvider.partiallyUpdateAllQiblaWidgets(
        this,
        AppWidgetManager.getInstance(this),
        qi,
        smoothedHeadingDeg,
        true);
  }
}
