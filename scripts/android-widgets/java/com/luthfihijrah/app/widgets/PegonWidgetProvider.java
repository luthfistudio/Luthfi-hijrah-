package com.luthfihijrah.app.widgets;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.util.TypedValue;
import android.widget.RemoteViews;
import com.luthfihijrah.app.R;

public class PegonWidgetProvider extends AppWidgetProvider {
  public static final String ACTION_PEGON_NEXT = "com.luthfihijrah.app.ACTION_PEGON_NEXT";
  public static final String ACTION_PEGON_TOGGLE_HARAKAT = "com.luthfihijrah.app.ACTION_PEGON_TOGGLE_HARAKAT";

  public static final String KEY_CUSTOM_LATIN = "pegon_widget_custom_latin";
  public static final String KEY_CUSTOM_PEGON = "pegon_widget_custom_pegon";
  public static final String KEY_CUSTOM_MODE = "pegon_widget_custom_mode";

  private static final String KEY_PEGON_IDX = "pegon_widget_idx";
  private static final String KEY_PEGON_PEEK = "pegon_widget_peek";

  private static final String[][] DRILLS = {
    {"بنر", "بٓنٓرْ", "bener", "Benar, tepat, tidak salah", "B – N – R"},
    {"دلم", "دَلٓمْ", "dalem", "Dalam / rumah / saya", "D – L – M"},
    {"علم", "عِلْمٌ", "ilmu", "Pengetahuan bermanfaat", "‘A – L – M"},
    {"عمل", "عَمَلٌ", "amal", "Perbuatan baik / ibadah", "‘A – M – L"},
    {"صبر", "صَبَرْ", "sabar", "Tabah dan menahan diri", "Sh – B – R"},
    {"شكر", "شُكْرٌ", "syukur", "Berterima kasih kepada Allah", "Sy – K – R"},
    {"ڠرتي", "ڠٓرْتِي", "ngerti", "Mengerti / paham", "Ng – R – T – I"},
    {"دڠر", "دٓڠٓرْ", "dengar", "Mendengarkan dengan baik", "D – Ng – R"},
    {"چريتا", "چٓرِيتَا", "cerita", "Kisah atau tuturan", "C – R – I – T – A"},
    {"ڤڠانن", "ڤَاڠَانَن", "panganan", "Makanan (Jawa)", "P – Ng – A – N – N"},
    {"سلمت", "سَلَمٓتْ", "slamet", "Selamat dan terjaga", "S – L – M – T"},
    {"جالن", "جَالَنْ", "jalan", "Langkah kehidupan", "J – A – L – N"},
    {"اوتوي علم ايكو چهايا", "أُتَوِي عِلْمُ إِكُو چَهَايَا", "utawi ilmu iku cahaya", "Adapun ilmu itu cahaya", "utawi · ilmu · iku · cahaya"},
    {"سڤا صبر بكال سلمت", "سَڤَا صَبَرْ بَاكَالْ سَلَمٓتْ", "sapa sabar bakal slamet", "Siapa sabar akan selamat", "sapa · sabar · bakal · slamet"},
    {"اخلاص كرنا الله", "إِخْلَاصْ كٓرٓنَا اللّٰهْ", "ikhlas kerena Allah", "Tulus karena Allah", "ikhlas · kerena · Allah"},
    {"عمل صلح بنتو اوريڤ", "عَمَلْ صَالِحْ بَنْتُو أُورِيڤْ", "amal shalih bantu urip", "Amal baik bantu hidup", "amal · shalih · bantu · urip"},
    {"طلب العلم فرض", "طَلَبُ الْعِلْمِ فَرْضٌ", "thalabul ilmi fardhun", "Menuntut ilmu itu wajib", "thalab · al-ilm · fardh"},
    {"ڠاجي ستيڤ هاري", "ڠَاجِي سٓتِيَاڤْ هَارِي", "ngaji setiap hari", "Rutin mengaji tiap hari", "ngaji · setiap · hari"}
  };

  @Override
  public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
    try {
      IslamicWidgetHelper.scheduleDailyRefresh(context);
      for (int id : appWidgetIds) {
        updateAppWidget(context, appWidgetManager, id);
      }
    } catch (Exception ignored) {
    }
  }

  @Override
  public void onReceive(Context context, Intent intent) {
    super.onReceive(context, intent);
    if (intent == null || intent.getAction() == null) return;
    SharedPreferences prefs =
        context.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    String action = intent.getAction();
    if (ACTION_PEGON_NEXT.equals(action)) {
      int cur = prefs.getInt(KEY_PEGON_IDX, 0);
      int next = (cur + 1) % DRILLS.length;
      prefs.edit().putInt(KEY_PEGON_IDX, next).putBoolean(KEY_PEGON_PEEK, false).apply();
      updateAllPegonWidgets(context);
    } else if (ACTION_PEGON_TOGGLE_HARAKAT.equals(action)) {
      boolean cur = prefs.getBoolean(KEY_PEGON_PEEK, false);
      prefs.edit().putBoolean(KEY_PEGON_PEEK, !cur).apply();
      updateAllPegonWidgets(context);
    }
  }

  public static void updateAllPegonWidgets(Context context) {
    try {
      AppWidgetManager manager = AppWidgetManager.getInstance(context);
      int[] ids = manager.getAppWidgetIds(new ComponentName(context, PegonWidgetProvider.class));
      for (int id : ids) {
        updateAppWidget(context, manager, id);
      }
    } catch (Exception ignored) {
    }
  }

  public static void updateAppWidget(Context context, AppWidgetManager manager, int widgetId) {
    SharedPreferences prefs =
        context.getSharedPreferences(IslamicWidgetHelper.PREFS_NAME, Context.MODE_PRIVATE);
    int idx = prefs.getInt(KEY_PEGON_IDX, 0);
    if (idx < 0 || idx >= DRILLS.length) idx = 0;
    boolean peek = prefs.getBoolean(KEY_PEGON_PEEK, false);
    String[] item = DRILLS[idx];

    String customLatin = prefs.getString(KEY_CUSTOM_LATIN, "");
    String customPegon = prefs.getString(KEY_CUSTOM_PEGON, "");
    String customMode = prefs.getString(KEY_CUSTOM_MODE, PegonTransliterator.MODE_GUNDUL_MURNI);

    RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.widget_pegon);
    views.setImageViewResource(R.id.widget_pegon_sticker, R.drawable.reaction_quran);
    views.setTextViewText(R.id.widget_pegon_header, "Ayo Hijrah · Pegon Gundul");
    views.setTextViewText(R.id.widget_pegon_progress, "Konverter Latin → Pegon");

    if (customLatin != null && !customLatin.trim().isEmpty()
        && customPegon != null && !customPegon.trim().isEmpty()) {
      views.setTextViewText(
          R.id.widget_pegon_converter_label,
          "\"" + customLatin.trim() + "\" · " + PegonTransliterator.getModeLabel(customMode));
      views.setTextViewText(R.id.widget_pegon_converter_output, customPegon);
      views.setTextViewTextSize(R.id.widget_pegon_converter_output, TypedValue.COMPLEX_UNIT_SP, 22f);
      views.setTextColor(R.id.widget_pegon_converter_output, 0xFF022C22);
    } else {
      views.setTextViewText(
          R.id.widget_pegon_converter_label,
          "Latin → Pegon Gundul (Ketuk untuk ubah sendiri)");
      views.setTextViewText(
          R.id.widget_pegon_converter_output,
          "Ketuk \"Ketik Latin\" untuk menulis kalimatmu...");
      views.setTextViewTextSize(R.id.widget_pegon_converter_output, TypedValue.COMPLEX_UNIT_SP, 12f);
      views.setTextColor(R.id.widget_pegon_converter_output, 0xFF475569);
    }

    views.setTextViewText(
        R.id.widget_pegon_drill_label,
        "Latihan " + (idx + 1) + "/" + DRILLS.length + (peek ? " · Berharakat" : " · Gundul Polos"));
    views.setTextViewText(R.id.widget_pegon_arabic, peek ? item[1] : item[0]);
    views.setTextViewText(
        R.id.widget_pegon_hint,
        peek ? (item[2] + " — " + item[3]) : ("Rangka: " + item[4]));
    views.setTextViewText(R.id.widget_pegon_peek, peek ? "Tutup" : "Intip");

    int flags = PendingIntent.FLAG_UPDATE_CURRENT;
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
      flags |= PendingIntent.FLAG_IMMUTABLE;
    }

    Intent dialogIntent = new Intent(context, PegonConverterDialogActivity.class);
    dialogIntent.addFlags(
        Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_NO_HISTORY);
    PendingIntent dialogPi = PendingIntent.getActivity(context, 4704, dialogIntent, flags);

    views.setOnClickPendingIntent(R.id.widget_pegon_type_btn, dialogPi);
    views.setOnClickPendingIntent(R.id.widget_pegon_converter_box, dialogPi);
    views.setOnClickPendingIntent(
        R.id.widget_pegon_root, IslamicWidgetHelper.createLaunchAppIntent(context, 4701));

    Intent peekIntent = new Intent(context, PegonWidgetProvider.class);
    peekIntent.setAction(ACTION_PEGON_TOGGLE_HARAKAT);
    views.setOnClickPendingIntent(
        R.id.widget_pegon_peek, PendingIntent.getBroadcast(context, 4702, peekIntent, flags));

    Intent nextIntent = new Intent(context, PegonWidgetProvider.class);
    nextIntent.setAction(ACTION_PEGON_NEXT);
    views.setOnClickPendingIntent(
        R.id.widget_pegon_next, PendingIntent.getBroadcast(context, 4703, nextIntent, flags));

    manager.updateAppWidget(widgetId, views);
  }
}
