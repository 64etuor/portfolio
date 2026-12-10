/**
 * 종이 귀퉁이 넘김의 기하 — 잡은 귀퉁이 C 를 손끝 M 까지 끌면, 종이는 C–M 의 수직이등분선을 따라 접힌다.
 *  - 접힌 줄 안쪽(등 쪽)은 그대로 남고(sheet), 바깥쪽(귀퉁이 쪽)은 그 줄에 대해 뒤집혀 위에 얹힌다(flap).
 *  - 종이는 등(넘기는 쪽 반대 모서리)에 묶여 있다 — 귀퉁이는 등의 두 끝에서 종이 폭 · 대각선보다 멀리 갈 수 없다.
 * 좌표는 장 안쪽 px(왼쪽 위 0,0). DOM 은 모른다.
 */

export interface Pt {
  x: number
  y: number
}

export interface Curl {
  /** 남은 장 — 장 좌표 다각형 */
  sheet: Pt[]
  /** 접혀 넘어가는 부분 — 뒤집기 전(장 좌표) 다각형 */
  flap: Pt[]
  /** 접힌 줄에 대한 거울 변환 — CSS matrix() 인자 */
  matrix: [number, number, number, number, number, number]
  /** 접힌 줄에서 귀퉁이 쪽을 향하는 CSS 그라데이션 각도(deg) */
  angle: number
  /** 그 그라데이션 줄 위에서 접힌 줄까지의 거리(px) */
  fold: number
  /** 접힌 줄에서 귀퉁이까지의 거리(px) — 들린 깊이 */
  depth: number
}

const limit = (p: Pt, o: Pt, r: number): Pt => {
  const dx = p.x - o.x
  const dy = p.y - o.y
  const d = Math.hypot(dx, dy)
  return d <= r ? p : { x: o.x + (dx / d) * r, y: o.y + (dy / d) * r }
}

/** 손끝을 종이가 실제로 갈 수 있는 자리로 — 등에 묶인 종이 · 귀퉁이 바깥으로는 접히지 않음 */
export function constrain(m: Pt, c: Pt, w: number, h: number, dir: 1 | -1): Pt {
  const spineX = dir > 0 ? 0 : w
  const top = { x: spineX, y: 0 }
  const bottom = { x: spineX, y: h }
  // 귀퉁이를 잡았으면 그 귀퉁이 바깥(위·아래)으로는 안 간다 — 가장자리 중간을 잡았으면 위아래 모두 자유
  const y = c.y >= h - 0.5 ? Math.min(m.y, c.y) : c.y <= 0.5 ? Math.max(m.y, c.y) : m.y
  let p = { x: dir > 0 ? Math.min(m.x, c.x - 0.01) : Math.max(m.x, c.x + 0.01), y }
  // 잡은 점은 등의 두 끝에서 처음 거리보다 멀어질 수 없다(종이가 등에서 찢어지지 않게)
  const rTop = Math.hypot(c.x - spineX, c.y)
  const rBottom = Math.hypot(c.x - spineX, h - c.y)
  p = limit(p, top, rTop)
  p = limit(p, bottom, rBottom)
  return limit(p, top, rTop)
}

/** 반평면으로 다각형 자르기(Sutherland–Hodgman 한 번) — sign 쪽을 남긴다 */
function clipHalf(poly: Pt[], q: Pt, n: Pt, sign: 1 | -1): Pt[] {
  const side = (p: Pt) => ((p.x - q.x) * n.x + (p.y - q.y) * n.y) * sign
  const out: Pt[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const sa = side(a)
    const sb = side(b)
    if (sa >= 0) out.push(a)
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb)
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
  }
  return out
}

export function curl(w: number, h: number, c: Pt, m: Pt): Curl | null {
  const dx = c.x - m.x
  const dy = c.y - m.y
  const len = Math.hypot(dx, dy)
  if (len < 0.5) return null
  const n = { x: dx / len, y: dy / len }
  const q = { x: (c.x + m.x) / 2, y: (c.y + m.y) / 2 }
  const rect = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ]
  // 거울: p ↦ p − 2((p−q)·n)n
  const k = 2 * (q.x * n.x + q.y * n.y)
  const L = Math.abs(w * n.x) + Math.abs(h * n.y)
  return {
    sheet: clipHalf(rect, q, n, -1),
    flap: clipHalf(rect, q, n, 1),
    matrix: [1 - 2 * n.x * n.x, -2 * n.x * n.y, -2 * n.x * n.y, 1 - 2 * n.y * n.y, k * n.x, k * n.y],
    angle: (Math.atan2(n.x, -n.y) * 180) / Math.PI,
    fold: (q.x - w / 2) * n.x + (q.y - h / 2) * n.y + L / 2,
    depth: len / 2,
  }
}

export const polygon = (pts: Pt[]) => (pts.length < 3 ? 'polygon(0 0, 0 0, 0 0)' : `polygon(${pts.map((p) => `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`).join(', ')})`)
