package com.doyeonkr.weather.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;

/** 홈 화면 4×1 한 줄 날씨 위젯 (와이드 바형). 데이터·그리기는 WidgetStore 와 WidgetWorker 를 공유한다. */
public class WeatherStripWidget extends AppWidgetProvider {
    private static final long STALE_MS = 20 * 60 * 1000L;

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        WidgetStore.renderAll(c);
        WidgetWorker.schedule(c);
        if (System.currentTimeMillis() - WidgetStore.fetchedAt(c) > STALE_MS) WidgetWorker.refreshNow(c);
    }

    @Override
    public void onEnabled(Context c) {
        WidgetWorker.schedule(c);
        WidgetWorker.refreshNow(c);
    }

    @Override
    public void onDisabled(Context c) {
        if (!WidgetStore.hasAnyWidget(c)) WidgetWorker.cancel(c);
    }
}
