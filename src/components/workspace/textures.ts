// 작업실의 그림 — 재질(나무결 · 마루 · 회벽 · 코르크)과 물건 위의 「미리보기」(모니터 대기 화면 · 간트 포스터 ·
// 이력서 · 체크리스트). 미리보기는 실제 페이지가 아니라 그 물건이 무엇인지 알아보게 하는 인쇄물이다 — 다가가면
// 그 자리에 실제 페이지(iframe)가 켜진다.

import * as THREE from 'three'
import { canvas, FONT_MONO, FONT_SERIF, rng } from '@/lib/desk/canvas'

/** 캔버스 → 텍스처(색 그림이면 sRGB, 노멀 · 거칠기 같은 값 그림이면 선형). repeat 을 주면 반복해 깐다. */
export function tex(c: HTMLCanvasElement, srgb = true, repeat?: [number, number], anisotropy = 16) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.anisotropy = anisotropy
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(...repeat)
  }
  return t
}

const drawn = new Map<string, unknown>()

/**
 * 같은 인자 → 같은 그림인 그리기를 탭에 한 번만 — 작업실을 떠났다 돌아오면 엔진은 새로 서지만 그림은 다시 그리지 않는다.
 * 돌려준 캔버스 · 바이트는 여럿이 함께 쓰므로 받은 쪽은 고치지 않는다(텍스처로 감싸 읽기만).
 */
export function once<A extends (string | number | undefined)[], R>(name: string, draw: (...a: A) => R) {
  return (...a: A): R => {
    // 메모리가 작다고 알리는 기기는 담아 두지 않는다(엔진도 멈춰 두지 않는다 — parked.canPark)
    if (lowMemory()) return draw(...a)
    const key = name + ':' + a.join(',')
    if (!drawn.has(key)) drawn.set(key, draw(...a))
    return drawn.get(key) as R
  }
}
const lowMemory = () => {
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory
  return mem !== undefined && mem < 4
}
/** 담아 둔 그림을 버린다 — 멈춰 둔 방을 치울 때(자기 WebGL 을 쓰는 페이지 · 오래 떠남) 메모리를 함께 놓는다 */
export function forgetDrawings() {
  drawn.clear()
}

// ── 재질 ─────────────────────────────────────────────────────

/** 나무결 — 세로로 긴 판재(결은 가로). base · 결 색. */
function woodGrain(w: number, h: number, base: string, grain: string, seed = 7) {
  const c = canvas(w, h)
  const ctx = c.getContext('2d')!
  const r = rng(seed)
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  // 넓은 색 얼룩(심재 · 변재)
  for (let i = 0; i < 14; i++) {
    const y = r() * h
    const g = ctx.createLinearGradient(0, y - 60, 0, y + 60)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(0.5, r() > 0.5 ? 'rgba(60,30,10,0.08)' : 'rgba(255,230,200,0.07)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, y - 60, w, 120)
  }
  // 결: 느리게 굽이치는 가는 선 수백 줄
  ctx.lineCap = 'round'
  for (let i = 0; i < 260; i++) {
    const y0 = r() * h
    const amp = 2 + r() * 9
    const f = 0.002 + r() * 0.006
    const ph = r() * 10
    ctx.strokeStyle = grain
    ctx.globalAlpha = 0.04 + r() * 0.16
    ctx.lineWidth = 0.6 + r() * 1.8
    ctx.beginPath()
    for (let x = 0; x <= w; x += 8) {
      const y = y0 + Math.sin(x * f + ph) * amp + Math.sin(x * f * 3.1 + ph * 2) * amp * 0.25
      if (x === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  // 옹이 두엇
  for (let i = 0; i < 2; i++) {
    const x = r() * w
    const y = r() * h
    for (let k = 0; k < 7; k++) {
      ctx.globalAlpha = 0.08
      ctx.strokeStyle = grain
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.ellipse(x, y, 6 + k * 5, 2 + k * 1.6, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
  }
  ctx.globalAlpha = 1
  return c
}
export const drawWood = once('wood', woodGrain)

/** 마루 — 긴 판재를 엇갈려 깐다. */
export const drawPlanks = once('planks', (w: number, h: number) => {
  const c = canvas(w, h)
  const ctx = c.getContext('2d')!
  const r = rng(31)
  const rows = 8
  const ph = h / rows
  const tones = ['#7a5a3f', '#6f5038', '#84624a', '#755640', '#6a4b34']
  for (let j = 0; j < rows; j++) {
    let x = -r() * w * 0.5
    while (x < w) {
      const len = w * (0.35 + r() * 0.4)
      // 마루 판 하나하나는 그 자리에서만 쓴다 — 담아 두지 않는다
      const wood = woodGrain(256, 64, tones[Math.floor(r() * tones.length)], '#3b2617', Math.floor(r() * 1000) + 1)
      ctx.drawImage(wood, x, j * ph, len, ph)
      ctx.fillStyle = 'rgba(20,12,6,0.55)'
      ctx.fillRect(x, j * ph, 1.5, ph)
      x += len
    }
    ctx.fillStyle = 'rgba(20,12,6,0.6)'
    ctx.fillRect(0, j * ph, w, 1.5)
  }
  return c
})

/** 회벽 — 아주 고운 얼룩과 모래알. 거칠기 · 범프 겸용(회색조). */
export const drawPlaster = once('plaster', (size: number) => {
  const c = canvas(size, size)
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(size, size)
  const r = rng(5)
  // 저주파 얼룩(값 격자 보간) + 고주파 모래
  const G = 16
  const grid = Array.from({ length: (G + 1) * (G + 1) }, () => r())
  const at = (i: number, j: number) => grid[(j % G) * (G + 1) + (i % G)]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * G
      const fy = (y / size) * G
      const i = Math.floor(fx)
      const j = Math.floor(fy)
      const tx = fx - i
      const ty = fy - j
      const sx = tx * tx * (3 - 2 * tx)
      const sy = ty * ty * (3 - 2 * ty)
      const v = at(i, j) * (1 - sx) * (1 - sy) + at(i + 1, j) * sx * (1 - sy) + at(i, j + 1) * (1 - sx) * sy + at(i + 1, j + 1) * sx * sy
      const n = 226 + v * 14 + (r() - 0.5) * 12
      const o = (y * size + x) * 4
      img.data[o] = img.data[o + 1] = img.data[o + 2] = Math.max(0, Math.min(255, n))
      img.data[o + 3] = 255
    }
  ctx.putImageData(img, 0, 0)
  return c
})

/** 코르크 알갱이의 세 가지 색(짙은 갈색 · 밝은 황갈 · 아주 짙은 갈색)과 가장 옅은 진하기 — 진하기는 여기서 +0.4 까지 */
const CORK_GRAIN = [
  ['92,58,28', 0.25],
  ['214,168,118', 0.2],
  ['60,36,16', 0.3],
] as const
/** 진하기를 몇 단으로 나눠 묶어 칠하나 */
const CORK_LEVELS = 8

/** 코르크 — 갈색 알갱이(넓이 9px² 마다 하나). 알갱이 하나씩 칠하면 수만 번 색을 바꿔 칠해 느리다 —
 *  색 · 진하기(8단)가 같은 알갱이를 한 길로 모아 24번에 칠한다(같은 씨앗 · 같은 자리, 겹친 같은 묶음끼리만 덧칠되지 않는다) */
export const drawCork = once('cork', (w: number, h: number) => {
  const c = canvas(w, h)
  const ctx = c.getContext('2d')!
  const r = rng(11)
  ctx.fillStyle = '#b48558'
  ctx.fillRect(0, 0, w, h)
  const paths = Array.from({ length: CORK_GRAIN.length * CORK_LEVELS }, () => new Path2D())
  for (let i = 0; i < (w * h) / 9; i++) {
    const x = r() * w
    const y = r() * h
    const s = 0.6 + r() * 2.4
    const v = r()
    const kind = v < 0.45 ? 0 : v < 0.8 ? 1 : 2
    const level = Math.min(CORK_LEVELS - 1, Math.floor(r() * CORK_LEVELS))
    paths[kind * CORK_LEVELS + level].rect(x, y, s, s * (0.6 + r()))
  }
  CORK_GRAIN.forEach(([rgb, alpha], kind) => {
    for (let level = 0; level < CORK_LEVELS; level++) {
      ctx.fillStyle = `rgba(${rgb},${alpha + ((level + 0.5) / CORK_LEVELS) * 0.4})`
      ctx.fill(paths[kind * CORK_LEVELS + level])
    }
  })
  return c
})

/** 물건 밑의 접지 그늘 — 가운데 짙고 둘레로 사라지는 둥근 얼룩(알파). */
export const drawBlob = once('blob', (size: number = 128) => {
  const c = canvas(size, size)
  const ctx = c.getContext('2d')!
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(0,0,0,1)')
  g.addColorStop(0.45, 'rgba(0,0,0,0.55)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return c
})

// ── 미리보기 인쇄물 ─────────────────────────────────────────

/**
 * 모니터 대기 화면 — 흑백 시절 데스크톱: 점 무늬 바탕, 위 메뉴 막대, 가운데 창 하나(필름 파일). 4:3.
 */
export function drawScreen(c: HTMLCanvasElement, label: string, hint: string) {
  const w = 1024
  const h = 768
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  // 점 무늬 바탕(50% 회색 디더) — 4px 칸에 2px 점, 줄마다 엇갈린다. 8px 무늬 한 장을 깔아 한 번에 칠한다(점마다 칠하면 수만 번)
  ctx.fillStyle = '#c9cbc4'
  ctx.fillRect(0, 0, w, h)
  const tile = canvas(8, 8)
  const tg = tile.getContext('2d')!
  tg.fillStyle = '#8f928a'
  for (const [x, y] of [
    [0, 0],
    [4, 0],
    [2, 4],
    [6, 4],
  ])
    tg.fillRect(x, y, 2, 2)
  ctx.fillStyle = ctx.createPattern(tile, 'repeat') ?? '#acaea7'
  ctx.fillRect(0, 0, w, h)
  // 메뉴 막대
  ctx.fillStyle = '#f4f4ef'
  ctx.fillRect(0, 0, w, 40)
  ctx.fillStyle = '#111'
  ctx.fillRect(0, 40, w, 2)
  ctx.font = `600 20px ${FONT_MONO}`
  ctx.textBaseline = 'middle'
  ctx.fillText('◆', 22, 21)
  ctx.font = `500 18px ${FONT_MONO}`
  ;['File', 'Edit', 'View', 'Film'].forEach((t, i) => ctx.fillText(t, 70 + i * 92, 21))
  ctx.textAlign = 'right'
  ctx.fillText('YP', w - 24, 21)
  ctx.textAlign = 'left'
  // 창
  const wx = 212
  const wy = 168
  const ww = 600
  const wh = 380
  ctx.fillStyle = '#111'
  ctx.fillRect(wx + 8, wy + 8, ww, wh)
  ctx.fillStyle = '#f4f4ef'
  ctx.fillRect(wx, wy, ww, wh)
  ctx.strokeStyle = '#111'
  ctx.lineWidth = 3
  ctx.strokeRect(wx, wy, ww, wh)
  // 제목 막대(가로 줄무늬)
  for (let i = 0; i < 6; i++) ctx.fillRect(wx + 8, wy + 10 + i * 5, ww - 16, 2)
  const tl = label.toUpperCase()
  ctx.font = `600 20px ${FONT_MONO}`
  const tw = ctx.measureText(tl).width + 28
  ctx.fillStyle = '#f4f4ef'
  ctx.fillRect(wx + ww / 2 - tw / 2, wy + 6, tw, 34)
  ctx.fillStyle = '#111'
  ctx.textAlign = 'center'
  ctx.fillText(tl, wx + ww / 2, wy + 24)
  ctx.fillRect(wx, wy + 44, ww, 3)
  // 재생 아이콘 + 안내
  ctx.beginPath()
  ctx.arc(wx + ww / 2, wy + 190, 62, 0, Math.PI * 2)
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(wx + ww / 2 - 20, wy + 160)
  ctx.lineTo(wx + ww / 2 + 32, wy + 190)
  ctx.lineTo(wx + ww / 2 - 20, wy + 220)
  ctx.closePath()
  ctx.fill()
  ctx.font = `500 19px ${FONT_MONO}`
  ctx.fillText(hint, wx + ww / 2, wy + 310)
  ctx.textAlign = 'left'
}

/** 벽의 간트 포스터 — 흰 인쇄지, 머리글, 연도 눈금, 색 막대. 16:9. */
export function drawGantt(c: HTMLCanvasElement, title: string, kicker: string) {
  const w = 1600
  const h = 900
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#f7f5f0'
  ctx.fillRect(0, 0, w, h)
  const r = rng(23)
  ctx.fillStyle = '#8a857c'
  ctx.font = `500 20px ${FONT_MONO}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(kicker.toUpperCase().split('').join(' '), 90, 120)
  ctx.fillStyle = '#16161a'
  ctx.font = `600 64px ${FONT_SERIF}`
  ctx.fillText(title, 86, 196)
  ctx.fillStyle = '#16161a'
  ctx.fillRect(90, 232, w - 180, 3)
  // 연도 눈금
  const x0 = 330
  const x1 = w - 90
  const years = 7
  ctx.font = `500 22px ${FONT_MONO}`
  for (let i = 0; i <= years; i++) {
    const x = x0 + ((x1 - x0) * i) / years
    ctx.fillStyle = '#e4e0d7'
    ctx.fillRect(x, 260, 2, h - 330)
    if (i < years) {
      ctx.fillStyle = '#6d685f'
      ctx.fillText(String(2020 + i), x + 10, 290)
    }
  }
  // 줄 · 막대
  const colors = ['#e8714f', '#3d8bff', '#8a6cff', '#3fae63', '#f0a623']
  const rows = 9
  for (let j = 0; j < rows; j++) {
    const y = 330 + j * 56
    ctx.fillStyle = '#c9c4ba'
    ctx.fillRect(90, y + 12, 140 + r() * 70, 8)
    ctx.fillRect(90, y + 28, 70 + r() * 60, 6)
    const col = colors[j % colors.length]
    const s = x0 + r() * (x1 - x0) * 0.62
    const len = 90 + r() * (x1 - s - 90) * 0.7
    ctx.fillStyle = col
    ctx.globalAlpha = 0.92
    ctx.beginPath()
    ctx.roundRect(s, y + 6, len, 30, 6)
    ctx.fill()
    ctx.globalAlpha = 1
    if (r() > 0.45) {
      ctx.fillStyle = '#16161a'
      ctx.save()
      ctx.translate(s + len + 22, y + 21)
      ctx.rotate(Math.PI / 4)
      ctx.fillRect(-7, -7, 14, 14)
      ctx.restore()
    }
  }
  // 오늘 선
  const today = x0 + (x1 - x0) * 0.93
  ctx.strokeStyle = '#3d8bff'
  ctx.setLineDash([10, 8])
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(today, 250)
  ctx.lineTo(today, h - 70)
  ctx.stroke()
  ctx.setLineDash([])
}

/** 이력서 한 장 — 이름 머리글 · 구획 · 회색 줄(글자 자리). A4 세로. */
export function drawResume(c: HTMLCanvasElement, name: string, heading: string) {
  const w = 1050
  const h = 1485
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fbfaf6'
  ctx.fillRect(0, 0, w, h)
  const r = rng(41)
  const m = 110
  ctx.fillStyle = '#16161a'
  ctx.font = `600 66px ${FONT_SERIF}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(name, m, 200)
  ctx.fillStyle = '#b4532f'
  ctx.font = `500 22px ${FONT_MONO}`
  ctx.fillText(heading.toUpperCase().split('').join(' '), m + 2, 250)
  ctx.fillStyle = '#16161a'
  ctx.fillRect(m, 285, w - m * 2, 3)
  let y = 350
  for (let sct = 0; sct < 4; sct++) {
    ctx.fillStyle = '#16161a'
    ctx.fillRect(m, y, 120 + r() * 60, 12)
    y += 44
    const lines = 4 + Math.floor(r() * 4)
    for (let i = 0; i < lines; i++) {
      ctx.fillStyle = '#cfcac0'
      ctx.fillRect(m, y, 160, 8)
      ctx.fillRect(m + 210, y, (w - m * 2 - 210) * (0.55 + r() * 0.45), 8)
      y += 30
    }
    y += 46
  }
}

/** 클립보드의 점검표(/skills 와 같은 양식) — 제목 · 오른쪽 위 칸(펜 글씨) · 굵은 괘선 · 줄마다 점 눈금과 펜 체크. */
export function drawChecklist(c: HTMLCanvasElement, heading: string) {
  const w = 900
  const h = 1200
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  const INK = '#16161a'
  const PEN = '#1d3f94'
  ctx.fillStyle = '#fbfaf3'
  ctx.fillRect(0, 0, w, h)
  // 모눈
  ctx.strokeStyle = 'rgba(80,120,170,0.12)'
  ctx.lineWidth = 1.5
  for (let x = 0; x < w; x += 36) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }
  for (let y = 0; y < h; y += 36) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }
  const r = rng(77)
  const m = 80
  // 제목
  ctx.fillStyle = INK
  ctx.font = `600 54px ${FONT_SERIF}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(heading, m, 230)
  // 오른쪽 위 칸 2 × 2 — 칸 이름 막대 + 펜으로 써 넣은 값(구불한 획)
  const bx = w - m - 260
  const by = 120
  ctx.strokeStyle = INK
  ctx.lineWidth = 2
  ctx.strokeRect(bx, by, 260, 140)
  ctx.beginPath()
  ctx.moveTo(bx + 130, by)
  ctx.lineTo(bx + 130, by + 140)
  ctx.moveTo(bx, by + 70)
  ctx.lineTo(bx + 260, by + 70)
  ctx.stroke()
  for (let k = 0; k < 4; k++) {
    const cx = bx + (k % 2) * 130 + 14
    const cy = by + Math.floor(k / 2) * 70
    ctx.fillStyle = '#bdb8ad'
    ctx.fillRect(cx, cy + 12, 34, 6)
    ctx.strokeStyle = PEN
    ctx.lineWidth = 3
    ctx.beginPath()
    for (let t = 0; t <= 1; t += 0.05) {
      const x = cx + t * (50 + r() * 40)
      const y = cy + 46 + Math.sin(t * 18 + k) * 7
      if (t === 0) ctx.moveTo(x, y)
      else ctx.lineTo(x, y)
    }
    ctx.stroke()
  }
  // 굵은 괘선 · 표 머리
  ctx.fillStyle = INK
  ctx.fillRect(m, 290, w - m * 2, 5)
  ctx.fillStyle = '#bdb8ad'
  for (const x of [m + 4, m + 70, m + 330, w - m - 150, w - m - 44]) ctx.fillRect(x, 318, 34, 6)
  ctx.fillStyle = INK
  ctx.fillRect(m, 340, w - m * 2, 2)
  // 줄: 번호 · 영역 이름 · 작업 목록 · 점 눈금 · 체크
  let y = 420
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = '#9b968c'
    ctx.fillRect(m + 4, y - 22, 22, 8)
    ctx.fillStyle = INK
    ctx.fillRect(m + 70, y - 34, 90 + r() * 60, 22)
    ctx.fillStyle = '#cfcac0'
    ctx.fillRect(m + 70, y + 2, 120 + r() * 40, 8)
    ctx.fillRect(m + 330, y - 20, 140 + r() * 90, 8)
    const lit = [4, 7, 5, 3][i]
    for (let d = 0; d < 7; d++) {
      ctx.beginPath()
      ctx.arc(w - m - 190 + d * 16, y - 16, 5, 0, Math.PI * 2)
      ctx.fillStyle = d < lit ? INK : '#dcd8cf'
      ctx.fill()
    }
    ctx.strokeStyle = INK
    ctx.lineWidth = 2.5
    ctx.strokeRect(w - m - 44, y - 34, 26, 26)
    ctx.beginPath()
    ctx.moveTo(w - m - 39, y - 22)
    ctx.lineTo(w - m - 32, y - 13)
    ctx.lineTo(w - m - 12, y - 44)
    ctx.strokeStyle = PEN
    ctx.lineWidth = 4.5
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke()
    ctx.fillStyle = '#dcd8cf'
    ctx.fillRect(m, y + 54, w - m * 2, 2)
    y += 140
  }
  // 합계(두 줄 밑줄)
  ctx.fillStyle = INK
  ctx.fillRect(w - m - 150, y + 6, 150, 2)
  ctx.fillRect(w - m - 150, y + 12, 150, 2)
}

// ── 창 밖 ────────────────────────────────────────────────────

/**
 * 창 밖 평면(창 뒤 90 cm, -160..160 × -110..110)에서 실제로 보이는 칸만 굽는다.
 * 화면 비율 넷(wide · hd · tall · 폰) × 첫 비행 · 시차 네 모서리 · 끌어 돌리기 끝 · 모든 영역 · 크게 보기 · 시 · 프린터를 돌며
 * 창 구멍(54 × 82, 벽 두께 16)으로 보인 범위가 x −50‥94 · y −92‥49 — 사방 14 cm(돌리기 여유 · 가장 큰 흐림 3σ ≈ 9 cm 의 번짐)를 더했다.
 * 창 · 벽 두께 · 평면 거리 · 카메라 자리가 바뀌면 다시 잰다(docs/experiments/2026-12-25-city-view-crop.md).
 */
export const CITY_RECT = { x0: -64, x1: 108, y0: -106, y1: 62 }
/** 평면 1 cm → 픽셀. 둘러보기에선 화면이 ~3.6 px/cm, 창 가까운 영역(보드 · 장면)에선 ~14 px/cm 로 본다 */
const CITY_S = 6

/**
 * 창 밖 풍경의 층 — 색이 아니라 「모양」만 굽는다(색은 하늘 셰이더가 시간대에 맞춰 입힌다). 행은 위에서 아래로(셰이더가 뒤집어 읽는다).
 *
 * layers  R 먼 스카이라인(흐린 실루엣) · G 가까운 건물 · B 가까운 건물 면 음영(층 띠 · 난간 포함)
 *         A 창(0 없음 · .5 꺼진 유리 · .85 커튼 · 블라인드로 가린 불빛 · 1 켜진 방) — 꺼진 유리 자리의 B 는 그 창의 비침 세기
 * near    R 바로 앞 나무 수관(초점 밖이라 흐림) · G 먼 건물의 켜진 창 점 · B 잎 덩어리 음영 · A 항공 장애등(붉은 점과 번짐)
 *
 * 실내에서 창 밖은 초점이 맞지 않는다 — 층마다 다르게 흐려서(먼 것 · 앞 나무는 많이) 깊이가 생긴다.
 * 흐림은 층마다 따로 읽지 않고 채널 색으로 그려 검은 판 위에 더한다(lighter) — 읽어 오기는 판 셋뿐.
 */
function cityView(seed: number) {
  const { x0: RX0, x1: RX1, y0: RY0, y1: RY1 } = CITY_RECT
  const S = CITY_S
  const W = (RX1 - RX0) * S
  const H = (RY1 - RY0) * S
  const X = (x: number) => (x - RX0) * S
  const Y = (y: number) => (RY1 - y) * S
  const r = rng(seed)
  const between = (a: number, b: number) => a + (b - a) * r()
  const gray = (v: number, ch: 'r' | 'g' | 'b') => {
    const n = Math.round(Math.max(0, Math.min(1, v)) * 255)
    return ch === 'r' ? `rgb(${n},0,0)` : ch === 'g' ? `rgb(0,${n},0)` : `rgb(0,0,${n})`
  }
  // 칸 밖으로 넘친 건물도 가장자리 흐림이 이어지게 조금 더 넓게 세운다
  const XA = RX0 - 24
  const XB = RX1 + 24

  // ── 먼 스카이라인: 좁고 높낮이가 다양한 탑 · 안테나, 흐리게 ──
  const far = canvas(W, H)
  const F = far.getContext('2d')!
  const farDots = canvas(W, H)
  const FD = farDots.getContext('2d')!
  const beacon = canvas(W, H)
  const BC = beacon.getContext('2d')!
  FD.fillStyle = '#0f0'
  BC.fillStyle = '#00f'
  const light = (x: number, y: number, rad: number) => {
    BC.beginPath()
    BC.arc(X(x), Y(y), rad * S, 0, Math.PI * 2)
    BC.fill()
  }
  for (let x = XA; x < XB;) {
    const w = between(4, 14)
    const tall = r() < 0.14
    const top = tall ? between(-8, 14) : between(-34, -14)
    // 탑마다 덮는 정도가 다르다 — 덜 덮인 탑은 공기에 더 묻혀(뒤에 선 것처럼) 스카이라인이 겹겹이 읽힌다
    F.fillStyle = gray(between(0.72, 1), 'r')
    F.fillRect(X(x), Y(top), w * S + 1, H)
    // 계단식 머리 · 안테나
    if (tall && r() < 0.6) F.fillRect(X(x + w * 0.2), Y(top + between(2, 4)), w * 0.6 * S, between(2, 4) * S + 1)
    if (r() < 0.35 || tall) {
      const ax = x + w * between(0.2, 0.6)
      const ah = between(3, tall ? 10 : 6)
      F.fillRect(X(ax), Y(top + ah), Math.max(1, S * 0.3), ah * S + 1)
      if (tall) light(ax + 0.15, top + ah, 0.35)
    }
    // 먼 창 불빛 — 점(층마다 켜진 정도가 다르다)
    for (let yy = top - 2; yy > -64; yy -= 1.6) {
      const busy = r() < 0.3 ? 0.45 : 0.12
      for (let xx = x + 0.8; xx < x + w - 0.6; xx += 1.3) if (r() < busy) FD.fillRect(X(xx), Y(yy), S * 0.45, S * 0.55)
    }
    x += w + (r() < 0.25 ? between(1, 4) : 0)
  }

  // ── 가까운 건물: 넓은 몸체 · 계단식 옥상 · 난간 · 물탱크 · 실외기 · 층 띠 · 창 격자 ──
  const mid = canvas(W, H)
  const M = mid.getContext('2d')!
  const shade = canvas(W, H)
  const SH = shade.getContext('2d')!
  const glass = canvas(W, H)
  const G = glass.getContext('2d')!
  M.fillStyle = '#0f0'
  for (let x = XA - 10; x < XB;) {
    const w = between(18, 42)
    const top = between(-52, -26)
    const x0 = X(x)
    const x1 = X(x + w)
    // 몸체와 계단식 상부
    M.fillRect(x0, Y(top), x1 - x0, H)
    let roof = top
    let inset = 0
    if (r() < 0.55) {
      inset = w * between(0.15, 0.3)
      roof = top + between(4, 9)
      M.fillRect(X(x + inset), Y(roof), (w - inset * 2) * S, (roof - top) * S + 1)
    }
    // 옥상 난간(가는 턱) — 위 몸체 둘레
    M.fillRect(X(x + inset - 0.3), Y(roof + 0.8), (w - inset * 2 + 0.6) * S, 0.8 * S + 1)
    // 물탱크(다리 위 통) · 실외기 · 안테나
    if (r() < 0.6) {
      const tx = x + inset + between(0.1, 0.6) * (w - inset * 2)
      const tw = between(2.5, 4.5)
      const legs = between(1.2, 2.2)
      M.fillRect(X(tx), Y(roof + legs + 3.2), tw * S, 3.2 * S + 1)
      M.fillRect(X(tx + 0.3), Y(roof + legs + 4.2), (tw - 0.6) * S, 1 * S)
      for (const lx of [tx + 0.3, tx + tw - 0.6]) M.fillRect(X(lx), Y(roof + legs), 0.3 * S, legs * S + 1)
    }
    if (r() < 0.5) M.fillRect(X(x + inset + between(0.1, 0.8) * (w - inset * 2)), Y(roof + 1.6), between(1.5, 3) * S, 1.6 * S + 1)
    if (r() < 0.3) {
      const ax = x + inset + between(0.2, 0.8) * (w - inset * 2)
      const ah = between(5, 9)
      M.fillRect(X(ax), Y(roof + ah), 0.3 * S, ah * S + 1)
      light(ax + 0.15, roof + ah, 0.3)
    }
    // 면 음영: 해 쪽(왼쪽) 면은 밝고, 모서리를 지나면 어둡다
    const corner = x + w * between(0.62, 0.82)
    const base = between(0.42, 0.7)
    SH.fillStyle = gray(base, 'b')
    SH.fillRect(x0, Y(roof + 12), X(corner) - x0, H)
    SH.fillStyle = gray(base * 0.47, 'b')
    SH.fillRect(X(corner), Y(roof + 12), x1 - X(corner), H)
    // 난간 윗면은 하늘을 받아 조금 밝다
    SH.fillStyle = gray(Math.min(1, base * 1.3), 'b')
    SH.fillRect(X(x + inset - 0.3), Y(roof + 0.8), (w - inset * 2 + 0.6) * S, 0.35 * S)
    // 창 격자 — 건물마다 다른 리듬(띠창 · 낱창), 층 단위로 켜진다
    const fh = between(2.6, 3.4)
    const band = r() < 0.3 // 띠창: 가로로 긴 유리, 가는 창살
    const ww = band ? between(3.5, 6) : between(1.1, 2.2)
    const gap = band ? between(0.25, 0.4) : between(0.7, 1.6)
    const busy = between(0.18, 0.5)
    const slab = r() < 0.6 // 층 띠(슬래브) — 그늘진 가는 줄
    for (let fy = top - 2; fy > RY0 - 4; fy -= fh) {
      if (slab) {
        for (const [a, b, k] of [
          [x0, X(corner), base],
          [X(corner), x1, base * 0.47],
        ] as const) {
          SH.fillStyle = gray(k * 0.72, 'b')
          SH.fillRect(a, Y(fy + fh * 0.22), b - a, Math.max(1, 0.3 * S))
        }
      }
      const floorLit = r() < busy
      for (let wx = x + 1.2; wx < x + w - ww - 0.8; wx += ww + gap) {
        const lit = floorLit ? r() < 0.75 : r() < 0.08
        const gx = X(wx)
        const gy = Y(fy)
        const gw = ww * S
        const gh = fh * 0.55 * S
        if (!lit) {
          // 꺼진 유리 — 창마다 하늘을 조금 다르게 비춘다(비침의 세기는 음영 채널에: 창 값에 넣으면 흐린 가장자리가 테두리로 남는다)
          G.fillStyle = gray(0.5, 'r')
          G.fillRect(gx, gy, gw, gh)
          SH.fillStyle = gray(between(0.1, 0.95), 'b')
          SH.fillRect(gx, gy, gw, gh)
        } else {
          G.fillStyle = '#f00'
          G.fillRect(gx, gy, gw, gh)
          const kind = r()
          if (kind < 0.18) {
            // 블라인드 — 가는 가로 줄로 불빛이 새어 나온다
            G.fillStyle = gray(0.85, 'r')
            for (let sy = 0; sy < gh; sy += S * 0.22) G.fillRect(gx, gy + sy, gw, S * 0.12)
          } else if (kind < 0.34) {
            // 반쯤 친 커튼
            G.fillStyle = gray(0.85, 'r')
            const left = r() < 0.5
            const cw = gw * between(0.3, 0.55)
            G.fillRect(left ? gx : gx + gw - cw, gy, cw, gh)
          }
        }
        // 창살 — 낱창은 가운데 한 줄(넓을 때), 띠창은 몇 칸마다
        G.save()
        G.globalCompositeOperation = 'destination-out'
        G.fillStyle = '#000'
        const bar = Math.max(1, 0.14 * S)
        if (band) for (let mx = wx + 1.2; mx < wx + ww - 0.4; mx += 1.2) G.fillRect(X(mx), gy, bar, gh)
        else if (ww > 1.6) G.fillRect(gx + gw / 2 - bar / 2, gy, bar, gh)
        G.restore()
      }
    }
    x += w + between(-6, 1)
  }
  // 가까운 건물의 창은 건물 실루엣 안에서만
  G.globalCompositeOperation = 'destination-in'
  G.drawImage(mid, 0, 0)
  G.globalCompositeOperation = 'source-over'

  // ── 바로 앞 나무: 아래쪽 수관, 크게 흐림 ──
  const tree = canvas(W, H)
  const TR = tree.getContext('2d')!
  const leaf = canvas(W, H)
  const LF = leaf.getContext('2d')!
  TR.fillStyle = '#f00'
  for (let i = 0; i < 46; i++) {
    const cx = between(XA, XB)
    const edge = -78 + Math.sin(cx * 0.045 + 1.3) * 10 + Math.sin(cx * 0.13) * 4
    const cy = between(RY0 - 6, edge)
    const rr = between(6, 16)
    TR.beginPath()
    TR.arc(X(cx), Y(cy), rr * S, 0, Math.PI * 2)
    TR.fill()
    LF.fillStyle = gray(between(0.35, 1), 'b')
    LF.beginPath()
    LF.arc(X(cx - rr * 0.25), Y(cy + rr * 0.2), rr * 0.7 * S, 0, Math.PI * 2)
    LF.fill()
  }

  // 흐림(초점 밖) — 검은 판 위에 채널 색으로 더한다. 투명 위에서 흐리면 가장자리가 미리곱셈을 풀며 255 로 남는다.
  // ctx.filter 를 지원하지 않는 브라우저는 또렷한 채로 둔다. 흐림 폭은 cm 로 적는다(밀도가 바뀌어도 같은 초점).
  const stack = (layers: [HTMLCanvasElement, number][]) => {
    const out = canvas(W, H)
    const T = out.getContext('2d', { willReadFrequently: true })!
    T.fillStyle = '#000'
    T.fillRect(0, 0, W, H)
    T.globalCompositeOperation = 'lighter'
    for (const [src, cm] of layers) {
      T.filter = `blur(${cm * S}px)`
      T.drawImage(src, 0, 0)
    }
    return T.getImageData(0, 0, W, H).data
  }
  const L = stack([
    [far, 0.8],
    [mid, 0.22],
    [shade, 0.28],
  ])
  const N = stack([
    [tree, 2.25],
    [leaf, 3],
  ])
  // 창(R) · 먼 점(G) · 장애등(B)은 한 판에 — 아래에서 각자의 자리로 옮긴다
  const A = stack([
    [glass, 0.14],
    [farDots, 0.4],
    [beacon, 0.35],
  ])
  const layers = new Uint8Array(L.buffer, L.byteOffset, L.length)
  const near = new Uint8Array(N.buffer, N.byteOffset, N.length)
  for (let i = 0; i < layers.length; i += 4) {
    layers[i + 3] = A[i]
    near[i + 1] = A[i + 1]
    near[i + 3] = A[i + 2]
  }
  return { width: W, height: H, layers, near }
}
export const drawCityView = once('city', (seed: number = 5) => cityView(seed))

/** 한 장 이력서(프린터가 뽑는 종이) — 왼쪽 선 두른 칸(사진 · 줄), 오른쪽 이름 · 경력 줄 · 성과 막대. 실제 미리보기가 오기 전의 자리. */
export function drawOnePager(c: HTMLCanvasElement, name: string, heading: string) {
  const w = 1050
  const h = 1485
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fbfaf6'
  ctx.fillRect(0, 0, w, h)
  const r = rng(53)
  const m = 58
  const sideW = 326
  const ink = '#16161a'
  const soft = '#cfcac0'
  // 왼쪽 칸
  ctx.strokeStyle = ink
  ctx.lineWidth = 3
  ctx.strokeRect(m, m, sideW, h - m * 2)
  const g = ctx.createLinearGradient(0, m, 0, m + 360)
  g.addColorStop(0, '#77736d')
  g.addColorStop(0.75, '#b9b5ad')
  g.addColorStop(1, '#fbfaf6')
  ctx.fillStyle = g
  ctx.fillRect(m, m, sideW, 360)
  ctx.fillStyle = '#3a3835'
  ctx.beginPath()
  ctx.arc(m + sideW / 2, m + 150, 52, 0, Math.PI * 2)
  ctx.fill()
  ctx.beginPath()
  ctx.ellipse(m + sideW / 2, m + 330, 120, 110, 0, Math.PI, 0)
  ctx.fill()
  let y = m + 420
  for (let sct = 0; sct < 5; sct++) {
    ctx.fillStyle = ink
    ctx.fillRect(m + 32, y, 90 + r() * 40, 14)
    y += 38
    const lines = 3 + Math.floor(r() * 3)
    for (let i = 0; i < lines; i++) {
      ctx.fillStyle = soft
      ctx.fillRect(m + 32, y, (sideW - 64) * (0.55 + r() * 0.45), 7)
      y += 22
    }
    y += 34
  }
  // 오른쪽
  const x0 = m + sideW + 52
  const rw = w - x0 - m
  ctx.fillStyle = ink
  ctx.font = `500 74px ${FONT_SERIF}`
  ctx.textBaseline = 'alphabetic'
  ctx.fillText(name, x0, m + 96)
  ctx.fillStyle = '#6b655c'
  ctx.font = `500 18px ${FONT_MONO}`
  ctx.fillText(heading.toUpperCase().split('').join(' '), x0 + 2, m + 140)
  y = m + 210
  ctx.fillStyle = ink
  ctx.fillRect(x0, y, 170, 16)
  y += 44
  for (let j = 0; j < 4; j++) {
    ctx.fillStyle = ink
    ctx.fillRect(x0, y, 220 + r() * 120, 10)
    y += 28
    for (let i = 0; i < 4; i++) {
      ctx.fillStyle = soft
      ctx.fillRect(x0 + 18, y, rw * (0.6 + r() * 0.38) - 18, 7)
      y += 21
    }
    y += 20
  }
  // 성과 막대(0 을 가운데에)
  y += 10
  ctx.fillStyle = ink
  ctx.fillRect(x0, y, 210, 16)
  y += 46
  const mid = x0 + 150 + (rw - 150) / 2
  const bars = [-0.85, -0.5, -0.49, -0.15, 0.24, 0.17]
  for (const v of bars) {
    ctx.fillStyle = soft
    ctx.fillRect(x0, y + 4, 110, 7)
    ctx.fillStyle = v < 0 ? ink : '#8d8984'
    const bw = Math.abs(v) * ((rw - 150) / 2)
    ctx.fillRect(v < 0 ? mid - bw : mid, y, bw, 16)
    y += 26
  }
  ctx.fillStyle = ink
  ctx.fillRect(mid - 1, y - 26 * bars.length - 4, 2, 26 * bars.length + 4)
  y += 40
  for (let sct = 0; sct < 2; sct++) {
    ctx.fillStyle = ink
    ctx.fillRect(x0, y, 150, 16)
    y += 40
    for (let i = 0; i < (sct ? 4 : 1); i++) {
      ctx.fillStyle = soft
      ctx.fillRect(x0, y, rw * (0.7 + r() * 0.28), 7)
      y += 22
    }
    y += 26
  }
}
