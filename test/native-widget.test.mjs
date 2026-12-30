// 앱 다운로드 링크를 어디서 보여줄지 테스트
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const require = createRequire(import.meta.url)
const here = path.dirname(fileURLToPath(import.meta.url))
const esbuild = require(path.join(here, '..', 'node_modules', 'esbuild'))
const built = esbuild.buildSync({
  entryPoints: [path.join(here, '..', 'src', 'lib', 'nativeWidget.ts')],
  bundle: true,
  format: 'esm',
  platform: 'node',
  external: ['@capacitor/core'],
  write: false,
})
const { showApkLink, showApkDownload } = await import(
  'data:text/javascript;base64,' + Buffer.from(built.outputFiles[0].text).toString('base64')
)

const ANDROID = 'Mozilla/5.0 (Linux; Android 15; SM-S931N) AppleWebKit/537.36 Chrome/140.0 Mobile Safari/537.36'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'
const PC = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36'
const APP = `${ANDROID} EojebodaApp`

test('바닥글 링크: 웹이면 어디서나, 앱 안에서는 숨김', () => {
  for (const ua of [ANDROID, IPHONE, PC]) assert.equal(showApkLink(ua), true)
  assert.equal(showApkLink(APP), false)
})

test('설정의 앱 받기: 안드로이드 폰의 웹에서만', () => {
  assert.equal(showApkDownload(ANDROID), true)
  for (const ua of [IPHONE, PC, APP]) assert.equal(showApkDownload(ua), false)
})
