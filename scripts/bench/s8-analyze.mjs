// s8-profile.mjs 결과 분석 — 자원 타임라인, long task 목록, nav→ready 구간과 가장 긴 long task 6개의 CPU 핫스팟(self · inclusive).
//   node scripts/bench/s8-analyze.mjs <outDir> [run=1]
import fs from 'node:fs'

const dir = process.argv[2]
if (!dir) {
  console.error('usage: s8-analyze.mjs <outDir> [run]')
  process.exit(2)
}
const run = process.argv[3] || '1'
const { final, offsetMs, perf } = JSON.parse(fs.readFileSync(`${dir}/perf-${run}.json`))
const p = JSON.parse(fs.readFileSync(`${dir}/profile-${run}.json`))
console.log(
  'final',
  final,
  'FCP',
  perf.fcp,
  'LCP',
  JSON.stringify(perf.lcp),
  'ready',
  JSON.stringify(perf.ready),
  'gl',
  JSON.stringify(perf.gl),
  'canvas',
  JSON.stringify(perf.canvas),
)
console.log('nav DCL', Math.round(perf.nav.domContentLoadedEventEnd), 'load', Math.round(perf.nav.loadEventEnd))
console.log('resources (start,end,bytes):')
for (const r of perf.res) if (/chunks|room|\.webp|\.jpg|\.png|\.avif|woff|api/.test(r[0])) console.log('  ', r[1], r[2], r[3], r[0].slice(0, 90))
const lt = perf.longtasks
console.log(
  'longtasks n=',
  lt.length,
  'total ms=',
  lt.reduce((a, b) => a + b[1], 0),
)
console.log('  ', lt.map((x) => x.join('+')).join(' '))

const nodes = new Map(p.nodes.map((n) => [n.id, n]))
const parent = new Map()
for (const n of p.nodes) for (const c of n.children || []) parent.set(c, n.id)
const times = []
let t = p.startTime
for (let i = 0; i < p.samples.length; i++) {
  t += p.timeDeltas[i]
  times.push(t)
}
const key = (n) => {
  const c = n.callFrame
  return `${c.functionName || '(anon)'} ${c.url.replace(/.*\/chunks\//, '')}:${c.lineNumber + 1}:${c.columnNumber + 1}`
}
function agg(from, to, label, k = 12) {
  const self = new Map(),
    incl = new Map()
  let tot = 0
  for (let i = 0; i < p.samples.length; i++) {
    const tm = times[i] / 1000 - offsetMs
    if (tm < from || tm > to) continue
    const dt = (p.timeDeltas[i + 1] ?? p.timeDeltas[i]) / 1000
    tot += dt
    let n = nodes.get(p.samples[i])
    self.set(key(n), (self.get(key(n)) || 0) + dt)
    const seen = new Set()
    while (n) {
      const kk = key(n)
      if (!seen.has(kk)) {
        seen.add(kk)
        incl.set(kk, (incl.get(kk) || 0) + dt)
      }
      n = nodes.get(parent.get(n.id))
    }
  }
  console.log(`\n== ${label} [${Math.round(from)}-${Math.round(to)}] sampled ${Math.round(tot)}ms`)
  console.log(' self:')
  for (const [a, b] of [...self].sort((x, y) => y[1] - x[1]).slice(0, k)) console.log('   ', Math.round(b), a)
  console.log(' inclusive:')
  for (const [a, b] of [...incl]
    .sort((x, y) => y[1] - x[1])
    .filter(([a]) => !/^\((root|program|idle)\)/.test(a))
    .slice(0, k + 6))
    console.log('   ', Math.round(b), a)
}
const readyAt = (perf.ready.find((r) => r[1] === '1') || [1e9])[0]
agg(0, readyAt, 'nav→ready', 15)
for (const [s, d] of [...lt].sort((a, b) => b[1] - a[1]).slice(0, 6)) agg(s, s + d, `longtask ${s}+${d}`, 6)
