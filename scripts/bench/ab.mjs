// 번갈아 측정 — 기준(base)과 변경(head)을 한 세션에서 A B / B A … 순서로 번갈아 돌리고 숫자 필드마다 중앙값 [최소–최대] 를 낸다.
//   node scripts/bench/ab.mjs --base <url> --head <url> [--runs 3] -- <script.mjs> <args…>
//   인자 속 {url} 은 그 차례의 주소로, {label} 은 base | head 로 바뀐다.
//   node scripts/bench/ab.mjs --base http://localhost:3491 --head http://localhost:3492 --runs 4 -- home-boot.mjs {url} {label} 360 740 3 4
//   node scripts/bench/ab.mjs --base http://localhost:3491 --head http://localhost:3492 -- route-metrics.mjs scenes {url} {label}
// 하위 스크립트의 stdout 에서 마지막 JSON 줄만 쓴다 — 측정 스크립트(home-boot · frame-pacing · route-metrics · frames · s8-profile)는 그 한 줄을 낸다.
//   s8-analyze(텍스트) · stills(조합마다 한 줄)는 감쌀 수 없다. 회차별 원자료도 함께 찍는다.
// 규칙(docs/experiments/README.md): 성능 주장은 같은 세션 번갈아 ≥3회, 중앙값과 범위로 적는다.
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { median } from './lib.mjs'

const argv = process.argv.slice(2)
const sep = argv.indexOf('--')
if (sep < 0) {
  console.error('usage: ab.mjs --base <url> --head <url> [--runs N] -- <script.mjs> <args…>')
  process.exit(2)
}
const opts = {}
for (let i = 0; i < sep; i += 2) opts[argv[i].replace(/^--/, '')] = argv[i + 1]
const [script, ...args] = argv.slice(sep + 1)
const runs = +(opts.runs || 3)
if (!opts.base || !opts.head || !script) {
  console.error('need --base, --head and a script')
  process.exit(2)
}
const here = path.dirname(fileURLToPath(import.meta.url))
const scriptPath = path.isAbsolute(script) || script.includes('/') ? script : path.join(here, script)

const results = { base: [], head: [] }
for (let i = 0; i < runs; i++) {
  const order = i % 2 === 0 ? ['base', 'head'] : ['head', 'base']
  for (const v of order) {
    const a = args.map((x) => x.replaceAll('{url}', opts[v]).replaceAll('{label}', v))
    const out = execFileSync(process.execPath, [scriptPath, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'inherit'] })
    const line = out
      .trim()
      .split('\n')
      .reverse()
      .find((l) => l.startsWith('{'))
    const r = line ? JSON.parse(line) : {}
    results[v].push(r)
    console.log(`#${i + 1} ${v}`, JSON.stringify(r))
  }
}
const keys = [...new Set([...results.base, ...results.head].flatMap((r) => Object.keys(r).filter((k) => typeof r[k] === 'number')))]
const fmt = (xs) => (xs.length ? `${+median(xs).toFixed(1)} [${Math.min(...xs)}–${Math.max(...xs)}]` : '-')
console.log(`\n| 지표 | base (n=${runs}) | head (n=${runs}) |\n|---|---|---|`)
for (const k of keys) {
  const pick = (v) => results[v].map((r) => r[k]).filter((x) => typeof x === 'number')
  console.log(`| ${k} | ${fmt(pick('base'))} | ${fmt(pick('head'))} |`)
}
