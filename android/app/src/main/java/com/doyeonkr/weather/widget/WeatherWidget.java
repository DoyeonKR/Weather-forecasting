package com.doyeonkr.weather.widget;

import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

/** 홈 화면 날씨 위젯. 그리기는 WidgetStore, 받아오기는 WidgetWorker. */
public class WeatherWidget extends AppWidgetProvider {
    static final String ACTION_REFRESH = "com.doyeonkr.weather.WIDGET_REFRESH";
    private static final long STALE_MS = 20 * 60 * 1000L;

    @Override
    public void onReceive(Context c, Intent intent) {
        if (ACTION_REFRESH.equals(intent.getAction())) {
            WidgetWorker.refreshNow(c);
            return;
        }
        super.onReceive(c, intent);
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        WidgetStore.renderAll(c); // 받아 둔 값부터 바로
        WidgetWorker.schedule(c);
        if (System.currentTimeMillis() - WidgetStore.fetchedAt(c) > STALE_MS) WidgetWorker.refreshNow(c);
    }

    /** 크기를 바꾸면 그 크기에 맞는 판으로 다시 그린다 (안드로이드 11 이하는 여기서만 판이 바뀐다) */
    @Override
    public void onAppWidgetOptionsChanged(Context c, AppWidgetManager m, int id, Bundle newOptions) {
        WidgetStore.render(c, m, id, WidgetStore.fromPrefs(c));
    }

    @Override
    public void onEnabled(Context c) {
        WidgetWorker.schedule(c);
        WidgetWorker.refreshNow(c);
    }

    @Override
    public void onDisabled(Context c) {
        // 주간 위젯 등 다른 위젯이 아직 놓여 있으면 주기 갱신을 멈추지 않는다
        if (!WidgetStore.hasAnyWidget(c)) WidgetWorker.cancel(c);
    }
}
