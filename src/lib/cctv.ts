// 보고 있는 동네에서 가까운 도로 CCTV 고르기.
// 고속도로·국도는 국가교통정보센터(서버 road-cctv 경유, 인증키가 필요해서), 시내 도로(cityCctv 의 도시들과 파주)는 고정 주소를 바로 쓴다.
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
/** 시내 카메라 후보 — 안 나오는 카메라를 빼도 5개가 남도록 넉넉히 */
const MAX_LOCAL = 10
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

const kmTo = (lat: number, lon: number, cLat: number, cLon: number) => Math.round(distKm(lat, lon, cLat, cLon) * 10) / 10

const nearestLocal = (list: RoadCamera[]) =>
  list
    .filter((c) => c.km <= CCTV_MAX_KM)
    .sort((a, b) => a.km - b.km)
    .slice(0, MAX_LOCAL)

export function pajuNear(lat: number, lon: number): RoadCamera[] {
  return nearestLocal(
    (paju as [string, string, number, number][]).map(([id, name, cLat, cLon]) => ({
      name,
      km: kmTo(lat, lon, cLat, cLon),
      url: `https://trafficcctv.paju.go.kr/live/cctv_${id}.stream/playlist.m3u8`,
      source: '파주시',
    })),
  )
}

type CityRow = [path: string, name: string, lat: number, lon: number, owner?: string]

/**
 * 시내 도로 카메라가 있는 도시. 목록은 그 도시 근처에서만 받아 온다. 다시 받기: scripts/update-city-cctv.mjs
 * 어느 시가 영상 사용 중단을 요청하면 그 도시의 on 을 false 로 바꿔 배포한다 — 그 도시는 고속도로·국도 카메라만 나온다.
 */
const CITIES: {
  on: boolean
  lat: number
  lon: number
  url: (path: string) => string
  source: (owner?: string) => string
  load: () => Promise<{ default: unknown }>
}[] = [
  {
    on: true, // 서울
    lat: 37.56,
    lon: 126.99,
    url: (p) => `https://topiscctv1.eseoul.go.kr/${p.replace('/', '/ch')}.stream/playlist.m3u8`,
    source: (owner) => `서울시 TOPIS · ${owner === 'SUE' ? '서울시설공단' : '서울경찰청'}`,
    load: () => import('./cityCctv/seoul.json'),
  },
  {
    on: true, // 인천
    lat: 37.47,
    lon: 126.65,
    url: (p) => `https://cctv.fitic.go.kr/cctv/${p}.stream/playlist.m3u8`,
    source: () => '인천교통정보센터',
    load: () => import('./cityCctv/incheon.json'),
  },
  {
    on: true, // 대구
    lat: 35.85,
    lon: 128.58,
    url: (p) => `https://carcctv.daegu.go.kr/live${p.replace('/', '/_definst_/ch')}.stream/playlist.m3u8`,
    source: () => '대구교통종합정보',
    load: () => import('./cityCctv/daegu.json'),
  },
  {
    on: true, // 광주
    lat: 35.16,
    lon: 126.85,
    url: (p) => `https://gjtic.go.kr/${p}/chunklist.m3u8`,
    source: () => '광주교통정보센터',
    load: () => import('./cityCctv/gwangju.json'),
  },
  {
    on: true, // 천안
    lat: 36.82,
    lon: 127.15,
    url: (p) => `https://wowza.cheonan.go.kr/live/${p}.stream/playlist.m3u8`,
    source: () => '천안교통정보',
    load: () => import('./cityCctv/cheonan.json'),
  },
  {
    on: true, // 안산
    lat: 37.31,
    lon: 126.81,
    url: (p) => `https://its.ansan.go.kr:${p.replace('/', '/live/')}.stream/playlist.m3u8`,
    source: () => '안산시 도시정보센터',
    load: () => import('./cityCctv/ansan.json'),
  },
  {
    on: true, // 아산
    lat: 36.81,
    lon: 127.01,
    url: (p) => `https://strm${p.replace('/', 'its.asan.go.kr/live/')}.stream/playlist.m3u8`,
    source: () => '아산시 교통정보센터',
    load: () => import('./cityCctv/asan.json'),
  },
  {
    on: true, // 당진
    lat: 36.9,
    lon: 126.64,
    url: (p) => `https://its.dangjin.go.kr:4443/live/${p}.stream/playlist.m3u8`,
    source: () => '당진시 교통정보센터',
    load: () => import('./cityCctv/dangjin.json'),
  },
  {
    on: true, // 충주
    lat: 36.99,
    lon: 127.9,
    url: (p) => `https://its.chungju.go.kr:4443/live/${p}.stream/playlist.m3u8`,
    source: () => '충주시 교통정보센터',
    load: () => import('./cityCctv/chungju.json'),
  },
  {
    on: true, // 제천
    lat: 37.14,
    lon: 128.21,
    url: (p) => `https://its.jecheon.go.kr:8080/live/${p}.stream/playlist.m3u8`,
    source: () => '제천시 교통정보센터',
    load: () => import('./cityCctv/jecheon.json'),
  },
  {
    on: true, // 구미
    lat: 36.13,
    lon: 128.37,
    url: (p) => `https://its.gumi.go.kr:9443/live/${p}.stream/playlist.m3u8`,
    source: () => '구미시 교통정보센터',
    load: () => import('./cityCctv/gumi.json'),
  },
  {
    on: true, // 포항
    lat: 36.05,
    lon: 129.38,
    url: (p) => `https://${p.replace('/', '.pohang.go.kr/live/')}.stream/playlist.m3u8`,
    source: () => '포항시 교통정보센터',
    load: () => import('./cityCctv/pohang.json'),
  },
  {
    on: true, // 경주
    lat: 35.83,
    lon: 129.26,
    url: (p) => `https://streamits.gyeongju.go.kr:1935/live/${p}.stream/playlist.m3u8`,
    source: () => '경주시 교통정보센터',
    load: () => import('./cityCctv/gyeongju.json'),
  },
  {
    on: true, // 여수
    lat: 34.77,
    lon: 127.69,
    url: (p) => `https://${p.startsWith('live/') ? 'itsstream' : 'its'}.yeosu.go.kr/${p}.stream/playlist.m3u8`,
    source: () => '여수시 교통정보센터',
    load: () => import('./cityCctv/yeosu.json'),
  },
  {
    on: true, // 광양
    lat: 34.97,
    lon: 127.66,
    url: (p) => `https://its.gwangyang.go.kr/gy_wowza/${p}.stream/playlist.m3u8`,
    source: () => '광양시 교통정보센터',
    load: () => import('./cityCctv/gwangyang.json'),
  },
]

/** 도시 시내 도로 카메라 */
export async function cityNear(lat: number, lon: number): Promise<RoadCamera[]> {
  const near = CITIES.filter((c) => c.on && distKm(lat, lon, c.lat, c.lon) <= CCTV_MAX_KM + 20)
  const lists = await Promise.all(
    near.map(async (city) => {
      try {
        const rows = (await city.load()).default as CityRow[]
        return rows.map(([path, name, cLat, cLon, owner]) => ({
          name: cleanCameraName(name),
          km: kmTo(lat, lon, cLat, cLon),
          url: city.url(path),
          source: city.source(owner),
        }))
      } catch {
        return []
      }
    }),
  )
  return nearestLocal(lists.flat())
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

/** 점검 중인 카메라를 보여주기 전에 뺀다. 확인을 못 한 카메라는 남긴다 (정말 안 나오면 눌렀을 때 안 나온다고 알린다) */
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
        // 시 목록에는 있어도 영상 주소가 없어진 카메라가 있다 (대구·인천·천안, 2026-12-28: 528대 중 21대)
        return res.status === 404 || (res.ok && isDownSign(await res.text()))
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
// 그사이 영상이 끊긴 카메라는 dropDownCameras 에서 빠지거나 눌렀을 때 안 나온다고 알린다.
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

/** 카메라를 찾아볼 만한 곳인가 (해외는 볼 카메라가 없다) */
export const inCctvArea = (lat: number, lon: number) => lat > 32.5 && lat < 39 && lon > 124 && lon < 132

/** failed: 목록을 못 받음(잠시 뒤 다시 시도할 만함). 카메라가 원래 없는 동네와 구분한다 */
export async function loadCameras(
  lat: number,
  lon: number,
  signal: AbortSignal,
  attempt = 0,
): Promise<{ cameras: RoadCamera[]; failed: boolean }> {
  if (!inCctvArea(lat, lon)) return { cameras: [], failed: false }
  const local = [...pajuNear(lat, lon), ...(await cityNear(lat, lon))].sort((a, b) => a.km - b.km)
  // 시내 카메라가 근처에 충분하면 서버를 기다리지 않는다
  if (local.filter((c) => c.km <= CCTV_NEAR_KM).length >= MAX_CAMERAS) {
    const cameras = await findLiveCameras(local, signal)
    if (cameras.length > 0) return { cameras, failed: false }
  }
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
