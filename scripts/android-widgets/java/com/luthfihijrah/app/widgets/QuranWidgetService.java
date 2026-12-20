package com.luthfihijrah.app.widgets;

import android.content.Context;
import android.content.Intent;
import android.view.View;
import android.widget.RemoteViews;
import android.widget.RemoteViewsService;
import com.luthfihijrah.app.R;
import java.util.ArrayList;
import java.util.List;

public class QuranWidgetService extends RemoteViewsService {
  @Override
  public RemoteViewsFactory onGetViewFactory(Intent intent) {
    return new QuranRemoteViewsFactory(this.getApplicationContext());
  }

  private static class QuranRemoteViewsFactory implements RemoteViewsFactory {
    private final Context context;
    private List<IslamicWidgetHelper.QuranAyahItem> items = new ArrayList<>();

    QuranRemoteViewsFactory(Context context) {
      this.context = context;
    }

    @Override
    public void onCreate() {
      loadData();
    }

    @Override
    public void onDataSetChanged() {
      loadData();
    }

    private void loadData() {
      IslamicWidgetHelper.QuranLastRead last = IslamicWidgetHelper.getSavedQuranLastRead(context);
      List<IslamicWidgetHelper.QuranAyahItem> loaded =
          IslamicWidgetHelper.getSurahAyahsForWidget(context, last.surahNumber);
      if (loaded == null || loaded.isEmpty()) {
        List<IslamicWidgetHelper.QuranAyahItem> fallback = new ArrayList<>();
        if ((last.arabic != null && !last.arabic.trim().isEmpty())
            || (last.translation != null && !last.translation.trim().isEmpty())) {
          fallback.add(
              new IslamicWidgetHelper.QuranAyahItem(
                  last.ayahNumber > 0 ? last.ayahNumber : 1,
                  last.arabic != null ? last.arabic : "",
                  last.translation != null ? last.translation : ""));
        }
        items = fallback;
      } else {
        items = loaded;
      }
    }

    @Override
    public void onDestroy() {
      items.clear();
    }

    @Override
    public int getCount() {
      return items.size();
    }

    @Override
    public RemoteViews getViewAt(int position) {
      if (position < 0 || position >= items.size()) {
        return null;
      }
      IslamicWidgetHelper.QuranAyahItem item = items.get(position);
      RemoteViews row = new RemoteViews(context.getPackageName(), R.layout.widget_quran_item);
      row.setTextViewText(R.id.widget_quran_item_number, "Ayat " + item.ayahNumber);

      if (item.arabic != null && !item.arabic.trim().isEmpty()) {
        row.setViewVisibility(R.id.widget_quran_item_arabic, View.VISIBLE);
        row.setTextViewText(
            R.id.widget_quran_item_arabic, IslamicWidgetHelper.toQuranicSukun(item.arabic));
      } else {
        row.setViewVisibility(R.id.widget_quran_item_arabic, View.GONE);
      }

      if (item.translation != null && !item.translation.trim().isEmpty()) {
        row.setViewVisibility(R.id.widget_quran_item_translation, View.VISIBLE);
        row.setTextViewText(R.id.widget_quran_item_translation, item.translation);
      } else {
        row.setViewVisibility(R.id.widget_quran_item_translation, View.GONE);
      }

      Intent fillInIntent = new Intent();
      row.setOnClickFillInIntent(R.id.widget_quran_item_root, fillInIntent);
      return row;
    }

    @Override
    public RemoteViews getLoadingView() {
      return null;
    }

    @Override
    public int getViewTypeCount() {
      return 1;
    }

    @Override
    public long getItemId(int position) {
      return position;
    }

    @Override
    public boolean hasStableIds() {
      return true;
    }
  }
}
