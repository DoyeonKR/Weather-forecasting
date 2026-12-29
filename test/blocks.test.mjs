// 메인 화면 블록 순서 — 저장된 값이 낡거나 망가져도 모든 블록이 한 번씩 나와야 한다
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const built = require('esbuild').buildSync({
  entryPoints: [fileURLToPath(new URL('../src/lib/blocks.ts', import.meta.url))],
  bundle: true, format: 'cjs', platform: 'node', write: false,
})
const mod = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
const { DEFAULT_BLOCKS, BLOCK_LABEL, normalizeBlocks, loadBlocks, saveBlocks, dropIndex } = mod.exports

test('바꾼 순서를 그대로 지키고, 저장값이 없거나 망가졌으면 기본 순서', () => {
  const mine = ['radar', 'details', 'outlook', 'flow', 'hero', 'cctv']
  assert.deepEqual(normalizeBlocks(mine), mine)
  for (const bad of [null, undefined, 'radar', {}, 3, []]) assert.deepEqual(normalizeBlocks(bad), DEFAULT_BLOCKS)
  assert.deepEqual(Object.keys(BLOCK_LABEL).sort(), [...DEFAULT_BLOCKS].sort())
})

test('모르는 키·중복은 빼고, 빠진 블록은 채워서 모두 한 번씩 나온다', () => {
  const r = normalizeBlocks(['radar', 'radar', 'ghost', 7, 'hero'])
  assert.deepEqual([...r].sort(), [...DEFAULT_BLOCKS].sort())
  assert.ok(r.indexOf('radar') < r.indexOf('hero'))
})

test('저장하고 다시 읽는다. 옛 화면 순서(eojeboda:sections)는 읽지 않는다', () => {
  const store = new Map([['eojeboda:sections', JSON.stringify(['radar', 'hero'])]])
  globalThis.localStorage = { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  try {
    assert.deepEqual(loadBlocks(), DEFAULT_BLOCKS)
    const mine = ['hero', 'cctv', 'flow', 'outlook', 'details', 'radar']
    saveBlocks(mine)
    assert.deepEqual(loadBlocks(), mine)
    store.set('eojeboda:blocks', '{깨짐')
    assert.deepEqual(loadBlocks(), DEFAULT_BLOCKS)
  } finally {
    delete globalThis.localStorage
  }
})

test('끌기: 손가락이 다른 줄의 가운데를 넘어야 자리가 바뀐다', () => {
  const others = [20, 70, 120]
  assert.equal(dropIndex(others, 0), 0)
  assert.equal(dropIndex(others, 21), 1)
  assert.equal(dropIndex(others, 69), 1)
  assert.equal(dropIndex(others, 500), 3)
})
