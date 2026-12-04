// src/icons.ts 만들기 — 앱이 쓰는 Phosphor 아이콘만, 쓰는 굵기(regular·bold·duotone·fill)만 담는다.
// 왜: '@phosphor-icons/react' 는 아이콘마다 굵기 6종을 통째로 싣는다. 44개만 써도 첫 화면 JS 356kB 중 162kB 가 아이콘이었다.
//
// 쓰는 법
//   node scripts/build-icons.mjs          → src 에서 `from './icons'`(../icons 등)로 가져오는 이름을 모아 src/icons.ts 를 다시 쓴다
//   node scripts/build-icons.mjs --check  → 다시 만들 필요가 있으면 실패 (test/icons.test.mjs 가 돌린다)
// 새 아이콘을 쓰려면: 컴포넌트에서 icons 로 import 한 뒤 이 스크립트를 한 번 돌린다.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Fragment, isValidElement } from 'react'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT = path.join(root, 'src', 'icons.ts')
const DEFS = path.join(root, 'node_modules', '@phosphor-icons', 'react', 'dist', 'defs')
const WEIGHTS = ['regular', 'bold', 'duotone', 'fill']

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name)
    return d.isDirectory() ? walk(p) : /\.(ts|tsx)$/.test(d.name) ? [p] : []
  })
}

/**
 * 아이콘마다 쓰는 굵기. 앱의 굵기는 모두 글자로 적혀 있다(weight="duotone").
 *  · <Bell weight="bold" /> → Bell 에 bold. weight 가 없으면 regular.
 *  · 값으로 넘겨 다른 이름으로 그리는 아이콘(Icon: Bell → <Icon weight="duotone" />)은 그렇게 그리는 곳들의 굵기를 모두.
 *  · 모양을 못 읽은 곳(<Bell> 이 /> 로 안 끝나는 등)은 4종 모두 — 빠뜨리면 아이콘이 빈칸이 된다.
 */
function usage() {
  const files = walk(path.join(root, 'src')).filter((f) => f !== OUT).map((f) => fs.readFileSync(f, 'utf8'))
  const importRe = /import\s*\{([^}]+)\}\s*from\s*'(?:\.\.?\/)+icons'/g
  const perFile = files.map((src) => {
    const names = new Set()
    for (const m of src.matchAll(importRe)) {
      for (const part of m[1].split(',')) {
        const name = part.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0].trim()
        if (/^[A-Z]/.test(name) && !['IconProps', 'IconWeight', 'Icon'].includes(name)) names.add(name)
      }
    }
    return { src: src.replace(importRe, ''), names }
  })
  const weightOf = (attrs) => attrs.match(/\bweight="(\w+)"/)?.[1] ?? (/\bweight=/.test(attrs) ? null : 'regular')
  // 아이콘 이름이 아닌 태그(<Icon>, <DayIcon> …)에 쓰인 굵기 = 값으로 넘긴 아이콘이 그려질 수 있는 굵기
  const valueWeights = new Set()
  for (const { src, names } of perFile) {
    for (const m of src.matchAll(/<([A-Z][\w.]*)\b([^<]*?)\/>/g)) {
      if (names.has(m[1]) || !/\bweight=/.test(m[2])) continue
      const w = weightOf(m[2])
      if (w) valueWeights.add(w)
      else WEIGHTS.forEach((x) => valueWeights.add(x))
    }
  }
  const used = new Map()
  const add = (name, w) => {
    if (!used.has(name)) used.set(name, new Set())
    used.get(name).add(w)
  }
  for (const { src, names } of perFile) {
    for (const name of names) {
      const tagRe = new RegExp(`<${name}\\b`, 'g')
      const tags = [...src.matchAll(tagRe)].length
      const closed = [...src.matchAll(new RegExp(`<${name}\\b([^<]*?)\\/>`, 'g'))]
      for (const m of closed) {
        const w = weightOf(m[1])
        if (w) add(name, w)
        else WEIGHTS.forEach((x) => add(name, x))
      }
      if (closed.length < tags) WEIGHTS.forEach((x) => add(name, x))
      // 태그가 아닌 자리에 이름이 나오면 값으로 넘긴 것
      const bare = [...src.matchAll(new RegExp(`(?<![<\\w/.])${name}\\b`, 'g'))].length
      if (bare > 0) valueWeights.forEach((w) => add(name, w))
      if (!used.has(name)) WEIGHTS.forEach((x) => add(name, x))
    }
  }
  return new Map([...used].sort(([a], [b]) => a.localeCompare(b)))
}

/** React 요소 → h(...) 코드 */
function toCode(node) {
  if (Array.isArray(node)) return node.map(toCode).filter(Boolean).join(', ')
  if (node === null || node === undefined || node === false) return ''
  if (!isValidElement(node)) throw new Error('알 수 없는 아이콘 조각: ' + String(node))
  const { children, ...props } = node.props
  if (node.type === Fragment) return toCode(children)
  const kids = children === undefined ? '' : toCode(children)
  return `h(${JSON.stringify(node.type)}, ${JSON.stringify(props)}${kids ? ', ' + kids : ''})`
}

async function build() {
  const lines = []
  for (const [name, ws] of usage()) {
    const file = path.join(DEFS, `${name}.es.js`)
    if (!fs.existsSync(file)) throw new Error(`Phosphor 에 ${name} 아이콘이 없어요`)
    const weights = (await import(pathToFileURL(file).href)).default
    const parts = WEIGHTS.filter((w) => ws.has(w)).map((w) => `${w}: [${toCode(weights.get(w))}]`)
    lines.push(`export const ${name} = icon('${name}', { ${parts.join(', ')} })`)
  }
  return `// 자동 생성 파일 — 직접 고치지 않는다. node scripts/build-icons.mjs 로 다시 만든다.
// Phosphor 아이콘(MIT) 중 앱이 쓰는 것만, 그 아이콘에 실제로 쓰는 굵기만 담았다 (원래 패키지는 아이콘마다 6종).
// 없는 굵기를 달라고 하면 regular(없으면 담긴 아무 굵기)로 그린다 — 빈칸보다 낫다.
// 사용법은 '@phosphor-icons/react' 와 같다: <Bell size={18} weight="duotone" aria-hidden />
import { createElement as h, forwardRef, type ForwardRefExoticComponent, type ReactNode, type RefAttributes, type SVGProps } from 'react'

export type IconWeight = ${WEIGHTS.map((w) => `'${w}'`).join(' | ')}

export interface IconProps extends Omit<SVGProps<SVGSVGElement>, 'ref'> {
  size?: number | string
  weight?: IconWeight
  color?: string
  mirrored?: boolean
  alt?: string
}

export type Icon = ForwardRefExoticComponent<IconProps & RefAttributes<SVGSVGElement>>

function icon(name: string, weights: Partial<Record<IconWeight, ReactNode[]>>): Icon {
  const C = forwardRef<SVGSVGElement, IconProps>(
    ({ size = '1em', weight = 'regular', color = 'currentColor', mirrored = false, alt, children, ...rest }, ref) =>
      h(
        'svg',
        {
          ref,
          xmlns: 'http://www.w3.org/2000/svg',
          width: size,
          height: size,
          fill: color,
          viewBox: '0 0 256 256',
          transform: mirrored ? 'scale(-1, 1)' : undefined,
          ...rest,
        },
        alt ? h('title', null, alt) : null,
        children,
        ...(weights[weight] ?? weights.regular ?? Object.values(weights)[0] ?? []),
      ),
  )
  C.displayName = name
  return C
}

${lines.join('\n')}
`
}

const out = await build()
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : ''
  if (cur !== out) {
    console.error('src/icons.ts 가 쓰는 아이콘과 맞지 않아요. node scripts/build-icons.mjs 를 돌리세요.')
    process.exit(1)
  }
  console.log('src/icons.ts 최신')
} else {
  fs.writeFileSync(OUT, out)
  console.log(`src/icons.ts: 아이콘 ${out.match(/^export const /gm)?.length ?? 0}개`)
}
