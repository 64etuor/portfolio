// 홈 부팅 — 실제 GPU 에서 data-ready 와 "카메라가 멎은 때(settled)" 를 잰다.
//   node scripts/bench/home-boot.mjs [url] [label] [w h dpr cpuRate]
//   node scripts/bench/home-boot.mjs http://localhost:3491/ desk 1440 900 1
//   node scripts/bench/home-boot.mjs http://localhost:3491/ phone 360 740 3 4
// 출력: JSON 한 줄 { label, ready, settled, full } (ms, performance.now 기준)
//   ready   = main[data-ready="1"] 이 된 때
//   settled = 캔버스 64x40 축소본이 6틱(600ms) 연속 거의 같아진 첫 때 — 김 · 시계만 움직이면 멎은 것으로 본다
//   full    = performance mark 'desk:full' (없으면 -1)
// 번갈아 재려면 ab.mjs 로 감싼다. 규칙은 docs/perf/README.md.
import { baseUrl, launch, throttleCpu } from './lib.mjs'

const [urlArg, label = 'run', w = '1440', h = '900', dpr = '1', thr = '1'] = process.argv.slice(2)
const url = baseUrl(urlArg) + '/'
const b = await launch()
const ctx = await b.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, ...(+w < 600 ? { isMobile: true, hasTouch: true } : {}) })
const p = await ctx.newPage()
await throttleCpu(ctx, p, +thr)
await p.addInitScript(() => {
  const L = (window.__m = { ready: null, settled: null })
  const poll = () => {
    const m = document.querySelector('main[data-ready]')
    if (m && m.dataset.ready === '1' && L.ready == null) L.ready = performance.now()
    const cv = m && m.querySelector('canvas')
    if (L.ready != null && cv) {
      const s = (L.c ||= Object.assign(document.createElement('canvas'), { width: 64, height: 40 })).getContext('2d', { willReadFrequently: true })
      s.drawImage(cv, 0, 0, 64, 40)
      const d = s.getImageData(0, 0, 64, 40).data
      if (L.prev) {
        let sum = 0
        for (let i = 0; i < d.length; i += 4) sum += Math.abs(d[i] - L.prev[i]) + Math.abs(d[i + 1] - L.prev[i + 1])
        if (sum / (64 * 40) < 0.6) {
          L.still = (L.still || 0) + 1
          if (L.still >= 6 && L.settled == null) L.settled = performance.now() - 600
        } else L.still = 0
      }
      L.prev = d.slice()
    }
    if (L.settled == null) setTimeout(poll, 100)
  }
  addEventListener('DOMContentLoaded', poll)
})
await p.goto(url)
await p.waitForFunction(() => window.__m.settled != null, null, { timeout: 90000 })
const r = await p.evaluate(() => ({
  ready: Math.round(window.__m.ready),
  settled: Math.round(window.__m.settled),
  full: Math.round(performance.getEntriesByName('desk:full')[0]?.startTime ?? -1),
}))
console.log(JSON.stringify({ label, ...r }))
await b.close()
