// 시내 도로 카메라 목록(src/lib/cityCctv/*.json)을 각 시 교통정보 사이트에서 다시 받는다.
// 영상 주소는 고정이라 평소에는 돌릴 필요가 없다. 한 도시 영상이 한꺼번에 안 나오면 주소가 바뀐 것이니 돌린다:
//   node scripts/update-city-cctv.mjs seoul   (도시 이름은 아래 CITIES)
// 구미·포항은 여기 없다 — 목록을 손으로 받아 필요한 네 칸만 저장했다.
import fs from 'node:fs'
import { fileURLToPath } from 'node:url'

async function call(url, data) {
  const res = await fetch(url, {
    method: data ? 'POST' : 'GET',
    body: typeof data === 'string' ? data : data && new URLSearchParams(data),
    headers: {
      'X-Requested-With': 'XMLHttpRequest',
      Accept: 'application/json',
      ...(typeof data === 'string' && { 'Content-Type': 'application/json' }),
    },
    signal: AbortSignal.timeout(15_000),
  })
  if (!res.ok) throw new Error(`${url} ${res.status}`)
  const body = JSON.parse(await res.text())
  return typeof body === 'string' ? JSON.parse(body) : body
}

/** 한 번에 4개씩만 부른다 (상대 서버에 부담을 주지 않게) */
async function each4(list, fn) {
  const out = []
  for (let i = 0; i < list.length; i += 4) out.push(...(await Promise.all(list.slice(i, i + 4).map(fn))))
  return out
}

/** 주소에서 카메라마다 다른 부분만 남긴다. 모양이 다르면 뺀다 (주소에 빈칸이 섞여 오는 카메라가 있다) */
const part = (url, shape) => (url ?? '').replace(/\s/g, '').match(shape)?.[1]

const CITIES = {
  // [주소 조각, 이름, 위도, 경도, 관리 기관(SMP 서울경찰청 · SUE 서울시설공단)]
  async seoul() {
    const page = (n) => call('https://topis.seoul.go.kr/map/cctv/selectCctvList.do', { cctvName: '', pageIndex: n })
    const first = await page(1)
    const rest = await each4(Array.from({ length: first.paginationInfo.totalPageCount - 1 }, (_, i) => i + 2), page)
    return each4([first, ...rest].flatMap((d) => d.rows), async (c) => {
      const info = (await call('https://topis.seoul.go.kr/map/selectCctvInfo.do', { camId: c.camId, cctvSourceCd: 'HP' })).rows[0]
      const p = part(info?.hlsUrl, /^https:\/\/topiscctv1\.eseoul\.go\.kr\/(\w+\/ch\d+)\.stream\/playlist\.m3u8$/)
      return [p?.replace('/ch', '/'), c.camName, c.lat, c.lng, c.gvrCd]
    })
  },
  async incheon() {
    const { result } = await call('https://www.fitic.go.kr/gis/selectListData.do', { type: 'cctv', keyword: '' })
    return result.map((c) => [part(c.HTTPADDR, /\/cctv\/(\w+)\.stream\/playlist\.m3u8$/), c.CCTV_NM, c.Y_CRDN, c.X_CRDN])
  },
  async daegu() {
    const { result } = await call('https://car.daegu.go.kr/map/ajax/getCCTVList/', { fac_typ_cd: '04' })
    // 번호 구간마다 영상 서버 폴더가 다르다 (대구 교통종합정보 화면과 같은 규칙)
    const dir = (n) => (n <= 75 ? 1 : n <= 150 ? 2 : n <= 255 ? 3 : n <= 300 ? 4 : 6)
    return result.map((c) => [c.cctv && `${dir(c.cctv)}/${c.cctv}`, c.facNm, c.coordY, c.coordX])
  },
  async gwangju() {
    const { sectGroups } = await call('https://www.gjtic.go.kr/cctvList')
    const cams = new Map(Object.values(sectGroups).flat().map((c) => [c.id, c]))
    return [...cams.values()].map((c) => [part(c.videoLink, /\/(cctv\d+\/livehttp\/\w+)\/chunklist\.m3u8$/), c.cctvNm, c.lttd, c.lgtd])
  },
  async cheonan() {
    const { resultList } = await call('https://its.cheonan.go.kr/traffic/getCctvList.do', {})
    return resultList.map((c) => [part(c.HTTPADDR, /\/live\/(\w+)\.stream\/playlist\.m3u8$/), c.CCTV_NM, c.Y_CRDN, c.X_CRDN])
  },
}

/** 같은 회사 시스템을 쓰는 시 (칸 이름만 대문자·소문자로 다르다) */
const itcous = (list, shape) =>
  list.map((c) => [part(c.HTTPADDR ?? c.httpaddr, shape), c.CCTV_NM ?? c.cctvNm, c.Y_CRDN ?? c.ycrdn, c.X_CRDN ?? c.xcrdn])

Object.assign(CITIES, {
  async asan() {
    const { list } = await call('https://its.asan.go.kr/api/cctv/list.do?type=1')
    return list.map((c) => {
      const m = c.hlsAddr?.match(/^https:\/\/strm(\d)its\.asan\.go\.kr\/live\/(\w+)\.stream\/playlist\.m3u8$/)
      // 이름 뒤 괄호는 관리 기관이라 뺀다: "한내대교 남단(아산시 교통정보센터)"
      return [m && `${m[1]}/${m[2]}`, c.installLocation.replace(/\((?:아산시 교통정보센터|대전지방국토관리청)\)$/, ''), c.latitude, c.longitude]
    })
  },
  async dangjin() {
    const d = await call('https://its.dangjin.go.kr/traffic/getCctvList', '{}')
    return itcous(d.resultList ?? d.data.resultList ?? d.data.result, /:4443\/live\/(\w+)\.stream\/playlist\.m3u8$/)
  },
  async jecheon() {
    return itcous((await call('https://its.jecheon.go.kr/traffic/getCctvList.do', {})).resultList, /:8080\/live\/(\w+)\.stream\/playlist\.m3u8$/)
  },
  async gwangyang() {
    return itcous((await call('https://its.gwangyang.go.kr/traffic-info/cctv-list')).data.result, /\/gy_wowza\/(\w+)\.stream\/playlist\.m3u8$/)
  },
  async yeosu() {
    const { data } = await call('https://its.yeosu.go.kr/getCctvListOnMap', '{}')
    return itcous(data.resultList, /yeosu\.go\.kr(?::443)?\/((?:live|stream)\/\w+)\.stream\/playlist\.m3u8$/)
  },
  async gyeongju() {
    const { cctvList } = await call('https://its.gyeongju.go.kr/cctvInfoListAjax.do', { searchKeyword: '', lang: 'ko' })
    return cctvList.map((c) => [part(c.EM_RTSP, /^https:.*:1935\/live\/(\w+)\.stream\/playlist\.m3u8$/), c.REMARK, c.LOC_Y, c.LOC_X])
  },
  async chungju() {
    const res = await fetch('https://its.chungju.go.kr/traffic/cctv.do', { signal: AbortSignal.timeout(15_000) })
    const cell = /data-name="(?:\d+\.)?([^"]*)"[^>]*?data-y="([^"]*)" data-x="([^"]*)"[^>]*?data-http="[^"]*:4443\/live\/(\w+)\.stream\/playlist\.m3u8"/g
    const cams = new Map([...(await res.text()).matchAll(cell)].map((m) => [m[4], [m[4], m[1], m[2], m[3]]]))
    return [...cams.values()]
  },
  async ansan() {
    const { rows } = await call('https://its.ansan.go.kr/traffic/selectCCTVListAll.do', {})
    return each4(rows, async ({ facId }) => {
      const c = (await call('https://its.ansan.go.kr/traffic/selectCCTVDetail.do', { sCctvId: facId })).rows[0]
      const m = c.url?.trim().match(/^https:\/\/its\.ansan\.go\.kr:(\d+)\/live\/(\w+)\.stream\/playlist\.m3u8$/)
      return [m && `${m[1]}/${m[2]}`, c.facLocation, c.wgs84Y, c.wgs84X]
    })
  },
})

const city = process.argv[2]
if (!CITIES[city]) throw new Error(`도시를 하나 고른다: ${Object.keys(CITIES).join(' ')}`)
const out = fileURLToPath(new URL(`../src/lib/cityCctv/${city}.json`, import.meta.url))
const old = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')).length : 0
const all = await CITIES[city]()
const good = all
  .filter(([p, name, lat, lon]) => p && name && +lat > 33 && +lon > 124)
  .map(([p, name, lat, lon, ...more]) => [p, name.replace(/\s+/g, ' ').trim(), +(+lat).toFixed(5), +(+lon).toFixed(5), ...more])
if (good.length < Math.max(5, old * 0.6)) throw new Error(`카메라가 ${good.length}대뿐이라 저장하지 않는다 (주소 모양이 바뀌었는지 확인)`)
fs.writeFileSync(out, `[\n${good.map((r) => '  ' + JSON.stringify(r)).join(',\n')}\n]\n`)
console.log(`${city}: ${good.length}대 저장 (전체 ${all.length}대, 전에는 ${old}대)`)
