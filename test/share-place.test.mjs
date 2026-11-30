// 공유 링크 지역 인코딩·파싱 (sharePlace) + 상태바 색 매핑 (themeColor)
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const esbuild = require(path.join(here, '..', 'node_modules', 'esbuild'))

function loadTs(rel) {
  const built = esbuild.buildSync({
    entryPoints: [path.join(here, '..', rel)],
    bundle: true,
    format: 'cjs',
    platform: 'node',
    write: false,
  })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
  return mod.exports
}

const { buildShareUrl, parseSharedPlace } = loadTs('src/lib/sharePlace.ts')
const { themeMetaColor } = loadTs('src/lib/themeColor.ts')

test('공유 링크에 지역 좌표와 이름이 담기고, 다시 읽을 수 있다', () => {
  const url = buildShareUrl({ lat: 35.179554, lon: 129.075641, name: '부산광역시' })
  const parsed = parseSharedPlace(new URL(url).search)
  assert.ok(parsed)
  assert.equal(parsed.name, '부산광역시')
  assert.equal(parsed.lat, 35.1796)
  assert.equal(parsed.lon, 129.0756)
  assert.equal(new URL(url).searchParams.get('ref'), 'share')
})

test('기본 위치 꼬리표는 공유 링크에서 떼어낸다', () => {
  const url = buildShareUrl({ lat: 37.5665, lon: 126.978, name: '서울 (기본 위치)' })
  const parsed = parseSharedPlace(new URL(url).search)
  assert.equal(parsed?.name, '서울')
})

test('좌표가 없거나 범위를 벗어나면 null 을 돌려준다', () => {
  assert.equal(parseSharedPlace('?ref=share'), null)
  assert.equal(parseSharedPlace('?lat=999&lon=127&place=서울'), null)
  assert.equal(parseSharedPlace('?lat=37.5&lon=127&place='), null)
  assert.equal(parseSharedPlace('?lat=abc&lon=127&place=서울'), null)
})

test('테마 클래스마다 상태바 색을 돌려주고, 모르는 테마는 기본색을 쓴다', () => {
  assert.equal(themeMetaColor('bg-clear-night'), '#13233f')
  assert.equal(themeMetaColor('bg-clear-day'), '#92bddd')
  assert.equal(themeMetaColor('bg-rain'), '#56718b')
  assert.equal(themeMetaColor('bg-unknown'), '#f4f4f2')
})
