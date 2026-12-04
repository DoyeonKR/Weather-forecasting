// 바람 단위 표시 (lib/units) — 판단은 km/h, 보이는 건 m/s
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const esbuild = require(path.join(here, '..', 'node_modules', 'esbuild'))
const built = esbuild.buildSync({ entryPoints: [path.join(here, '..', 'src', 'lib', 'units.ts')], bundle: true, format: 'cjs', platform: 'node', write: false })
const mod = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
const { fmtWind } = mod.exports

test('km/h 를 m/s 로: 10 아래는 소수 한 자리, 10 이상은 정수', () => {
  assert.equal(fmtWind(8), '2.2m/s')
  assert.equal(fmtWind(0), '0m/s')
  assert.equal(fmtWind(36), '10m/s')
  assert.equal(fmtWind(50), '14m/s')
  assert.equal(fmtWind(-3), '0m/s')
})

test('받은 시각은 24시간 두 자리로', () => {
  const { fmtClock } = mod.exports
  const at = (s) => Date.parse(s)
  // 기기 시간대를 따른다 — 테스트는 시간대와 상관없이 형식만 본다
  assert.match(fmtClock(at('2026-12-04T09:05:00Z')), /^\d{2}:\d{2}$/)
  assert.equal(fmtClock(new Date(2026, 11, 4, 9, 5).getTime()), '09:05')
  assert.equal(fmtClock(new Date(2026, 11, 4, 21, 40).getTime()), '21:40')
})

test('날씨 카드 날짜는 고른 지역의 현지 날짜 — 한국 오전 11시에 뉴욕을 보면 전날', () => {
  const { fmtPlaceDate } = mod.exports
  const kst11 = Date.parse('2026-12-04T02:00:00Z') // 한국 12월 4일 오전 11시
  assert.equal(fmtPlaceDate(kst11, 9 * 3600, 9 * 3600), '12. 04. 금요일')
  // 뉴욕(UTC-5)은 12월 3일 밤 9시
  assert.equal(fmtPlaceDate(kst11, -5 * 3600, 9 * 3600), '12. 03. 목요일 · 현지 21:00')
  // 옛 캐시(오프셋 없음)는 기기 날짜 — 형식만 본다
  assert.match(fmtPlaceDate(kst11, undefined, 9 * 3600), /^\d{2}\. \d{2}\. .요일$/)
})
