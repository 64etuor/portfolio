// 캔버스 그림 — 판에 인쇄할 글자와 키 윗면의 각인 마스크.
// 각인은 색이 아니라 마스크(흰 = 각인, 검정 = 수지)다: 꺼진/켜진 색은 셰이더가 테마 · 키 색으로 고른다.

export type KeyIcon = 'film' | 'gantt' | 'scenes' | 'skills' | 'resume' | 'sun' | 'moon' | 'back' | 'open' | 'text'

export interface KeyFace {
  icon: KeyIcon
  /** 키 아래쪽 라벨(대문자로 찍힌다) */
  label?: string
  /** 왼쪽 위 작은 번호 */
  index?: string
  /** icon = 'text' 일 때 가운데 글자 */
  text?: string
  /** 쓸 수 없는 단추 — 인쇄를 흐리게 찍고, 눌리지 않는다 */
  disabled?: boolean
  /** 단추 밑 케이스에 인쇄되는 작은 글자(TV 단추) */
  caption?: string
}

export interface PrintCopy {
  eyebrow: string
  itsMe: string
  name: string
  tagline: string
  domain: string
  navLabel: string
}

export interface PrintColors {
  ink: string
  muted: string
  accent: string
  rim: string
}

export const FONT_MONO = "'JetBrains Mono', 'Pretendard Variable', monospace"
export const FONT_SERIF = "'Playfair Display', 'Noto Serif KR', 'Pretendard Variable', serif"

/** 앞으로 쓸 글꼴 — 캔버스는 로드되지 않은 글꼴을 조용히 대체하므로 먼저 받아 둔다. */
export async function loadFonts(): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts) return
  await Promise.all(
    [
      `400 16px ${FONT_MONO}`,
      `500 16px ${FONT_MONO}`,
      `600 16px ${FONT_MONO}`,
      `600 16px ${FONT_SERIF}`,
      `italic 500 16px ${FONT_SERIF}`,
    ].map((f) => document.fonts.load(f).catch(() => undefined)),
  )
}

/** 자간을 준 한 줄(캔버스 letterSpacing 은 브라우저마다 달라 글자마다 찍는다). */
function tracked(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, track: number, align: 'left' | 'right' = 'left') {
  const widths = [...text].map((ch) => ctx.measureText(ch).width)
  const total = widths.reduce((a, b) => a + b, 0) + track * Math.max(0, widths.length - 1)
  let cx = align === 'right' ? x - total : x
  ;[...text].forEach((ch, i) => {
    ctx.fillText(ch, cx, y)
    cx += widths[i] + track
  })
  return total
}

function trackedWidth(ctx: CanvasRenderingContext2D, text: string, track: number) {
  return [...text].reduce((a, ch) => a + ctx.measureText(ch).width, 0) + track * Math.max(0, [...text].length - 1)
}

function luminance(hex: string) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim())
  if (!m) return 0
  const n = parseInt(m[1], 16)
  return (0.2126 * ((n >> 16) & 255) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

export interface PrintLayout {
  w: number
  h: number
  r: number
  pad: number
  /** 아래 가장자리 각인 줄의 y(판 위에서부터 px) */
  engraveY: number
  /** 판 위쪽에 히어로를 새길 자리(없으면 키만) */
  hero?: HeroBox
}

/**
 * 강판 인쇄 — 제품의 각인처럼 아래 가장자리에 작은 글자 한 줄만 새긴다(이름 · 연도 / 주소).
 * 히어로 글자는 판이 아니라 화면의 진짜 글자(HTML)가 맡는다.
 */
export function drawPrint(canvas: HTMLCanvasElement, L: PrintLayout, copy: PrintCopy, c: PrintColors, scale: number) {
  canvas.width = Math.round(L.w * scale)
  canvas.height = Math.round(L.h * scale)
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, L.w, L.h)
  ctx.textBaseline = 'alphabetic'
  // 레이저 각인: 홈의 아래 턱이 빛을 받아 글자 밑에 가는 밝은 선(밝은 글자는 반대로 그늘)
  const inkLight = luminance(c.ink) > 0.5
  ctx.shadowColor = inkLight ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.55)'
  ctx.shadowOffsetY = 0.8 * scale
  ctx.fillStyle = c.ink
  ctx.globalAlpha = 0.62
  ctx.font = `600 9px ${FONT_MONO}`
  tracked(ctx, `${copy.name.toUpperCase()}  —  ${copy.eyebrow.toUpperCase()}`, L.pad + 6, L.engraveY, 2.6)
  ctx.font = `500 9px ${FONT_MONO}`
  tracked(ctx, copy.domain.toUpperCase(), L.w - L.pad - 6, L.engraveY, 2.2, 'right')
  ctx.globalAlpha = 1
}

/** 판 위의 히어로 자리(판 좌표 px, 왼쪽 위 기준) */
export type HeroBox = { x: number; y: number; w: number; h: number }

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const mixHex = (a: string, b: string, k: number) => {
  const pa = parseInt(a.replace('#', ''), 16)
  const pb = parseInt(b.replace('#', ''), 16)
  const ch = (sh: number) => Math.round(((pa >> sh) & 255) * (1 - k) + ((pb >> sh) & 255) * k)
  return `rgb(${ch(16)}, ${ch(8)}, ${ch(0)})`
}
/** 레이저가 막 지나간 자리의 빛 */
const HOT = '#ffb25c'

/** 글자를 넓이에 맞게 줄로 나눈다(낱말 단위) */
function wrapWords(ctx: CanvasRenderingContext2D, text: string, max: number, track: number) {
  const words = text.split(' ')
  const lines: string[] = []
  let line = ''
  for (const w of words) {
    const next = line ? `${line} ${w}` : w
    if (line && trackedWidth(ctx, next, track) > max) {
      lines.push(line)
      line = w
    } else line = next
  }
  if (line) lines.push(line)
  return lines
}

/**
 * 판 위쪽에 새기는 히어로 — PORTFOLIO · It's me. · 이름 · 한 줄.
 * reveal = 새기기 시작한 뒤 흐른 초(Infinity = 다 새겨진 모습). 글자마다 레이저가 지나가듯 뜨겁게 빛났다가
 * 식으며 각인으로 남는다. 다 새겨졌으면 true.
 */
export function drawHeroEngrave(canvas: HTMLCanvasElement, box: HeroBox, copy: PrintCopy, c: PrintColors, scale: number, reveal = Infinity): boolean {
  const W = Math.round(box.w * scale)
  const H = Math.round(box.h * scale)
  if (canvas.width !== W) canvas.width = W
  if (canvas.height !== H) canvas.height = H
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, box.w, box.h)
  ctx.textBaseline = 'alphabetic'
  const inkLight = luminance(c.ink) > 0.5
  const lip = inkLight ? 'rgba(0,0,0,0.5)' : 'rgba(255,255,255,0.6)'
  const COOL = 0.6
  let clock = 0.05
  let done = true

  // 한 줄을 글자마다 — step 초 간격으로 새긴다
  const line = (text: string, x: number, y: number, font: string, color: string, alpha: number, track: number, step: number) => {
    ctx.font = font
    let cx = x
    for (const ch of [...text]) {
      const wch = ctx.measureText(ch).width
      const p = clamp01((reveal - clock) / COOL)
      clock += step
      if (p < 1) done = false
      if (p > 0 && ch !== ' ') {
        const heat = 1 - p * p * (3 - 2 * p)
        ctx.globalAlpha = alpha * Math.min(1, p * 5) + (1 - alpha) * heat
        ctx.fillStyle = heat > 0.01 ? mixHex(color, HOT, heat) : color
        if (heat > 0.01) {
          ctx.shadowColor = `rgba(255, 150, 60, ${(0.9 * heat).toFixed(3)})`
          ctx.shadowBlur = 10 * heat * scale
          ctx.shadowOffsetY = 0
        } else {
          ctx.shadowColor = lip
          ctx.shadowBlur = 0
          ctx.shadowOffsetY = 0.9 * scale
        }
        ctx.fillText(ch, cx, y)
      }
      cx += wch + track
    }
    ctx.shadowColor = 'transparent'
    ctx.globalAlpha = 1
    return cx - track - x
  }

  const ink = c.ink.startsWith('#') ? c.ink : '#222222'
  const muted = c.muted.startsWith('#') ? c.muted : ink
  const accent = c.accent.startsWith('#') ? c.accent : ink
  // 캔버스는 상자 자체 — 왼쪽 위가 0,0
  const x = 0
  const w = box.w
  let y = 26
  // PORTFOLIO ———
  const ew = line(copy.eyebrow.toUpperCase(), x, y, `600 12px ${FONT_MONO}`, muted, 0.85, 5, 0.025)
  if (reveal - clock > -0.1) {
    const k = clamp01((reveal - clock + 0.1) / 0.4)
    ctx.globalAlpha = 0.55
    ctx.fillStyle = muted
    ctx.fillRect(x + ew + 14, y - 4.5, 48 * k, 1.2)
    ctx.globalAlpha = 1
  } else done = false
  clock += 0.12
  // It's me.
  y += 52
  line(copy.itsMe, x, y, `italic 500 40px ${FONT_SERIF}`, accent, 0.95, 0.5, 0.07)
  clock += 0.1
  // 이름 — 넓이에 맞게 줄을 나눈다
  ctx.font = `600 78px ${FONT_SERIF}`
  const names = wrapWords(ctx, copy.name, w, 0)
  y += 14
  for (const n of names) {
    y += 74
    line(n, x - 2, y, `600 78px ${FONT_SERIF}`, ink, 0.9, 0, 0.075)
  }
  clock += 0.1
  // 태그라인
  ctx.font = `500 14px ${FONT_MONO}`
  wrapWords(ctx, copy.tagline, w, 0).forEach((t, i) => {
    y += i === 0 ? 40 : 22
    line(t, x, y, `500 14px ${FONT_MONO}`, muted, 0.85, 0, 0.018)
  })
  return done
}

// 16 칸 상자 위의 선 아이콘(랜딩의 기존 아이콘과 같은 모양)
type IconStroke = { d: string; fill?: boolean }
const ICONS: Record<Exclude<KeyIcon, 'text'>, IconStroke[]> = {
  film: [{ d: 'M5 3.2 L12.5 8 L5 12.8 Z', fill: true }],
  gantt: [{ d: 'M3 4 H10 M3 8 H13 M3 12 H7' }],
  scenes: [
    { d: 'M3.1 2.5 H6.4 Q7 2.5 7 3.1 V6.4 Q7 7 6.4 7 H3.1 Q2.5 7 2.5 6.4 V3.1 Q2.5 2.5 3.1 2.5 Z' },
    { d: 'M9.6 2.5 H12.9 Q13.5 2.5 13.5 3.1 V6.4 Q13.5 7 12.9 7 H9.6 Q9 7 9 6.4 V3.1 Q9 2.5 9.6 2.5 Z' },
    { d: 'M3.1 9 H6.4 Q7 9 7 9.6 V12.9 Q7 13.5 6.4 13.5 H3.1 Q2.5 13.5 2.5 12.9 V9.6 Q2.5 9 3.1 9 Z' },
    { d: 'M9.6 9 H12.9 Q13.5 9 13.5 9.6 V12.9 Q13.5 13.5 12.9 13.5 H9.6 Q9 13.5 9 12.9 V9.6 Q9 9 9.6 9 Z' },
  ],
  skills: [{ d: 'M8 2 L14 5.4 L8 8.8 L2 5.4 Z' }, { d: 'M2.4 9.3 L8 12.6 L13.6 9.3' }],
  resume: [{ d: 'M4 2.3 H9.5 L12.7 5.5 V13.7 H4 Z' }, { d: 'M6 8 H11 M6 10.6 H11' }],
  sun: [
    { d: 'M8 5.2 A2.8 2.8 0 1 1 7.99 5.2 Z' },
    { d: 'M8 1.2 V2.8 M8 13.2 V14.8 M1.2 8 H2.8 M13.2 8 H14.8 M3.2 3.2 L4.3 4.3 M11.7 11.7 L12.8 12.8 M3.2 12.8 L4.3 11.7 M11.7 4.3 L12.8 3.2' },
  ],
  moon: [{ d: 'M11.8 10.4 A5.4 5.4 0 1 1 6.6 2.6 A4.3 4.3 0 0 0 11.8 10.4 Z' }],
  back: [{ d: 'M8.5 3.5 L4 8 L8.5 12.5 M4.5 8 H13' }],
  open: [{ d: 'M6.5 3.5 H12.5 V9.5 M12.5 3.5 L4 12' }],
}

/**
 * 키 윗면 각인 마스크 — `w` · `h` = 윗면 평면 크기(px). 흰색이 각인.
 * 라벨이 있으면 아이콘은 위로 올라가고 라벨이 아래에 선다.
 */
export function drawLegend(canvas: HTMLCanvasElement, w: number, h: number, face: KeyFace, scale = 4) {
  canvas.width = Math.round(w * scale)
  canvas.height = Math.round(h * scale)
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, w, h)
  const ink = face.disabled ? '#303030' : '#fff'
  ctx.fillStyle = ink
  ctx.strokeStyle = ink
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // 알약 키: 왼쪽 끝에 아이콘, 그 옆에 라벨, 오른쪽 끝에 「•••」(참고 시안의 문법)
  if (w / h > 2 && face.icon !== 'text') {
    const size = h * 0.36
    const ix = h / 2
    const k = size / 16
    ctx.save()
    ctx.translate(ix - size / 2, h / 2 - size / 2)
    ctx.scale(k, k)
    ctx.lineWidth = 1.5
    for (const s of ICONS[face.icon]) {
      const p = new Path2D(s.d)
      if (s.fill) ctx.fill(p)
      else ctx.stroke(p)
    }
    ctx.restore()
    if (face.label) {
      const px = Math.max(11, Math.min(16, h * 0.19))
      ctx.font = `400 ${px}px ${FONT_MONO}`
      ctx.textBaseline = 'middle'
      ctx.textAlign = 'left'
      const text = face.label.toUpperCase()
      const tw = trackedWidth(ctx, text, px * 0.16)
      tracked(ctx, text, w / 2 - tw / 2, h / 2 + 1, px * 0.16)
    }
    const dr = Math.max(1.6, h * 0.032)
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.arc(w - h * 0.5 - (1 - i) * dr * 3.2, h / 2, dr, 0, Math.PI * 2)
      ctx.fill()
    }
    return
  }

  const hasLabel = Boolean(face.label)
  const cy = hasLabel ? h * 0.42 : h * 0.5

  if (face.icon === 'text') {
    ctx.font = `500 ${Math.round(Math.min(w, h) * 0.3)}px ${FONT_MONO}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(face.text ?? '', w / 2, cy + 1)
  } else {
    const size = Math.min(w, h) * (hasLabel ? 0.3 : 0.44)
    const k = size / 16
    ctx.save()
    ctx.translate(w / 2 - size / 2, cy - size / 2)
    ctx.scale(k, k)
    ctx.lineWidth = 1.35
    for (const s of ICONS[face.icon]) {
      const p = new Path2D(s.d)
      if (s.fill) ctx.fill(p)
      else ctx.stroke(p)
    }
    ctx.restore()
  }

  if (face.label) {
    const px = Math.max(9, Math.min(12.5, w * 0.085))
    ctx.font = `500 ${px}px ${FONT_MONO}`
    ctx.textBaseline = 'alphabetic'
    ctx.textAlign = 'left'
    const text = face.label.toUpperCase()
    const tw = trackedWidth(ctx, text, px * 0.14)
    tracked(ctx, text, w / 2 - tw / 2, h * 0.8, px * 0.14)
  }
  if (face.index) {
    ctx.font = `500 ${Math.max(8, w * 0.062)}px ${FONT_MONO}`
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
    ctx.globalAlpha = 0.75
    ctx.fillText(face.index, w * 0.1, h * 0.1)
    ctx.globalAlpha = 1
  }
}

export interface ModuleMeta {
  id: string
  index: string
  title: string
  sub: string
  tone: string
  /** TV 에 띄울 주소 */
  src: string
}

export interface ModuleLayout {
  w: number
  h: number
  r: number
  screen: { x: number; y: number; w: number; h: number }
  /** 아래 띠(제목 · 스피커 · 키) */
  strip: { x: number; y: number; w: number; h: number }
  /** 키가 시작하는 x(그 왼쪽까지 글자) */
  keysX: number
  narrow: boolean
}

/** 모듈 판(판의 뒷면) 인쇄 — TV 베젤 · 제목 · 전원 등 · 스피커 그릴. `power` = 0..1 전원 등 밝기. */
export function drawModulePrint(canvas: HTMLCanvasElement, L: ModuleLayout, meta: ModuleMeta, c: PrintColors, scale: number, power: number) {
  canvas.width = Math.round(L.w * scale)
  canvas.height = Math.round(L.h * scale)
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, L.w, L.h)
  const g = ctx.createLinearGradient(0, 0, L.w, L.h)
  g.addColorStop(0, c.rim)
  g.addColorStop(1, 'rgba(255,255,255,0.08)')
  ctx.strokeStyle = g
  ctx.lineWidth = 1.2
  roundRect(ctx, 0.8, 0.8, L.w - 1.6, L.h - 1.6, L.r - 0.8)
  ctx.stroke()
  const S = L.screen
  ctx.fillStyle = 'rgba(10,11,13,0.9)'
  roundRect(ctx, S.x - 6, S.y - 6, S.w + 12, S.h + 12, 16)
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.16)'
  ctx.lineWidth = 1
  roundRect(ctx, S.x - 6.5, S.y - 6.5, S.w + 13, S.h + 13, 16.5)
  ctx.stroke()
  const st = L.strip
  const cy = st.y + st.h / 2
  ctx.beginPath()
  ctx.arc(st.x + 6, cy - (L.narrow ? 9 : 10), 4, 0, Math.PI * 2)
  ctx.fillStyle = power > 0.5 ? meta.tone : c.muted
  ctx.globalAlpha = 0.35 + 0.65 * power
  ctx.fill()
  if (power > 0.5) {
    ctx.shadowColor = meta.tone
    ctx.shadowBlur = 10
    ctx.fill()
    ctx.shadowBlur = 0
  }
  ctx.globalAlpha = 1
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = c.muted
  ctx.font = `500 ${L.narrow ? 9.5 : 11}px ${FONT_MONO}`
  tracked(ctx, `${meta.index} — CH`, st.x + 18, cy - 6, 2.5)
  ctx.fillStyle = c.ink
  const titlePx = L.narrow ? 15 : 22
  ctx.font = `600 ${titlePx}px ${FONT_MONO}`
  const tw = tracked(ctx, meta.title.toUpperCase(), st.x, cy + (L.narrow ? 13 : 17), L.narrow ? 1.5 : 2.5)
  if (!L.narrow) {
    ctx.fillStyle = c.muted
    ctx.font = `500 13px ${FONT_MONO}`
    ctx.fillText(meta.sub, st.x + tw + 22, cy + 16, Math.max(40, L.keysX - st.x - tw - 140))
  }
  const gx1 = L.keysX - 22
  const cols = L.narrow ? 6 : 14
  ctx.fillStyle = c.muted
  ctx.globalAlpha = 0.45
  for (let i = 0; i < cols; i++)
    for (let j = 0; j < 4; j++) {
      ctx.beginPath()
      ctx.arc(gx1 - i * 7, cy - 10.5 + j * 7, 1.4, 0, Math.PI * 2)
      ctx.fill()
    }
  ctx.globalAlpha = 1
}
