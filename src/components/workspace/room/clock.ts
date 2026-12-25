// 책상 위 탁상 LCD 시계 — 한국 시간(Asia/Seoul)으로 DAY(날짜) · 시 · 분 · 초, 아래 칸엔 연도.
// 흰 둥근 몸체가 뒤로 살짝 기대 서고, 화면은 캔버스에 그린 7세그먼트(꺼진 칸도 옅게 비치는 실제 LCD 결).
// 초가 바뀔 때만 화면을 다시 그린다 — 엔진은 그때 시계 둘레만 다시 그린다(부분 그리기).
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { DESK_Y } from './constants'
import { blob, mesh, std, type Kit } from './kit'

/** 몸체 치수(cm) · 기울기 */
const W = 22
const H = 8.2
const D = 1.9
const LEAN = 0.42
/** 책상 위 자리 — 컴퓨터와 프린터 사이(예전 책 더미 자리), 정면을 향해 아주 살짝 돈다 */
const AT = { x: 2, z: 18, ry: -0.06 }
/** 실물보다 조금 작게 — 컴퓨터 · 프린터 사이에서 눈에 거슬리지 않을 만큼 */
const SCALE = 0.72
/** 화면 캔버스(px) — 화면 판(LCD_W × LCD_H cm)과 같은 비율 */
const LCD_W = 20.2
const LCD_H = 6.6
const CW = 1024
const CH = Math.round((CW * LCD_H) / LCD_W)

const INK = '#1c1f1b'
const GHOST = 'rgba(28, 31, 27, 0.075)'
/** 꺼진 글자(AM/PM 중 아닌 쪽) — 세그먼트 잔상보다 조금 진하게 */
const GHOST_LABEL = 'rgba(28, 31, 27, 0.14)'

const KST = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Seoul',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})

function kstNow() {
  const p: Record<string, string> = {}
  for (const { type, value } of KST.formatToParts(new Date())) p[type] = value
  return { day: p.day, hour: p.hour, minute: p.minute, second: p.second }
}

// ── 7세그먼트 ──────────────────────────────────────────────
//  a
// f b
//  g
// e c
//  d
const DIGITS: Record<string, string> = {
  '0': 'abcdef',
  '1': 'bc',
  '2': 'abged',
  '3': 'abgcd',
  '4': 'fgbc',
  '5': 'afgcd',
  '6': 'afgedc',
  '7': 'abc',
  '8': 'abcdefg',
  '9': 'abcdfg',
  '-': 'g',
  ' ': '',
}

/** 숫자 한 칸 — (x, y) 왼쪽 위, w × h. 살짝 기운(이탤릭) 칸에 육각 막대, 꺼진 막대는 옅게 */
function digit(g: CanvasRenderingContext2D, ch: string, x: number, y: number, w: number, h: number) {
  const t = w * 0.19
  const gap = t * 0.16
  const skew = 0.07
  const on = DIGITS[ch] ?? ''
  const sx = (px: number, py: number): [number, number] => [x + px + (h - py) * skew, y + py]
  const bar = (x0: number, y0: number, x1: number, y1: number) => {
    // 가로(y0 === y1) 또는 세로 막대 — 양 끝을 뾰족하게
    const k = t / 2
    const pts: [number, number][] =
      y0 === y1
        ? [
            [x0 + gap, y0],
            [x0 + gap + k, y0 - k],
            [x1 - gap - k, y0 - k],
            [x1 - gap, y0],
            [x1 - gap - k, y0 + k],
            [x0 + gap + k, y0 + k],
          ]
        : [
            [x0, y0 + gap],
            [x0 + k, y0 + gap + k],
            [x0 + k, y1 - gap - k],
            [x0, y1 - gap],
            [x0 - k, y1 - gap - k],
            [x0 - k, y0 + gap + k],
          ]
    g.beginPath()
    pts.forEach(([px, py], i) => {
      const [qx, qy] = sx(px, py)
      if (i) g.lineTo(qx, qy)
      else g.moveTo(qx, qy)
    })
    g.closePath()
    g.fill()
  }
  const L = t / 2
  const R = w - t / 2
  const T = t / 2
  const M = h / 2
  const B = h - t / 2
  const segs: Record<string, [number, number, number, number]> = {
    a: [L, T, R, T],
    b: [R, T, R, M],
    c: [R, M, R, B],
    d: [L, B, R, B],
    e: [L, M, L, B],
    f: [L, T, L, M],
    g: [L, M, R, M],
  }
  for (const [k, s] of Object.entries(segs)) {
    g.fillStyle = on.includes(k) ? INK : GHOST
    bar(...s)
  }
}

function digits(g: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, h: number, gap: number) {
  for (let i = 0; i < s.length; i++) digit(g, s[i], x + i * (w + gap), y, w, h)
}

function label(g: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, align: CanvasTextAlign = 'left', ink = INK) {
  g.font = `700 ${size}px 'Helvetica Neue', Arial, sans-serif`
  g.textAlign = align
  g.textBaseline = 'alphabetic'
  g.fillStyle = ink
  g.fillText(s, x, y)
}

/** 모래시계(DAY) */
function hourglass(g: CanvasRenderingContext2D, x: number, y: number, s: number) {
  g.strokeStyle = INK
  g.fillStyle = INK
  g.lineWidth = s * 0.12
  g.beginPath()
  g.moveTo(x, y)
  g.lineTo(x + s, y)
  g.moveTo(x, y + s * 1.3)
  g.lineTo(x + s, y + s * 1.3)
  g.stroke()
  g.beginPath()
  g.moveTo(x + s * 0.12, y + s * 0.1)
  g.lineTo(x + s * 0.88, y + s * 0.1)
  g.lineTo(x + s * 0.5, y + s * 0.65)
  g.lineTo(x + s * 0.88, y + s * 1.2)
  g.lineTo(x + s * 0.12, y + s * 1.2)
  g.lineTo(x + s * 0.5, y + s * 0.65)
  g.closePath()
  g.stroke()
  g.beginPath()
  g.moveTo(x + s * 0.3, y + s * 1.2)
  g.lineTo(x + s * 0.5, y + s * 0.95)
  g.lineTo(x + s * 0.7, y + s * 1.2)
  g.closePath()
  g.fill()
}

function drawLcd(g: CanvasRenderingContext2D, t: ReturnType<typeof kstNow>) {
  // 바탕 — 위가 조금 밝은 회녹색 LCD, 가장자리는 살짝 어둡게(유리 아래 깊이)
  const bg = g.createLinearGradient(0, 0, 0, CH)
  bg.addColorStop(0, '#dfe1da')
  bg.addColorStop(1, '#d1d4cb')
  g.fillStyle = bg
  g.fillRect(0, 0, CW, CH)
  const vg = g.createRadialGradient(CW / 2, CH / 2, CH * 0.4, CW / 2, CH / 2, CW * 0.62)
  vg.addColorStop(0, 'rgba(0,0,0,0)')
  vg.addColorStop(1, 'rgba(0,0,0,0.07)')
  g.fillStyle = vg
  g.fillRect(0, 0, CW, CH)

  // 칸 나눔 — 왼쪽 DAY 칸(위 · 아래) | 시 | 분 | 초
  const left = CW * 0.3
  const col = (CW - left) / 3
  g.strokeStyle = INK
  g.lineWidth = 5
  g.beginPath()
  for (let i = 0; i < 3; i++) {
    const x = left + i * col
    g.moveTo(x, CH * 0.07)
    g.lineTo(x, CH * 0.93)
  }
  g.moveTo(CW * 0.035, CH * 0.69)
  g.lineTo(left - CW * 0.015, CH * 0.69)
  g.stroke()

  // DAY — 모래시계 · 글자 · 날짜
  const dh = CH * 0.5
  const dw = dh * 0.5
  hourglass(g, CW * 0.04, CH * 0.13, CH * 0.12)
  label(g, 'DAY', CW * 0.04, CH * 0.5, CH * 0.075)
  digits(g, t.day, left - CW * 0.025 - dw * 2 - dw * 0.18, CH * 0.1, dw, dh, dw * 0.18)
  // 아래 칸 — 지금 시각(12시간, 초까지) · 왼쪽에 AM/PM 을 위아래로(켜진 쪽만 진하게)
  const pm = Number(t.hour) >= 12
  const ap = CH * 0.062
  label(g, 'AM', CW * 0.04, CH * 0.805, ap, 'left', pm ? GHOST_LABEL : INK)
  label(g, 'PM', CW * 0.04, CH * 0.905, ap, 'left', pm ? INK : GHOST_LABEL)
  const sh = CH * 0.14
  const sw = sh * 0.52
  const sg = sw * 0.22
  const dot = sg * 1.1
  let x = CW * 0.085
  const sy = CH * 0.745
  ;[String(Number(t.hour) % 12 || 12).padStart(2, ' '), t.minute, t.second].forEach((v, i) => {
    if (i) {
      g.fillStyle = INK
      g.fillRect(x + sg * 0.1, sy + sh * 0.27, dot, dot)
      g.fillRect(x + sg * 0.1, sy + sh * 0.67, dot, dot)
      x += dot + sg * 1.2
    }
    digits(g, v, x, sy, sw, sh, sg)
    x += (sw + sg) * 2
  })

  // 시 · 분 · 초 — 큰 두 자리, 아래 오른쪽에 단위
  // 칸마다 양옆에 숫자 반 칸만큼 여백 — 시 · 분 · 초가 한 줄로 붙어 읽히지 않게
  const bh = CH * 0.54
  const bw = bh * 0.46
  const bg2 = bw * 0.16
  const units: [string, string][] = [
    [t.hour, 'HR'],
    [t.minute, 'MIN'],
    [t.second, 'SEC'],
  ]
  units.forEach(([v, u], i) => {
    const x0 = left + i * col
    const span = bw * 2 + bg2
    digits(g, v, x0 + (col - span) / 2 - bw * 0.06, CH * 0.12, bw, bh, bg2)
    label(g, u, x0 + col / 2, CH * 0.88, CH * 0.11, 'center')
  })
}

export function buildClock(kit: Kit) {
  const { root, blobTex, keep, onDesk } = kit
  const cv = document.createElement('canvas')
  cv.width = CW
  cv.height = CH
  const g = cv.getContext('2d')!
  const tex = keep(new THREE.CanvasTexture(cv))
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8

  const clock = new THREE.Group()
  // 기대 선 몸체 — 앞 아래 모서리를 축으로 뒤로 기운다
  const body = new THREE.Group()
  body.rotation.x = -LEAN
  clock.add(body)
  const shell = mesh(new RoundedBoxGeometry(W, H, D, 4, 0.9), std('#f3f2ee', 0.42))
  shell.position.set(0, H / 2, -D / 2)
  body.add(shell)
  // 화면 테 — 몸체보다 살짝 들어간 옅은 회색 틀
  const bezel = mesh(new THREE.PlaneGeometry(LCD_W + 0.7, LCD_H + 0.7), std('#e4e3de', 0.5), false, true)
  bezel.position.set(0, H / 2, 0.002)
  body.add(bezel)
  const lcd = mesh(new THREE.PlaneGeometry(LCD_W, LCD_H), std('#ffffff', 0.32, 0, { map: tex }), false, true)
  lcd.position.set(0, H / 2, 0.006)
  body.add(lcd)
  // 뒤 받침 — 몸체 등에서 책상까지
  // 몸체 등 0.6 높이 자리(기운 각 그대로)에서 그 뒤 책상까지 — 기운 각이 바뀌어도 등에 닿는다
  const top = new THREE.Vector3(0, H * 0.6, -D).applyAxisAngle(new THREE.Vector3(1, 0, 0), -LEAN)
  const foot = new THREE.Vector3(0, 0, top.z - 3.2)
  const leg = mesh(new THREE.BoxGeometry(W * 0.32, top.distanceTo(foot), 0.35), std('#ebeae5', 0.5))
  leg.position.copy(top).add(foot).multiplyScalar(0.5)
  leg.rotation.x = Math.atan2(top.z - foot.z, top.y - foot.y)
  clock.add(leg)
  clock.scale.setScalar(SCALE)
  onDesk(clock, AT.x, AT.z, AT.ry)
  const shadow = blob(blobTex, (W + 4) * SCALE, 9 * SCALE, 0.38)
  shadow.position.set(AT.x, DESK_Y + 0.06, AT.z - 2 * SCALE)
  shadow.rotation.z = AT.ry
  root.add(shadow)

  let shown = -1
  const paint = () => {
    const s = Math.floor(Date.now() / 1000)
    if (s === shown) return false
    shown = s
    drawLcd(g, kstNow())
    tex.needsUpdate = true
    return true
  }
  paint()

  return {
    clock,
    /** 화면 — 엔진이 초마다 이 둘레만 다시 그린다 */
    face: lcd as THREE.Object3D,
    /** 몸체 — 시화를 들여다볼 때 이 둘레가 판독면을 가린다(엔진 poemCover). round = 모서리 반지름 / 폭 */
    body: shell as THREE.Object3D,
    round: 0.9 / W,
    /** 초가 바뀌었으면 화면을 다시 그리고 true */
    step: paint,
  }
}

export type DeskClock = ReturnType<typeof buildClock>
