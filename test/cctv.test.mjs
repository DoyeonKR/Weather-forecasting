// 동네 CCTV 고르기 — 근처가 있으면 근처만, 없으면 실제로 나오는 가장 가까운 카메라
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const esbuild = require(path.join(here, '..', 'node_modules', 'esbuild'))
const built = esbuild.buildSync({
  entryPoints: [path.join(here, '..', 'src', 'lib', 'cctv.ts')],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  write: false,
})
const mod = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
const { pajuNear, mergeCameras, cleanCameraName, loadCameras, fetchDong, isDownSign, chooseCameras, findLiveCameras, cityNear } = mod.exports

const signal = new AbortController().signal
const cam = (name, km, url = `https://v/${name}`) => ({ name, km, url })
async function withFetch(fn, run) {
  const orig = globalThis.fetch
  globalThis.fetch = fn
  try {
    return await run()
  } finally {
    globalThis.fetch = orig
  }
}

test('파주 카메라: 금촌동은 바로 옆, 상암동은 30km 안이라 후보, 부산은 없음', () => {
  const near = pajuNear(37.76, 126.775)
  assert.ok(near.some((c) => c.name === '금촌로타리' && c.km <= 0.5))
  assert.ok(near.length === 10 && near[4].km <= 2 && near.every((c) => c.url.startsWith('https://')))
  const far = pajuNear(37.578, 126.892)
  assert.ok(far.length === 10 && far[0].km > 2 && far[0].km <= far[9].km)
  assert.deepEqual(pajuNear(35.163, 129.163), [])
})

test('가까운 순으로 합치고, 30km 밖·http·깨진 값은 뺀다', () => {
  const its = { cameras: [cam('[경부선] 서초', 1.9), cam('far', 30.4), cam('plain', 0.1, 'http://v/x'), { name: 'broken' }, null] }
  const r = mergeCameras(its, [{ ...cam('금촌로타리', 0.3), source: '파주시' }])
  assert.deepEqual(r.map((c) => [c.name, c.source]), [['금촌로타리', '파주시'], ['경부선 서초', '국가교통정보센터']])
  for (const bad of [null, {}, { cameras: 'x' }, { error: 'upstream' }]) assert.deepEqual(mergeCameras(bad, []), [])
})

test('카메라 이름의 대괄호를 푼다', () => {
  assert.equal(cleanCameraName('[경부선] 양재'), '경부선 양재')
  assert.equal(cleanCameraName('[서울문산선]금촌IC'), '서울문산선 금촌IC')
})

test('목록 받기 실패(failed)와 카메라 없는 동네를 구분하고, 실패해도 파주 카메라는 남는다', async () => {
  const down = async () => new Response('{"error":"upstream"}', { status: 502 })
  assert.deepEqual(await withFetch(down, () => loadCameras(36.351, 127.385, signal)), { cameras: [], failed: true })
  assert.ok((await withFetch(down, () => loadCameras(37.76, 126.775, signal))).cameras.length > 0)
  const none = async () => new Response('{"cameras":[]}')
  assert.deepEqual(await withFetch(none, () => loadCameras(35.163, 129.163, signal)), { cameras: [], failed: false })
})

test('해외는 부르지 않고, 좌표는 100m 정밀도로 줄여 보낸다', async () => {
  const urls = []
  const spy = async (u) => (urls.push(String(u)), new Response('{"cameras":[]}'))
  await withFetch(spy, () => loadCameras(35.68, 139.76, signal))
  assert.equal(urls.length, 0)
  await withFetch(spy, () => loadCameras(36.3511234, 127.3851234, signal))
  assert.match(urls[0], /lat=36\.351&lon=127\.385$/)
})

test('동 이름만 쓴다 — 동네 이름이 아니면 null', async () => {
  const reply = (locality) => async () => new Response(JSON.stringify({ locality }))
  assert.equal(await withFetch(reply('금촌1동'), () => fetchDong(37.76, 126.775, signal)), '금촌1동')
  assert.equal(await withFetch(reply('서울특별시'), () => fetchDong(37.5, 127, signal)), null)
})

test('끊기면 서울 서버로 정해 다시 부르고, 같은 동네의 마지막 목록을 1시간까지 쓴다', async () => {
  const store = {}
  globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)) }
  const realNow = Date.now
  try {
    const urls = []
    const note = (u) => String(u).includes('road-cctv') && urls.push(String(u))
    const ok = async (u) => (note(u), new Response(JSON.stringify({ cameras: [cam('[경부선] 양재', 1)] })))
    const down = async (u) => (note(u), new Response('{}', { status: 502 }))
    await withFetch(ok, () => loadCameras(36.351, 127.385, signal))
    const again = await withFetch(down, () => loadCameras(36.351, 127.385, signal, 1))
    assert.deepEqual([again.failed, again.cameras.map((c) => c.name)], [true, ['경부선 양재']])
    assert.ok(!urls[0].includes('Region') && urls[1].includes('forceFunctionRegion=ap-northeast-2'))
    // 다른 동네에는 쓰지 않는다
    assert.deepEqual((await withFetch(down, () => loadCameras(35.163, 129.163, signal))).cameras, [])
    Date.now = () => realNow() + 61 * 60_000
    assert.deepEqual((await withFetch(down, () => loadCameras(36.351, 127.385, signal))).cameras, [])
  } finally {
    Date.now = realNow
    delete globalThis.localStorage
  }
})

test('"CCTV 점검 중" 그림만 보내는 카메라는 빼고, 진짜 영상과 확인 못 한 카메라는 남긴다', async () => {
  const list = (bw) => `#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=${bw},AVERAGE-BANDWIDTH=20000,RESOLUTION=720x480\nchunk.m3u8`
  assert.equal(isDownSign(list(18768)), true)
  assert.equal(isDownSign(list(837728)), false)
  assert.equal(isDownSign('#EXTM3U\n#EXTINF:10,\na.ts'), false)
  const reply = async (u) => {
    if (u.endsWith('error')) throw new TypeError('network')
    return new Response(list(u.endsWith('sign') ? 18768 : 1003168))
  }
  const cams = [cam('sign', 0.1), cam('real', 0.2), cam('error', 0.3), ...Array.from({ length: 6 }, (_, i) => cam(`r${i}`, 1))]
  const r = await withFetch(reply, () => findLiveCameras(cams, signal))
  assert.deepEqual(r.map((c) => c.name), ['real', 'error', 'r0', 'r1', 'r2'])
  // 가까운 12개가 모두 점검 중이면 그다음으로 가까운 진짜 영상까지 찾아간다
  const signs = Array.from({ length: 12 }, (_, i) => cam(`${i}sign`, 1 + i / 10))
  const next = await withFetch(reply, () => findLiveCameras([...signs, cam('a', 8), cam('b', 9)], signal))
  assert.deepEqual(next.map((c) => c.name), ['a', 'b'])
  assert.deepEqual(await withFetch(reply, () => findLiveCameras(signs, signal)), [])
})

test('2km 안에 있으면 그것만 5개까지, 없으면 가장 가까운 3개', () => {
  const at = (...kms) => kms.map((k) => cam(`k${k}`, k))
  assert.deepEqual(chooseCameras(at(0.5, 1.9, 2.1, 8)).map((c) => c.km), [0.5, 1.9])
  assert.equal(chooseCameras(at(0.1, 0.2, 0.3, 0.4, 0.5, 0.6)).length, 5)
  assert.deepEqual(chooseCameras(at(3.5, 4, 9, 12)).map((c) => c.km), [3.5, 4, 9])
})

test('서울 응봉동은 바로 옆 응봉고개부터, 서버를 기다리지 않고 보여준다', async () => {
  const near = await cityNear(37.5535, 127.0335)
  assert.equal(near[0].name, '응봉고개')
  assert.ok(near[0].km <= 0.3 && /^https:\/\/topiscctv1\.eseoul\.go\.kr\/\w+\/ch\d+\.stream\/playlist\.m3u8$/.test(near[0].url))
  assert.deepEqual(await cityNear(35.1796, 129.0756), [])
  const urls = []
  const live = async (u) => (urls.push(String(u)), new Response('#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=1016195\na.m3u8'))
  const r = await withFetch(live, () => loadCameras(37.5535, 127.0335, signal))
  assert.deepEqual([r.failed, r.cameras.length, r.cameras[0].name], [false, 5, '응봉고개'])
  assert.ok(!urls.some((u) => u.includes('road-cctv')))
})

test('서울 카메라가 모두 안 나오면 서버 목록에서 찾는다', async () => {
  const reply = async (u) =>
    String(u).includes('road-cctv')
      ? new Response(JSON.stringify({ cameras: [cam('[경부선] 서초', 7.9)] }))
      : new Response(`#EXTM3U\n#EXT-X-STREAM-INF:BANDWIDTH=${/eseoul|paju/.test(u) ? 18768 : 1016195}\na.m3u8`)
  const r = await withFetch(reply, () => loadCameras(37.5535, 127.0335, signal))
  assert.deepEqual(r.cameras.map((c) => c.name), ['경부선 서초'])
})

test('시내 카메라가 있는 도시는 2km 안에서 그 도시 주소로 나온다', async () => {
  const cities = [
    ['인천 구월동', 37.4497, 126.7016, /^https:\/\/cctv\.fitic\.go\.kr\/cctv\/\w+\.stream\/playlist\.m3u8$/],
    ['대구 동성로', 35.8693, 128.5943, /^https:\/\/carcctv\.daegu\.go\.kr\/live\d\/_definst_\/ch\d+\.stream\/playlist\.m3u8$/],
    ['광주 상무지구', 35.1526, 126.8514, /^https:\/\/gjtic\.go\.kr\/cctv\d+\/livehttp\/\w+\/chunklist\.m3u8$/],
    ['천안 두정동', 36.8335, 127.1365, /^https:\/\/wowza\.cheonan\.go\.kr\/live\/\w+\.stream\/playlist\.m3u8$/],
    ['안산 고잔동', 37.3219, 126.8309, /^https:\/\/its\.ansan\.go\.kr:\d+\/live\/\w+\.stream\/playlist\.m3u8$/],
    ['아산 온천동', 36.7898, 127.0018, /^https:\/\/strm\dits\.asan\.go\.kr\/live\/\w+\.stream\/playlist\.m3u8$/],
    ['당진 읍내동', 36.8937, 126.6283, /^https:\/\/its\.dangjin\.go\.kr:4443\/live\/\w+\.stream\/playlist\.m3u8$/],
    ['충주 연수동', 36.991, 127.926, /^https:\/\/its\.chungju\.go\.kr:4443\/live\/\w+\.stream\/playlist\.m3u8$/],
    ['제천 명동', 37.1363, 128.2097, /^https:\/\/its\.jecheon\.go\.kr:8080\/live\/\w+\.stream\/playlist\.m3u8$/],
    ['구미 송정동', 36.1195, 128.3446, /^https:\/\/its\.gumi\.go\.kr:9443\/live\/\w+\.stream\/playlist\.m3u8$/],
    ['포항 대잠동', 36.019, 129.3435, /^https:\/\/wowza2?\.pohang\.go\.kr\/live\/\w+\.stream\/playlist\.m3u8$/],
    ['경주 성동동', 35.8437, 129.2166, /^https:\/\/streamits\.gyeongju\.go\.kr:1935\/live\/\w+\.stream\/playlist\.m3u8$/],
    ['여수 학동', 34.7604, 127.6622, /^https:\/\/its(?:stream)?\.yeosu\.go\.kr\/(?:live|stream)\/\w+\.stream\/playlist\.m3u8$/],
    ['광양 중동', 34.9405, 127.6959, /^https:\/\/its\.gwangyang\.go\.kr\/gy_wowza\/\w+\.stream\/playlist\.m3u8$/],
  ]
  for (const [place, lat, lon, shape] of cities) {
    const [first] = await cityNear(lat, lon)
    assert.ok(first && first.km <= 2, `${place}: ${first?.name} ${first?.km}`)
    assert.match(first.url, shape, place)
  }
})

test('영상 주소가 없어진 카메라(404)는 건너뛰고, 확인만 못 한 카메라(503)는 남긴다', async () => {
  const reply = async (u) => new Response('', { status: String(u).endsWith('gone') ? 404 : 503 })
  const r = await withFetch(reply, () => findLiveCameras([cam('gone', 0.3), cam('busy', 0.6)], signal))
  assert.deepEqual(r.map((c) => c.name), ['busy'])
})
