// 홈 프레임 간격 — 실제 GPU, 1440x900 에서 9초 동안 rAF 간격을 모아 첫 1.5초 뒤의 느린 프레임을 센다.
//   node scripts/bench/frame-pacing.mjs [url] [label] [durMs=9000]
// 출력: JSON 한 줄 { label, frames, over34, worst, slowAt:[[t, gap]...] }
// 주의: rAF 간격은 메인 스레드 지표다. 합성기(CSS · video) 끊김은 따로 봐야 한다 — docs/perf/README.md.
import { baseUrl, launch } from './lib.mjs'

const [urlArg, label = 'run', dur = '9000'] = process.argv.slice(2)
const b = await launch()
const p = await b.newPage({ viewport: { width: 1440, height: 900 } })
await p.addInitScript(() => {
  const f = (window.__f = [])
  let l = 0
  const t = (n) => {
    if (l) f.push([Math.round(n), +(n - l).toFixed(1)])
    l = n
    requestAnimationFrame(t)
  }
  requestAnimationFrame(t)
})
await p.goto(baseUrl(urlArg) + '/')
await p.waitForTimeout(+dur)
const f = await p.evaluate(() => window.__f)
const after = f.filter(([t]) => t > 1500)
const slow = after.filter(([, d]) => d > 34)
console.log(JSON.stringify({ label, frames: after.length, over34: slow.length, worst: Math.max(...after.map((x) => x[1])), slowAt: slow.slice(0, 8) }))
await b.close()
