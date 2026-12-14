// 크기 예산 — `next build` 뒤 .next 를 읽어 경로마다 첫 로드 JS · CSS(gzip)와 전체 JS 를 재고, perf-budget.json 을 넘으면 실패한다(CI 차단 게이트).
//   npm run check:budget              — 잰다 · 넘으면 실패
//   npm run check:budget -- --update  — 지금 값 + 여유(경로 10% · 전체 JS 4%)로 예산을 다시 쓴다(늘리는 건 커밋에서 눈에 띄게, 까닭을 커밋 메시지에)
//
// 시간(LCP · TBT)이 아니라 바이트만 본다 — 같은 입력이면 같은 값이라 CI 에서 흔들리지 않는다. 시간은 docs/perf 의 번갈아 재기로.
// 첫 로드 = 루트 layout · template + 그 경로의 layout 들 + page 가 매니페스트에 적은 파일의 합(gzip -9). template 까지 넣어 next build 표의 First Load JS 보다 조금 크다.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const ROOT = fileURLToPath(new URL('..', import.meta.url))
const NEXT = join(ROOT, '.next')
const BUDGET_FILE = join(ROOT, 'perf-budget.json')
const HEADROOM = 1.1
/** 전체 JS 는 크니 여유를 좁게 — 10% 면 gzip 100 KB 가 소리 없이 늘 수 있다 */
const TOTAL_HEADROOM = 1.04

type Sizes = { js: number; css: number }
type Budget = { routes: Record<string, Sizes>; totalJs: number }

const gz = new Map<string, number>()
const gzSize = (file: string) => {
  let n = gz.get(file)
  if (n === undefined) gz.set(file, (n = gzipSync(readFileSync(join(NEXT, file)), { level: 9 }).length))
  return n
}
const kb = (n: number) => Math.round(n / 102.4) / 10

if (!existsSync(join(NEXT, 'app-build-manifest.json')) || !existsSync(join(NEXT, 'BUILD_ID'))) {
  // BUILD_ID 는 next build 만 쓴다 — next dev 의 .next(압축 안 됨)를 재면 예산이 엉뚱해진다
  console.error('✗ 프로덕션 .next 가 없다 — npm run build 뒤에 돌린다')
  process.exit(1)
}
const pages: Record<string, string[]> = JSON.parse(readFileSync(join(NEXT, 'app-build-manifest.json'), 'utf8')).pages

/** '/resume/summary/page' → ['/layout', '/template', '/resume/layout', '/resume/summary/layout', '/resume/summary/page'] 중 있는 것 */
const chain = (page: string) => {
  const segs = page.split('/').slice(1, -1)
  const keys = ['/layout', '/template']
  for (let i = 1; i <= segs.length; i++) keys.push(`/${segs.slice(0, i).join('/')}/layout`)
  return [...keys.filter((k) => pages[k]), page]
}

const measured: Record<string, Sizes> = {}
for (const page of Object.keys(pages).filter((k) => k.endsWith('/page'))) {
  const files = new Set(chain(page).flatMap((k) => pages[k]))
  const sum = (ext: string) => [...files].filter((f) => f.endsWith(ext)).reduce((a, f) => a + gzSize(f), 0)
  measured[page.replace(/\/page$/, '') || '/'] = { js: sum('.js'), css: sum('.css') }
}

const chunksDir = join(NEXT, 'static/chunks')
const totalJs = (readdirSync(chunksDir, { recursive: true }) as string[]).filter((f) => f.endsWith('.js')).reduce((a, f) => a + gzSize(join('static/chunks', f)), 0)

if (process.argv.includes('--update')) {
  const up = (n: number, k = HEADROOM) => Math.ceil((n * k) / 1024) * 1024
  const routes = Object.fromEntries(Object.entries(measured).map(([r, s]) => [r, { js: up(s.js), css: up(s.css) }]))
  const out: Budget = { routes, totalJs: up(totalJs, TOTAL_HEADROOM) }
  writeFileSync(BUDGET_FILE, JSON.stringify(out, null, 2) + '\n')
  console.log(`예산을 다시 썼다(경로 + ${Math.round((HEADROOM - 1) * 100)}%, 전체 JS + ${Math.round((TOTAL_HEADROOM - 1) * 100)}%) — perf-budget.json`)
  process.exit(0)
}

const budget: Budget = JSON.parse(readFileSync(BUDGET_FILE, 'utf8'))
const over: string[] = []
const rows: string[] = []
for (const [route, s] of Object.entries(measured).sort()) {
  const b = budget.routes[route]
  if (!b) {
    over.push(`${route}: 예산이 없다 — 새 경로면 --update 로 넣는다`)
    continue
  }
  for (const k of ['js', 'css'] as const) if (s[k] > b[k]) over.push(`${route} ${k}: ${kb(s[k])} KB > ${kb(b[k])} KB`)
  rows.push(`${route.padEnd(22)} js ${String(kb(s.js)).padStart(6)} / ${kb(b.js)} KB   css ${String(kb(s.css)).padStart(6)} / ${kb(b.css)} KB`)
}
for (const route of Object.keys(budget.routes)) if (!measured[route]) over.push(`${route}: 예산에만 있는 경로 — 지웠으면 --update`)
if (totalJs > budget.totalJs) over.push(`전체 JS: ${kb(totalJs)} KB > ${kb(budget.totalJs)} KB`)
rows.push(`${'전체 JS(지연 포함)'.padEnd(20)} ${kb(totalJs)} / ${kb(budget.totalJs)} KB`)

console.log(rows.join('\n'))
if (over.length) {
  console.error(`\n✗ 크기 예산을 넘었다(gzip):\n  ${over.join('\n  ')}`)
  process.exit(1)
}
console.log('✓ 크기 예산 안')
