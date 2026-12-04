// 앱 아이콘 (src/icons.ts, scripts/build-icons.mjs) — 쓰는 아이콘·굵기만 담은 파일이 최신인지, 제대로 그려지는지
import test from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(here, '..')

test('src/icons.ts 가 코드가 쓰는 아이콘·굵기와 맞는다 (새 아이콘을 쓰면 node scripts/build-icons.mjs)', () => {
  execFileSync(process.execPath, [path.join(root, 'scripts', 'build-icons.mjs'), '--check'], { stdio: 'pipe' })
})

const esbuild = require(path.join(root, 'node_modules', 'esbuild'))
const built = esbuild.buildSync({ entryPoints: [path.join(root, 'src', 'icons.ts')], bundle: true, format: 'cjs', platform: 'node', write: false, external: ['react'] })
const mod = { exports: {} }
new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
const { createElement } = require('react')
const { renderToStaticMarkup } = require('react-dom/server')

test('Phosphor 와 같은 모양으로 그린다 (크기·색·viewBox·aria)', () => {
  const html = renderToStaticMarkup(createElement(mod.exports.Bell, { size: 18, weight: 'duotone', 'aria-hidden': true, className: 'x' }))
  assert.match(html, /^<svg /)
  assert.match(html, /width="18" height="18"/)
  assert.match(html, /fill="currentColor"/)
  assert.match(html, /viewBox="0 0 256 256"/)
  assert.match(html, /aria-hidden="true"/)
  assert.match(html, /class="x"/)
  assert.match(html, /opacity="0.2"/) // duotone 은 옅은 바탕 면이 있다
})

test('담지 않은 굵기를 달라고 해도 빈칸이 아니라 다른 굵기로 그린다', () => {
  const html = renderToStaticMarkup(createElement(mod.exports.Clock, { weight: 'bold' }))
  assert.match(html, /<path /)
})
