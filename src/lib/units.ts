// 화면에 보이는 단위. 날씨 자료(Open-Meteo)는 바람을 km/h 로 받고 판단 기준(강풍 등)도 km/h 그대로 쓴다.
// 보여줄 때만 기상청·국내 예보처럼 m/s 로 바꾼다 (예전엔 "8km/h"처럼 보여 낯설었다).

/** km/h → "2.2m/s" (10m/s 이상은 정수: "14m/s") */
export function fmtWind(kmh: number): string {
  const ms = Math.max(0, kmh) / 3.6
  const v = ms >= 10 ? Math.round(ms) : Math.round(ms * 10) / 10
  return `${v}m/s`
}

/** 기기 시각 "09:05" (24시간) — 「09:05 기준」처럼 받은 때를 보여줄 때 */
export function fmtClock(ms: number): string {
  return new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false }).format(ms)
}

/**
 * 날씨 카드 맨 위 날짜 "12. 04. 금요일" — 고른 지역의 현지 날짜로.
 * 기기 시계로 그리면 한국 오전 11시에 뉴욕(전날 밤 9시)을 볼 때 날짜가 하루 앞서 보였다.
 * 현지 시각이 기기와 다르면 " · 현지 21:10" 을 붙여 낮·밤을 헷갈리지 않게 한다.
 * offsetSec 가 없으면(옛 캐시) 기기 날짜를 쓴다.
 */
export function fmtPlaceDate(nowMs: number, offsetSec: number | undefined, deviceOffsetSec: number): string {
  if (typeof offsetSec !== 'number' || !Number.isFinite(offsetSec)) {
    return new Intl.DateTimeFormat('ko-KR', { month: '2-digit', day: '2-digit', weekday: 'long' }).format(nowMs)
  }
  // 현지 시각을 UTC 로 옮겨 놓고 UTC 로 읽는다 (Intl 은 "UTC+오프셋" 시간대를 이름으로 못 받는다)
  const shifted = nowMs + offsetSec * 1000
  const date = new Intl.DateTimeFormat('ko-KR', { month: '2-digit', day: '2-digit', weekday: 'long', timeZone: 'UTC' }).format(shifted)
  if (offsetSec === deviceOffsetSec) return date
  const clock = new Intl.DateTimeFormat('ko-KR', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'UTC' }).format(shifted)
  return `${date} · 현지 ${clock}`
}
