// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DUR } from '@/lib/motion'

type Mod = typeof import('./page-handoff')
let m: Mod

// el.animate 를 붙잡아 두고 테스트가 끝을 정한다
type Anim = { el: Element; keyframes: Keyframe[]; opts: KeyframeAnimationOptions; finish: () => void; cancel: () => void }
let anims: Anim[]
let reduced: boolean
let fontsReady: Promise<unknown> | undefined

const root = () => document.documentElement
const holder = () => document.getElementById('desk-handoff')
const backdrop = () => document.getElementById('desk-handoff-bg')
/** 마이크로태스크 · rAF 두 번 · 남은 짧은 시한까지 흘린다 */
const flush = async (ms = 0) => {
  await vi.advanceTimersByTimeAsync(ms)
  await vi.advanceTimersByTimeAsync(40)
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame'] })
  anims = []
  reduced = false
  fontsReady = new Promise(() => {}) // 기본: 글꼴이 안 온다 → 600ms 시한이 정한다
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: q.includes('reduce') ? reduced : false, media: q }))
  Object.defineProperty(document, 'fonts', { configurable: true, get: () => (fontsReady ? { ready: fontsReady } : undefined) })
  Element.prototype.animate = function (this: Element, keyframes: Keyframe[], opts: KeyframeAnimationOptions) {
    let resolve!: () => void
    let reject!: (e: unknown) => void
    const finished = new Promise<void>((res, rej) => {
      resolve = res
      reject = rej
    })
    anims.push({ el: this, keyframes, opts, finish: resolve, cancel: () => reject(new Error('cancel')) })
    return { finished } as unknown as Animation
  } as typeof Element.prototype.animate
  vi.resetModules()
  m = await import('./page-handoff')
})

afterEach(() => {
  // 이 모듈 인스턴스가 window · <html> 에 단 리스너를 떼어 다음 테스트로 새지 않게 한다(resetModules 는 리스너를 못 뗀다)
  reduced = true
  m.holdBackdrop(document.createElement('div'), '/__teardown')
  m.syncBackdrop('/__elsewhere')
  vi.useRealTimers()
  document.body.innerHTML = ''
  delete root().dataset.deskHandoff
  root().removeAttribute('data-theme')
})

describe('holdHandoff', () => {
  it('lays a full-screen, non-interactive, aria-hidden cover over the page and marks the kind', () => {
    const node = document.createElement('div')
    m.holdHandoff(node, 'veil', 'rgb(1, 2, 3)')
    expect(holder()).toBe(node)
    expect(node.parentElement).toBe(document.body)
    expect(node.getAttribute('aria-hidden')).toBe('true')
    expect(node.style.position).toBe('fixed')
    expect(node.style.pointerEvents).toBe('none')
    expect(Number(node.style.zIndex)).toBeGreaterThan(1e9)
    expect(node.style.background).toContain('rgb(1, 2, 3)')
    expect(root().dataset.deskHandoff).toBe('veil')
  })

  it('replaces an earlier cover instead of stacking two', () => {
    const a = document.createElement('div')
    const b = document.createElement('div')
    m.holdHandoff(a, 'veil', 'red')
    m.holdHandoff(b, 'shot', 'blue')
    expect(document.querySelectorAll('#desk-handoff')).toHaveLength(1)
    expect(a.isConnected).toBe(false)
    expect(holder()).toBe(b)
    expect(root().dataset.deskHandoff).toBe('shot')
  })

  it('releases itself after the safety timeout when nobody takes it over', async () => {
    m.holdHandoff(document.createElement('div'), 'veil', 'red', 1000)
    await vi.advanceTimersByTimeAsync(999)
    expect(root().dataset.deskHandoff).toBe('veil')
    await vi.advanceTimersByTimeAsync(1)
    expect(root().dataset.deskHandoff).toBeUndefined()
    await flush(600)
    expect(anims).toHaveLength(1)
  })

  it('a new hold restarts the safety timer (the old deadline does not cut the new cover short)', async () => {
    m.holdHandoff(document.createElement('div'), 'veil', 'red', 1000)
    await vi.advanceTimersByTimeAsync(800)
    m.holdHandoff(document.createElement('div'), 'shot', 'red', 1000)
    await vi.advanceTimersByTimeAsync(500)
    expect(root().dataset.deskHandoff).toBe('shot')
    await vi.advanceTimersByTimeAsync(500)
    expect(root().dataset.deskHandoff).toBeUndefined()
  })
})

describe('keepHandoff', () => {
  it('cancels the safety timeout so a slow receiver is not exposed as a blank screen', async () => {
    m.holdHandoff(document.createElement('div'), 'shot', 'red', 1000)
    m.keepHandoff()
    await vi.advanceTimersByTimeAsync(60_000)
    expect(root().dataset.deskHandoff).toBe('shot')
    expect(holder()).not.toBeNull()
    expect(anims).toHaveLength(0)
    // 받는 쪽이 다 서면 직접 걷는다
    expect(m.releaseHandoff()).toBe('shot')
  })
})

describe('releaseHandoff', () => {
  it('returns null and does nothing when no handoff is in flight', () => {
    expect(m.releaseHandoff()).toBeNull()
    expect(anims).toHaveLength(0)
  })

  it('returns the kind once and clears the marker so a second call reports nothing', () => {
    m.holdHandoff(document.createElement('div'), 'shot', 'red')
    expect(m.releaseHandoff()).toBe('shot')
    expect(root().dataset.deskHandoff).toBeUndefined()
    expect(m.releaseHandoff()).toBeNull()
  })

  it('fades the cover out and removes it only after the fade finishes', async () => {
    const node = document.createElement('div')
    m.holdHandoff(node, 'veil', 'red')
    m.releaseHandoff()
    expect(node.isConnected).toBe(true) // 바로 빼면 번쩍인다
    await flush(600)
    expect(anims).toHaveLength(1)
    expect(anims[0].el).toBe(node)
    expect(anims[0].keyframes).toEqual([{ opacity: 1 }, { opacity: 0 }])
    expect(node.isConnected).toBe(true)
    anims[0].finish()
    await flush()
    expect(node.isConnected).toBe(false)
  })

  it('still removes the cover when the fade is cancelled', async () => {
    const node = document.createElement('div')
    m.holdHandoff(node, 'veil', 'red')
    m.releaseHandoff()
    await flush(600)
    anims[0].cancel()
    await flush()
    expect(node.isConnected).toBe(false)
  })

  it('does not start a second fade when called twice for the same cover', async () => {
    m.holdHandoff(document.createElement('div'), 'shot', 'red')
    m.releaseHandoff()
    m.releaseHandoff()
    await flush(600)
    expect(anims).toHaveLength(1)
  })

  it('waits for fonts, but not past 600ms', async () => {
    m.holdHandoff(document.createElement('div'), 'veil', 'red')
    m.releaseHandoff()
    await vi.advanceTimersByTimeAsync(500)
    expect(anims).toHaveLength(0)
    await flush(100)
    expect(anims).toHaveLength(1)
  })

  it('fades as soon as fonts are ready', async () => {
    fontsReady = Promise.resolve()
    m.holdHandoff(document.createElement('div'), 'veil', 'red')
    m.releaseHandoff()
    await flush()
    expect(anims).toHaveLength(1)
  })

  it('uses the page duration for a shot, slow for a veil, and a short fade under reduced motion', async () => {
    m.holdHandoff(document.createElement('div'), 'shot', 'red')
    m.releaseHandoff()
    await flush(600)
    expect(anims[0].opts.duration).toBe(DUR.page)

    m.holdHandoff(document.createElement('div'), 'veil', 'red')
    m.releaseHandoff()
    await flush(600)
    expect(anims[1].opts.duration).toBe(DUR.slow)

    reduced = true
    m.holdHandoff(document.createElement('div'), 'shot', 'red')
    m.releaseHandoff()
    await flush(600)
    expect(anims[2].opts.duration).toBe(160)
  })

  it('a fresh hold during a previous fade replaces the leaving cover', async () => {
    const a = document.createElement('div')
    m.holdHandoff(a, 'shot', 'red')
    m.releaseHandoff()
    const b = document.createElement('div')
    m.holdHandoff(b, 'veil', 'red')
    expect(a.isConnected).toBe(false)
    expect(holder()).toBe(b)
    expect(m.releaseHandoff()).toBe('veil')
  })
})

describe('freezePage', () => {
  it('holds a copy of the visible page, offset by the scroll position, as a shot for up to 9s', async () => {
    document.body.innerHTML = '<main id="m"><h1>Hello</h1></main><script>1</script><style>a{}</style><div class="route-tx">tx</div>'
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(250)
    m.freezePage()

    const h = holder()!
    expect(h).not.toBeNull()
    expect(root().dataset.deskHandoff).toBe('shot')
    const layer = h.firstElementChild as HTMLElement
    expect(layer.style.top).toBe('-250px')
    expect(layer.querySelector('h1')?.textContent).toBe('Hello')
    // 원본은 그대로 남는다
    expect(document.getElementById('m')?.parentElement).toBe(document.body)
    expect(layer.querySelector('script, style, .route-tx')).toBeNull()

    await vi.advanceTimersByTimeAsync(8999)
    expect(root().dataset.deskHandoff).toBe('shot')
    await vi.advanceTimersByTimeAsync(1)
    expect(root().dataset.deskHandoff).toBeUndefined()
  })

  it('drops iframes, video and audio from the copy so they do not reload', () => {
    // srcdoc — happy-dom 은 src 없는 iframe 의 about:blank 를 읽으려다 매번 stderr 에 오류를 찍는다
    document.body.innerHTML = '<section><iframe srcdoc=""></iframe><video></video><audio></audio><p>keep</p></section>'
    m.freezePage()
    const h = holder()!
    expect(h.querySelector('iframe, video, audio')).toBeNull()
    expect(h.querySelector('p')?.textContent).toBe('keep')
    expect(document.body.querySelector(':scope > section iframe')).not.toBeNull()
  })

  it('does not copy an earlier cover into the new one', () => {
    document.body.innerHTML = '<p>page</p>'
    m.holdHandoff(document.createElement('div'), 'veil', 'red')
    holder()!.innerHTML = '<span class="old-cover"></span>'
    m.freezePage()
    expect(document.querySelectorAll('#desk-handoff')).toHaveLength(1)
    expect(holder()!.querySelector('.old-cover')).toBeNull()
    expect(holder()!.querySelector('p')?.textContent).toBe('page')
  })

  it('strips the backdrop id from its copy so the live backdrop stays unique', () => {
    m.holdBackdrop(document.createElement('div'), '/a')
    m.freezePage()
    expect(document.querySelectorAll('#desk-handoff-bg')).toHaveLength(1)
    expect(backdrop()!.parentElement).toBe(document.body)
  })

  it('copies canvas pixels into the cloned canvas', () => {
    document.body.innerHTML = '<div><canvas></canvas></div>'
    const src = document.querySelector('canvas')!
    src.width = 30
    src.height = 20
    const drawImage = vi.fn()
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => ({ drawImage }) as unknown as CanvasRenderingContext2D)
    m.freezePage()
    const cv = holder()!.querySelector('canvas')!
    expect(cv.width).toBe(30)
    expect(cv.height).toBe(20)
    expect(drawImage).toHaveBeenCalledWith(src, 0, 0)
  })

  it('tolerates a canvas that cannot be drawn (e.g. WebGL)', () => {
    document.body.innerHTML = '<canvas></canvas>'
    const src = document.querySelector('canvas')!
    src.width = 10
    src.height = 10
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(() => {
      throw new Error('tainted')
    })
    expect(() => m.freezePage()).not.toThrow()
    expect(holder()).not.toBeNull()
  })
})

describe('homography', () => {
  const homographyOf = (a: [number, number][], b: [number, number][]) => m.homography(a, b)
  type Q = [number, number][]
  /** matrix3d(열 우선) 를 점에 건다 — CSS 와 같은 셈(w 로 나눔) */
  const apply = (m: string, [x, y]: [number, number]) => {
    const v = m.slice(9, -1).split(',').map(Number)
    const w = v[3] * x + v[7] * y + v[15]
    return [(v[0] * x + v[4] * y + v[12]) / w, (v[1] * x + v[5] * y + v[13]) / w]
  }
  it('maps each corner of a to the matching corner of b, including perspective', () => {
    const a: Q = [
      [220, 90],
      [1220, 90],
      [1220, 1504],
      [220, 1504],
    ]
    const b: Q = [
      [520, 300],
      [905, 310],
      [960, 820],
      [470, 800],
    ]
    const m = homographyOf(a, b)!
    for (let i = 0; i < 4; i++) {
      const [x, y] = apply(m, a[i])
      expect(x).toBeCloseTo(b[i][0], 3)
      expect(y).toBeCloseTo(b[i][1], 3)
    }
  })
  it('is the identity when nothing moved, and null for a degenerate quad', () => {
    const a: Q = [
      [0, 0],
      [100, 0],
      [100, 50],
      [0, 50],
    ]
    expect(apply(homographyOf(a, a)!, [37, 21])).toEqual([37, 21].map((n) => expect.closeTo(n, 6)))
    expect(homographyOf(a, [a[0], a[0], a[0], a[0]])).toBeNull()
  })
})

describe('rideHandoff', () => {
  type Q = [number, number][]
  const rect = (x: number, y: number, w: number, h: number): Q => [
    [x, y],
    [x + w, y],
    [x + w, y + h],
    [x, y + h],
  ]
  /** 엔진 watchZone 흉내 — 지금 한 번 알리고, 그 뒤엔 테스트가 프레임을 민다 */
  const fakeWatch = () => {
    let cb: ((q: Q) => void) | null = null
    let stopped = false
    return {
      watch: (f: (q: Q) => void) => {
        cb = f
        f(rect(100, 80, 800, 1100))
        return () => {
          stopped = true
          cb = null
        }
      },
      frame: (q: Q) => cb?.(q),
      get stopped() {
        return stopped
      },
    }
  }

  it('stays put while the camera holds, then rides the object: transform each frame, clip to the object, fade, remove', async () => {
    document.body.innerHTML = '<header class="desk-bar"><button class="desk-pill">x</button></header><main>page</main>'
    m.freezePage()
    const h = holder()!
    const w = fakeWatch()
    m.rideHandoff(w.watch)
    expect(root().dataset.deskHandoff).toBeUndefined()
    // 서 있는 프레임 — 아무것도 바꾸지 않는다
    w.frame(rect(100, 80, 800, 1100))
    expect(anims).toHaveLength(0)
    expect(h.style.transform).toContain('matrix3d(1,0,0,0,0,1,0,0')
    // 물러나기 시작 — 같은 프레임에 원근 변환 · 오므리기 · 스미기
    w.frame(rect(150, 120, 700, 960))
    expect(h.style.transform).toMatch(/^matrix3d\(/)
    expect(h.querySelector('style')?.textContent).toContain('backdrop-filter: none')
    const clip = anims.find((a) => a.keyframes.some((k) => 'clipPath' in k))!
    expect(clip.keyframes[1].clipPath).toBe('polygon(100.0px 80.0px, 900.0px 80.0px, 900.0px 1180.0px, 100.0px 1180.0px)')
    const fade = anims.find((a) => a.keyframes.some((k) => 'opacity' in k))!
    expect(fade.keyframes.at(-1)!.opacity).toBe(0)
    const before = h.style.transform
    w.frame(rect(200, 160, 600, 820))
    expect(h.style.transform).not.toBe(before)
    fade.finish()
    await flush()
    expect(holder()).toBeNull()
    expect(w.stopped).toBe(true)
  })

  it('moves the page object onto the 3D object: no jump on the first moving frame, aligned once settled', async () => {
    document.body.innerHTML = '<main class="desk-object">page</main>'
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 40, top: -300, width: 1000 } as DOMRect)
    m.freezePage()
    const h = holder()!
    const w = fakeWatch() // 방의 면: 800 × 1100 (세로/가로 1.375)
    m.rideHandoff(w.watch)
    const at = ([x, y]: [number, number]) => {
      const v = h.style.transform.slice(9, -1).split(',').map(Number)
      const q = v[3] * x + v[7] * y + v[15]
      return [(v[0] * x + v[4] * y + v[12]) / q, (v[1] * x + v[5] * y + v[13]) / q]
    }
    w.frame(rect(150, 120, 700, 960))
    // 첫 움직임 — 아직 제자리(반 px 안), 오므리는 자리는 페이지의 물건(면과 같은 비율의 윗부분)
    expect(at([1040, 1075]).map((n, i) => Math.abs(n - [1040, 1075][i]) < 0.5)).toEqual([true, true])
    const clip = anims.find((a) => a.keyframes.some((k) => 'clipPath' in k))!
    expect(clip.keyframes[1].clipPath).toBe('polygon(40.0px -300.0px, 1040.0px -300.0px, 1040.0px 1075.0px, 40.0px 1075.0px)')
    // 다 옮겨 붙은 뒤 — 페이지의 물건 네 귀가 방의 물건 네 귀에 놓인다
    vi.spyOn(performance, 'now').mockReturnValue(performance.now() + 10_000)
    w.frame(rect(200, 160, 600, 820))
    expect(at([40, -300])[0]).toBeCloseTo(200, 2)
    expect(at([1040, 1075])[1]).toBeCloseTo(980, 2)
  })

  it('cancel (receiver gone mid-ride) stops listening and fades the cover out quickly', async () => {
    document.body.innerHTML = '<main>page</main>'
    m.freezePage()
    const w = fakeWatch()
    const cancel = m.rideHandoff(w.watch)
    cancel()
    expect(w.stopped).toBe(true)
    const fade = anims.find((a) => a.el === holder() && a.keyframes.some((k) => 'opacity' in k))!
    expect(fade.opts.duration).toBe(DUR.fast)
    fade.finish()
    await flush()
    expect(holder()).toBeNull()
  })

  it('fades in place if the camera never moves', async () => {
    document.body.innerHTML = '<main>page</main>'
    m.freezePage()
    m.rideHandoff(fakeWatch().watch)
    await vi.advanceTimersByTimeAsync(1499)
    expect(anims.find((a) => a.keyframes.some((k) => 'opacity' in k))).toBeUndefined()
    await vi.advanceTimersByTimeAsync(1)
    expect(anims.find((a) => a.keyframes.some((k) => 'opacity' in k))).toBeDefined()
  })

  it('falls back to the plain release when nothing is held or motion is reduced', async () => {
    const w = fakeWatch()
    m.rideHandoff(w.watch)
    expect(w.stopped).toBe(false)
    document.body.innerHTML = '<main>page</main>'
    m.freezePage()
    reduced = true
    m.rideHandoff(w.watch)
    expect(root().dataset.deskHandoff).toBeUndefined()
    await flush(600)
    expect(anims.some((a) => a.el === holder())).toBe(true)
  })
})

describe('backdrop', () => {
  const hold = (path = '/projects') => {
    const node = document.createElement('div')
    m.holdBackdrop(node, path)
    return node
  }

  it('lays the paperless desk behind the page, non-interactive', () => {
    const node = hold()
    expect(backdrop()).toBe(node)
    expect(node.dataset.path).toBe('/projects')
    expect(node.style.zIndex).toBe('-1')
    expect(node.style.pointerEvents).toBe('none')
    expect(node.getAttribute('aria-hidden')).toBe('true')
  })

  it('stays while the user is on the page it was shot for', () => {
    const node = hold('/projects')
    m.syncBackdrop('/projects')
    expect(node.isConnected).toBe(true)
    expect(node.dataset.leaving).toBeUndefined()
  })

  it('fades away (900ms) when the route moves to another page', async () => {
    const node = hold('/projects')
    m.syncBackdrop('/about')
    expect(anims).toHaveLength(1)
    expect(anims[0].opts.duration).toBe(900)
    expect(node.isConnected).toBe(true)
    anims[0].finish()
    await flush()
    expect(node.isConnected).toBe(false)
  })

  it('is removed immediately under reduced motion', () => {
    reduced = true
    const node = hold('/projects')
    m.syncBackdrop('/about')
    expect(node.isConnected).toBe(false)
    expect(anims).toHaveLength(0)
  })

  it('a new backdrop replaces the old one at once, without a fade', () => {
    const a = hold('/a')
    const b = hold('/b')
    expect(a.isConnected).toBe(false)
    expect(anims).toHaveLength(0)
    expect(backdrop()).toBe(b)
  })

  it('drops when the theme flips (it no longer matches the desk lighting)', async () => {
    hold()
    root().setAttribute('data-theme', 'dark')
    await flush()
    expect(anims).toHaveLength(1)
  })

  it('drops on a real resize but ignores a jitter of 2px or less', () => {
    const w = window.innerWidth
    const h = window.innerHeight
    hold()
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(w + 2)
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(h - 2)
    window.dispatchEvent(new Event('resize'))
    expect(anims).toHaveLength(0)
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(w + 50)
    window.dispatchEvent(new Event('resize'))
    expect(anims).toHaveLength(1)
  })

  it('stops listening once dropped (a stale size baseline does not drop the next backdrop)', async () => {
    const w = window.innerWidth
    hold('/a')
    m.syncBackdrop('/b')
    expect(anims).toHaveLength(1)
    anims[0].finish()
    await flush()
    // 창이 커진 뒤 새 바탕을 깐다 — 새 기준은 w + 100
    const width = vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(w + 100)
    window.dispatchEvent(new Event('resize'))
    const next = hold('/b')
    // 1px 흔들림 — 새 바탕은 남아야 한다(옛 리스너가 남아 있으면 옛 기준 w 로 보고 걷어 버린다)
    width.mockReturnValue(w + 101)
    window.dispatchEvent(new Event('resize'))
    expect(next.dataset.leaving).toBeUndefined()
    expect(anims).toHaveLength(1)
  })
})
