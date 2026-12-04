// 어제와 비교 카드 맨 위 문장 — 요약 칸(지금 기준)과 하루 비교가 서로 다른 말을 하지 않게
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const esbuild = require(path.join(here, '..', 'node_modules', 'esbuild'))
const built = esbuild.buildSync({ entryPoints: [path.join(here, '..', 'src', 'lib', 'compare.ts')], bundle: true, format: 'cjs', platform: 'node', write: false })
const mod = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
const { compareSummary } = mod.exports

const day = (o = {}) => ({ tmax: 10, tmin: 2, precipSum: 0, precipProbMax: 10, windMax: 10, code: 1, ...o })

test('아침만 3° 추우면 "기온은 비슷하고"가 아니라 아침이 춥다고 말한다 (2026-12-04 화면)', () => {
  const s = compareSummary(day({ tmin: -1, tmax: 9 }), day({ tmin: 2, tmax: 10 }), -1.6)
  assert.equal(s, '지금은 어제 이맘때보다 1.6° 추워요. 하루로 보면 어제보다 아침은 더 춥고, 비 소식은 없고, 바람은 비슷해요.')
})

test('아침·낮 둘 다 비슷할 때만 "기온은 비슷하고"', () => {
  assert.match(compareSummary(day(), day({ tmin: 3, tmax: 11 })), /^오늘은 어제보다 기온은 비슷하고,/)
})

test('아침·낮이 같은 쪽으로 바뀌면 한 번에, 반대면 나눠서', () => {
  assert.match(compareSummary(day({ tmin: 5, tmax: 14 }), day()), /아침·낮 모두 더 따뜻하고/)
  assert.match(compareSummary(day({ tmin: -2, tmax: 14 }), day()), /아침은 더 춥지만 낮은 더 따뜻하고/)
  assert.match(compareSummary(day({ tmax: 13 }), day()), /어제보다 낮은 더 따뜻하고/)
})

test('여름에는 덥다·선선하다로 말한다', () => {
  assert.match(compareSummary(day({ tmin: 20, tmax: 31 }), day({ tmin: 20, tmax: 28 })), /낮은 더 덥고/)
  assert.match(compareSummary(day({ tmin: 22, tmax: 26 }), day({ tmin: 22, tmax: 30 })), /낮은 더 선선하고/)
})

test('지금 차이가 0.5° 미만이면 "비슷해요"', () => {
  assert.match(compareSummary(day(), day(), 0.3), /^지금은 어제 이맘때와 비슷해요\. 하루로 보면/)
})
