// 공유 링크에 보고 있던 지역을 담고, 링크로 들어왔을 때 그 지역을 바로 연다.
import type { Place } from './places'

export const SHARE_BASE_URL = 'https://doyeonkr.github.io/Weather-forecasting/'

/** 공유 링크 생성 — 지역이 있으면 좌표·이름을 함께 담아 받는 사람도 같은 동네를 바로 보게 한다 */
export function buildShareUrl(place?: { lat: number; lon: number; name: string } | null): string {
  const url = new URL(SHARE_BASE_URL)
  url.searchParams.set('ref', 'share')
  if (place && Number.isFinite(place.lat) && Number.isFinite(place.lon)) {
    const clean = place.name.replace(' (기본 위치)', '').trim().slice(0, 40)
    if (clean && Math.abs(place.lat) <= 90 && Math.abs(place.lon) <= 180) {
      url.searchParams.set('lat', place.lat.toFixed(4))
      url.searchParams.set('lon', place.lon.toFixed(4))
      url.searchParams.set('place', clean)
    }
  }
  return url.toString()
}

/** 공유 링크 쿼리(?lat=...&lon=...&place=...)에서 임시 지역을 읽는다. 유효하지 않으면 null */
export function parseSharedPlace(search: string): Place | null {
  try {
    const q = new URLSearchParams(search)
    const rawLat = q.get('lat')
    const rawLon = q.get('lon')
    const rawName = q.get('place')
    if (rawLat === null || rawLon === null || !rawName) return null
    const lat = Number(rawLat)
    const lon = Number(rawLon)
    const name = rawName.trim().slice(0, 40)
    if (!name || !Number.isFinite(lat) || !Number.isFinite(lon)) return null
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
    return {
      id: `shared:${lat.toFixed(4)},${lon.toFixed(4)}`,
      name,
      lat,
      lon,
    }
  } catch {
    return null
  }
}
