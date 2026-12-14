// 경로별 메인 스레드 · WebGL 지표 — 실제 GPU.
//   node scripts/bench/route-metrics.mjs <home|film|scenes> [url] [label] [w=1440 h=900 dpr=1 cpuRate=1] [extra]
//   home   : 홈을 열고 10초. extra = 쿼리(예 '?weather=clear')
//   film   : /film<extra> 를 DUR ms(기본 50000) 재생. extra 예 '?from=10'(3D 컷부터) · '?from=0'(HTML 컷)
//   scenes : /scenes 에서 /s/<slug> 로 소프트 이동을 두 바퀴. extra = 쉼표로 구분한 slug 목록
// 출력: JSON 한 줄. ltN/ltMs/ltMax = long task 수 · 합 · 최대, fr = rAF 프레임 수, gt34/gt50 = 34·50ms 넘은 프레임,
//   worst = 최악 프레임 간격, ctx = WebGL 컨텍스트 수(iframe 포함), lost = 잃은 컨텍스트, heap* = JS 힙 MB(GC 뒤),
//   ttf = scenes 의 이동 → 새 캔버스 첫 draw 까지 ms, gl/invOp = GL 경고 · INVALID_OPERATION 수.
import { baseUrl, launch } from './lib.mjs'

const [mode, urlArg, label = mode] = process.argv.slice(2, 5)
if (!['home', 'film', 'scenes'].includes(mode)) {
  console.error('mode: home | film | scenes')
  process.exit(2)
}
const base = baseUrl(urlArg)
const w = +(process.argv[5] || 1440),
  h = +(process.argv[6] || 900),
  dpr = +(process.argv[7] || 1),
  thr = +(process.argv[8] || 1)
const extra = process.argv[9] || ''
const b = await launch()
const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr })
const p = await ctx.newPage()
const cdp = await ctx.newCDPSession(p)
await cdp.send('Performance.enable')
if (thr > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: thr })
const glWarn = { total: 0, invalidOp: 0, samples: [] }
const errs = []
p.on('console', (m) => {
  const t = m.text()
  if (!/GL_|WebGL|INVALID_/i.test(t)) return
  glWarn.total++
  if (/INVALID_OPERATION/.test(t)) glWarn.invalidOp++
  if (glWarn.samples.length < 3) glWarn.samples.push(t.slice(0, 140))
})
p.on('pageerror', (e) => errs.push(e.message.slice(0, 120)))
await ctx.addInitScript(() => {
  const S = (window.__s = { lt: [], gaps: [], ctx: 0, lost: 0, ctxObjs: 0, firstDraw: null, target: null })
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) S.lt.push([Math.round(e.startTime), Math.round(e.duration)])
    }).observe({ type: 'longtask', buffered: true })
  } catch {}
  let last = 0
  const tick = (n) => {
    if (last) S.gaps.push(+(n - last).toFixed(1))
    last = n
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
  const orig = HTMLCanvasElement.prototype.getContext
  const seenCanvas = new WeakSet()
  const seenCtx = new WeakSet()
  HTMLCanvasElement.prototype.getContext = function (type, ...a) {
    const r = orig.call(this, type, ...a)
    if (r && /webgl/.test(String(type))) {
      if (!seenCanvas.has(this)) {
        seenCanvas.add(this)
        S.ctx++
        this.addEventListener('webglcontextlost', () => S.lost++)
      }
      if (!seenCtx.has(r)) {
        seenCtx.add(r)
        S.ctxObjs++
      }
    }
    return r
  }
  for (const P of [window.WebGL2RenderingContext?.prototype, window.WebGLRenderingContext?.prototype]) {
    if (!P) continue
    for (const m of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const o = P[m]
      if (!o) continue
      P[m] = function (...a) {
        if (S.firstDraw == null && S.target && location.pathname === S.target && this.canvas?.isConnected) S.firstDraw = performance.now()
        return o.apply(this, a)
      }
    }
  }
})

async function heap() {
  try {
    await cdp.send('HeapProfiler.enable')
    await cdp.send('HeapProfiler.collectGarbage')
  } catch {}
  const m = await cdp.send('Performance.getMetrics')
  return +(m.metrics.find((x) => x.name === 'JSHeapUsedSize').value / 1048576).toFixed(1)
}
// long task 와 컨텍스트 수는 iframe(장면 TV 등)까지 모은다. 프레임 간격은 메인 프레임만.
async function collect() {
  const all = []
  for (const f of p.frames()) {
    try {
      const s = await f.evaluate(() => window.__s)
      if (s) all.push(s)
    } catch {}
  }
  const gaps = await p.evaluate(() => window.__s.gaps)
  const lt = all.flatMap((s) => s.lt)
  return {
    ltN: lt.length,
    ltMs: lt.reduce((a, [, d]) => a + d, 0),
    ltMax: lt.length ? Math.max(...lt.map((x) => x[1])) : 0,
    fr: gaps.length,
    gt34: gaps.filter((d) => d > 34).length,
    gt50: gaps.filter((d) => d > 50).length,
    worst: gaps.length ? Math.max(...gaps) : 0,
    ctx: all.reduce((a, s) => a + s.ctx, 0),
    lost: all.reduce((a, s) => a + s.lost, 0),
  }
}

const out = { label, mode }
if (mode === 'home') {
  await p.goto(base + '/' + extra, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(10000)
  Object.assign(out, await collect(), { heap: await heap() })
} else if (mode === 'film') {
  const dur = +(process.env.DUR || 50000)
  await p.goto(base + '/film' + extra, { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(2000)
  const heap0 = await heap()
  await p.evaluate(() => {
    window.__s.lt.length = 0
    window.__s.gaps.length = 0
  })
  const shots = new Set()
  const t0 = Date.now()
  while (Date.now() - t0 < dur) {
    await p.waitForTimeout(1000)
    const f = await p
      .evaluate(() => [...document.querySelectorAll('[data-film-slot-file]')].find((el) => getComputedStyle(el).zIndex === '2')?.getAttribute('data-film-slot-file'))
      .catch(() => null)
    if (f) shots.add(f)
  }
  Object.assign(out, await collect(), { ctxObjs: await p.evaluate(() => window.__s.ctxObjs), heap0, heap1: await heap(), shots: shots.size })
} else {
  const slugs = (extra || 'smart-factory,vision-inspection,weld-doe,line-balance,mes-line').split(',')
  await p.goto(base + '/scenes', { waitUntil: 'domcontentloaded' })
  await p.waitForTimeout(1500)
  await p.evaluate(() => {
    window.__mark = 1
  })
  const heap0 = await heap()
  const ttf = []
  for (let round = 0; round < 2; round++)
    for (const s of slugs) {
      const t0 = await p.evaluate((href) => {
        window.__s.firstDraw = null
        window.__s.target = href
        const t = performance.now()
        window.next.router.push(href)
        return t
      }, '/s/' + s)
      await p.waitForURL('**/s/' + s, { timeout: 20000 })
      try {
        await p.waitForFunction(() => window.__s.firstDraw != null, null, { timeout: 30000, polling: 20 })
        ttf.push(Math.round((await p.evaluate(() => window.__s.firstDraw)) - t0))
      } catch {
        ttf.push(-1)
      }
      await p.waitForTimeout(2500)
    }
  await p.evaluate(() => window.next.router.push('/scenes'))
  await p.waitForURL('**/scenes')
  await p.waitForTimeout(2000)
  // softNav=false 면 이동이 전체 새로고침이었다 — 측정이 무효
  Object.assign(out, await collect(), {
    ctxObjs: await p.evaluate(() => window.__s.ctxObjs),
    heap0,
    heap1: await heap(),
    ttf: ttf.join('/'),
    canvasesAfter: await p.evaluate(() => document.querySelectorAll('canvas').length),
    softNav: await p.evaluate(() => window.__mark === 1),
  })
}
out.gl = glWarn.total
out.invOp = glWarn.invalidOp
out.err = errs.length
if (glWarn.samples.length) out.glS = glWarn.samples
if (errs.length) out.errS = errs.slice(0, 2)
console.log(JSON.stringify(out))
await b.close()
