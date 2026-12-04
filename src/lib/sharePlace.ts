// 공유 링크에 보고 있던 지역을 담고, 링크로 들어왔을 때 그 지역을 바로 연다.
import cities from './cities.json'
import type { Place } from './places'

export const SHARE_BASE_URL = 'https://doyeonkr.github.io/Weather-forecasting/'

export interface City {
  slug: string
  name: string
  lat: number
  lon: number
}

/** 두 좌표 사이 거리(km) */
function km(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = Math.PI / 180
  const x = (bLon - aLon) * r * Math.cos(((aLat + bLat) / 2) * r)
  const y = (bLat - aLat) * r
  return Math.sqrt(x * x + y * y) * 6371
}

/**
 * 이 지역이 지역별 페이지(/c/<도시>/)가 있는 그 도시인가.
 * 이름이 도시 이름으로 시작하고 도시 중심에서 20km 안일 때만 — 이웃 도시 숫자를 미리보기에 붙이면
 * 공유 문구와 그림의 "어제보다"가 서로 다른 곳 이야기가 된다.
 */
export function cityOf(place: { lat: number; lon: number; name: string }): City | null {
  const name = place.name.replace(' (기본 위치)', '').trim()
  for (const c of cities as City[]) {
    if (name.startsWith(c.name) && km(place.lat, place.lon, c.lat, c.lon) <= 20) return c
  }
  return null
}

/**
 * 공유 링크 생성 — 지역이 있으면 좌표·이름을 함께 담아 받는 사람도 같은 동네를 바로 보게 한다.
 * 지역별 페이지가 있는 도시면 그 페이지로 보낸다: 카톡·메신저 미리보기에 그 도시의 오늘 숫자 그림이 뜬다.
 * day(YYYYMMDD)는 미리보기를 날마다 새로 읽게 하려고 붙인다 (메신저가 같은 주소의 미리보기를 오래 기억한다).
 */
export function buildShareUrl(place?: { lat: number; lon: number; name: string } | null, day?: string): string {
  const city = place && Number.isFinite(place.lat) && Number.isFinite(place.lon) ? cityOf(place) : null
  const url = new URL(city ? `${SHARE_BASE_URL}c/${city.slug}/` : SHARE_BASE_URL)
  url.searchParams.set('ref', 'share')
  if (place && Number.isFinite(place.lat) && Number.isFinite(place.lon)) {
    const clean = place.name.replace(' (기본 위치)', '').trim().slice(0, 40)
    if (clean && Math.abs(place.lat) <= 90 && Math.abs(place.lon) <= 180) {
      url.searchParams.set('lat', place.lat.toFixed(4))
      url.searchParams.set('lon', place.lon.toFixed(4))
      url.searchParams.set('place', clean)
    }
  }
  if (city && day) url.searchParams.set('d', day)
  return url.toString()
}

/** 지역별 페이지(/c/<도시>/)로 들어왔으면 그 도시 — 페이지 HTML 의 meta 에 적혀 있다 (scripts/city-pages.mjs) */
export function cityFromPage(doc: Pick<Document, 'querySelector'>): Place | null {
  try {
    const raw = doc.querySelector('meta[name="eojeboda:place"]')?.getAttribute('content')
    if (!raw) return null
    const v = JSON.parse(raw) as { lat?: unknown; lon?: unknown; name?: unknown }
    if (typeof v.lat !== 'number' || typeof v.lon !== 'number' || typeof v.name !== 'string' || !v.name) return null
    return { id: `shared:${v.lat.toFixed(4)},${v.lon.toFixed(4)}`, name: v.name.slice(0, 40), lat: v.lat, lon: v.lon }
  } catch {
    return null
  }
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
