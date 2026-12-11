import { easeOutCubic, reducedMotion } from '@/lib/motion'

/**
 * 가루 전환 — 종이([data-dust])가 칸(픽셀) 단위로 위에서부터 흩어져 날리고, 내용이 바뀌면 가루가 모여 내려앉으며 새 종이가 선다.
 *
 * 칸마다 순서 = 높이(위 → 아래) + 난수 + 옆으로 흐르는 낮은 물결 — 앞줄이 한 줄로 긋지 않고 번지듯 나아간다.
 * 가루는 그 칸에 있던 것의 색이다(글자색 · 괘선 · 그림의 실제 화소). 글자가 있던 자리일수록 가루가 많고, 빈 종이는 가끔 잔빛만 인다.
 * 칸에서 떨어질 때는 칸만 한 알갱이였다가 날아가며 가루로 줄고, 모여들 때는 가루가 칸만 하게 자라 제자리에 앉는다.
 *
 * 종이 자체는 CSS mask(칸 해상도의 알파 그림, 매 프레임 갈아 끼운다)로 지운다 — 내용을 복제하거나 찍지 않는다.
 * 보이는 구간만 칸으로 나눈다(긴 종이도 화면만큼만 일한다). 바꾸는 동안은 html[data-dust-hold] 가 새 종이를 감춘다(globals.css).
 */

const CELL = 6
/** 흩어지는 물결이 보이는 종이를 다 지나는 시간 · 한 칸이 지워지는(서는) 시간 */
const OUT_WAVE = 360
const FADE = 100
/** 모여드는 가루가 먼저 날아오는 시간 · 서는 물결 */
const IN_LEAD = 220
const IN_WAVE = 440
const OUT_LIFE = [480, 420] as const
const IN_FLY = [260, 220] as const
const MAX_GRAINS = 6500
const SWAP_TIMEOUT = 2600

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

export interface DustOptions {
  /** 흩어진 뒤 내용을 바꾼다 — 새 내용이 그려질 준비가 되면 끝낸다 */
  swap: () => void | Promise<void>
  /** 넘기는 쪽 — 가루가 그쪽 반대로 바람을 탄다 */
  dir?: 1 | -1
  /** 종이 위쪽에서 바꾸지 않고 둘 높이(px) — 두 장에 똑같이 있는 머리(탭 줄 등) */
  keep?: (sheet: HTMLElement) => number
}

interface Field {
  x0: number
  y0: number
  cols: number
  rows: number
  row0: number
  /** 칸마다 지워지는(서는) 차례 0..1, 남겨 두는 칸은 -1 */
  order: Float32Array
  ink: (string | null)[]
}

interface Grain {
  x: number
  y: number
  t0: number
  life: number
  dx: number
  dy: number
  color: string
  glint: boolean
  h: number
  /** 모여드는 가루 — 칸에 앉는 시각 */
  land: number
}

const sheetEl = () => document.querySelector<HTMLElement>('body [data-dust]')
const visible = (c: string) => c !== 'transparent' && c !== 'none' && !/,\s*0\)$/.test(c)

function field(el: HTMLElement, keepPx: number, seed: number): Field | null {
  const r = el.getBoundingClientRect()
  const top = Math.max(0, -r.top)
  const bottom = Math.min(r.height, innerHeight - r.top)
  if (bottom - top < CELL || r.width < CELL) return null
  const row0 = Math.floor(top / CELL)
  const rows = Math.ceil(bottom / CELL) - row0
  const cols = Math.ceil(r.width / CELL)
  const keepRows = keepPx > 0 ? Math.max(0, Math.ceil(keepPx / CELL) - row0) : 0
  const order = new Float32Array(cols * rows)
  const span = Math.max(1, rows - keepRows - 1)
  for (let i = 0; i < rows; i++)
    for (let c = 0; c < cols; c++) {
      const k = i * cols + c
      if (i < keepRows) {
        order[k] = -1
        continue
      }
      const y = (i - keepRows) / span
      const x = c / cols
      order[k] = y * 0.7 + hash(k + seed) * 0.22 + 0.08 * (0.5 + 0.5 * Math.sin(x * 6.1 + y * 3.3 + seed))
    }
  return { x0: r.left, y0: r.top + row0 * CELL, cols, rows, row0, order, ink: readInk(el, r.left, r.top + row0 * CELL, cols, rows) }
}

/** 칸마다 거기 있던 것의 색 — 글자 · 괘선 · 선 그림 · 그림의 화소 */
function readInk(el: HTMLElement, bx: number, by: number, cols: number, rows: number) {
  const ink = new Array<string | null>(cols * rows).fill(null)
  const put = (l: number, t: number, rr: number, b: number, color: string) => {
    const c0 = Math.max(0, Math.floor((l - bx) / CELL))
    const c1 = Math.min(cols - 1, Math.floor((rr - bx - 0.01) / CELL))
    const i0 = Math.max(0, Math.floor((t - by) / CELL))
    const i1 = Math.min(rows - 1, Math.floor((b - by - 0.01) / CELL))
    for (let i = i0; i <= i1; i++) for (let c = c0; c <= c1; c++) ink[i * cols + c] = color
  }
  const inView = (r: DOMRect) => r.bottom > by && r.top < by + rows * CELL && r.width > 0 && r.height > 0

  // 그림(캔버스 · 이미지)은 칸 해상도로 줄여 그 화소 색을 쓴다
  const pics = el.querySelectorAll<HTMLCanvasElement | HTMLImageElement>('canvas, img')
  if (pics.length) {
    const cv = document.createElement('canvas')
    cv.width = cols
    cv.height = rows
    const g = cv.getContext('2d', { willReadFrequently: true })
    if (g) {
      pics.forEach((p) => {
        const r = p.getBoundingClientRect()
        if (!inView(r) || (p instanceof HTMLImageElement && !p.complete)) return
        try {
          g.drawImage(p, (r.left - bx) / CELL, (r.top - by) / CELL, r.width / CELL, r.height / CELL)
        } catch {
          /* 그릴 수 없는 그림 — 건너뛴다 */
        }
      })
      try {
        const d = g.getImageData(0, 0, cols, rows).data
        for (let k = 0; k < cols * rows; k++) if (d[k * 4 + 3] > 90) ink[k] = `rgb(${d[k * 4]},${d[k * 4 + 1]},${d[k * 4 + 2]})`
      } catch {
        /* 다른 출처 그림이 섞였다 — 그림 가루 없이 */
      }
    }
  }

  // 괘선 · 선 그림
  el.querySelectorAll('*').forEach((n) => {
    if (n instanceof SVGGeometryElement) {
      const cs = getComputedStyle(n)
      const c = cs.stroke !== 'none' ? cs.stroke : cs.fill
      const r = n.getBoundingClientRect()
      if (visible(c) && inView(r)) put(r.left, r.top, r.right, r.bottom, c)
      return
    }
    if (!(n instanceof HTMLElement)) return
    const cs = getComputedStyle(n)
    const bt = parseFloat(cs.borderTopWidth)
    const bb = parseFloat(cs.borderBottomWidth)
    if ((bt < 1 || cs.borderTopStyle === 'none') && (bb < 1 || cs.borderBottomStyle === 'none')) return
    const r = n.getBoundingClientRect()
    if (!inView(r)) return
    if (bt >= 1 && cs.borderTopStyle !== 'none' && visible(cs.borderTopColor)) put(r.left, r.top, r.right, r.top + bt, cs.borderTopColor)
    if (bb >= 1 && cs.borderBottomStyle !== 'none' && visible(cs.borderBottomColor)) put(r.left, r.bottom - bb, r.right, r.bottom, cs.borderBottomColor)
  })

  // 글자 — 줄 상자의 위아래 여백은 빼고
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  const colors = new Map<Element, string>()
  for (let t = walker.nextNode(); t; t = walker.nextNode()) {
    const p = t.parentElement
    if (!p || !t.nodeValue?.trim()) continue
    let color = colors.get(p)
    if (color === undefined) {
      const cs = getComputedStyle(p)
      color = cs.visibility === 'hidden' || cs.opacity === '0' ? '' : cs.color
      colors.set(p, color)
    }
    if (!color || !visible(color)) continue
    range.selectNodeContents(t)
    for (const r of range.getClientRects()) if (inView(r)) put(r.left, r.top + r.height * 0.18, r.right, r.bottom - r.height * 0.18, color)
  }
  return ink
}

/** 칸 해상도의 알파 그림을 종이의 mask 로 */
function maskOf(f: Field) {
  const cv = document.createElement('canvas')
  cv.width = f.cols
  cv.height = f.rows
  const g = cv.getContext('2d')
  const img = g?.createImageData(f.cols, f.rows)
  return {
    attach(el: HTMLElement) {
      for (const pre of ['', '-webkit-']) {
        el.style.setProperty(`${pre}mask-size`, `${f.cols * CELL}px ${f.rows * CELL}px`)
        el.style.setProperty(`${pre}mask-position`, `0 ${f.row0 * CELL}px`)
        el.style.setProperty(`${pre}mask-repeat`, 'no-repeat')
      }
      el.style.imageRendering = 'pixelated'
    },
    paint(el: HTMLElement, alpha: (k: number) => number) {
      if (!g || !img) return
      for (let k = 0; k < f.cols * f.rows; k++) img.data[k * 4 + 3] = Math.round(alpha(k) * 255)
      g.putImageData(img, 0, 0)
      const url = `url(${cv.toDataURL()})`
      el.style.setProperty('mask-image', url)
      el.style.setProperty('-webkit-mask-image', url)
    },
  }
}

function unmask(el: HTMLElement | null) {
  if (!el) return
  for (const pre of ['', '-webkit-']) for (const p of ['mask-image', 'mask-size', 'mask-position', 'mask-repeat']) el.style.removeProperty(pre + p)
  el.style.removeProperty('image-rendering')
}

/** 칸에서 가루를 뽑는다 — 글자 자리는 많이, 빈 종이는 가끔 잔빛만 */
function grains(f: Field, at: (k: number) => number, inbound: boolean, dir: number, glint: string): Grain[] {
  let inked = 0
  for (let k = 0; k < f.ink.length; k++) if (f.ink[k] && f.order[k] >= 0) inked++
  const p = Math.min(0.6, MAX_GRAINS / Math.max(1, inked))
  const out: Grain[] = []
  for (let k = 0; k < f.ink.length; k++) {
    if (f.order[k] < 0) continue
    const h = hash(k * 3.7 + (inbound ? 91 : 17))
    const ink = f.ink[k]
    const spark = ink ? h > 1 - p * 0.16 : h > 0.988
    if (!spark && (!ink || h > p)) continue
    const h1 = hash(k * 1.3 + 5)
    const h2 = hash(k * 2.9 + 7)
    const c = k % f.cols
    const i = (k - c) / f.cols
    const t = at(k)
    const life = inbound ? IN_FLY[0] + IN_FLY[1] * h2 : OUT_LIFE[0] + OUT_LIFE[1] * h2
    out.push({
      x: f.x0 + (c + 0.5) * CELL,
      y: f.y0 + (i + 0.5) * CELL,
      t0: inbound ? t - life : t,
      life,
      // 흩어질 때는 들려 바람을 타고, 모일 때는 위에서 흩어진 자리부터 내려앉는다
      dx: (h1 - 0.5) * 2 * (inbound ? 34 : 28) - dir * (inbound ? 12 : 20),
      dy: -(inbound ? 20 + 30 * h2 : 16 + 34 * h2) + (h - 0.5) * 12,
      color: spark ? glint : (ink ?? glint),
      glint: spark,
      h,
      land: t,
    })
  }
  return out
}

let active: { cancel: () => void } | null = null

/** 지금 가루 전환을 쓸 수 있나 — 움직임 줄이기 설정이면 바로 바꾼다 */
export const dustMotion = () => !reducedMotion()

export function pixelDust({ swap, dir = 1, keep }: DustOptions): Promise<void> {
  active?.cancel()
  const el0 = sheetEl()
  const root = document.documentElement
  const seed = Math.floor(Math.random() * 1000)
  const f0 = el0 && dustMotion() ? field(el0, keep?.(el0) ?? 0, seed) : null
  if (!el0 || !f0) return Promise.resolve(swap())

  const css = getComputedStyle(el0)
  const glint = css.getPropertyValue('--dust-glint').trim() || css.color
  const dark = root.dataset.theme === 'dark'
  root.dataset.dusting = ''

  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden', 'true')
  canvas.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:60'
  const dpr = Math.min(2, devicePixelRatio || 1)
  canvas.width = Math.round(innerWidth * dpr)
  canvas.height = Math.round(innerHeight * dpr)
  document.body.appendChild(canvas)
  const g = canvas.getContext('2d')
  g?.scale(dpr, dpr)

  const outAt = (k: number) => f0.order[k] * OUT_WAVE
  let live = grains(f0, outAt, false, dir, glint)
  const outMask = maskOf(f0)
  outMask.attach(el0)

  let phase: 'out' | 'swap' | 'in' | 'done' = 'out'
  let swapped = false
  let landed = false
  let swapAt = 0
  let inStart = 0
  let inField: Field | null = null
  let inMask: ReturnType<typeof maskOf> | null = null
  let raf = 0
  const t0 = performance.now()

  let resolve = () => {}
  const done = new Promise<void>((res) => (resolve = res))

  const doSwap = () => {
    if (swapped) return
    swapped = true
    root.dataset.dustHold = ''
    unmask(el0)
    void Promise.resolve(swap()).finally(() => (landed = true))
  }
  const finish = () => {
    cancelAnimationFrame(raf)
    canvas.remove()
    unmask(sheetEl())
    unmask(el0)
    delete root.dataset.dusting
    delete root.dataset.dustHold
    if (active === run) active = null
    resolve()
  }
  const run = {
    cancel() {
      doSwap()
      finish()
    },
  }
  active = run

  const draw = (t: number) => {
    if (!g) return
    g.clearRect(0, 0, innerWidth, innerHeight)
    const next: Grain[] = []
    for (const p of live) {
      const u = (t - p.t0) / p.life
      const inbound = p.t0 < p.land
      if (u >= 1 + (inbound ? FADE / p.life : 0)) continue
      next.push(p)
      if (u < 0) continue
      const twinkle = p.glint ? 0.35 + 0.65 * Math.max(0, Math.sin(t * 0.014 + p.h * 40)) : 1
      let x: number
      let y: number
      let s: number
      let a: number
      if (inbound) {
        const v = Math.min(1, u)
        const e = easeOutCubic(v)
        x = p.x + p.dx * (1 - e)
        y = p.y + p.dy * (1 - e)
        s = 1.1 + (CELL * 0.55 - 1.1) * e
        // 앉은 뒤에는 칸이 서는 동안 가루가 칸 속으로 스민다
        a = 0.8 * smooth(0, 0.35, v) * (u > 1 ? 1 - ((u - 1) * p.life) / FADE : 1)
      } else {
        const e = easeOutCubic(u)
        x = p.x + p.dx * e + Math.sin(u * 4.7 + p.h * 6) * 3
        y = p.y + p.dy * e
        s = CELL * 0.7 + (1.1 - CELL * 0.7) * e
        a = (1 - u) ** 1.6
      }
      a *= twinkle
      if (a <= 0.01) continue
      if (p.glint) {
        g.globalCompositeOperation = dark ? 'lighter' : 'source-over'
        g.fillStyle = p.color
        g.globalAlpha = a * 0.22
        g.fillRect(x - 2.5, y - 2.5, 5, 5)
        g.globalAlpha = a
        g.fillRect(x - 0.9, y - 0.9, 1.8, 1.8)
        g.globalCompositeOperation = 'source-over'
      } else {
        g.globalAlpha = a * 0.92
        g.fillStyle = p.color
        g.fillRect(x - s / 2, y - s / 2, s, s)
      }
    }
    g.globalAlpha = 1
    live = next
  }

  const frame = (now: number) => {
    const t = now - t0
    if (phase === 'out') {
      outMask.paint(el0, (k) => (f0.order[k] < 0 ? 1 : 1 - smooth(outAt(k), outAt(k) + FADE, t)))
      if (t >= OUT_WAVE + FADE) {
        phase = 'swap'
        swapAt = t
        doSwap()
      }
    } else if (phase === 'swap') {
      const el = sheetEl()
      if ((landed || t - swapAt > SWAP_TIMEOUT) && el) {
        inField = field(el, keep?.(el) ?? 0, seed + 1)
        if (!inField) phase = 'done'
        else {
          inStart = t
          const f = inField
          inMask = maskOf(f)
          inMask.attach(el)
          inMask.paint(el, (k) => (f.order[k] < 0 ? 1 : 0))
          live = live.concat(grains(f, (k) => t + IN_LEAD + f.order[k] * IN_WAVE, true, dir, glint))
          phase = 'in'
        }
        delete root.dataset.dustHold
      }
    } else if (phase === 'in' && inField && inMask) {
      const el = sheetEl()
      const f = inField
      const tt = t - inStart - IN_LEAD
      if (el) inMask.paint(el, (k) => (f.order[k] < 0 ? 1 : smooth(f.order[k] * IN_WAVE, f.order[k] * IN_WAVE + FADE, tt)))
      if (tt >= IN_WAVE + FADE) {
        unmask(el)
        phase = 'done'
      }
    }
    draw(t)
    if (phase === 'done' && !live.length) return finish()
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return done
}

/** 하던 전환을 끝 장면으로 건너뛴다(바꿀 내용은 바꾼다) */
export const cancelDust = () => active?.cancel()
