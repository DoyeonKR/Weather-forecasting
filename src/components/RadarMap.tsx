// 비구름 레이더 + 예측 — 과거 2시간은 RainViewer 실측 레이더(키 불필요),
// 미래 6시간은 Open-Meteo 강수 예보를 격자 오버레이로 렌더링.
// 타임라인 슬라이더: 기본은 현재, 드래그로 과거~미래 탐색.
import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import { ArrowsIn, ArrowsOut, CloudRain, Crosshair, Pause, Play, Sun } from '../icons'
import 'leaflet/dist/leaflet.css'
import { fetchRainSummary, type RainSummary } from '../lib/rainSoon'
import { useBackClose } from '../lib/useBackClose'
import { mapleForecastOverlays } from '../lib/kmaMaple'
import { KMA_BOX_M, inKorea, kmaBox, kmaFrameTimes, kmaFrameUrl } from '../lib/kmaRadar'

interface RadarFrame {
  time: number
  path: string
}

interface RadarApi {
  host: string
  radar: { past: RadarFrame[]; nowcast: RadarFrame[] }
}

interface TimelineItem {
  time: number
  kind: 'radar' | 'forecast'
  /** kind 별 레이어 배열 내 인덱스 */
  layerIdx: number
}

interface Props {
  lat: number
  lon: number
  /** 지금 기온 — 0도 근처면 "비" 대신 "눈"이라고 말한다 */
  tempC?: number
  /** 기상청 실황이 말하는 "지금 비가 오는지" (모르면 null) */
  observedRaining?: boolean | null
}

const RADAR_OPACITY = 0.65
/** 터치 화면이면 한 손가락은 페이지 스크롤에 양보하고, 지도는 두 손가락으로 움직인다 */
const TOUCH_FIRST =
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia('(pointer: coarse)').matches
    : false
const GRID_N = 13 // 13x13 격자 (169좌표 — Open-Meteo 무료 한도 고려)
const GRID_STEP = 0.28 // ≈ 28km 간격 (전체 ±1.8° 커버)
const GRID_CACHE_TTL = 20 * 60 * 1000 // 20분 캐시로 호출량 절약
const FORECAST_HOURS = 6
const FORECAST_STEPS = FORECAST_HOURS * 4 // 15분 단위

/** 기상청 레이더 색상표 계열(하늘색→초록→노랑→주황→빨강→보라)의 기준점 */
// 기준점을 구간 경계가 아니라 구간 중앙(기하평균)에 둔다.
// 경계에 두면 1mm/h 부슬비가 이미 초록으로 보여서 실제보다 강해 보인다.
const RADAR_STOPS: { v: number; c: [number, number, number] }[] = [
  { v: 0.32, c: [0, 190, 255] }, // 0.1~1 약한 비
  { v: 1.73, c: [0, 210, 60] }, // 1~3
  { v: 4.24, c: [250, 218, 0] }, // 3~6
  { v: 8.49, c: [255, 144, 0] }, // 6~12
  { v: 17.3, c: [255, 40, 40] }, // 12~25
  { v: 30, c: [180, 14, 220] }, // 25 이상 매우 강함
]

const RAIN_FLOOR = 0.1

/**
 * mm/h → RGBA.
 * 단계마다 색을 딱딱 끊으면 28km 격자를 확대했을 때 계단이 그대로 보인다.
 * 기준점 사이를 이어 칠하고, 약한 비는 알파를 낮춰 가장자리가 번지게 한다.
 */
function rgbaFor(mmPerHour: number): [number, number, number, number] {
  if (mmPerHour < RAIN_FLOOR) return [0, 0, 0, 0]
  // 0.1 에서 알파를 0에서 255로 튕기면 구름 경계가 칼로 자른 것처럼 보인다
  const alpha = Math.round(Math.min(1, (mmPerHour - RAIN_FLOOR) / 0.45) * 255)
  const first = RADAR_STOPS[0]
  if (mmPerHour <= first.v) return [first.c[0], first.c[1], first.c[2], alpha]
  const last = RADAR_STOPS[RADAR_STOPS.length - 1]
  if (mmPerHour >= last.v) return [last.c[0], last.c[1], last.c[2], alpha]
  for (let i = 0; i < RADAR_STOPS.length - 1; i++) {
    const a = RADAR_STOPS[i]
    const b = RADAR_STOPS[i + 1]
    if (mmPerHour >= b.v) continue
    // 강수량은 로그에 가깝게 퍼져 있어서 로그로 섞어야 색이 고르게 변한다
    const t = (Math.log(mmPerHour) - Math.log(a.v)) / (Math.log(b.v) - Math.log(a.v))
    const u = Math.min(1, Math.max(0, t))
    return [
      Math.round(a.c[0] + (b.c[0] - a.c[0]) * u),
      Math.round(a.c[1] + (b.c[1] - a.c[1]) * u),
      Math.round(a.c[2] + (b.c[2] - a.c[2]) * u),
      alpha,
    ]
  }
  return [last.c[0], last.c[1], last.c[2], alpha]
}

/** Catmull-Rom 보간. 선형보다 둥글게 이어져서 격자 자국이 덜 남는다 */
function catmull(p0: number, p1: number, p2: number, p3: number, t: number): number {
  const a = 2 * p1
  const b = p2 - p0
  const c = 2 * p0 - 5 * p1 + 4 * p2 - p3
  const d = -p0 + 3 * p1 - 3 * p2 + p3
  return 0.5 * (a + b * t + c * t * t + d * t * t * t)
}

/** 1차원 재샘플. 가로·세로를 따로 돌리면 픽셀마다 16번 뜨는 것보다 훨씬 싸다 */
function resample(src: number[], out: number): number[] {
  const n = src.length
  const at = (i: number) => src[Math.min(n - 1, Math.max(0, i))]
  const res = new Array<number>(out)
  for (let k = 0; k < out; k++) {
    const f = (k / (out - 1)) * (n - 1)
    const i = Math.floor(f)
    res[k] = catmull(at(i - 1), at(i), at(i + 1), at(i + 2), f - i)
  }
  return res
}

/** 보간 해상도. 13에서 여기까지 값으로 늘린 뒤 색을 입힌다 */
const FIELD_N = 192

function timeLabel(epochSec: number): string {
  const d = new Date(epochSec * 1000)
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

interface ForecastGrid {
  times: number[]
  grid: number[][]
}

function gridCacheKey(lat: number, lon: number): string {
  return `eojeboda:fgrid:${lat.toFixed(1)},${lon.toFixed(1)}`
}

function readGridCache(lat: number, lon: number, maxAgeMs: number): ForecastGrid | null {
  try {
    const raw = localStorage.getItem(gridCacheKey(lat, lon))
    if (!raw) return null
    const c = JSON.parse(raw)
    if (typeof c.at !== 'number' || Date.now() - c.at > maxAgeMs) return null
    return { times: c.times, grid: c.grid }
  } catch {
    return null
  }
}

function writeGridCache(lat: number, lon: number, g: ForecastGrid): void {
  try {
    localStorage.setItem(gridCacheKey(lat, lon), JSON.stringify({ at: Date.now(), ...g }))
  } catch {
    // 저장 공간 부족 등은 무시
  }
}

async function fetchForecastGrid(
  lat: number,
  lon: number,
): Promise<ForecastGrid> {
  const cached = readGridCache(lat, lon, GRID_CACHE_TTL)
  if (cached) return cached
  // grid[t][i] = i번째 격자점의 t시점 강수(mm/15분)
  const lats: number[] = []
  const lons: number[] = []
  const half = Math.floor(GRID_N / 2)
  for (let i = -half; i <= half; i++) {
    for (let j = -half; j <= half; j++) {
      lats.push(+(lat + i * GRID_STEP).toFixed(3))
      lons.push(+(lon + j * GRID_STEP).toFixed(3))
    }
  }
  const url = new URL('https://api.open-meteo.com/v1/forecast')
  url.searchParams.set('latitude', lats.join(','))
  url.searchParams.set('longitude', lons.join(','))
  url.searchParams.set('minutely_15', 'precipitation')
  url.searchParams.set('forecast_minutely_15', String(FORECAST_STEPS + 4))
  url.searchParams.set('timeformat', 'unixtime')
  url.searchParams.set('timezone', 'auto')
  let res: Response
  try {
    res = await fetch(url, { signal: AbortSignal.timeout(12_000) })
  } catch {
    const stale = readGridCache(lat, lon, 2 * 60 * 60 * 1000)
    if (stale) return stale
    throw new Error('forecast grid fetch failed')
  }
  if (!res.ok) {
    // 한도 초과 등 실패 시 오래된 캐시라도 사용 (최대 2시간)
    const stale = readGridCache(lat, lon, 2 * 60 * 60 * 1000)
    if (stale) return stale
    throw new Error('forecast grid fetch failed')
  }
  const data = await res.json()
  const list = Array.isArray(data) ? data : [data]
  const times: number[] = list[0]?.minutely_15?.time ?? []
  const grid = times.map((_, t) =>
    list.map((d: { minutely_15: { precipitation: number[] } }) => d.minutely_15.precipitation[t] ?? 0),
  )
  const result = { times, grid }
  writeGridCache(lat, lon, result)
  return result
}

/**
 * 격자값(GRID_N×GRID_N)을 레이더 느낌의 이미지로 렌더.
 * 순서가 중요하다. 색을 먼저 입히고 늘리면 28km 셀 경계가 그대로 드러나고
 * 색 단계가 다른 이웃끼리 RGB 가 섞여 탁해진다. 값으로 먼저 잇고 색을 나중에 입힌다.
 */
function renderFrameImage(values: number[]): string | null {
  if (!values.some((v) => v >= 0.025)) return null // 비 없는 프레임은 오버레이 생략

  // 1) 가로로 늘린다. 격자는 (위도 -half→+half) 순서라 북쪽이 위로 오게 뒤집어 읽는다
  const rows: number[][] = []
  for (let r = 0; r < GRID_N; r++) {
    const src = new Array<number>(GRID_N)
    for (let c = 0; c < GRID_N; c++) src[c] = values[(GRID_N - 1 - r) * GRID_N + c] ?? 0
    rows.push(resample(src, FIELD_N))
  }

  // 2) 세로로 늘린다
  const field = new Float32Array(FIELD_N * FIELD_N)
  const colBuf = new Array<number>(GRID_N)
  for (let c = 0; c < FIELD_N; c++) {
    for (let r = 0; r < GRID_N; r++) colBuf[r] = rows[r][c]
    const col = resample(colBuf, FIELD_N)
    for (let y = 0; y < FIELD_N; y++) field[y * FIELD_N + c] = col[y]
  }

  // 3) 색을 입힌다. Catmull-Rom 은 넘칠 수 있으므로 실측 최대치로 잘라
  //    관측되지 않은 강한 비가 생기지 않게 한다
  let peak = 0
  for (const v of values) if (v > peak) peak = v
  const small = document.createElement('canvas')
  small.width = FIELD_N
  small.height = FIELD_N
  const sctx = small.getContext('2d')!
  const img = sctx.createImageData(FIELD_N, FIELD_N)
  for (let i = 0; i < field.length; i++) {
    const v = Math.min(peak, Math.max(0, field[i]))
    const [r, g, b, a] = rgbaFor(v * 4) // mm/15분 → mm/h
    const o = i * 4
    img.data[o] = r
    img.data[o + 1] = g
    img.data[o + 2] = b
    img.data[o + 3] = a
  }
  sctx.putImageData(img, 0, 0)

  const big = document.createElement('canvas')
  big.width = 512
  big.height = 512
  const bctx = big.getContext('2d')!
  bctx.imageSmoothingEnabled = true
  bctx.imageSmoothingQuality = 'high'
  bctx.filter = 'blur(3px)'
  bctx.drawImage(small, 0, 0, 512, 512)
  return big.toDataURL('image/png')
}

export default function RadarMap({ lat, lon, tempC, observedRaining = null }: Props) {
  const containerRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<L.Map | null>(null)
  const radarLayersRef = useRef<(L.TileLayer | L.ImageOverlay)[]>([])
  const forecastLayersRef = useRef<L.ImageOverlay[]>([])
  const markerRef = useRef<L.CircleMarker | null>(null)
  const [timeline, setTimeline] = useState<TimelineItem[]>([])
  const [nowIdx, setNowIdx] = useState(0)
  const [idx, setIdx] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState(false)
  const [gestureHint, setGestureHint] = useState(false)
  /** 화면을 가득 채워 보기 — 한 손가락으로도 지도를 움직일 수 있다 */
  const [expanded, setExpanded] = useState(false)
  useBackClose(expanded, () => setExpanded(false))
  const [reloadKey, setReloadKey] = useState(0)
  const [rain, setRain] = useState<RainSummary | null>(null)
  /** 지금 볼 첫 프레임을 받는 중 */
  const [firstFrameLoading, setFirstFrameLoading] = useState(true)

  // 지도 초기화 (최초 1회)
  useEffect(() => {
    if (!containerRef.current || mapRef.current) return
    const map = L.map(containerRef.current, {
      center: [lat, lon],
      zoom: 8,
      zoomControl: false,
      // 한 손가락 드래그를 지도가 가져가면 화면 40% 를 덮는 지도 위에서 스크롤이 멈춘다.
      // 끄면 Leaflet 이 touch-action: pan-x pan-y 를 걸어 스크롤은 페이지로 가고,
      // 두 손가락 핀치(TouchZoom)가 확대·이동을 함께 맡는다.
      dragging: !TOUCH_FIRST,
    })
    L.control.zoom({ position: 'bottomright' }).addTo(map)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap',
      maxZoom: 12,
    }).addTo(map)
    markerRef.current = L.circleMarker([lat, lon], {
      radius: 7,
      color: '#fff',
      weight: 2,
      fillColor: '#333333',
      fillOpacity: 1,
    }).addTo(map)
    mapRef.current = map
    return () => {
      map.remove()
      mapRef.current = null
      radarLayersRef.current = []
      forecastLayersRef.current = []
      markerRef.current = null
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 위치 변경 시 지도 이동
  useEffect(() => {
    mapRef.current?.setView([lat, lon])
    markerRef.current?.setLatLng([lat, lon])
  }, [lat, lon])

  // 크게 보기: 지도 크기가 바뀌었음을 알리고, 한 손가락 이동을 켠다(닫으면 다시 스크롤에 양보).
  // 뒤 화면은 스크롤되지 않게 잠근다.
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    if (expanded) map.dragging.enable()
    else if (TOUCH_FIRST) map.dragging.disable()
    const raf = window.requestAnimationFrame(() => map.invalidateSize())
    if (!expanded) return () => window.cancelAnimationFrame(raf)
    const root = document.documentElement
    const prev = root.style.overflow
    root.style.overflow = 'hidden'
    // 카드의 backdrop-filter 가 position:fixed 의 기준을 카드 안으로 가둔다 → 열려 있는 동안만 끈다
    root.classList.add('radar-fs')
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', onKey)
    return () => {
      window.cancelAnimationFrame(raf)
      root.style.overflow = prev
      root.classList.remove('radar-fs')
      window.removeEventListener('keydown', onKey)
    }
  }, [expanded])

  // "내 위치에 곧 비가 올까?" 한 줄 — 10분마다 다시 확인
  const snow = typeof tempC === 'number' && tempC <= 1
  useEffect(() => {
    let alive = true
    const run = () =>
      fetchRainSummary(lat, lon, snow, observedRaining).then((s) => {
        if (alive) setRain(s)
      })
    setRain(null)
    run()
    const t = window.setInterval(run, 10 * 60 * 1000)
    return () => {
      alive = false
      window.clearInterval(t)
    }
  }, [lat, lon, snow, observedRaining])

  // 프레임 로드: 레이더(과거) + 예보 격자(미래)
  useEffect(() => {
    let cancelled = false
    let retryTimer: number | null = null
    let restTimer: number | null = null
    async function loadAll() {
      const map = mapRef.current
      if (!map) return
      // 이전 지역에서 실패했더라도 다시 시도하므로 상태를 초기화한다
      setError(false)
      setFirstFrameLoading(true)
      try {
        const useKma = inKorea(lat, lon)
        // 한국: 미래는 아래 기상청 공식 예측 카드가 담당 (연한 모델 예보 오버레이 제거)
        const gridPromise = useKma
          ? Promise.resolve(null)
          : fetchForecastGrid(lat, lon).catch(
              () =>
                // 일시 실패(레이트리밋 등) 시 1회 재시도
                new Promise<Awaited<ReturnType<typeof fetchForecastGrid>> | null>((resolve) => {
                  retryTimer = window.setTimeout(
                    () => fetchForecastGrid(lat, lon).then(resolve).catch(() => resolve(null)),
                    2500,
                  )
                }),
            )

        let items: TimelineItem[]
        if (useKma) {
          // ── 과거: 기상청 실황 레이더 오버레이 (2시간, 10분 간격)
          const frames = kmaFrameTimes(13)
          const box = kmaBox(lat, lon)
          // 한꺼번에 지도에 올리면 13장을 동시에 요청하고, 지금 볼 최신 장이 맨 뒤로 밀린다.
          // 레이어만 만들어 두고(지도에 올려야 이미지를 받는다) 최신 장부터 받는다.
          const overlays = frames.map((f) =>
            L.imageOverlay(kmaFrameUrl(f.stamp, box.urlPart), box.bounds, {
              opacity: 0,
              interactive: false,
            }),
          )
          radarLayersRef.current = overlays
          items = frames.map((f, i) => ({ time: f.epoch, kind: 'radar', layerIdx: i }))
          const newest = overlays[overlays.length - 1]
          // 지난 프레임은 최신에 가까운 것부터 3장씩
          const rest = overlays.slice(0, -1).reverse()
          const pump = () => {
            if (cancelled || !mapRef.current) return
            const next = rest.shift()
            if (!next) return
            // 슬라이더로 먼저 받은 프레임은 load 가 다시 오지 않아 줄이 멈춘다 → 건너뛴다
            if (mapRef.current.hasLayer(next)) return pump()
            next.once('load error', pump)
            next.addTo(mapRef.current)
          }
          const startRest = () => {
            if (restTimer === null) return
            window.clearTimeout(restTimer)
            restTimer = null
            pump()
            pump()
            pump()
          }
          newest.once('load error', () => {
            if (cancelled) return
            setFirstFrameLoading(false)
            startRest()
          })
          // 최신 장이 오래 걸려도 재생은 준비해 둔다
          restTimer = window.setTimeout(startRest, 4000)
          newest.addTo(map)
          // 예측을 기다리지 않고 지금 프레임부터 보여준다
          setTimeline([...items])
          setNowIdx(items.length - 1)
          setIdx(items.length - 1)

          // ── 미래: 기상청 MAPLE 예측(+10분~+3시간)을 재투영해 오버레이 (받아서 슬라이더만 늘린다)
          const lastObs = items[items.length - 1].time
          const maple = await mapleForecastOverlays(box.rectX0, box.rectY1, KMA_BOX_M, 320).catch(
            () => [],
          )
          if (cancelled || !mapRef.current) return
          for (const mf of maple) {
            if (mf.time <= lastObs) continue // 실황과 겹치는 구간 제외
            const overlay = L.imageOverlay(mf.url, box.bounds, {
              opacity: 0,
              interactive: false,
            }).addTo(mapRef.current!)
            forecastLayersRef.current.push(overlay)
            items.push({
              time: mf.time,
              kind: 'forecast',
              layerIdx: forecastLayersRef.current.length - 1,
            })
          }
        } else {
          // ── 해외 위치: RainViewer 타일 폴백
          const api: RadarApi = await fetch('https://api.rainviewer.com/public/weather-maps.json').then((r) => {
            if (!r.ok) throw new Error()
            return r.json()
          })
          // 응답이 바뀌어 임의 도메인으로 타일을 요청하지 않도록 확인
          if (typeof api.host !== 'string' || !api.host.startsWith('https://tilecache.rainviewer.com')) {
            throw new Error('unexpected radar host')
          }
          if (cancelled || !mapRef.current) return
          const past = [...api.radar.past.slice(-12), ...api.radar.nowcast]
          radarLayersRef.current = past.map((f) =>
            L.tileLayer(`${api.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png`, {
              opacity: 0,
              maxZoom: 12,
              maxNativeZoom: 7, // RainViewer 실데이터는 z7까지, 그 이상 줌은 확대 표시
            }).addTo(mapRef.current!),
          )
          items = past.map((f, i) => ({ time: f.time, kind: 'radar', layerIdx: i }))
          setFirstFrameLoading(false)
          const pastNow = api.radar.past.slice(-12).length - 1
          setTimeline([...items])
          setNowIdx(pastNow)
          setIdx(pastNow)
        }

        const grid = await gridPromise
        if (cancelled || !mapRef.current) return
        // "현재" = 마지막 실황 프레임 (실황은 항상 타임라인 앞쪽에 연속 배치)
        const now = items.filter((it) => it.kind === 'radar').length - 1

        // ── 미래: 강수 예보를 보간 이미지 오버레이로 (6시간, 15분 간격)
        if (grid) {
          const lastRadarTime = items[items.length - 1]?.time ?? Date.now() / 1000
          const half = Math.floor(GRID_N / 2)
          const extent = half * GRID_STEP + GRID_STEP / 2
          const bounds: L.LatLngBoundsExpression = [
            [lat - extent, lon - extent],
            [lat + extent, lon + extent],
          ]
          grid.times.forEach((t, ti) => {
            if (t <= lastRadarTime) return
            if (items.filter((x) => x.kind === 'forecast').length >= FORECAST_STEPS) return
            const dataUrl = renderFrameImage(grid.grid[ti])
            // 비가 전혀 없는 프레임도 타임라인에는 포함(오버레이만 없음)
            let layerIdx = -1
            if (dataUrl) {
              const overlay = L.imageOverlay(dataUrl, bounds, {
                opacity: 0,
                interactive: false,
              }).addTo(mapRef.current!)
              forecastLayersRef.current.push(overlay)
              layerIdx = forecastLayersRef.current.length - 1
            }
            items.push({ time: t, kind: 'forecast', layerIdx })
          })
        }

        // 예측이 붙어도 뒤에 늘어날 뿐이라 보고 있는 프레임 번호는 그대로다
        setTimeline(items)
        setNowIdx(now)
      } catch {
        if (!cancelled) setError(true)
      }
    }
    loadAll()
    return () => {
      cancelled = true
      if (retryTimer !== null) window.clearTimeout(retryTimer)
      if (restTimer !== null) window.clearTimeout(restTimer)
      radarLayersRef.current.forEach((l) => l.remove())
      forecastLayersRef.current.forEach((g) => g.remove())
      radarLayersRef.current = []
      forecastLayersRef.current = []
      // 이전 지역 타임라인이 남아 슬라이더가 헛돌지 않도록 비운다
      setTimeline([])
      setIdx(0)
      setNowIdx(0)
      setPlaying(false)
    }
    // 위치가 바뀌면 예보 격자도 다시 (레이더는 전역이지만 함께 재구성). reloadKey: "다시 시도"
  }, [lat, lon, reloadKey])

  // 선택된 프레임 표시
  useEffect(() => {
    const item = timeline[idx]
    if (!item) return
    const map = mapRef.current
    const picked = item.kind === 'radar' ? radarLayersRef.current[item.layerIdx] : null
    if (map && picked && !map.hasLayer(picked)) picked.addTo(map)
    radarLayersRef.current.forEach((l, j) =>
      l.setOpacity(item.kind === 'radar' && j === item.layerIdx ? RADAR_OPACITY : 0),
    )
    forecastLayersRef.current.forEach((o, j) =>
      o.setOpacity(item.kind === 'forecast' && j === item.layerIdx ? RADAR_OPACITY : 0),
    )
  }, [idx, timeline])

  // 재생
  useEffect(() => {
    if (!playing || timeline.length === 0) return
    const t = window.setInterval(() => {
      setIdx((i) => (i + 1) % timeline.length)
    }, 650)
    return () => window.clearInterval(t)
  }, [playing, timeline.length])

  // 한 손가락으로 지도를 끌려고 하면 방법을 잠깐 알려준다
  useEffect(() => {
    const el = containerRef.current
    if (!TOUCH_FIRST || !el) return
    let startY = 0
    let startX = 0
    let timer: number | null = null
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1) {
        setGestureHint(false)
        return
      }
      startX = e.touches[0].clientX
      startY = e.touches[0].clientY
    }
    const onMove = (e: TouchEvent) => {
      if (e.touches.length !== 1) return
      const dx = Math.abs(e.touches[0].clientX - startX)
      const dy = Math.abs(e.touches[0].clientY - startY)
      // 세로로 훑는 건 스크롤이다. 가로로 끄는 것만 "지도를 옮기려는" 동작으로 본다.
      if (dx > 24 && dx > dy * 1.5) {
        setGestureHint(true)
        if (timer !== null) window.clearTimeout(timer)
        timer = window.setTimeout(() => setGestureHint(false), 1600)
      }
    }
    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: true })
    return () => {
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      if (timer !== null) window.clearTimeout(timer)
    }
  }, [])

  const current = timeline[idx]
  const isFuture = current?.kind === 'forecast'
  const nowPct = timeline.length > 1 ? (nowIdx / (timeline.length - 1)) * 100 : 0

  // 비가 시작·종료되는 시각의 프레임으로 넘긴다 (가장 가까운 예측 프레임)
  function jumpToRain() {
    if (!rain?.jumpTo || timeline.length === 0) return
    let best = -1
    let bestGap = Infinity
    timeline.forEach((it, i) => {
      const gap = Math.abs(it.time - rain.jumpTo!)
      if (gap < bestGap) {
        best = i
        bestGap = gap
      }
    })
    if (best >= 0) {
      setPlaying(false)
      setIdx(best)
    }
  }

  return (
    <div className={`radar-wrap ${expanded ? 'expanded' : ''}`}>
      {rain && (
        <div className={`radar-summary ${rain.raining ? 'wet' : rain.jumpTo ? 'soon' : ''}`} role="status">
          {rain.raining || rain.jumpTo ? (
            <CloudRain size={20} weight="duotone" aria-hidden />
          ) : (
            <Sun size={20} weight="duotone" aria-hidden />
          )}
          <span>{rain.text}</span>
          {rain.jumpTo && (
            <button type="button" className="radar-summary-go" onClick={jumpToRain}>
              그 시각 보기
            </button>
          )}
        </div>
      )}
      <div className="radar-stage">
        <div ref={containerRef} className="radar-map" />
        {!error && (timeline.length === 0 || firstFrameLoading) && <div className="radar-loading-pill">레이더 불러오는 중…</div>}
        {TOUCH_FIRST && !expanded && (
          <div className={`radar-gesture-hint ${gestureHint ? 'show' : ''}`} aria-hidden>
            두 손가락으로 움직여요 · 한 손가락은 「크게 보기」에서
          </div>
        )}
        <button
          type="button"
          className="radar-expand"
          aria-label={expanded ? '지도 크게 보기 닫기' : '지도 크게 보기'}
          onClick={() => setExpanded((v) => !v)}
        >
          {expanded ? <ArrowsIn size={16} weight="bold" aria-hidden /> : <ArrowsOut size={16} weight="bold" aria-hidden />}
          {expanded ? '닫기' : '크게 보기'}
        </button>
        <button
          type="button"
          className="radar-locate"
          aria-label="내 위치로 이동"
          title="내 위치로 이동"
          onClick={() => mapRef.current?.setView([lat, lon], 8)}
        >
          <Crosshair size={20} weight="bold" aria-hidden />
        </button>
      </div>
      <div className="radar-bar">
        {error ? (
          <div className="radar-error">
            <span className="radar-time">레이더를 불러오지 못했어요</span>
            <button type="button" className="radar-now" onClick={() => setReloadKey((k) => k + 1)}>
              다시 시도
            </button>
          </div>
        ) : (
          <>
            <div className="radar-bar-top">
              <button
                type="button"
                className="radar-btn"
                onClick={() => setPlaying((p) => !p)}
                aria-label={playing ? '일시정지' : '재생'}
                disabled={timeline.length === 0}
              >
                {playing ? <Pause size={16} weight="fill" aria-hidden /> : <Play size={16} weight="fill" aria-hidden />}
              </button>
              <span className={`radar-time ${isFuture ? 'future' : ''}`}>
                {current ? timeLabel(current.time) : '로딩 중…'}
                {current && (isFuture ? ' 예측' : idx === nowIdx ? ' 현재' : ' 실황')}
              </span>
              <button
                type="button"
                className="radar-now"
                onClick={() => {
                  setPlaying(false)
                  setIdx(nowIdx)
                }}
                disabled={timeline.length === 0 || idx === nowIdx}
              >
                지금
              </button>
            </div>
            <input
              type="range"
              className="radar-slider"
              min={0}
              max={Math.max(timeline.length - 1, 0)}
              value={idx}
              onChange={(e) => {
                setPlaying(false)
                setIdx(Number(e.target.value))
              }}
              disabled={timeline.length === 0}
              aria-label="레이더 시간 이동"
            />
            {timeline.length > 0 && (
              <div className="radar-scale">
                {/* 슬라이더 아래에 지난 시간(실황)과 앞으로(예측)를 색으로 갈라 "지금"이 어디인지 보이게 */}
                <div className="radar-phase" aria-hidden>
                  <i className="past" style={{ width: `${nowPct}%` }} />
                  <i className="future" />
                </div>
                <div className="radar-scale-labels">
                  <span>
                    {timeLabel(timeline[0].time)} <small>실황</small>
                  </span>
                  <span className="radar-now-mark" style={{ left: `${nowPct}%` }}>
                    지금
                  </span>
                  <span>
                    <small>예측</small> {timeLabel(timeline[timeline.length - 1].time)}
                  </span>
                </div>
              </div>
            )}
            <div className="radar-legend" aria-label="비의 세기 색깔 안내: 왼쪽이 약한 비, 오른쪽이 매우 강한 비">
              <span className="radar-legend-cap">약함</span>
              <div className="radar-legend-mid">
                <div className="radar-legend-bar" aria-hidden>
                  {RADAR_STOPS.map((s) => (
                    <i key={s.v} style={{ background: `rgb(${s.c[0]},${s.c[1]},${s.c[2]})` }} />
                  ))}
                </div>
                <div className="radar-legend-vals" aria-hidden>
                  <span>~1</span>
                  <span>~3</span>
                  <span>~6</span>
                  <span>~12</span>
                  <span>~25</span>
                  <span>25↑</span>
                </div>
              </div>
              <span className="radar-legend-cap">매우 강함</span>
            </div>
            <div className="radar-legend-unit">시간당 강수량(mm)</div>
            <div className="radar-credit">
              {inKorea(lat, lon) ? '실황·예측 기상청 레이더' : '실황 RainViewer · 예측 Open-Meteo'}
            </div>
          </>
        )}
      </div>
    </div>
  )
}
