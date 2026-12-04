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
