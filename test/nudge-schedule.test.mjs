// 설정 안내 팝업 빈도 (lib/nudgeSchedule) — 예전엔 두 번째 방문부터 매번 떴다
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const esbuild = require(path.join(here, '..', 'node_modules', 'esbuild'))
const built = esbuild.buildSync({ entryPoints: [path.join(here, '..', 'src', 'lib', 'nudgeSchedule.ts')], bundle: true, format: 'cjs', platform: 'node', write: false })
const mod = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
const { decideNudge, parseLog, EMPTY_LOG } = mod.exports

const DAY = 24 * 3600_000
const T0 = Date.UTC(2026, 11, 4, 0, 0)

/** 방문을 차례로 돌려 띄운 날만 모은다 */
function run(times, start = EMPTY_LOG) {
  let log = start
  const shown = []
  for (const t of times) {
    const r = decideNudge(log, t)
    if (r.show) shown.push(t)
    log = r.next
  }
  return { shown, log }
}

test('첫 방문에는 안 띄우고 두 번째 방문에 띄운다', () => {
  const { shown } = run([T0, T0 + 3600_000])
  assert.deepEqual(shown, [T0 + 3600_000])
})

test('같은 주에 여러 번 와도 한 번만', () => {
  const visits = Array.from({ length: 10 }, (_, i) => T0 + i * 12 * 3600_000)
  assert.equal(run(visits).shown.length, 1)
})

test('일주일 간격으로 최대 세 번까지', () => {
  const visits = Array.from({ length: 60 }, (_, i) => T0 + i * DAY)
  const { shown } = run(visits)
  assert.equal(shown.length, 3)
  assert.ok(shown[1] - shown[0] >= 7 * DAY)
  assert.ok(shown[2] - shown[1] >= 7 * DAY)
})

test('팝업에서 설정으로 갔거나 알림을 켰으면 다시 안 띄운다', () => {
  const r = decideNudge({ visits: 5, shows: 1, lastShown: T0 - 30 * DAY, acted: true }, T0)
  assert.equal(r.show, false)
  assert.equal(r.next.visits, 6)
})

test('기기 시계가 뒤로 갔으면(마지막보다 이전) 막지 않는다', () => {
  assert.equal(decideNudge({ visits: 3, shows: 1, lastShown: T0 + 5 * DAY, acted: false }, T0).show, true)
})

test('저장 기록 읽기: 깨진 값은 처음부터, 예전 방문 수는 이어받는다', () => {
  assert.deepEqual(parseLog(null, '4'), { visits: 4, shows: 0, lastShown: null, acted: false })
  assert.deepEqual(parseLog('{깨짐', null), EMPTY_LOG)
  assert.deepEqual(parseLog(JSON.stringify({ visits: 9, shows: 2, lastShown: T0, acted: true }), '1'), { visits: 9, shows: 2, lastShown: T0, acted: true })
  // 예전에 매번 보던 사람도 이번 버전부터는 일주일에 한 번
  const first = decideNudge(parseLog(null, '12'), T0)
  assert.equal(first.show, true)
  assert.equal(decideNudge(first.next, T0 + DAY).show, false)
})
