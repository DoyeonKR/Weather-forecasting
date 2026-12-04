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
