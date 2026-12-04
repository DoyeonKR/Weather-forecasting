// 안드로이드 뒤로가기 → 맨 위 창부터 닫기 (lib/backStack). 예전에는 창이 열려 있어도 앱이 꺼졌다
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const esbuild = require(path.join(here, '..', 'node_modules', 'esbuild'))
const built = esbuild.buildSync({ entryPoints: [path.join(here, '..', 'src', 'lib', 'backStack.ts')], bundle: true, format: 'cjs', platform: 'node', write: false })
const mod = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
const { pushBack, handleBack, backDepth, installBackBridge } = mod.exports

test('열린 창이 없으면 false — 앱이 원래대로 닫힌다', () => {
  assert.equal(backDepth(), 0)
  assert.equal(handleBack(), false)
})

test('나중에 연 창부터 닫는다 (설정 위에 공유 시트)', () => {
  const closed = []
  const offSettings = pushBack(() => closed.push('settings'))
  const offShare = pushBack(() => {
    closed.push('share')
    offShare() // 실제 창은 닫히면서 등록을 푼다
  })
  assert.equal(handleBack(), true)
  assert.deepEqual(closed, ['share'])
  assert.equal(handleBack(), true)
  assert.deepEqual(closed, ['share', 'settings'])
  offSettings()
  assert.equal(handleBack(), false)
})

test('닫기가 막혀 있어도(저장 중) 뒤로가기는 소비한다 — 앱이 꺼지지 않게', () => {
  let tries = 0
  const off = pushBack(() => tries++)
  assert.equal(handleBack(), true)
  assert.equal(handleBack(), true)
  assert.equal(tries, 2)
  off()
  assert.equal(backDepth(), 0)
})

test('등록 해제는 순서와 상관없이 자기 것만 뺀다', () => {
  const closed = []
  const a = pushBack(() => closed.push('a'))
  const b = pushBack(() => closed.push('b'))
  a()
  assert.equal(backDepth(), 1)
  handleBack()
  assert.deepEqual(closed, ['b'])
  b()
  b() // 두 번 풀어도 다른 창을 건드리지 않는다
  assert.equal(backDepth(), 0)
})

test('앱이 부를 전역 함수를 건다', () => {
  globalThis.window = {}
  installBackBridge()
  assert.equal(typeof window.eojebodaBack, 'function')
  assert.equal(window.eojebodaBack(), false)
  delete globalThis.window
})
