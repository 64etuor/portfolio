/**
 * 실기 진단 — 주소에 ?boot-debug 를 붙이면 첫 화면이 서는 동안의 기록을 모아, 방이 선 뒤 화면 위에 글로 띄운다(폰 스크린샷 한 장으로 읽게).
 * 읽기만 한다 — 그리는 방식 · 순서는 바꾸지 않는다.
 *  - GPU 이름 · 확장(KHR_parallel_shader_compile 등) · 메모리 · 코어 · 화소 비율
 *  - desk:* 단계 시각, 긴 작업(longtask), rAF 간격(메인 스레드)
 *  - 김 영상이 실제로 돌았는지 · 화면에 올라간 프레임 사이 최대 간격(requestVideoFrameCallback — 합성기가 멎었는지)
 */
export function installBootDebug(): (() => void) | null {
  if (typeof window === 'undefined' || !new URLSearchParams(window.location.search).has('boot-debug')) return null
  const t = () => Math.round(performance.now())
  const long: [number, number][] = []
  let lo: PerformanceObserver | null = null
  try {
    lo = new PerformanceObserver((l) => l.getEntries().forEach((e) => long.push([Math.round(e.startTime), Math.round(e.duration)])))
    lo.observe({ type: 'longtask', buffered: true })
  } catch {
    // longtask 를 모르는 브라우저(사파리 · 파이어폭스) — 긴 작업 없이 적는다
  }

  // GPU — 따로 작은 문맥을 하나 열어 읽고 바로 버린다
  const gpu: Record<string, unknown> = {}
  try {
    const c = document.createElement('canvas').getContext('webgl2')
    if (c) {
      const i = c.getExtension('WEBGL_debug_renderer_info')
      gpu.renderer = i ? c.getParameter(i.UNMASKED_RENDERER_WEBGL) : c.getParameter(c.RENDERER)
      gpu.parallel = !!c.getExtension('KHR_parallel_shader_compile')
      gpu.msrtt = !!c.getExtension('WEBGL_multisampled_render_to_texture')
      gpu.maxTex = c.getParameter(c.MAX_TEXTURE_SIZE)
      c.getExtension('WEBGL_lose_context')?.loseContext()
    } else gpu.renderer = 'no webgl2'
  } catch (e) {
    gpu.renderer = 'err ' + String(e)
  }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { effectiveType?: string; saveData?: boolean } }

  // rAF 간격 — 메인 스레드가 막힌 구간
  const raf = { n: 0, gaps: [] as [number, number][] }
  let last = 0
  let rafId = 0
  const tick = (now: number) => {
    if (last && now - last > 120) raf.gaps.push([Math.round(last), Math.round(now - last)])
    last = now
    raf.n++
    rafId = requestAnimationFrame(tick)
  }
  rafId = requestAnimationFrame(tick)

  // 김 영상 — 화면에 올라간 프레임의 시각(합성 쪽). 메인 스레드가 막혀도 시각은 실제 표시 때를 적는다
  type RVFC = HTMLVideoElement & { requestVideoFrameCallback?: (cb: (now: number, m: { presentationTime: number; presentedFrames: number }) => void) => number }
  const vid = { frames: 0, first: 0, lastP: 0, maxGap: 0, gaps: [] as [number, number][], hooked: false, el: null as HTMLVideoElement | null }
  let hookTimer = 0
  const hookVideo = () => {
    // 칸마다 <video> 가 있다 — 소스가 걸린(지금 보이는 칸) 것만
    const v = document.querySelector<RVFC>('main video[data-src]')
    if (!v || vid.hooked) return
    vid.hooked = true
    window.clearInterval(hookTimer)
    vid.el = v
    if (!v.requestVideoFrameCallback) return
    const on = (_n: number, m: { presentationTime: number; presentedFrames: number }) => {
      const p = m.presentationTime
      if (!vid.first) vid.first = Math.round(p)
      if (vid.lastP && p - vid.lastP > 150) vid.gaps.push([Math.round(vid.lastP), Math.round(p - vid.lastP)])
      if (vid.lastP) vid.maxGap = Math.max(vid.maxGap, Math.round(p - vid.lastP))
      vid.lastP = p
      vid.frames = m.presentedFrames
      v.requestVideoFrameCallback!(on)
    }
    v.requestVideoFrameCallback(on)
  }
  hookVideo()
  if (!vid.hooked) hookTimer = window.setInterval(hookVideo, 100)

  let box: HTMLPreElement | null = null
  const report = () => {
    const marks = Object.fromEntries(
      performance
        .getEntriesByType('mark')
        .filter((m) => m.name.startsWith('desk:'))
        .map((m) => [m.name.slice(5), Math.round(m.startTime)]),
    )
    const fcp = performance.getEntriesByName('first-contentful-paint')[0]
    const v = vid.el
    const top = [...long].sort((a, b) => b[1] - a[1]).slice(0, 8)
    const data = {
      at: t(),
      gpu,
      dev: {
        mem: nav.deviceMemory,
        cores: navigator.hardwareConcurrency,
        dpr: devicePixelRatio,
        vw: innerWidth,
        vh: innerHeight,
        net: nav.connection?.effectiveType,
        save: nav.connection?.saveData,
      },
      fcp: fcp ? Math.round(fcp.startTime) : null,
      marks,
      ready: document.querySelector('main')?.getAttribute('data-ready'),
      long: { n: long.length, sum: long.reduce((s, x) => s + x[1], 0), top },
      raf: { n: raf.n, gaps: raf.gaps.slice(0, 10) },
      video: v
        ? {
            src: v.currentSrc.split('/').pop(),
            paused: v.paused,
            rs: v.readyState,
            on: v.dataset.on ?? null,
            lean: v.dataset.lean ?? null,
            frames: vid.frames,
            first: vid.first,
            maxGap: vid.maxGap,
            gaps: vid.gaps.slice(0, 8),
          }
        : 'none',
    }
    const text = JSON.stringify(data)
    console.log('[boot-debug]', text)
    if (!box) {
      box = document.createElement('pre')
      box.style.cssText =
        'position:fixed;left:4px;right:4px;bottom:4px;max-height:70vh;overflow:auto;z-index:2147483647;margin:0;padding:8px;background:rgba(0,0,0,.82);color:#9f9;font:10px/1.35 ui-monospace,monospace;white-space:pre-wrap;word-break:break-all;border-radius:6px;pointer-events:auto'
      box.addEventListener('click', () => box?.remove())
      document.body.appendChild(box)
    }
    box.textContent = JSON.stringify(data, null, 1)
  }
  // 가득 찬 뒤 몇 초(비행까지 보고) — 못 오면 45초에
  let reportTimer = 0
  const wait = window.setInterval(() => {
    const full = performance.getEntriesByName('desk:full').length > 0
    if (full || t() > 45_000) {
      window.clearInterval(wait)
      reportTimer = window.setTimeout(report, full ? 4000 : 0)
    }
  }, 250)
  return () => {
    window.clearInterval(wait)
    window.clearInterval(hookTimer)
    window.clearTimeout(reportTimer)
    cancelAnimationFrame(rafId)
    lo?.disconnect()
    box?.remove()
  }
}
