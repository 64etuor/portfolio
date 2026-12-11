import { reducedMotion } from '@/lib/motion'

/**
 * 가루 전환 — 종이([data-dust])가 바람을 맞은 모래처럼 한쪽 가장자리부터 가루가 되어 날려 가고, 내용이 바뀌면 같은 바람을 타고
 * 가루가 불려 와 내려앉으며 새 종이가 선다. 넘기는 쪽(dir)이 바람의 방향이다 — 다음 장은 오른쪽에서 왼쪽으로 분다.
 *
 * - 지워지는 앞줄: 바람이 오는 쪽 → 가는 쪽으로 비스듬히, 부드러운 잡음(value noise)으로 번진다. 칸(6px)은 가루를 뽑는 단위일 뿐
 *   화면에 각진 칸이 보이지 않게 mask 는 부드럽게 늘여 깃털처럼 흐린다.
 * - 가루: 그 자리에 있던 색(글자 · 괘선 · 그림의 화소). 둥글고 흐린 알갱이가 바람에 들려 점점 빨라지며 멀리 날아가고, 작은 소용돌이를
 *   타며 옅어진다. 들어올 때는 바람 위쪽에서 불려 와 속도를 잃으며 제자리에 앉는다. 빈 종이는 가끔 잔빛만.
 * - 종이 자체는 CSS mask(칸 해상도의 알파 그림, 매 프레임 갈아 끼운다)로 지운다 — 내용을 복제하거나 찍지 않는다.
 *   보이는 구간만 나눈다. 바꾸는 동안은 html[data-dust-hold] 가 새 종이를 감춘다(globals.css).
 */

const CELL = 6
/** 지워지는 물결이 보이는 종이를 다 지나는 시간 · 앞줄의 깃털 폭(시간) */
const OUT_WAVE = 520
const FEATHER = 260
/** 불려 오는 가루가 먼저 나는 시간 · 서는 물결 */
const IN_LEAD = 240
const IN_WAVE = 560
/** 날아가는 가루의 수명 · 불려 오는 가루의 비행 시간(기본 + 난수) */
const OUT_LIFE = [900, 700] as const
const IN_FLY = [620, 380] as const
/** 바람이 가루를 데려가는 거리(px, 기본 + 난수) */
const GUST = [90, 200] as const
const MAX_GRAINS = 3600
const SWAP_TIMEOUT = 2600

const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
const easeIn = (t: number) => t * t * (0.6 + 0.4 * t)
const easeOut = (t: number) => 1 - (1 - t) ** 3
/** 부드러운 2D 잡음 0..1 — 격자 난수를 매끈하게 잇는다 */
function noise(x: number, y: number, seed: number) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const fx = x - xi
  const fy = y - yi
  const h = (a: number, b: number) => hash(a * 57.3 + b * 131.7 + seed)
  const sx = fx * fx * (3 - 2 * fx)
  const sy = fy * fy * (3 - 2 * fy)
  const top = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * sx
  const bot = h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * sx
  return top + (bot - top) * sy
}

interface DustOptions {
  /** 흩어진 뒤 내용을 바꾼다 — 새 내용이 그려질 준비가 되면 끝낸다 */
  swap: () => void | Promise<void>
  /** 넘기는 쪽 — 1 이면 바람이 오른쪽에서 왼쪽으로 분다 */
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
  /** 나는 시각 · 수명 */
  t0: number
  life: number
  /** 바람에 실려 가는(오는) 거리 · 떠오르는 높이 */
  run: number
  rise: number
  /** 소용돌이 세기 · 위상 */
  curl: number
  ph: number
  size: number
  color: string
  glint: boolean
  /** 불려 오는 가루 */
  inbound: boolean
}

const sheetEl = () => document.querySelector<HTMLElement>('body [data-dust]')
const visible = (c: string) => c !== 'transparent' && c !== 'none' && !/,\s*0\)$/.test(c)

/** 바람이 오는 쪽 → 가는 쪽, 위가 조금 먼저. dir 1 = 오른쪽에서 불어온다 */
function field(el: HTMLElement, keepPx: number, seed: number, dir: number): Field | null {
  const r = el.getBoundingClientRect()
  const top = Math.max(0, -r.top)
  const bottom = Math.min(r.height, innerHeight - r.top)
  if (bottom - top < CELL || r.width < CELL) return null
  const row0 = Math.floor(top / CELL)
  const rows = Math.ceil(bottom / CELL) - row0
  const cols = Math.ceil(r.width / CELL)
  const y0 = r.top + row0 * CELL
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
      const x = dir > 0 ? 1 - c / cols : c / cols
      const n = noise(c / 14, i / 14, seed) * 0.7 + noise(c / 5, i / 5, seed + 9) * 0.3
      order[k] = Math.min(1, Math.max(0, x * 0.62 + y * 0.18 + n * 0.28 - 0.04 + hash(k + seed) * 0.04))
    }
  return { x0: r.left, y0, cols, rows, row0, order, ink: readInk(el, r.left, y0, cols, rows) }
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
        // 화면에 보이는 만큼만 — 옅게 깐 그림(배경 장식)은 가루가 되지 않게 겹친 투명도를 곱한다
        let alpha = 1
        for (let n: Element | null = p; n && n !== el.parentElement; n = n.parentElement) alpha *= parseFloat(getComputedStyle(n).opacity)
        try {
          g.globalAlpha = alpha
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

/** 칸 해상도의 알파 그림을 종이의 mask 로 — 늘여 그릴 때 부드럽게 번져 깃털 진 앞줄이 된다 */
function maskOf(f: Field) {
  const cv = document.createElement('canvas')
  cv.width = f.cols
  cv.height = f.rows
  // 매 장면 toDataURL 로 읽는다 — CPU 캔버스여야 GPU 되읽기(장면마다 수십 ms 멈춤)가 없다
  const g = cv.getContext('2d', { willReadFrequently: true })
  const img = g?.createImageData(f.cols, f.rows)
  return {
    attach(el: HTMLElement) {
      for (const pre of ['', '-webkit-']) {
        el.style.setProperty(`${pre}mask-size`, `${f.cols * CELL}px ${f.rows * CELL}px`)
        el.style.setProperty(`${pre}mask-position`, `0 ${f.row0 * CELL}px`)
        el.style.setProperty(`${pre}mask-repeat`, 'no-repeat')
      }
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
}

/** 칸에서 가루를 뽑는다 — 글자 자리는 많이, 빈 종이는 가끔 잔빛만. at(k) = 그 칸이 지워지는(서는) 시각 */
function grains(f: Field, at: (k: number) => number, inbound: boolean, glint: string): Grain[] {
  let inked = 0
  for (let k = 0; k < f.ink.length; k++) if (f.ink[k] && f.order[k] >= 0) inked++
  const p = Math.min(0.34, MAX_GRAINS / Math.max(1, inked))
  const out: Grain[] = []
  for (let k = 0; k < f.ink.length; k++) {
    if (f.order[k] < 0) continue
    const h = hash(k * 3.7 + (inbound ? 91 : 17))
    const ink = f.ink[k]
    const spark = ink ? h > 1 - p * 0.06 : h > 0.9975
    if (!spark && (!ink || h > p)) continue
    const h1 = hash(k * 1.3 + 5)
    const h2 = hash(k * 2.9 + 7)
    const h3 = hash(k * 4.1 + 3)
    const c = k % f.cols
    const i = (k - c) / f.cols
    const life = inbound ? IN_FLY[0] + IN_FLY[1] * h2 : OUT_LIFE[0] + OUT_LIFE[1] * h2
    const t = at(k)
    out.push({
      x: f.x0 + (c + h1) * CELL,
      y: f.y0 + (i + h3) * CELL,
      t0: inbound ? t - life : t + h1 * 60,
      life,
      run: GUST[0] + GUST[1] * h2 * h2,
      rise: (h3 - 0.35) * (inbound ? 26 : 46),
      curl: 4 + 10 * h1,
      ph: h * 6.283,
      size: spark ? 1.4 : 0.8 + 1.1 * h3,
      color: spark ? glint : (ink ?? glint),
      glint: spark,
      inbound,
    })
  }
  return out
}

/** 색마다 둥글고 흐린 알갱이 한 장 — 매 가루를 원으로 그리지 않고 찍는다 */
const sprites = new Map<string, HTMLCanvasElement>()
function sprite(color: string) {
  let s = sprites.get(color)
  if (s) return s
  s = document.createElement('canvas')
  s.width = s.height = 16
  const g = s.getContext('2d')
  if (g) {
    const r = g.createRadialGradient(8, 8, 0, 8, 8, 8)
    r.addColorStop(0, color)
    r.addColorStop(0.45, color)
    r.addColorStop(1, 'transparent')
    g.fillStyle = r
    g.fillRect(0, 0, 16, 16)
  }
  sprites.set(color, s)
  return s
}

let active: { cancel: () => void } | null = null

/** 지금 가루 전환을 쓸 수 있나 — 움직임 줄이기 설정이면 바로 바꾼다 */
export const dustMotion = () => !reducedMotion()

/** 하던 전환을 끝 장면으로 건너뛴다(바꿀 내용은 바꾼다) */
export const cancelDust = () => active?.cancel()

export function pixelDust({ swap, dir = 1, keep }: DustOptions): Promise<void> {
  active?.cancel()
  const el0 = sheetEl()
  const root = document.documentElement
  const seed = Math.floor(Math.random() * 1000)
  const f0 = el0 && dustMotion() ? field(el0, keep?.(el0) ?? 0, seed, dir) : null
  if (!el0 || !f0) return Promise.resolve(swap())

  const css = getComputedStyle(el0)
  const glint = css.getPropertyValue('--dust-glint').trim() || css.color
  const dark = root.dataset.theme === 'dark'
  /** 바람 — 넘기는 쪽 반대로 */
  const wind = -dir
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

  // 칸은 앞줄이 닿은 뒤 FEATHER 동안 옅어진다 — 가루는 그 사이 칸이 반쯤 옅어질 무렵 떨어져 나간다
  const outAt = (k: number) => f0.order[k] * OUT_WAVE
  let live = grains(f0, (k) => outAt(k) + FEATHER * 0.35, false, glint)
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
      if (u >= 1) continue
      next.push(p)
      if (u < 0) continue
      // 바람이 부는 거리: 나갈 때는 들려 점점 빨라지고, 들어올 때는 속도를 잃으며 앉는다
      const k = p.inbound ? 1 - easeOut(u) : easeIn(u)
      const swirl = Math.sin(p.ph + u * 5.5) * p.curl * k
      const x = p.x + (p.inbound ? -wind : wind) * p.run * k + Math.cos(p.ph + u * 4.2) * p.curl * 0.6 * k
      const y = p.y - p.rise * (p.inbound ? k : Math.sin(Math.min(1, u * 1.4) * 1.571)) + swirl
      const a = p.inbound ? smooth(0, 0.35, u) * (1 - smooth(0.82, 1, u)) : (1 - smooth(0.15, 1, u)) * smooth(0, 0.06, u)
      const s = p.size * (p.inbound ? 0.7 + 0.5 * (1 - k) : 1.15 - 0.55 * u)
      const twinkle = p.glint ? 0.4 + 0.6 * Math.max(0, Math.sin(t * 0.011 + p.ph * 7)) : 1
      const alpha = a * twinkle * (p.glint ? 0.6 : p.inbound ? 0.5 : 0.68)
      if (alpha <= 0.01) continue
      g.globalCompositeOperation = p.glint && dark ? 'lighter' : 'source-over'
      g.globalAlpha = alpha
      const d = s * (p.glint ? 4 : 2.2)
      g.drawImage(sprite(p.color), x - d / 2, y - d / 2, d, d)
    }
    g.globalCompositeOperation = 'source-over'
    g.globalAlpha = 1
    live = next
  }

  const frame = (now: number) => {
    const t = now - t0
    if (phase === 'out') {
      outMask.paint(el0, (k) => (f0.order[k] < 0 ? 1 : 1 - smooth(outAt(k), outAt(k) + FEATHER, t)))
      if (t >= OUT_WAVE + FEATHER) {
        phase = 'swap'
        swapAt = t
        doSwap()
      }
    } else if (phase === 'swap') {
      const el = sheetEl()
      if ((landed || t - swapAt > SWAP_TIMEOUT) && el) {
        const f = field(el, keep?.(el) ?? 0, seed + 1, dir)
        if (!f) phase = 'done'
        else {
          inField = f
          inStart = t
          inMask = maskOf(f)
          inMask.attach(el)
          inMask.paint(el, (k) => (f.order[k] < 0 ? 1 : 0))
          // 가루가 앉는 시각 = 그 칸이 반쯤 섰을 때
          live = live.concat(grains(f, (k) => t + IN_LEAD + f.order[k] * IN_WAVE + FEATHER * 0.5, true, glint))
          phase = 'in'
        }
        delete root.dataset.dustHold
      }
    } else if (phase === 'in' && inField && inMask) {
      const el = sheetEl()
      const f = inField
      const tt = t - inStart - IN_LEAD
      if (el) inMask.paint(el, (k) => (f.order[k] < 0 ? 1 : smooth(f.order[k] * IN_WAVE, f.order[k] * IN_WAVE + FEATHER, tt)))
      if (tt >= IN_WAVE + FEATHER) {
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
