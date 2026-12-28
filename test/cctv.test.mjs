// 동네 CCTV 고르기 — 다른 동네 영상이 "우리 동네"로 나오지 않는지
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
const { pajuNear, mergeCameras, cleanCameraName, loadCameras, fetchDong } = mod.exports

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

test('파주 금촌동은 가까운 시내 카메라, 서울 상암동은 없음', () => {
  const near = pajuNear(37.76, 126.775)
  assert.ok(near.some((c) => c.name === '금촌로타리' && c.km <= 0.5))
  assert.ok(near.every((c) => c.km <= 2 && c.url.startsWith('https://')))
  assert.deepEqual(pajuNear(37.578, 126.892), [])
})

test('가까운 순으로 합치고 5개까지, 2km 밖·http·깨진 값은 뺀다', () => {
  const its = { cameras: [cam('[경부선] 서초', 1.9), cam('far', 2.4), cam('plain', 0.1, 'http://v/x'), { name: 'broken' }, null] }
  const r = mergeCameras(its, [{ ...cam('금촌로타리', 0.3), source: '파주시' }])
  assert.deepEqual(r.map((c) => [c.name, c.source]), [['금촌로타리', '파주시'], ['경부선 서초', '국가교통정보센터']])
  assert.equal(mergeCameras({ cameras: Array.from({ length: 9 }, (_, i) => cam(`c${i}`, 1)) }, []).length, 5)
  for (const bad of [null, {}, { cameras: 'x' }, { error: 'upstream' }]) assert.deepEqual(mergeCameras(bad, []), [])
})

test('카메라 이름의 대괄호를 푼다', () => {
  assert.equal(cleanCameraName('[경부선] 양재'), '경부선 양재')
  assert.equal(cleanCameraName('[서울문산선]금촌IC'), '서울문산선 금촌IC')
})

test('목록 받기 실패(failed)와 카메라 없는 동네를 구분하고, 실패해도 파주 카메라는 남는다', async () => {
  const down = async () => new Response('{"error":"upstream"}', { status: 502 })
  assert.deepEqual(await withFetch(down, () => loadCameras(37.47, 127.039, signal)), { cameras: [], failed: true })
  assert.ok((await withFetch(down, () => loadCameras(37.76, 126.775, signal))).cameras.length > 0)
  const none = async () => new Response('{"cameras":[]}')
  assert.deepEqual(await withFetch(none, () => loadCameras(37.578, 126.892, signal)), { cameras: [], failed: false })
})

test('해외는 부르지 않고, 좌표는 100m 정밀도로 줄여 보낸다', async () => {
  const urls = []
  const spy = async (u) => (urls.push(String(u)), new Response('{"cameras":[]}'))
  await withFetch(spy, () => loadCameras(35.68, 139.76, signal))
  assert.equal(urls.length, 0)
  await withFetch(spy, () => loadCameras(37.4701234, 127.0391234, signal))
  assert.match(urls[0], /lat=37\.470&lon=127\.039$/)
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
    const ok = async (u) => (urls.push(String(u)), new Response(JSON.stringify({ cameras: [cam('[경부선] 양재', 1)] })))
    const down = async (u) => (urls.push(String(u)), new Response('{}', { status: 502 }))
    await withFetch(ok, () => loadCameras(37.47, 127.039, signal))
    const again = await withFetch(down, () => loadCameras(37.47, 127.039, signal, 1))
    assert.deepEqual([again.failed, again.cameras.map((c) => c.name)], [true, ['경부선 양재']])
    assert.ok(!urls[0].includes('Region') && urls[1].includes('forceFunctionRegion=ap-northeast-2'))
    // 다른 동네에는 쓰지 않는다
    assert.deepEqual((await withFetch(down, () => loadCameras(37.578, 126.892, signal))).cameras, [])
    Date.now = () => realNow() + 61 * 60_000
    assert.deepEqual((await withFetch(down, () => loadCameras(37.47, 127.039, signal))).cameras, [])
  } finally {
    Date.now = realNow
    delete globalThis.localStorage
  }
})
