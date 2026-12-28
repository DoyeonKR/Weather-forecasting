// 앱이 보내는 이벤트 이름과 Supabase CHECK 목록(마지막 정의)이 같아야 한다.
// 하나라도 빠지면 그 이벤트는 서버가 조용히 거절해서 통계에 0으로 보인다.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const ts = fs.readFileSync(path.join(root, 'src/lib/track.ts'), 'utf8')
const sql = fs.readFileSync(path.join(root, 'supabase/sql/weather_events.sql'), 'utf8')

test('track.ts 의 EventName 과 SQL 의 마지막 CHECK 목록이 같다', () => {
  const block = ts.match(/export type EventName =([\s\S]*?)\n\n/)[1]
  const app = [...block.matchAll(/\|\s*'([a-z_]+)'/g)].map((m) => m[1]).sort()
  const checks = [...sql.matchAll(/weather_events_name_check check \(name in \(([\s\S]*?)\)\);/g)]
  const last = checks.at(-1)[1]
  const server = [...last.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]).sort()
  assert.deepEqual(app, server)
})

test('자동화 브라우저(webdriver·HeadlessChrome)·검색 봇은 방문 집계에서 제외한다', () => {
  const built = require('esbuild').buildSync({
    entryPoints: [path.join(root, 'src/lib/track.ts')],
    bundle: true, format: 'cjs', platform: 'node', write: false,
    define: { 'import.meta.env.PROD': 'true' },
  })
  const mod = { exports: {} }
  new Function('module', 'exports', 'require', built.outputFiles[0].text)(mod, mod.exports, require)
  const { isAutomatedBrowser } = mod.exports
  assert.equal(isAutomatedBrowser('Mozilla/5.0 HeadlessChrome/120.0', false), true)
  assert.equal(isAutomatedBrowser('Mozilla/5.0 (compatible; Yeti/1.1; +http://naver.me/spd)', false), true)
  assert.equal(isAutomatedBrowser('Mozilla/5.0 (Linux; Android 14)', true), true)
  assert.equal(isAutomatedBrowser('Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 EojebodaApp', false), false)
  assert.equal(isAutomatedBrowser('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', false), false)
})

test('방문자 수는 오늘·누적 둘 다 숫자일 때만 쓰고, 아니면 null 이라 화면에서 숨는다', async () => {
  const built = require('esbuild').buildSync({
    entryPoints: [path.join(root, 'src/lib/track.ts')],
    bundle: true, format: 'cjs', platform: 'node', write: false,
    define: { 'import.meta.env.PROD': 'true' },
  })
  const mod = { exports: {} }
  let reply
  const fakeFetch = async (url) => {
    assert.match(url, /\/rpc\/weather_visitor_counts$/)
    return reply
  }
  new Function('module', 'exports', 'require', 'fetch', built.outputFiles[0].text)(mod, mod.exports, require, fakeFetch)
  const ok = (body) => ({ ok: true, json: async () => body })
  reply = ok({ today: 3, total: 1200 })
  assert.deepEqual(await mod.exports.fetchVisitorCounts(), { today: 3, total: 1200 })
  for (const bad of [ok({ today: 3 }), ok(null), ok(7), { ok: false, json: async () => ({}) }]) {
    reply = bad
    assert.equal(await mod.exports.fetchVisitorCounts(), null)
  }
})
