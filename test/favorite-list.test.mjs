// 즐겨찾기 목록 바꾸기 (lib/favoriteList) — App 에서 떼어 낸 순수 함수
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const esbuild = require(path.join(here, '..', 'node_modules', 'esbuild'))
const built = esbuild.buildSync({ entryPoints: [path.join(here, '..', 'src', 'lib', 'favoriteList.ts')], bundle: true, format: 'cjs', platform: 'node', write: false })
const mod = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
const { addPlace, movePlace, reorderPlaces } = mod.exports

const P = (id) => ({ id, name: id, lat: 0, lon: 0 })
const ids = (l) => l.map((p) => p.id)

test('더하기: 끝에, 이미 있으면 같은 목록 그대로(저장 안 함)', () => {
  const l = [P('a')]
  assert.deepEqual(ids(addPlace(l, P('b'))), ['a', 'b'])
  assert.equal(addPlace(l, P('a')), l)
})

test('한 칸 옮기기: 끝을 넘으면 같은 목록 그대로', () => {
  const l = [P('a'), P('b'), P('c')]
  assert.deepEqual(ids(movePlace(l, 'b', -1)), ['b', 'a', 'c'])
  assert.deepEqual(ids(movePlace(l, 'b', 1)), ['a', 'c', 'b'])
  assert.equal(movePlace(l, 'a', -1), l)
  assert.equal(movePlace(l, 'c', 1), l)
  assert.equal(movePlace(l, 'x', 1), l)
  assert.deepEqual(ids(l), ['a', 'b', 'c']) // 원래 목록은 안 건드린다
})

test('끌어서 바꾼 순서: 없는 id 는 버린다', () => {
  const l = [P('a'), P('b'), P('c')]
  assert.deepEqual(ids(reorderPlaces(l, ['c', 'a', 'zz', 'b'])), ['c', 'a', 'b'])
})
