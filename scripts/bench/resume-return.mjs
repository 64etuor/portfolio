// 이력서 → 「작업실」로 돌아오는 소프트 이동의 메인 스레드 — 누른 때부터 카메라가 멎을 때까지.
//   node scripts/bench/resume-return.mjs <url> <label> [w=1440 h=900 dpr=1 cpuRate=1 detail=0 cold=0]
// 홈을 한 번 연 뒤(오프닝은 건너뛴다) 작업실 안에서 /resume 로 가고, 위 막대의 「작업실」을 누른다.
// cold=1 — 홈을 거치지 않고 /resume 를 바로 연다(작업실 코드 · 재질을 아직 받지 않은 채 돌아간다).
// gpu=1 — 트레이스를 떠서 GPU 프로세스가 화면 한 장을 합치는 데 걸린 시간(FinishPaintRenderPass)을 걷히는 동안만 본다:
//   gpuWorst · gpuOver34. rAF(메인 스레드)에는 안 잡히는 합성 멈춤(큰 층의 backdrop-filter · 원근 변환 등)이 여기 잡힌다.
// 출력(JSON 한 줄): click→handoff 걷기 시작(release) · 걷힘 끝(gone) · long task 합 · 34ms 넘는 rAF 수 · 최악 간격
//   · 걷히는 동안(fade)의 34ms 넘는 rAF 수 · 최악. detail=1 이면 시간순 사건을 함께 낸다.
import { launch } from './lib.mjs'
const [url, label = 'run', w = '1440', h = '900', dpr = '1', rate = '1', detail = '0', cold = '0', gpu = '0'] = process.argv.slice(2)
const browser = await launch()
try {
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: +dpr, ...(+w < 600 ? { isMobile: true, hasTouch: true } : {}) })
  await ctx.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  const page = await ctx.newPage()
  if (+rate > 1) {
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: +rate })
  }
  if (cold === '1') {
    // 링크로 이력서에 바로 들어왔다 — 작업실 코드 · 재질을 아직 받지 않았다
    await page.goto(url + '/resume')
  } else {
    await page.goto(url + '/?weather=clear')
    await page.waitForSelector('[data-ready="1"]', { timeout: 90000 })
    await page.waitForTimeout(3500)
    await page.evaluate(() => window.next.router.push('/resume'))
    await page.waitForURL('**/resume')
  }
  await page.waitForTimeout(3500)
  await page.evaluate(() => {
    const log = (window.__rr = { frames: [], longs: [], ev: [] })
    let last
    const step = (now) => {
      if (last !== undefined) log.frames.push([last, now - last])
      last = now
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) log.longs.push([e.startTime, e.duration])
    }).observe({ type: 'longtask', buffered: false })
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (e.name.startsWith('desk:')) log.ev.push([e.startTime, e.name])
    }).observe({ type: 'mark', buffered: false })
    const mo = new MutationObserver(() => {
      const el = document.getElementById('desk-handoff')
      if (el?.dataset.leaving && !log.release) {
        log.release = performance.now()
        log.ev.push([log.release, 'release'])
      }
      if (log.release && !el && !log.gone) {
        log.gone = performance.now()
        log.ev.push([log.gone, 'gone'])
      }
      const r = document.querySelector('[data-ready]')?.getAttribute('data-ready')
      if (r && r !== log.ready) {
        log.ready = r
        log.ev.push([performance.now(), 'data-ready=' + r])
      }
    })
    mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['data-leaving', 'data-ready'] })
  })
  await page.waitForTimeout(300)
  const tracePath = `/tmp/resume-return-${process.pid}.json`
  if (gpu === '1') {
    await browser.startTracing(page, { path: tracePath, categories: ['viz', 'gpu', 'blink.user_timing'] })
    await page.evaluate(() => performance.mark('rr:click'))
  }
  const t0 = await page.evaluate(() => performance.now())
  await page.getByRole('button', { name: '작업실 — 돌아가기' }).click()
  await page.waitForTimeout(6000)
  const r = await page.evaluate(() => window.__rr)
  let gpuStat = {}
  if (gpu === '1') {
    await browser.stopTracing()
    const fs = await import('node:fs')
    const tr = JSON.parse(fs.readFileSync(tracePath, 'utf8'))
    fs.rmSync(tracePath)
    const ev = tr.traceEvents ?? tr
    const mark = ev.find((e) => e.name === 'rr:click')
    // 트레이스 시계(µs) ↔ performance.now(ms): 누른 표시로 맞춘다
    const from = mark.ts + ((r.release ?? t0) - t0) * 1000
    const to = mark.ts + ((r.gone ?? t0 + 6000) - t0) * 1000
    const d = ev.filter((e) => e.ph === 'X' && e.name.includes('FinishPaintRenderPass') && e.ts >= from && e.ts <= to).map((e) => e.dur / 1000)
    gpuStat = { gpuWorst: +Math.max(0, ...d).toFixed(1), gpuOver34: d.filter((x) => x > 34).length }
  }
  const click = t0 + 0
  const rel = (t) => +(t - click).toFixed(0)
  const after = r.frames.filter(([t]) => t >= click)
  const fade = r.release ? after.filter(([t]) => t >= r.release && t <= (r.gone ?? Infinity)) : []
  const out = {
    label,
    release: r.release ? rel(r.release) : -1,
    gone: r.gone ? rel(r.gone) : -1,
    longSum: +r.longs.filter(([t]) => t >= click).reduce((a, [, d]) => a + d, 0).toFixed(0),
    longMax: +Math.max(0, ...r.longs.filter(([t]) => t >= click).map(([, d]) => d)).toFixed(0),
    over34: after.filter(([, d]) => d > 34).length,
    worst: +Math.max(0, ...after.map(([, d]) => d)).toFixed(1),
    fadeOver34: fade.filter(([, d]) => d > 34).length,
    fadeWorst: +Math.max(0, ...fade.map(([, d]) => d)).toFixed(1),
    adopted: r.ev.some(([, n]) => n === 'desk:adopted'),
    ...gpuStat,
  }
  if (detail === '1') {
    const evs = [
      ...r.ev.map(([t, n]) => [rel(t), n]),
      ...r.longs.filter(([t]) => t >= click).map(([t, d]) => [rel(t), `long ${d.toFixed(0)}ms`]),
      ...after.filter(([, d]) => d > 25).map(([t, d]) => [rel(t), `gap ${d.toFixed(0)}ms`]),
    ].sort((a, b) => a[0] - b[0])
    for (const e of evs) console.log(e.join('\t'))
  }
  console.log(JSON.stringify(out))
} finally {
  await browser.close()
}
