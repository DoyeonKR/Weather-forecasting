// 메인 화면 값 계산 (lib/appView) — 예전에 App.tsx 렌더 안에 있던 규칙들
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const esbuild = require(path.join(here, '..', 'node_modules', 'esbuild'))
const built = esbuild.buildSync({ entryPoints: [path.join(here, '..', 'src', 'lib', 'appView.ts')], bundle: true, format: 'cjs', platform: 'node', write: false })
const mod = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
const { buildAppView } = mod.exports

const day = (o = {}) => ({ tmax: 14, tmin: 6, precipSum: 0, precipProbMax: 10, code: 1, windMax: 10, ...o })
const wx = (o = {}) => ({
  nowTemp: 9.1,
  nowApparent: 7.4,
  nowHumidity: 55,
  nowWind: 7,
  nowGust: 15,
  nowHourLocal: 12,
  nowCode: 1,
  nowIsDay: true,
  yesterdaySameHour: 11.4,
  uvMaxToday: 3,
  uvMaxTomorrow: 2,
  yesterday: day({ tmax: 16 }),
  today: day(),
  tomorrow: day({ tmax: 11, code: 61, precipSum: 6, precipProbMax: 80 }),
  week: ['2026-12-04', '2026-12-05', '2026-12-06'].map((date) => ({ date, stats: day() })),
  hourly: { time: [], temp: [], precip: [], code: [] },
  sun: { rise: '2026-12-04T07:30', set: '2026-12-04T17:14', riseTomorrow: '2026-12-05T07:31' },
  utcOffsetSec: 9 * 3600,
  fetchedAt: 0,
  ...o,
})
const view = (o = {}) =>
  buildAppView({
    wx: wx(),
    kmaNow: null,
    air: null,
    warnItems: null,
    placeLabel: '서울 종로구',
    feelOffset: 0,
    persona: 'default',
    nowMs: Date.parse('2026-12-04T12:00:00+09:00'),
    deviceOffsetSec: 9 * 3600,
    ...o,
  })

test('낮에는 오늘 기준, 저녁 8시부터는 내일의 준비', () => {
  const noon = view()
  assert.equal(noon.prepTomorrow, false)
  assert.equal(noon.details.prep?.label ?? '오늘의 준비', '오늘의 준비')
  const night = view({ wx: wx({ nowHourLocal: 20 }) })
  assert.equal(night.prepTomorrow, true)
  assert.equal(night.glanceArgs.forTomorrow, true)
  assert.deepEqual(night.glanceArgs.day, wx().tomorrow)
  // 내일 비 예보 → 밤에는 우산을 챙기라고 한다
  assert.ok(night.prepTips.some((t) => t.emoji.includes('☂') || t.emoji.includes('☔') || t.emoji.includes('🌂')), JSON.stringify(night.prepTips.map((t) => t.emoji)))
})

test('기상청 관측이 비를 잡으면 모델 예보보다 관측을 따른다', () => {
  const v = view({ kmaNow: { pty: 1, rn1: 0.5, reh: 90, wsd: 3 } })
  assert.equal(v.raining, true)
  assert.equal(v.now.label, '비')
  assert.equal(v.sceneCode, 61)
  assert.deepEqual(v.observedRain, { raining: true, rn1: 0.5, snow: false })
  // 바람은 관측 m/s → km/h
  assert.ok(Math.abs(v.windNow - 10.8) < 1e-9)
  assert.equal(view().raining, null)
  assert.equal(view({ kmaNow: { pty: 3, rn1: 0 } }).observedRain.snow, true)
})

test('눈 온 날 영하로 내려가면 빙판 판단은 하루 전체 날씨로', () => {
  // 아침에 눈이 그치고 남은 시간은 맑음(코드 1)
  const hourly = { time: [], temp: [], precip: Array(72).fill(0), code: Array(72).fill(1), prob: Array(72).fill(0) }
  const snowDay = (tmin) => view({ wx: wx({ hourly, today: day({ code: 71, tmin }) }) })
  assert.equal(snowDay(-3).glanceArgs.day.code, 71)
  assert.equal(snowDay(-3).ahead.code, 1) // 강수·추천은 그대로 남은 시간 기준
  assert.equal(snowDay(2).glanceArgs.day.code, 1) // 영상이면 얼 걱정 없음
})

test('어제와 비교 줄과 data-trend 는 같은 차이로', () => {
  const colder = view()
  assert.equal(colder.trend, 'cooler')
  assert.equal(colder.details.compare.impact.value, '2.3° 추워요')
  assert.equal(view({ wx: wx({ nowTemp: 11.2 }) }).trend, 'same')
  assert.equal(view({ wx: wx({ nowTemp: 12 }) }).trend, 'warmer')
})

test('미세먼지 줄은 값을 받았을 때만, 등급에 맞는 색', () => {
  assert.equal(view().details.air, undefined)
  const bad = view({ air: { grade: 2, pm25: 40.4, pm10: 80.6 } })
  assert.deepEqual(bad.details.air.impact, { value: '나쁨', sub: '초미세 40 · 미세 81㎍', tone: 'warn' })
  assert.equal(view({ air: { grade: 3, pm25: 90, pm10: 160 } }).details.air.impact.tone, 'alert')
})

test('지역 비교 줄은 "(기본 위치)" 꼬리를 떼고 보여준다', () => {
  assert.equal(view({ placeLabel: '서울 (기본 위치)' }).details.places.impact.sub, '서울 기준')
})

test('특보가 없거나 못 받았으면 빈 목록', () => {
  assert.deepEqual(view().warnHits, [])
  assert.deepEqual(view({ warnItems: [] }).warnHits, [])
})
