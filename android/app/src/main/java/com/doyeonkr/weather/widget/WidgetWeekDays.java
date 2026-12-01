package com.doyeonkr.weather.widget;

import java.util.Calendar;
import java.util.Locale;

/**
 * 4×2 주간 위젯의 일별 예보(최대 4일) 직렬화·파싱·표시 규칙.
 * Android 클래스에 기대지 않아 로컬 JUnit(WidgetWeekTest)에서 바로 검증할 수 있다.
 * 저장 형식: "YYYY-MM-DD,code,hi,lo,prob;..." (SharedPreferences 문자열 한 칸에 넣는다)
 */
public final class WidgetWeekDays {
    private static final String[] DOW = { "", "일", "월", "화", "수", "목", "금", "토" };

    private WidgetWeekDays() {}

    public static final class Day {
        public final String date; // YYYY-MM-DD
        public final int code;
        public final double hi;
        public final double lo;
        public final int prob; // -1 이면 없음

        public Day(String date, int code, double hi, double lo, int prob) {
            this.date = date == null ? "" : date;
            this.code = code;
            this.hi = hi;
            this.lo = lo;
            this.prob = prob;
        }
    }

    /** 최대 4일치를 문자열 하나로 묶는다 */
    public static String encode(Day[] days) {
        if (days == null || days.length == 0) return "";
        StringBuilder sb = new StringBuilder();
        int n = Math.min(days.length, 4);
        for (int i = 0; i < n; i++) {
            Day d = days[i];
            if (d == null) continue;
            if (sb.length() > 0) sb.append(';');
            sb.append(d.date).append(',')
              .append(d.code).append(',')
              .append(String.format(Locale.US, "%.1f", d.hi)).append(',')
              .append(String.format(Locale.US, "%.1f", d.lo)).append(',')
              .append(d.prob);
        }
        return sb.toString();
    }

    /** 저장 문자열 → Day 배열. 깨졌거나 비어 있으면 길이 0 배열 */
    public static Day[] decode(String raw) {
        if (raw == null || raw.isEmpty()) return new Day[0];
        String[] rows = raw.split(";");
        Day[] tmp = new Day[Math.min(rows.length, 4)];
        int count = 0;
        for (int i = 0; i < tmp.length; i++) {
            String[] p = rows[i].split(",");
            if (p.length < 5) continue;
            try {
                tmp[count++] = new Day(
                    p[0],
                    Integer.parseInt(p[1]),
                    Double.parseDouble(p[2]),
                    Double.parseDouble(p[3]),
                    Integer.parseInt(p[4])
                );
            } catch (NumberFormatException ignored) {
                // 깨진 줄은 건너뛴다
            }
        }
        if (count == tmp.length) return tmp;
        Day[] out = new Day[count];
        System.arraycopy(tmp, 0, out, 0, count);
        return out;
    }

    /** 첫 줄(index=0)은 "오늘", 나머지는 날짜에서 요일(월~일) */
    public static String dayLabel(int index, String ymd) {
        if (index == 0) return "오늘";
        int dow = dayOfWeek(ymd);
        return dow >= 1 && dow <= 7 ? DOW[dow] : "";
    }

    /** 요일 색: 오늘=흰색, 일=연산호, 토=연하늘, 평일=부드러운 흰색 */
    public static int dayColor(int index, String ymd) {
        if (index == 0) return 0xFFFFFFFF;
        int dow = dayOfWeek(ymd);
        if (dow == Calendar.SUNDAY) return 0xFFFFB8B8;
        if (dow == Calendar.SATURDAY) return 0xFFB3D4FF;
        return 0xE6FFFFFF;
    }

    /** 강수확률 표시: 20% 이상일 때만 "60%", 미만은 빈 문자열(잡음 제거) */
    public static String probLabel(int prob) {
        return prob >= 20 ? prob + "%" : "";
    }

    /** 2×1·4×1 처럼 좁은 칸용 짧은 동네 이름: "수원시 권선구 장지동" → "장지동", "서울 (기본 위치)" → "서울" */
    public static String shortPlace(String place) {
        if (place == null) return "우리 동네";
        String clean = place.replace(" (기본 위치)", "").trim();
        if (clean.isEmpty()) return "우리 동네";
        if ("우리 동네".equals(clean)) return clean;
        String[] parts = clean.split("\\s+");
        return parts[parts.length - 1];
    }

    /** 2×1 기온 옆 미니 어제 비교 칩: "+8°" / "-6°" / "비슷" */
    public static String shortDelta(double delta) {
        double d = Math.round(delta * 10) / 10.0;
        if (Math.abs(d) < 0.5) return "비슷";
        long n = Math.round(Math.abs(d));
        return (d > 0 ? "+" : "-") + n + "°";
    }

    /** YYYY-MM-DD → Calendar.SUNDAY(1) ~ SATURDAY(7), 실패 시 0 */
    static int dayOfWeek(String ymd) {
        if (ymd == null || ymd.length() < 10) return 0;
        try {
            int y = Integer.parseInt(ymd.substring(0, 4));
            int m = Integer.parseInt(ymd.substring(5, 7));
            int d = Integer.parseInt(ymd.substring(8, 10));
            Calendar cal = Calendar.getInstance();
            cal.clear();
            cal.set(y, m - 1, d);
            return cal.get(Calendar.DAY_OF_WEEK);
        } catch (NumberFormatException e) {
            return 0;
        }
    }
}
