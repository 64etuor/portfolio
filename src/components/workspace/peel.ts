// 종이 귀 접기(page curl) — 모서리 C 를 점 P 까지 끌어 올리면, 접히는 줄은 C 와 P 의 수직이등분선이다.
// 줄의 C 쪽은 들려서(뒷면이 보이게) 줄에 대해 뒤집힌 자리로 가고, 나머지는 제자리에 남는다.
// 직사각형을 반평면으로 자르는 것(Sutherland–Hodgman)과 줄에 대한 반사만으로 앞면 · 귀 다각형을 만든다.

export type Pt = { x: number; y: number }

export type Fold = {
  /** 제자리에 남은 앞면 — 접힌 게 없으면 null */
  front: Pt[] | null
  /** 뒤집혀 올라간 귀(종이 뒷면) — 접힌 게 없으면 null */
  flap: Pt[] | null
  /** 접는 줄의 한 점과, 줄에서 귀 쪽으로 향하는 단위 법선 */
  mid: Pt
  n: Pt
}

/** 다각형을 반평면 f(q) = (q - mid)·n ≥ 0 (sign 이 -1 이면 ≤ 0) 쪽으로 자른다 */
function clip(poly: Pt[], mid: Pt, n: Pt, sign: 1 | -1): Pt[] {
  const f = (q: Pt) => sign * ((q.x - mid.x) * n.x + (q.y - mid.y) * n.y)
  const out: Pt[] = []
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    const fa = f(a)
    const fb = f(b)
    if (fa >= 0) out.push(a)
    if (fa >= 0 !== fb >= 0) {
      const t = fa / (fa - fb)
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
    }
  }
  return out
}

/** w×h 종이의 모서리 c 를 p 까지 끌어 올렸을 때의 앞면과 귀 */
export function fold(w: number, h: number, c: Pt, p: Pt): Fold {
  const dx = p.x - c.x
  const dy = p.y - c.y
  const len = Math.hypot(dx, dy)
  const mid = { x: (c.x + p.x) / 2, y: (c.y + p.y) / 2 }
  if (len < 0.5) return { front: null, flap: null, mid, n: { x: 0, y: 0 } }
  const n = { x: dx / len, y: dy / len }
  const rect = [
    { x: 0, y: 0 },
    { x: w, y: 0 },
    { x: w, y: h },
    { x: 0, y: h },
  ]
  // c 는 줄의 반대편(f < 0) — 그쪽이 들리는 부분
  const front = clip(rect, mid, n, 1)
  const lifted = clip(rect, mid, n, -1)
  const flap = lifted.map((q) => {
    const d = (q.x - mid.x) * n.x + (q.y - mid.y) * n.y
    return { x: q.x - 2 * d * n.x, y: q.y - 2 * d * n.y }
  })
  return { front: front.length >= 3 ? front : [], flap: flap.length >= 3 ? flap : null, mid, n }
}

/** 다각형 넓이(신발끈 공식) */
export function area(poly: Pt[] | null): number {
  if (!poly || poly.length < 3) return 0
  let s = 0
  for (let i = 0; i < poly.length; i++) {
    const a = poly[i]
    const b = poly[(i + 1) % poly.length]
    s += a.x * b.y - b.x * a.y
  }
  return Math.abs(s) / 2
}

export const polygon = (poly: Pt[], ox = 0, oy = 0) => `polygon(${poly.map((q) => `${(q.x + ox).toFixed(1)}px ${(q.y + oy).toFixed(1)}px`).join(', ')})`
