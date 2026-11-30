package com.doyeonkr.weather.widget;

import org.junit.Test;

import static org.junit.Assert.assertEquals;

/** 4×2 주간 위젯의 4일치 직렬화·파싱·요일·강수확률 규칙 */
public class WidgetWeekTest {
    @Test
    public void roundTripFourDays() {
        WidgetWeekDays.Day[] src = {
            new WidgetWeekDays.Day("2026-11-30", 1, 16.4, 4.1, 20),
            new WidgetWeekDays.Day("2026-12-01", 0, 13.0, 5.2, 0),
            new WidgetWeekDays.Day("2026-12-02", 3, 15.1, 2.0, -1),
            new WidgetWeekDays.Day("2026-12-03", 61, 15.0, 9.0, 70),
        };
        String encoded = WidgetWeekDays.encode(src);
        WidgetWeekDays.Day[] out = WidgetWeekDays.decode(encoded);
        assertEquals(4, out.length);
        assertEquals("2026-11-30", out[0].date);
        assertEquals(1, out[0].code);
        assertEquals(16.4, out[0].hi, 0.01);
        assertEquals(4.1, out[0].lo, 0.01);
        assertEquals(20, out[0].prob);
        assertEquals(70, out[3].prob);
    }

    @Test
    public void dayLabelsAndWeekendColors() {
        // 2026-11-30 은 월요일, 2026-12-05 는 토요일, 2026-12-06 은 일요일
        assertEquals("오늘", WidgetWeekDays.dayLabel(0, "2026-11-30"));
        assertEquals("화", WidgetWeekDays.dayLabel(1, "2026-12-01"));
        assertEquals("토", WidgetWeekDays.dayLabel(2, "2026-12-05"));
        assertEquals("일", WidgetWeekDays.dayLabel(3, "2026-12-06"));
        assertEquals(0xFFFFFFFF, WidgetWeekDays.dayColor(0, "2026-11-30"));
        assertEquals(0xFFB3D4FF, WidgetWeekDays.dayColor(2, "2026-12-05"));
        assertEquals(0xFFFFB8B8, WidgetWeekDays.dayColor(3, "2026-12-06"));
    }

    @Test
    public void probHidesBelowTwenty() {
        assertEquals("", WidgetWeekDays.probLabel(-1));
        assertEquals("", WidgetWeekDays.probLabel(19));
        assertEquals("20%", WidgetWeekDays.probLabel(20));
        assertEquals("80%", WidgetWeekDays.probLabel(80));
    }

    @Test
    public void brokenRawIsSafe() {
        assertEquals(0, WidgetWeekDays.decode(null).length);
        assertEquals(0, WidgetWeekDays.decode("").length);
        assertEquals(0, WidgetWeekDays.decode("broken,row").length);
    }
}
