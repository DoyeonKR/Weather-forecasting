// 앱이 보내는 이벤트 이름과 Supabase CHECK 목록(마지막 정의)이 같아야 한다.
// 하나라도 빠지면 그 이벤트는 서버가 조용히 거절해서 통계에 0으로 보인다.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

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
