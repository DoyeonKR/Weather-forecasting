// 아무 데도 쓰이지 않는 CSS 선언을 막는다.
// App.css 는 처음 어두운 화면용으로 쓰였고, 밝은 화면으로 바꿀 때 journal.css·atmosphere.css 가
// 같은 선택자를 뒤에서 다시 적어 덮었다. 그래서 App.css 의 값을 고쳐도 화면이 안 바뀌는 곳이
// 600곳 가까이 있었다 (2026-12-04 정리). 같은 규칙을 고칠 때는 덮어쓰지 말고 원래 자리를 고친다.
//
// "쓰이지 않는다" = 뒤에(같은 파일 아래 또는 뒤에 불러오는 파일) 같은 선택자·같은 @media 안에서
// 같은 속성을 다시 적은 선언. 이건 화면 상태와 상관없이 항상 진다.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import postcss from 'postcss'

const src = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'src')
// App.tsx 가 불러오는 순서 (뒤가 이긴다)
const ORDER = ['App.css', 'journal.css', 'atmosphere.css', 'artwork.css', 'charts.css']
// 뒤의 값을 못 읽는 옛 브라우저에서는 앞의 값이 대신 쓰인다 → 대체값이라 남겨 둔다
const NEWER = /dvh|svh|lvh|color-mix|oklch|env\(|light-dark\(|cq[whib]|text-wrap|round\(/

function deadDeclarations() {
  const decls = []
  for (const f of ORDER) {
    postcss.parse(fs.readFileSync(path.join(src, f), 'utf8'), { from: f }).walkDecls((d) => {
      if (d.parent.type !== 'rule') return
      const ctx = []
      for (let p = d.parent.parent; p && p.type !== 'root'; p = p.parent) ctx.unshift(p.type === 'atrule' ? `@${p.name} ${p.params.replace(/\s+/g, ' ')}` : p.selector)
      if (ctx.some((c) => /^@(-webkit-)?keyframes/.test(c))) return
      const sels = d.parent.selector.split(',').map((s) => s.trim().replace(/\s+/g, ' '))
      decls.push({ f, line: d.source.start.line, ctx: ctx.join(' / '), sels, prop: d.prop.toLowerCase(), imp: !!d.important, value: d.value, node: d })
    })
  }
  const key = (d, s) => `${d.ctx}||${s}||${d.prop}`
  const last = new Map()
  for (const d of decls) for (const s of d.sels) last.set(key(d, s), d)
  return decls
    .filter((d) =>
      d.sels.every((s) => {
        const l = last.get(key(d, s))
        if (l === d || (d.imp && !l.imp)) return false
        if (NEWER.test(l.value) || NEWER.test(d.value) || NEWER.test(l.ctx)) return false
        return l.node.parent !== d.node.parent // 한 규칙 안의 대체값 짝
      }),
    )
    .map((d) => {
      const l = last.get(key(d, d.sels[0]))
      return `${d.f}:${d.line} ${d.sels.join(', ')} { ${d.prop} } ← ${l.f}:${l.source?.start.line ?? l.line} 가 덮음`
    })
}

test('뒤에서 같은 선택자로 덮어써 안 쓰이는 CSS 선언이 없다', () => {
  assert.deepEqual(deadDeclarations(), [], '덮어쓰지 말고 앞의 원래 규칙을 고치세요')
})

test('App.tsx 가 CSS 를 위 순서대로 불러온다 (순서가 바뀌면 위 검사가 틀린다)', () => {
  const app = fs.readFileSync(path.join(src, 'App.tsx'), 'utf8')
  const imported = [...app.matchAll(/^import '\.\/([\w-]+\.css)'/gm)].map((m) => m[1])
  assert.deepEqual(imported, ORDER)
})
