export type Point = [number, number]

interface TravelMove {
  type: 'travel'
  x: number
  y: number
  z: number
  note?: string
}

interface ExtrudeMove {
  type: 'extrude'
  x: number
  y: number
  z: number
  e: number
  feature?: string
  infill?: boolean
}

export type Move = TravelMove | ExtrudeMove

export interface Layer {
  z: number
  moves: Move[]
}

// 슬라이서 설정 블록이 굳는 레이어 구간 — copy.config 와 같은 순서
export const CONFIG_RANGES = ['LAYER 067–088 · top solid', 'LAYER 045–066', 'LAYER 023–044', 'LAYER 001–022 · base']

export const TOTAL_LAYERS = 88
export const LAYER_H = 0.2
export const T_TARGET = 215
export const PLATE = { w: 220, d: 220 }
const JIG = { x: 28, y: 48, w: 164, h: 124 }
export const CAREER_REVEAL = [22, 44, 66, 84]

export function jigWorld(x: number, y: number): Point {
  return [JIG.x + (x / 164) * JIG.w, JIG.y + (y / 124) * JIG.h]
}

function resample(poly: Point[], step: number): Point[] {
  const out: Point[] = [[poly[0][0], poly[0][1]]]
  for (let i = 1; i < poly.length; i++) {
    const a = poly[i - 1]
    const b = poly[i]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    const d = Math.hypot(dx, dy)
    const n = Math.max(1, Math.round(d / step))
    for (let k = 1; k <= n; k++) out.push([a[0] + (dx * k) / n, a[1] + (dy * k) / n])
  }
  return out
}

function roundedRect(x: number, y: number, w: number, h: number, r: number, steps = 5): Point[] {
  const pts: Point[] = []
  const corners: Array<[number, number, number, number]> = [
    [x + w - r, y + r, -Math.PI / 2, 0],
    [x + w - r, y + h - r, 0, Math.PI / 2],
    [x + r, y + h - r, Math.PI / 2, Math.PI],
    [x + r, y + r, Math.PI, Math.PI * 1.5],
  ]
  pts.push([x + r, y])
  for (const [cx, cy, a0, a1] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = a0 + (a1 - a0) * (i / steps)
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
    }
  }
  pts.push([x + r, y])
  return pts
}

function circle(cx: number, cy: number, r: number, steps = 28): Point[] {
  const pts: Point[] = []
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r])
  }
  return pts
}

const TOOLPATHS: Array<{ name: string; start: number; pts: Point[]; every: number }> = [
  { name: 'base outer shell', start: 0, pts: roundedRect(0, 0, 164, 124, 10), every: 1 },
  { name: 'cartridge cutting nest', start: 0, pts: roundedRect(18, 34, 82, 42, 5), every: 1 },
  { name: 'press pad contact face', start: 12, pts: roundedRect(36, 48, 48, 18, 3), every: 1 },
  { name: 'upper clamp rail', start: 18, pts: roundedRect(16, 20, 92, 9, 3), every: 1 },
  { name: 'lower clamp rail', start: 18, pts: roundedRect(16, 82, 92, 9, 3), every: 1 },
  { name: 'insert automation pocket A', start: 4, pts: circle(126, 38, 13), every: 1 },
  { name: 'insert automation pocket B', start: 4, pts: circle(126, 84, 13), every: 1 },
  { name: 'shuttle guide slot', start: 10, pts: roundedRect(113, 55, 40, 14, 4), every: 1 },
  { name: 'screw boss NW', start: 0, pts: circle(18, 18, 6, 20), every: 2 },
  { name: 'screw boss NE', start: 0, pts: circle(146, 18, 6, 20), every: 2 },
  { name: 'screw boss SW', start: 0, pts: circle(18, 106, 6, 20), every: 2 },
  { name: 'screw boss SE', start: 0, pts: circle(146, 106, 6, 20), every: 2 },
  {
    name: 'datum rib left',
    start: 28,
    pts: [
      [25, 30],
      [25, 95],
    ],
    every: 1,
  },
  {
    name: 'datum rib right',
    start: 28,
    pts: [
      [102, 30],
      [102, 95],
    ],
    every: 1,
  },
]

const INFILL_LINES: Array<[Point, Point]> = [
  [
    [10, 14],
    [154, 110],
  ],
  [
    [10, 30],
    [138, 114],
  ],
  [
    [10, 46],
    [118, 114],
  ],
  [
    [10, 62],
    [98, 114],
  ],
  [
    [10, 78],
    [78, 114],
  ],
  [
    [30, 10],
    [154, 86],
  ],
  [
    [50, 10],
    [154, 70],
  ],
  [
    [70, 10],
    [154, 54],
  ],
  [
    [90, 10],
    [154, 38],
  ],
  [
    [110, 10],
    [154, 22],
  ],
]

function buildLayer(li: number): Layer {
  const moves: Move[] = []
  let e = 0
  const z = (li + 1) * LAYER_H
  for (const path of TOOLPATHS) {
    if (li < path.start || li % path.every !== 0) continue
    const pts = resample(path.pts, 6)
    const [sx, sy] = jigWorld(pts[0][0], pts[0][1])
    moves.push({ type: 'travel', x: sx, y: sy, z, note: path.name })
    for (let i = 1; i < pts.length; i++) {
      const [px, py] = jigWorld(pts[i - 1][0], pts[i - 1][1])
      const [wx, wy] = jigWorld(pts[i][0], pts[i][1])
      const seg = Math.hypot(wx - px, wy - py)
      e += seg * 0.043
      moves.push({ type: 'extrude', x: wx, y: wy, z, e, feature: path.name })
    }
  }

  if (li % 3 === 0 && li < 72) {
    const dir = (li / 3) % 2 === 0
    for (const line of INFILL_LINES) {
      const a = dir ? line[0] : line[1]
      const b = dir ? line[1] : line[0]
      const [p0x, p0y] = jigWorld(a[0], a[1])
      const [p1x, p1y] = jigWorld(b[0], b[1])
      moves.push({ type: 'travel', x: p0x, y: p0y, z, note: '35% infill' })
      e += Math.hypot(p1x - p0x, p1y - p0y) * 0.02
      moves.push({ type: 'extrude', x: p1x, y: p1y, z, e, infill: true, feature: '35% infill' })
    }
  }

  return { z, moves }
}

export const LAYERS: Layer[] = Array.from({ length: TOTAL_LAYERS }, (_, i) => buildLayer(i))
