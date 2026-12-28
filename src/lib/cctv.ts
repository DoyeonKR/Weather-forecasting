// 보고 있는 동네에서 가까운 도로 CCTV 고르기.
// 고속도로·국도는 국가교통정보센터(서버 road-cctv 경유, 인증키가 필요해서), 파주 시내는 공개된 고정 주소를 바로 쓴다.
// 영상은 기기가 영상 서버에서 직접 받는다.
import { isBackedOff, markFailed, markOk } from './backoff'
import { fetchJsonTimeout, FetchFail } from './http'
import paju from './pajuCctv.json'

export interface RoadCamera {
  name: string
  km: number
  url: string
  source: string
}

/** 이 안이면 "우리 동네 근처"라고 부른다. 더 멀면 제목에서 가장 가까운 곳이라고 밝힌다 */
export const CCTV_NEAR_KM = 2
/** 섬(제주·울릉·백령)을 빼면 어디든 이 안에 카메라가 있다 (2026-12-28 24곳 확인: 가장 먼 곳이 여수 20km) */
const CCTV_MAX_KM = 30
const MAX_CAMERAS = 5
/** 근처에 없어서 먼 곳을 보여줄 때는 가장 가까운 몇 개만 */
const MAX_FAR = 3
/** 한꺼번에 확인하는 수 — 가까운 것부터 이만큼씩, 나오는 카메라를 찾을 때까지 */
const CHECK_AT_ONCE = 10
const PROXY = 'https://tqegatiuembcvphxmujl.supabase.co/functions/v1/road-cctv'

function distKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const r = Math.PI / 180
  const x = (bLon - aLon) * r * Math.cos(((aLat + bLat) / 2) * r)
  const y = (bLat - aLat) * r
  return Math.sqrt(x * x + y * y) * 6371
}

/** "[경부선] 양재" → "경부선 양재" */
export function cleanCameraName(raw: string): string {
  return raw.replace(/^\s*\[([^\]]+)\]\s*/, '$1 ').replace(/\s+/g, ' ').trim()
}

export function pajuNear(lat: number, lon: number): RoadCamera[] {
  return (paju as [string, string, number, number][])
    .map(([id, name, cLat, cLon]) => ({
      name,
      km: Math.round(distKm(lat, lon, cLat, cLon) * 10) / 10,
      url: `https://trafficcctv.paju.go.kr/live/cctv_${id}.stream/playlist.m3u8`,
      source: '파주시',
    }))
    .filter((c) => c.km <= CCTV_MAX_KM)
    .sort((a, b) => a.km - b.km)
    .slice(0, MAX_CAMERAS)
}

/** 가까운 순으로 합친다. 서버 응답은 그대로 믿지 않고 모양을 확인한다 */
export function mergeCameras(its: unknown, local: RoadCamera[]): RoadCamera[] {
  const list = (its as { cameras?: unknown } | null)?.cameras
  const remote = (Array.isArray(list) ? list : [])
    .filter(
      (c): c is { name: string; km: number; url: string } =>
        typeof c?.name === 'string' && typeof c?.km === 'number' && typeof c?.url === 'string' && c.url.startsWith('https://'),
    )
    .map((c) => ({ name: cleanCameraName(c.name) || '도로 CCTV', km: c.km, url: c.url, source: '국가교통정보센터' }))
  return [...local, ...remote]
    .filter((c) => c.km <= CCTV_MAX_KM)
    .sort((a, b) => a.km - b.km)
}

/** 근처(2km) 카메라가 있으면 그것만, 없으면 가장 가까운 것 몇 개 — 근처 영상에 먼 동네 영상을 섞지 않는다 */
export function chooseCameras(sorted: RoadCamera[]): RoadCamera[] {
  const near = sorted.filter((c) => c.km <= CCTV_NEAR_KM)
  return near.length > 0 ? near.slice(0, MAX_CAMERAS) : sorted.slice(0, MAX_FAR)
}

/**
 * 영상 서버는 카메라가 멈추면 오류 대신 "CCTV 점검 중" 그림을 영상처럼 보낸다 (2026-12-28: 도로공사 카메라 전국).
 * 그림이라 초당 데이터가 1만 9천 비트뿐이다. 진짜 영상은 50대 중 가장 낮은 것도 51만이었다.
 */
export function isDownSign(playlist: string): boolean {
  const rates = [...playlist.matchAll(/[:,]BANDWIDTH=(\d+)/g)].map((m) => Number(m[1]))
  return rates.length > 0 && Math.max(...rates) < 100_000
}

/** 점검 중인 카메라를 보여주기 전에 뺀다. 확인을 못 한 카메라는 남긴다 (정말 안 나오면 재생할 때 빠진다) */
async function dropDownCameras(list: RoadCamera[], signal: AbortSignal): Promise<RoadCamera[]> {
  const down = await Promise.all(
    list.map(async (c) => {
      // AbortSignal.any 는 iOS 17.4 부터라 직접 묶는다 — 없는 폰에서는 늘 "확인 못 함"이 되어 점검 화면이 그대로 나온다
      const ctl = new AbortController()
      const stop = () => ctl.abort()
      const timer = setTimeout(stop, 4_000)
      signal.addEventListener('abort', stop)
      try {
        const res = await fetch(c.url, { signal: ctl.signal })
        return res.ok && isDownSign(await res.text())
      } catch {
        return false
      } finally {
        clearTimeout(timer)
        signal.removeEventListener('abort', stop)
      }
    }),
  )
  return list.filter((_, i) => !down[i])
}

/** 가까운 것부터 나눠 확인해, 실제 영상이 나오는 가장 가까운 카메라를 찾는다 */
export async function findLiveCameras(sorted: RoadCamera[], signal: AbortSignal): Promise<RoadCamera[]> {
  for (let i = 0; i < sorted.length && !signal.aborted; i += CHECK_AT_ONCE) {
    const live = await dropDownCameras(sorted.slice(i, i + CHECK_AT_ONCE), signal)
    if (live.length > 0) return chooseCameras(live)
  }
  return []
}

// 교통정보센터는 몇 초~몇 분씩 끊긴다. 마지막으로 받은 목록을 기억해 두고 그동안 쓴다.
// 그사이 영상이 끊긴 카메라는 dropDownCameras 나 재생할 때 빠진다.
const SAVED_KEY = 'eojeboda.cctv.v1'
const SAVED_MS = 60 * 60 * 1000

function readSaved(spot: string): unknown {
  try {
    const v = JSON.parse(localStorage.getItem(SAVED_KEY) ?? 'null')
    return v?.spot === spot && Date.now() - v.at < SAVED_MS ? v.data : null
  } catch {
    return null
  }
}

function save(spot: string, data: unknown): void {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify({ spot, at: Date.now(), data }))
  } catch {
    // 저장이 막혀도 이번 화면에는 영향 없다
  }
}

/** 교통정보센터는 우리 서버가 서울에서 부를 때만 답했다 — 처음은 가까운 지역, 다시 부를 때는 서울로 정해서 부른다 */
const REGIONS = ['', '&forceFunctionRegion=ap-northeast-2']

/** failed: 목록을 못 받음(잠시 뒤 다시 시도할 만함). 카메라가 원래 없는 동네와 구분한다 */
export async function loadCameras(
  lat: number,
  lon: number,
  signal: AbortSignal,
  attempt = 0,
): Promise<{ cameras: RoadCamera[]; failed: boolean }> {
  const local = pajuNear(lat, lon)
  // 해외는 볼 카메라가 없다
  if (!(lat > 32.5 && lat < 39 && lon > 124 && lon < 132)) return { cameras: [], failed: false }
  const pick = (its: unknown) => findLiveCameras(mergeCameras(its, local), signal)
  if (isBackedOff('road-cctv')) return { cameras: await pick(null), failed: false }
  // 카메라를 고르는 데는 100m 정밀도면 충분하다 — 원래 좌표를 다 보내지 않는다
  const spot = `lat=${lat.toFixed(3)}&lon=${lon.toFixed(3)}`
  let d: unknown
  try {
    d = await fetchJsonTimeout<unknown>(`${PROXY}?${spot}${REGIONS[Math.min(attempt, 1)]}`, 12_000, signal)
    markOk('road-cctv')
    save(spot, d)
  } catch (e) {
    // 503 은 인증키 문제라 바로 다시 불러도 같다. 502 는 교통정보센터가 잠깐 끊긴 것이라 쉬지 않는다
    if (e instanceof FetchFail && e.status === 503) markFailed('road-cctv')
    return { cameras: await pick(readSaved(spot)), failed: true }
  }
  return { cameras: await pick(d), failed: false }
}

/** 좌표의 동·읍·면 이름. 앱의 지역 이름은 시·구까지만이라 어느 동네 근처인지 따로 알아낸다 */
export async function fetchDong(lat: number, lon: number, signal: AbortSignal): Promise<string | null> {
  try {
    const d = await fetchJsonTimeout<{ locality?: unknown }>(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat.toFixed(3)}&longitude=${lon.toFixed(3)}&localityLanguage=ko`,
      5_000,
      signal,
    )
    return typeof d.locality === 'string' && /[동읍면리가]$/.test(d.locality) ? d.locality : null
  } catch {
    return null
  }
}
