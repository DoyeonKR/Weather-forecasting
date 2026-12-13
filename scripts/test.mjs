// npm test — test/*.test.mjs 를 모두 돌린다.
// "node --test test/*.mjs" 는 Windows 에서 셸이 * 를 풀지 않아 파일을 못 찾았고,
// 따옴표로 넘기면 Node 20 은 * 를 풀지 못한다. 그래서 목록을 직접 만들어 넘긴다.
import { readdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { join } from 'node:path'

const files = readdirSync('test').filter((f) => f.endsWith('.test.mjs')).sort().map((f) => join('test', f))
const r = spawnSync(process.execPath, ['--test', ...process.argv.slice(2), ...files], { stdio: 'inherit' })
process.exit(r.status ?? 1)
