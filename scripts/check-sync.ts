// 손으로 함께 고쳐야 하는 곳들이 서로 맞는지 검사한다 — 어긋나면 실패(CI 차단).
//   npm run check:sync
// 1. 간트 정본(src/scenes/gantt-cpm/data.ts) = 거울(public/lab/gantt-cpm.html). 한쪽만 고치면 두 화면이 다른 이력을 보인다.
// 2. 장면을 가리키는 문자열(간트 scene · 되감기 경로, 41-perspectives 패널)이 실제 장면이다 — 타입이 못 잡는 링크.

import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import * as canon from '../src/scenes/gantt-cpm/data'
import { FIELD, DEV } from '../src/scenes/41-perspectives/constants'
import { catalogEntry } from '../src/scenes/catalog'
import { ROOT } from './lib/assets'

const html = readFileSync(join(ROOT, 'public/lab/gantt-cpm.html'), 'utf8')
const cut = (from: string, to: string) => {
  const a = html.indexOf(from)
  const b = html.indexOf(to, a)
  if (a < 0 || b < 0) throw new Error(`gantt-cpm.html 에서 구간을 못 찾음: ${from} … ${to}`)
  return html.slice(a, b)
}

// 데이터 구간만 떼어 돌린다(그리기 코드 전). 진행 중 막대를 오늘까지 늘이기 전에 회사 · 프로젝트를 떠 둔다
const data = cut('const COLORS', 'const NS=').replace('// flat render order', '__snap = JSON.stringify({ COMPANIES, PROJECTS });\n// flat render order')
const routes = cut('const REWIND_ROUTES', '\n}') + '\n}'
const mirror = new Function(`let __snap; ${data}\n${routes}\nreturn { snap: JSON.parse(__snap), MILES, KPIS, DERIVED, SKILLS, REWIND_ROUTES }`)() as Record<string, unknown> & {
  snap: { COMPANIES: unknown; PROJECTS: unknown }
}

// 날짜는 JSON 으로(같은 시간대에서 돌리니 양쪽이 같은 문자열), undefined 칸은 뺀다
const norm = (v: unknown) => JSON.parse(JSON.stringify(v))

const pairs: [string, unknown, unknown][] = [
  ['COMPANIES', canon.COMPANIES, mirror.snap.COMPANIES],
  ['PROJECTS', canon.PROJECTS, mirror.snap.PROJECTS],
  ['MILES', canon.MILES, mirror.MILES],
  ['KPIS', canon.KPIS, mirror.KPIS],
  ['DERIVED', canon.DERIVED, mirror.DERIVED],
  ['SKILLS', canon.SKILLS, mirror.SKILLS],
  ['REWIND_ROUTES', canon.REWIND_ROUTES, mirror.REWIND_ROUTES],
]

const errors: string[] = []
for (const [name, a, b] of pairs) {
  const A = norm(a)
  const B = norm(b)
  if (isDeepStrictEqual(A, B)) continue
  if (Array.isArray(A) && Array.isArray(B)) {
    const key = (r: Record<string, unknown>, i: number) => String(r.id ?? r.label ?? r.cat ?? r.t ?? i)
    const mapB = new Map(B.map((r: Record<string, unknown>, i: number) => [key(r, i), r]))
    A.forEach((r: Record<string, unknown>, i: number) => {
      const o = mapB.get(key(r, i)) as Record<string, unknown> | undefined
      if (!o) return errors.push(`${name}: html 에 없음 — ${key(r, i)}`)
      for (const f of new Set([...Object.keys(r), ...Object.keys(o)]))
        if (!isDeepStrictEqual(r[f], o[f])) errors.push(`${name} ${key(r, i)}.${f}: data.ts=${JSON.stringify(r[f])} · html=${JSON.stringify(o[f])}`)
    })
    const keysA = new Set(A.map((r: Record<string, unknown>, i: number) => key(r, i)))
    B.forEach((r: Record<string, unknown>, i: number) => !keysA.has(key(r, i)) && errors.push(`${name}: data.ts 에 없음 — ${key(r, i)}`))
    if (!errors.length) errors.push(`${name}: 순서가 다름`)
  } else errors.push(`${name}: data.ts=${JSON.stringify(A)} · html=${JSON.stringify(B)}`)
}

// 2. 링크
const isScene = (slugOrPath: string) => !!catalogEntry(slugOrPath.replace(/^\/s\//, ''))
for (const r of canon.PROJECTS) if (r.scene && !isScene(r.scene)) errors.push(`간트 ${r.id}.scene 이 없는 장면: ${r.scene}`)
for (const [k, path] of Object.entries(canon.REWIND_ROUTES)) if (!isScene(path)) errors.push(`간트 되감기 ${k} 가 없는 장면: ${path}`)
for (const p of [...FIELD, ...DEV]) if (!isScene(p.file)) errors.push(`41-perspectives 패널이 없는 장면: ${p.file}`)

if (errors.length) {
  console.error(`✗ 함께 고쳐야 하는 곳이 어긋남 (${errors.length})\n` + errors.map((e) => `  - ${e}`).join('\n'))
  process.exit(1)
}
console.log('✓ 간트 정본 = lab 거울 · 장면 링크 모두 유효')
