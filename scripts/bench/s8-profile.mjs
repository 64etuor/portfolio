// 저사양 폰 최악 경로 부팅 프로파일 — SwiftShader(소프트웨어 GPU) · 360x740 dpr4 · CPU 6x · Fast 4G.
//   node scripts/bench/s8-profile.mjs [outDir=bench-out/s8] [run=1]      (BENCH_URL=http://localhost:3491)
//   env: TAIL=10000(준비 뒤 더 지켜볼 ms) · DIAG=1(링크 대기 · GPU 프레임을 readPixels 로 잰다 — 측정 자체가 느려진다)
//        WARM=<mode>(window.__warmMode 주입) · HEADED=1
// 출력(outDir): summary-<run>.json(요약) · perf-<run>.json(원자료) · profile-<run>.json(CPU 프로파일) · shot-<run>.png
//   stdout 첫 줄 = 요약 JSON. readyAt · linkProgram · linksAfterReady · programs · longTaskTotal · freezeAfterReadyMs …
// 해석 주의: SwiftShader 는 셰이더 링크 · 파이프라인 생성을 크게 부풀린다. 실기 수치는 실기(chrome://inspect, ?boot-debug)로.
// 프로파일 분석은 s8-analyze.mjs.
import fs from 'node:fs'
import { baseUrl, DEVICES, launch } from './lib.mjs'

const OUT = process.argv[2] || 'bench-out/s8'
const run = process.argv[3] || '1'
const URL = baseUrl() + '/'
fs.mkdirSync(OUT, { recursive: true })
const consoleMsgs = []
const browser = await launch('swiftshader')
const ctx = await browser.newContext(DEVICES.s8)
if (process.env.DIAG)
  await ctx.addInitScript(() => {
    window.__diag = true
  })
if (process.env.WARM)
  await ctx.addInitScript((m) => {
    window.__warmMode = m
  }, process.env.WARM)
await ctx.addInitScript(() => {
  const L = (window.__perf = { longtasks: [], ready: [], lcp: [], fcp: null, gl: null, ticks: [] })
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) L.longtasks.push([Math.round(e.startTime), Math.round(e.duration)])
  }).observe({ type: 'longtask', buffered: true })
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) L.lcp.push([Math.round(e.startTime), e.url || e.element?.className || ''])
  }).observe({ type: 'largest-contentful-paint', buffered: true })
  new PerformanceObserver((l) => {
    for (const e of l.getEntries()) if (e.name === 'first-contentful-paint') L.fcp = Math.round(e.startTime)
  }).observe({ type: 'paint', buffered: true })
  // data-ready 의 모든 변화를 시각과 함께
  const watch = () => {
    const m = document.querySelector('main[data-ready]')
    if (!m) return false
    L.ready.push([Math.round(performance.now()), m.getAttribute('data-ready')])
    new MutationObserver(() => L.ready.push([Math.round(performance.now()), m.getAttribute('data-ready')])).observe(m, { attributes: true, attributeFilter: ['data-ready'] })
    return true
  }
  const mo = new MutationObserver(() => {
    if (watch()) mo.disconnect()
  })
  document.addEventListener('DOMContentLoaded', () => {
    if (!watch()) mo.observe(document.documentElement, { subtree: true, childList: true })
  })

  // WebGL 호출 계수 — 프로그램 생성 · 링크 · 컴파일 · 링크 결과 대기 · 텍스처 업로드 · draw
  const G = (L.glstat = {
    created: 0,
    deleted: 0,
    link: 0,
    linkAt: [],
    linkDur: [],
    linkMs: 0,
    compile: 0,
    ppWaitMs: 0,
    ppMax: 0,
    texUploads: 0,
    texMs: 0,
    texMaxMs: 0,
    big: [],
    draws: 0,
    frames: [],
    gpuFrames: [],
  })
  for (const P of [WebGLRenderingContext.prototype, WebGL2RenderingContext.prototype]) {
    const gp = P.getProgramParameter
    P.getProgramParameter = function (...a) {
      const t = performance.now()
      const r = gp.apply(this, a)
      const d = performance.now() - t
      G.ppWaitMs += d
      if (d > G.ppMax) G.ppMax = d
      return r
    }
    const cp = P.createProgram
    P.createProgram = function (...a) {
      G.created++
      return cp.apply(this, a)
    }
    const dp = P.deleteProgram
    P.deleteProgram = function (...a) {
      G.deleted++
      return dp.apply(this, a)
    }
    const cs = P.compileShader
    P.compileShader = function (...a) {
      G.compile++
      return cs.apply(this, a)
    }
    const lp = P.linkProgram
    P.linkProgram = function (...a) {
      G.link++
      G.linkAt.push(Math.round(performance.now()))
      const r = lp.apply(this, a)
      if (window.__diag) {
        const t = performance.now()
        gp.call(this, a[0], this.LINK_STATUS)
        const d = performance.now() - t
        G.linkMs += d
        G.linkDur.push(Math.round(d))
      }
      return r
    }
    for (const n of ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'compressedTexImage2D']) {
      const f = P[n]
      if (!f) continue
      P[n] = function (...a) {
        const t = performance.now()
        const r = f.apply(this, a)
        const d = performance.now() - t
        if (d > 30) G.big.push([Math.round(t), Math.round(d), n, (a.find((x) => x && x.width) || {}).width, (a.find((x) => x && x.height) || {}).height])
        G.texUploads++
        G.texMs += d
        if (d > G.texMaxMs) G.texMaxMs = d
        return r
      }
    }
    for (const n of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const f = P[n]
      if (f)
        P[n] = function (...a) {
          G.draws++
          return f.apply(this, a)
        }
    }
  }
  // rAF 틱(멈춤 간격 계산용) · 50ms 넘는 콜백
  const raf = window.requestAnimationFrame.bind(window)
  let lastTick = -1
  window.requestAnimationFrame = (cb) =>
    raf((t) => {
      if (t !== lastTick) {
        lastTick = t
        if (L.ticks.length < 20000) L.ticks.push(Math.round(t))
      }
      const s = performance.now()
      const d0 = G.draws
      cb(t)
      if (window.__diag && L.__ctx && G.draws !== d0) {
        const q = performance.now()
        L.__ctx.readPixels(0, 0, 1, 1, L.__ctx.RGBA, L.__ctx.UNSIGNED_BYTE, new Uint8Array(4))
        G.gpuFrames.push([Math.round(s), Math.round(performance.now() - q), G.draws - d0])
      }
      const d = performance.now() - s
      if (d > 50 && G.frames.length < 60) G.frames.push([Math.round(s), Math.round(d), G.link, G.draws])
    })
  const origGet = HTMLCanvasElement.prototype.getContext
  HTMLCanvasElement.prototype.getContext = function (t, ...a) {
    const c = origGet.call(this, t, ...a)
    if (c && /webgl/.test(t) && !L.gl) {
      L.gl = { t: Math.round(performance.now()) }
      L.__ctx = c
      try {
        const d = c.getExtension('WEBGL_debug_renderer_info')
        L.gl.renderer = d ? c.getParameter(d.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER)
      } catch {}
    }
    return c
  }
})
const page = await ctx.newPage()
page.on('console', (m) => {
  if (m.type() === 'warning' || m.type() === 'error') consoleMsgs.push([m.type(), m.text()])
})
page.on('pageerror', (e) => consoleMsgs.push(['pageerror', String(e)]))
const cdp = await ctx.newCDPSession(page)
await cdp.send('Network.enable')
await cdp.send('Network.emulateNetworkConditions', {
  offline: false,
  latency: 165,
  downloadThroughput: ((9 * 1000 * 1000) / 8) * 0.9,
  uploadThroughput: ((1.5 * 1000 * 1000) / 8) * 0.9,
})
await cdp.send('Emulation.setCPUThrottlingRate', { rate: 6 })
await cdp.send('Profiler.enable')
await cdp.send('Profiler.setSamplingInterval', { interval: 500 })
await cdp.send('Profiler.start')
const t0 = Date.now()
await page.goto(URL, { waitUntil: 'commit' })
let final = null
for (;;) {
  await new Promise((r) => setTimeout(r, 500))
  const st = await page.evaluate(() => document.querySelector('main[data-ready]')?.getAttribute('data-ready')).catch(() => null)
  if (st === '1' || st === 'html') {
    final = st
    break
  }
  if (Date.now() - t0 > 120000) {
    final = 'timeout:' + st
    break
  }
}
await new Promise((r) => setTimeout(r, +(process.env.TAIL || 10000)))
const { profile } = await cdp.send('Profiler.stop')
// CPU 프로파일 시각(TimeTicks, µs) ↔ performance.now(ms) 오프셋
await cdp.send('Profiler.startPreciseCoverage', { callCount: false, detailed: false })
const { timestamp } = await cdp.send('Profiler.takePreciseCoverage')
const pnow = await page.evaluate(() => performance.now())
await cdp.send('Profiler.stopPreciseCoverage')
const offsetMs = timestamp * 1000 - pnow
const perf = await page.evaluate(() => {
  const L = { ...window.__perf }
  delete L.__ctx // WebGL 컨텍스트는 직렬화하지 않는다
  return {
    ...L,
    res: performance.getEntriesByType('resource').map((e) => [e.name.replace(location.origin, ''), Math.round(e.startTime), Math.round(e.responseEnd), e.transferSize]),
    nav: performance.getEntriesByType('navigation')[0]?.toJSON(),
    canvas: [...document.querySelectorAll('canvas')].map((c) => [c.width, c.height, c.className]),
  }
})
await page.screenshot({ path: `${OUT}/shot-${run}.png` })
fs.writeFileSync(`${OUT}/profile-${run}.json`, JSON.stringify(profile))
const G = perf.glstat
const lt = perf.longtasks
const readyAt = (perf.ready.find((r) => r[1] === '1') || [null])[0]
const freeze = (() => {
  const tk = perf.ticks.filter((t) => readyAt != null && t >= readyAt - 2000)
  const gaps = []
  for (let i = 1; i < tk.length; i++) {
    const g = tk[i] - tk[i - 1]
    if (g > 100) gaps.push([tk[i - 1], g])
  }
  const after = gaps.filter(([t]) => t >= readyAt)
  return { freezeAfterReadyMs: after.reduce((a, b) => a + b[1], 0), freezeGaps: after.slice(0, 12) }
})()
const brief = {
  final,
  readyAt,
  readyTimeline: perf.ready,
  fcp: perf.fcp,
  lcp: perf.lcp,
  glContextAt: perf.gl?.t,
  renderer: perf.gl?.renderer,
  ...freeze,
  linkProgram: G.link,
  linksAfterReady: readyAt == null ? null : G.linkAt.filter((t) => t >= readyAt).length,
  compileShader: G.compile,
  programs: { created: G.created, deleted: G.deleted, live: G.created - G.deleted },
  linkMs: Math.round(G.linkMs),
  ppWaitMs: Math.round(G.ppWaitMs),
  ppMaxMs: Math.round(G.ppMax),
  texUploads: G.texUploads,
  texMs: Math.round(G.texMs),
  texMaxMs: Math.round(G.texMaxMs),
  draws: G.draws,
  longTaskCount: lt.length,
  longTaskTotal: lt.reduce((a, b) => a + b[1], 0),
  longTaskBeforeReady: readyAt == null ? null : lt.filter((x) => x[0] < readyAt).reduce((a, b) => a + b[1], 0),
  longTasksTop: [...lt].sort((a, b) => b[1] - a[1]).slice(0, 8),
  consoleCount: consoleMsgs.length,
  invalidOperationCount: consoleMsgs.filter(([, t]) => /INVALID_OPERATION/.test(t)).length,
  webglWarnCount: consoleMsgs.filter(([, t]) => /WebGL/.test(t)).length,
}
const summary = { ...brief, linkAt: G.linkAt, linkDur: G.linkDur, gpuFrames: G.gpuFrames, slowFrames: G.frames, bigTex: G.big, longTasks: lt, console: consoleMsgs }
fs.writeFileSync(`${OUT}/perf-${run}.json`, JSON.stringify({ final, offsetMs, perf }, null, 1))
fs.writeFileSync(`${OUT}/summary-${run}.json`, JSON.stringify(summary, null, 1))
console.log(JSON.stringify({ label: `s8-${run}`, ...brief }))
const samples = [...new Set(consoleMsgs.map(([k, t]) => k + ': ' + t.slice(0, 220)))].slice(0, 12)
if (samples.length) console.error('console samples:\n  ' + samples.join('\n  '))
await browser.close()
