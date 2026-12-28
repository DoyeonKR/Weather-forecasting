// 동네 근처 도로 CCTV 목록 — 국가교통정보센터(ITS) 고속도로·국도 영상 주소. 인증키는 서버에만 보관
// GET ?lat=..&lon=.. → { cameras: [{ name, km, url }] } (30km 안, 가까운 순 최대 20개 — 화면이 점검 중인 카메라를 빼고 고른다)
// GET ?refresh=1     → 전국 목록을 받아 public.weather_cctv 에 저장 (pg_cron 이 3분마다 부르고, 8분 안에 받은 목록이 있으면 건너뛴다)
// 비밀값: ITS_API_KEY (its.go.kr 오픈데이터 인증키). 표: supabase/sql/weather_cctv.sql
// 영상 자체는 사용자 기기가 영상 서버에서 직접 받는다 (여기를 거치면 무료 전송량을 다 쓴다).
const KEY = Deno.env.get('ITS_API_KEY') ?? ''
const DB = `${Deno.env.get('SUPABASE_URL')}/rest/v1`
const DB_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
const API = 'https://openapi.its.go.kr:9443/cctvInfo'
const MAX_CAMERAS = 20
// 좁은 곳부터 찾고 모자라면 넓힌다 — 도심에서 30km 를 한 번에 읽으면 500개가 넘는다
const STEPS_KM = [2, 5, 12, 30]
const MAX_KM = 30

// ITS 는 가끔 1분 넘게 응답하지 않는다. 될 때는 금방 답하므로 길게 기다리지 않고 짧게 여러 번 시도한다.
const NEAR_TRY_MS = [2_000, 2_500, 3_000]
const ALL_TRY_MS = [12_000, 12_000, 12_000, 12_000]
const MIN_REFRESH_MS = 8 * 60_000
// 하루 안의 목록이면 ITS 를 기다리지 않고 바로 준다 (ITS 가 두 시간 넘게 끊긴 적이 있다. 새 목록은 pg_cron 이 받는다)
const SAVED_MAX_MS = 24 * 60 * 60_000

interface Item {
  name: string
  lat: number
  lon: number
  url: string
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, OPTIONS',
  'Access-Control-Allow-Headers': '*, authorization, apikey, x-region',
}

function km(a: { lat: number; lon: number }, b: { lat: number; lon: number }) {
  const r = Math.PI / 180
  const x = (b.lon - a.lon) * r * Math.cos(((a.lat + b.lat) / 2) * r)
  const y = (b.lat - a.lat) * r
  return Math.sqrt(x * x + y * y) * 6371
}

interface Box {
  minX: number
  maxX: number
  minY: number
  maxY: number
}

/** ITS 에서 상자 안 카메라를 받는다. 실패하면 null */
async function fromIts(box: Box, tries: number[]): Promise<Item[] | null> {
  // cctvType 4: HTTPS 로 받는 실시간 HLS — 사이트가 HTTPS 라 http 영상은 브라우저가 막는다. type all: 고속도로 + 국도
  const q = new URLSearchParams({ apiKey: KEY, type: 'all', cctvType: '4', getType: 'json' })
  for (const [k, v] of Object.entries(box)) q.set(k, String(v))
  for (const ms of tries) {
    try {
      const res = await fetch(`${API}?${q}`, { signal: AbortSignal.timeout(ms) })
      const body = (await res.json())?.response
      // 인증키 오류 등은 200 이어도 response 가 없다 → "카메라 없음"으로 읽으면 고장을 모르고 지나간다. 다시 불러도 같으니 그만둔다
      if (!res.ok || !body) return null
      const rows = Array.isArray(body.data) ? body.data : body.data ? [body.data] : []
      return rows
        .map((it: Record<string, unknown>) => ({
          name: String(it.cctvname ?? ''),
          lat: Number(it.coordy),
          lon: Number(it.coordx),
          url: String(it.cctvurl ?? ''),
        }))
        .filter((c: Item) => isFinite(c.lat) && isFinite(c.lon) && c.url.startsWith('https://'))
    } catch {
      // 응답 없음 → 다시 시도
    }
  }
  return null
}

const db = (path: string, init: RequestInit = {}) =>
  fetch(`${DB}/${path}`, {
    ...init,
    headers: { apikey: DB_KEY, Authorization: `Bearer ${DB_KEY}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(15_000),
  })

/** 저장된 목록이 언제 것인가 (모든 줄이 같은 시각). 없으면 null */
async function savedAge(): Promise<number | null> {
  const res = await db('weather_cctv?select=seen_at&limit=1')
  if (!res.ok) throw new Error(`db ${res.status}`)
  const at = Date.parse((await res.json())[0]?.seen_at ?? '')
  return isFinite(at) ? Date.now() - at : null
}

function boxAround(lat: number, lon: number, r: number): Box {
  const dLat = r / 111
  const dLon = r / (111 * Math.cos((lat * Math.PI) / 180))
  return { minX: lon - dLon, maxX: lon + dLon, minY: lat - dLat, maxY: lat + dLat }
}

/** 가까운 순 카메라. r km 안만 남긴다 (상자 모서리는 r 보다 멀어, 남기면 더 가까운 카메라를 놓친 채 답한다) */
const nearest = (items: Item[], lat: number, lon: number, r: number) =>
  items
    .map((c) => ({ name: c.name, km: Math.round(km({ lat, lon }, c) * 10) / 10, url: c.url }))
    .filter((c) => c.km <= r)
    .sort((a, b) => a.km - b.km)
    .slice(0, MAX_CAMERAS)

/** 저장된 목록에서 가까운 카메라. 목록이 없거나 너무 오래됐으면 null */
async function fromSaved(lat: number, lon: number) {
  try {
    const age = await savedAge()
    if (age === null || age > SAVED_MAX_MS) return null
    let found: ReturnType<typeof nearest> = []
    for (const r of STEPS_KM) {
      const b = boxAround(lat, lon, r)
      const res = await db(`weather_cctv?select=name,lat,lon,url&lat=gte.${b.minY}&lat=lte.${b.maxY}&lon=gte.${b.minX}&lon=lte.${b.maxX}`)
      if (!res.ok) return null
      found = nearest(await res.json(), lat, lon, r)
      if (found.length >= MAX_CAMERAS) break
    }
    return found
  } catch {
    return null
  }
}

async function refresh() {
  const age = await savedAge()
  // 주소를 아는 누구나 부를 수 있어, 자주 불러도 ITS 에는 8분에 한 번만 간다
  if (age !== null && age < MIN_REFRESH_MS) return { skipped: true, ageSec: Math.round(age / 1000) }
  const items = await fromIts({ minX: 124, maxX: 132, minY: 33, maxY: 39 }, ALL_TRY_MS)
  if (!items) return { error: 'upstream' }
  const res = await db('rpc/weather_cctv_replace', { method: 'POST', body: JSON.stringify({ items }) })
  if (!res.ok) return { error: 'db', status: res.status }
  return { saved: await res.json() }
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors })
  const json = (body: unknown, status = 200, cache = 0) =>
    new Response(JSON.stringify(body), {
      status,
      headers: { ...cors, 'Content-Type': 'application/json', ...(cache ? { 'Cache-Control': `public, max-age=${cache}` } : {}) },
    })
  if (!KEY) return json({ error: 'no key' }, 503)
  const u = new URL(req.url)
  if (u.searchParams.has('refresh')) {
    try {
      const r = await refresh()
      return json(r, 'error' in r ? 502 : 200)
    } catch (e) {
      return json({ error: (e as Error).message }, 502)
    }
  }

  const lat = Number(u.searchParams.get('lat') ?? NaN)
  const lon = Number(u.searchParams.get('lon') ?? NaN)
  if (!isFinite(lat) || !isFinite(lon) || lat < 32 || lat > 41 || lon < 123 || lon > 133) {
    return json({ error: 'bad coords' }, 400)
  }
  let cameras = await fromSaved(lat, lon)
  if (!cameras) {
    const items = await fromIts(boxAround(lat, lon, MAX_KM), NEAR_TRY_MS)
    if (!items) return json({ error: 'upstream' }, 502)
    cameras = nearest(items, lat, lon, MAX_KM)
  }
  return json({ cameras }, 200, 60)
})
