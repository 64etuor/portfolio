import { rgba, mix, type RGB } from '../_host/color'
import { clamp, lerp, ease } from '../_host/math'
import { BLUR_MAX, BLUR_STEP, COLD, COLDB, COLDD, CODE_TOK, DIM, NB, SYSTOK, WARM, WARMB, hsh } from './constants'
import type { ArchBox, BucketItem, CodeCol, Gear, LayoutState, Token } from './types'

/** 떠다니는 낱말 — 현장 쪽은 장면 언어로, 시스템 쪽은 코드 낱말 그대로 */
export function buildTokens(fieldTokens: string[]) {
  const toks: Token[] = []
  fieldTokens.forEach((t, i) => {
    const top = i % 2 === 0
    const xf = lerp(0.05, 0.45, hsh(i, 1))
    const yf = top ? lerp(0.11, 0.3, hsh(i, 2)) : lerp(0.7, 0.905, hsh(i, 3))
    toks.push({ t, side: 'F', xf, yf, sz: lerp(13, 21, hsh(i, 4)), ph: hsh(i, 5) * 6.283, drift: lerp(0.5, 1.4, hsh(i, 6)) })
  })
  SYSTOK.forEach((t, i) => {
    const top = i % 2 === 1
    const xf = lerp(0.55, 0.95, hsh(i, 7))
    const yf = top ? lerp(0.11, 0.3, hsh(i, 8)) : lerp(0.7, 0.905, hsh(i, 9))
    toks.push({ t, side: 'S', xf, yf, sz: lerp(12.5, 18.5, hsh(i, 10)), ph: hsh(i, 11) * 6.283, drift: lerp(0.5, 1.3, hsh(i, 12)) })
  })
  return toks
}

export function persp(f: number) {
  if (f < 0.1) return 0
  if (f < 0.38) return 0 // FIELD 홀드
  if (f < 0.5) return ease((f - 0.38) / 0.12) // → DEV 전환
  if (f < 0.9) return 1 // DEV 홀드(연장: 필름이 개발자 관점을 충분히 보여준 뒤 컷)
  return 1 - ease((f - 0.9) / 0.1) // → FIELD 복귀(루프 봉합, 마지막 0.1 구간)
}

export function focalBreath(f: number, time: number) {
  const inPull = (f >= 0.38 && f < 0.5) || (f >= 0.78 && f < 0.9)
  const amp = inPull ? 0.012 : 0.055
  return Math.sin(time * 0.9) * amp + Math.sin(time * 0.37 + 1.3) * amp * 0.5
}

export function panEnv(f: number, c: number) {
  const inW = 0.026
  const hold = 0.03
  const outW = 0.024
  const t = f - (c - inW)
  if (t < 0) return 0
  if (t < inW) return ease(t / inW)
  if (t < inW + hold) return 1
  if (t < inW + hold + outW) return 1 - ease((t - inW - hold) / outW)
  return 0
}
export const fieldC = (i: number) => 0.12 + i * 0.052
export const devC = (i: number) => 0.54 + i * 0.052

export function buildLayout(w: number, h: number): LayoutState {
  const pw = Math.min(w * 0.19, 320)
  const ph = pw * 0.5625
  const gears = [
    { x: w * 0.42, y: h * 0.215, r: h * 0.12, teeth: 16, ph: 0.0, spd: 0.085 },
    { x: w * 0.3, y: h * 0.3, r: h * 0.072, teeth: 11, ph: 0.7, spd: -0.124 },
    { x: w * 0.34, y: h * 0.77, r: h * 0.1, teeth: 13, ph: 1.9, spd: -0.103 },
    { x: w * 0.47, y: h * 0.8, r: h * 0.058, teeth: 9, ph: 3.1, spd: 0.15 },
  ]
  const codeCols = [{ x: w * 0.62, y: h * 0.64, lines: CODE_TOK, lh: h * 0.038 }]
  const ax = w * 0.59
  const ay = h * 0.12
  const cw = w * 0.07
  const ch = h * 0.072
  const gx = w * 0.096
  const gy = h * 0.126
  const archBox = [
    { label: 'API', x: ax, y: ay },
    { label: 'SERVICE', x: ax + gx, y: ay },
    { label: 'MODEL', x: ax, y: ay + gy },
    { label: 'SCHEMA', x: ax + gx, y: ay + gy },
  ].map((m) => ({ ...m, w: cw, h: ch, cx: m.x + cw / 2, cy: m.y + ch / 2 }))
  return { w, h, pw, ph, gears, codeCols, archBox }
}

export function drawTokens(g: CanvasRenderingContext2D, w: number, h: number, time: number, focalX: number, buckets: BucketItem[][], toks: Token[]) {
  const depth = w * 0.165
  for (let b = 0; b < NB; b++) buckets[b].length = 0
  for (const o of toks) {
    const px = o.xf * w + Math.cos(time * 0.42 * o.drift + o.ph) * 3.0
    const py = o.yf * h + Math.sin(time * 0.55 * o.drift + o.ph) * 4.2
    let blur = (Math.abs(px - focalX) / depth - 1) * 4.0
    blur = blur < 0 ? 0 : blur > BLUR_MAX ? BLUR_MAX : blur
    const sharp = 1 - blur / 9
    const bi = Math.round(blur / BLUR_STEP)
    buckets[bi].push({ o, px, py, sharp })
  }
  const dpr = g.getTransform().a || 1
  for (let bi = 0; bi < NB; bi++) {
    const bucket = buckets[bi]
    for (const e of bucket) {
      const sp = tokenSprite(e.o, bi, dpr)
      if (sp) g.drawImage(sp.cv, e.px - sp.ox, e.py - sp.oy, sp.w, sp.h)
    }
  }
}

// ── 낱말 스프라이트 ─────────────────────────────────────────
// 흐림 단계마다 낱말을 한 번만 그려(흐림 · 빛번짐 · 색 · 투명도까지 구워) 두고, 프레임마다는 옮겨 찍기만 한다.
// 캔버스 filter: blur() 는 그리기 호출마다 따로 흐림 층을 만들어, 낱말 수십 개를 매 프레임 흐리면 한 프레임이 25ms 를 넘겼다.
type Sprite = { cv: HTMLCanvasElement; ox: number; oy: number; w: number; h: number } | null
const sprites = new Map<Token, Array<Sprite | undefined>>()
let spriteDpr = 0
let spriteFonts = ''

function tokenSprite(o: Token, bi: number, dpr: number): Sprite {
  // 글꼴이 늦게 도착하거나 화면 배율이 바뀌면 다시 굽는다
  const fonts = typeof document !== 'undefined' ? document.fonts.status : ''
  if (dpr !== spriteDpr || fonts !== spriteFonts) {
    sprites.clear()
    spriteDpr = dpr
    spriteFonts = fonts
  }
  let row = sprites.get(o)
  if (!row) sprites.set(o, (row = []))
  const hit = row[bi]
  if (hit !== undefined) return hit
  const bv = bi * BLUR_STEP
  const sharp = 1 - bv / 9
  const a = lerp(0.09, 0.86, sharp) * 0.92
  if (a < 0.045) return (row[bi] = null)
  const col = o.side === 'F' ? mix([150, 150, 150], WARMB, sharp) : mix([86, 98, 112], COLD, sharp)
  const font = o.side === 'F' ? `600 ${o.sz.toFixed(1)}px 'Pretendard Variable', sans-serif` : `500 ${o.sz.toFixed(1)}px 'JetBrains Mono', 'Pretendard Variable', monospace`
  const glow = sharp > 0.5 && bv <= 1.5 ? 10 * sharp : 0
  const cv = document.createElement('canvas')
  const c = cv.getContext('2d')
  if (!c) return (row[bi] = null)
  c.font = font
  const pad = Math.ceil(bv * 3 + glow * 1.5 + 2)
  const w = Math.ceil(c.measureText(o.t).width) + pad * 2
  const h = Math.ceil(o.sz * 1.4) + pad * 2
  cv.width = Math.ceil(w * dpr)
  cv.height = Math.ceil(h * dpr)
  c.scale(dpr, dpr)
  c.font = font
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  if (bv > 0.15) c.filter = `blur(${bv.toFixed(2)}px)`
  if (glow) {
    c.shadowColor = rgba(col, 0.5 * sharp)
    c.shadowBlur = glow
  }
  c.fillStyle = rgba(col, a)
  c.fillText(o.t, w / 2, h / 2)
  return (row[bi] = { cv, ox: w / 2, oy: h / 2, w, h })
}

export function drawGears(g: CanvasRenderingContext2D, time: number, vis: number, gears: Gear[]) {
  if (vis < 0.02) return
  const recede = 1 - vis
  const blur = Math.min(recede * 5.0, 5.0)
  const vm = 0.3 + 0.7 * vis
  const heavyBlur = blur > 1.5
  const out = g
  g = layerBegin(out, blur)
  g.save()
  for (const ge of gears) {
    const r = ge.r * lerp(0.9, 1, vis)
    const a = (0.05 + 0.05 * Math.sin(time * 0.4 + ge.ph)) * vm
    g.save()
    g.translate(ge.x, ge.y)
    g.rotate(time * ge.spd + ge.ph)
    g.strokeStyle = rgba(WARM, 0.3 * vm)
    g.lineWidth = lerp(2.4, 1.0, recede)
    if (!heavyBlur) {
      g.shadowColor = rgba(WARM, 0.3 * vm)
      g.shadowBlur = 14 * vm
    }
    g.beginPath()
    const ro = r
    const ri = r * 0.8
    for (let i = 0; i < ge.teeth * 2; i++) {
      const ang = (i / (ge.teeth * 2)) * Math.PI * 2
      const rr = i % 2 === 0 ? ro : ri
      const px = Math.cos(ang) * rr
      const py = Math.sin(ang) * rr
      if (i === 0) g.moveTo(px, py)
      else g.lineTo(px, py)
    }
    g.closePath()
    g.stroke()
    g.shadowBlur = 0
    g.strokeStyle = rgba(WARM, 0.22 * vm)
    g.lineWidth = 1
    g.beginPath()
    g.arc(0, 0, r * 0.62, 0, Math.PI * 2)
    g.stroke()
    g.beginPath()
    g.arc(0, 0, r * 0.2, 0, Math.PI * 2)
    g.stroke()
    for (let sp = 0; sp < 4; sp++) {
      const ang = (sp / 4) * Math.PI * 2
      g.beginPath()
      g.moveTo(Math.cos(ang) * r * 0.2, Math.sin(ang) * r * 0.2)
      g.lineTo(Math.cos(ang) * r * 0.62, Math.sin(ang) * r * 0.62)
      g.stroke()
    }
    const rg = g.createRadialGradient(0, 0, 0, 0, 0, r)
    rg.addColorStop(0, rgba(WARM, a * 0.9))
    rg.addColorStop(1, rgba(WARM, 0))
    g.fillStyle = rg
    g.beginPath()
    g.arc(0, 0, r, 0, Math.PI * 2)
    g.fill()
    g.restore()
  }
  g.restore()
  layerEnd(out, g, blur)
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  g.beginPath()
  g.moveTo(x + r, y)
  g.arcTo(x + w, y, x + w, y + h, r)
  g.arcTo(x + w, y + h, x, y + h, r)
  g.arcTo(x, y + h, x, y, r)
  g.arcTo(x, y, x + w, y, r)
  g.closePath()
}

export function drawSystem(g: CanvasRenderingContext2D, w: number, h: number, time: number, vis: number, codeCols: CodeCol[], archBox: ArchBox[]) {
  if (vis < 0.02) return
  const blur = Math.min((1 - vis) * 5.0, 5.0)
  const vm = 0.26 + 0.74 * vis
  const heavyBlur = blur > 1.5
  if (vis > 0.05) {
    g.save()
    g.strokeStyle = rgba(COLD, 0.03 * vis)
    g.lineWidth = 1
    const step = 52
    const gx0 = w * 0.46
    const gx1 = w * 0.97
    for (let x = gx0; x < gx1; x += step) {
      g.beginPath()
      g.moveTo(x, h * 0.12)
      g.lineTo(x, h * 0.9)
      g.stroke()
    }
    for (let y = h * 0.14; y < h * 0.9; y += step) {
      g.beginPath()
      g.moveTo(gx0, y)
      g.lineTo(gx1, y)
      g.stroke()
    }
    g.restore()
  }
  const out = g
  g = layerBegin(out, blur)
  g.save()
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.strokeStyle = rgba(COLD, 0.26 * vm)
  g.lineWidth = 1.3
  const link = (a: ArchBox, b: ArchBox, horizontal: boolean) => {
    const k = horizontal ? [b.cx, a.cy] : [a.cx, b.cy]
    g.beginPath()
    g.moveTo(a.cx, a.cy)
    g.lineTo(k[0], k[1])
    g.lineTo(b.cx, b.cy)
    g.stroke()
  }
  if (archBox.length) {
    link(archBox[0], archBox[1], true)
    link(archBox[0], archBox[2], false)
    link(archBox[3], archBox[1], false)
    link(archBox[2], archBox[3], true)
    const a = archBox[0]
    const b = archBox[1]
    const cphase = (time % 5.0) / 5.0
    const px = lerp(a.cx, b.cx, cphase)
    g.fillStyle = rgba(COLDB, 0.85 * vm)
    if (!heavyBlur) {
      g.shadowColor = rgba(COLD, 1)
      g.shadowBlur = 12 * vm
    }
    g.beginPath()
    g.arc(px, a.cy, 2.4, 0, Math.PI * 2)
    g.fill()
    g.shadowBlur = 0
  }
  for (const m of archBox) {
    g.strokeStyle = rgba(COLD, 0.55 * vm)
    g.lineWidth = 1.4
    if (!heavyBlur) {
      g.shadowColor = rgba(COLD, 0.4 * vm)
      g.shadowBlur = 12 * vm
    }
    roundRect(g, m.x, m.y, m.w, m.h, 6)
    g.stroke()
    g.shadowBlur = 0
    g.fillStyle = rgba(COLDD, 0.14 * vm)
    roundRect(g, m.x, m.y, m.w, m.h, 6)
    g.fill()
    g.font = `700 ${Math.max(10, Math.min(14, w * 0.0084))}px 'JetBrains Mono', 'Pretendard Variable', monospace`
    g.fillStyle = rgba(COLDB, 0.85 * vm)
    g.fillText(m.label, m.cx, m.cy)
  }
  g.textAlign = 'start'
  g.textBaseline = 'alphabetic'
  const fs = Math.max(10, Math.min(15, w * 0.009))
  g.font = `500 ${fs}px 'JetBrains Mono', 'Pretendard Variable', monospace`
  for (const col of codeCols) {
    const drift = (time * 0.6) % (col.lh * 2)
    for (let li = 0; li < col.lines.length; li++) {
      const y = col.y + li * col.lh - drift
      if (y < h * 0.1 || y > h * 0.92) continue
      const isKw = /^(const|function|class|return)/.test(col.lines[li].trim())
      const c = isKw ? COLD : DIM
      g.fillStyle = rgba(c, (isKw ? 0.55 : 0.34) * vm)
      if (isKw && !heavyBlur) {
        g.shadowColor = rgba(COLD, 0.5 * vm)
        g.shadowBlur = 8 * vm
      } else {
        g.shadowBlur = 0
      }
      g.fillText(col.lines[li], col.x, y)
    }
  }
  g.shadowBlur = 0
  g.restore()
  layerEnd(out, g, blur)
}

// ── 흐린 무리 ───────────────────────────────────────────────
// 톱니 · 코드처럼 한 무리가 같은 만큼 흐려질 땐, 맨 그림을 빈 층에 다 그린 뒤 그 층을 한 번만 흐려 얹는다
// (filter 를 건 채 그리면 선 · 글자 하나마다 흐림 층이 따로 생긴다).
let scratch: HTMLCanvasElement | null = null

function layerBegin(g: CanvasRenderingContext2D, blur: number): CanvasRenderingContext2D {
  if (blur <= 0.2) return g
  scratch ??= document.createElement('canvas')
  const { width, height } = g.canvas
  if (scratch.width !== width || scratch.height !== height) {
    scratch.width = width
    scratch.height = height
  }
  const c = scratch.getContext('2d')
  if (!c) return g
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, width, height)
  c.setTransform(g.getTransform())
  return c
}

function layerEnd(g: CanvasRenderingContext2D, layer: CanvasRenderingContext2D, blur: number) {
  if (layer === g) return
  // 캔버스 filter 의 흐림 반경은 변환(DPR 배율)을 따르지 않는다 — 원래 그리던 것과 같은 값 그대로
  g.save()
  g.setTransform(1, 0, 0, 1, 0, 0)
  g.filter = `blur(${blur.toFixed(1)}px)`
  g.drawImage(layer.canvas, 0, 0)
  g.restore()
}

export function drawSeam(g: CanvasRenderingContext2D, w: number, h: number, time: number, sf: number) {
  const fx = lerp(w * 0.49, w * 0.51, sf) + Math.sin(time * 0.5) * w * 0.006
  const band = w * 0.055
  const col = mix(WARM, COLD, sf)
  const gr = g.createLinearGradient(fx - band, 0, fx + band, 0)
  gr.addColorStop(0, rgba(col, 0))
  gr.addColorStop(0.5, rgba(col, 0.028))
  gr.addColorStop(1, rgba(col, 0))
  g.fillStyle = gr
  g.fillRect(fx - band, 0, band * 2, h)
  g.strokeStyle = rgba(col, 0.07)
  g.lineWidth = 1
  g.setLineDash([2, 7])
  g.beginPath()
  g.moveTo(fx, h * 0.15)
  g.lineTo(fx, h * 0.85)
  g.stroke()
  g.setLineDash([])
}

function setFilterQ(el: HTMLElement, b: number, state: WeakMap<HTMLElement, { fb: number; ty: number }>) {
  let st = state.get(el)
  if (!st) {
    st = { fb: -99, ty: -99 }
    state.set(el, st)
  }
  if (Math.abs(b - st.fb) >= 0.25 || b <= 0.04 !== st.fb <= 0.04) {
    el.style.filter = b > 0.04 ? `blur(${b.toFixed(2)}px)` : 'none'
    st.fb = b
  }
}

export function applyHero(
  el: HTMLElement | null,
  vis: number,
  dimEls: Array<HTMLElement | null>,
  extraBlur: number,
  opaMul: number,
  state: WeakMap<HTMLElement, { fb: number; ty: number }>,
) {
  if (!el) return
  const appear = ease(vis) * opaMul
  el.style.opacity = appear.toFixed(3)
  const b = (1 - vis) * 4.0 + extraBlur
  setFilterQ(el, b, state)
  let st = state.get(el)
  if (!st) {
    st = { fb: -99, ty: -99 }
    state.set(el, st)
  }
  const ty = lerp(18, 0, appear)
  if (Math.abs(ty - st.ty) >= 0.5) {
    el.style.transform = `translateY(-50%) translateY(${ty.toFixed(1)}px) translateZ(0)`
    st.ty = ty
  }
  el.style.setProperty('--rev', appear.toFixed(3))
  const db = lerp(1.4, 4.6, 1 - vis) + extraBlur
  for (const d of dimEls) {
    if (d) setFilterQ(d, db, state)
  }
}

export function setLabel(el: HTMLSpanElement | null, p: number, col: RGB, state: { lab: string; labA: number }, labels: { field: string; dev: string }) {
  if (!el) return
  const dist = Math.abs(p - 0.5) * 2
  const focus = ease(clamp((dist - 0.18) / 0.82, 0, 1))
  const txt = p < 0.5 ? labels.field : labels.dev
  // 쪽이 바뀌면 이름표가 흐려진 뒤(focus < 0.22) 바꾼다
  if ((txt !== state.lab && focus < 0.22) || state.lab === '') {
    state.lab = txt
    el.textContent = txt
  }
  const a = 0.32 + 0.68 * focus
  if (state.labA < 0 || Math.abs(a - state.labA) >= 0.02) {
    el.style.opacity = a.toFixed(3)
    el.style.filter = focus < 0.96 ? `blur(${((1 - focus) * 2.6).toFixed(2)}px)` : 'none'
    state.labA = a
  }
  el.style.color = rgba(col, 1)
  el.style.textShadow = `0 0 12px ${rgba(col, 0.45)}`
}
