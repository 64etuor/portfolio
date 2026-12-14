import { describe, expect, it } from 'vitest'
import { OPENING_BUCKETS, OPENING_SHOTS, type OpeningBucket } from './opening'
import { OPENING_GEOMETRY, OPENING_STEAM } from './opening-geometry'

// 생성된 값(scripts/capture-coffee-opening.ts)이 화면에서 말이 되는지 — 숫자 자체가 아니라 층들 사이의 관계를 본다.
type Rect = { x: number; y: number; w: number; h: number }
const BUCKETS = Object.keys(OPENING_BUCKETS) as OpeningBucket[]
const EPS = 1e-6

const right = (r: Rect) => r.x + r.w
const bottom = (r: Rect) => r.y + r.h
const contains = (outer: Rect, inner: Rect) => inner.x >= outer.x - EPS && inner.y >= outer.y - EPS && right(inner) <= right(outer) + EPS && bottom(inner) <= bottom(outer) + EPS

/** CSS transform: translate(tx%, ty%) scale(sx, sy) — origin(ox%, oy%) 기준. 결과 상자(칸 %) */
function emptyLiquidRect(b: OpeningBucket): Rect {
  const { x, y, w, h, ox, oy, empty: e } = OPENING_GEOMETRY[b].liquid
  const oxAbs = x + (w * ox) / 100
  const oyAbs = y + (h * oy) / 100
  const left = oxAbs + (w * e.tx) / 100 + e.sx * (x - oxAbs)
  const top = oyAbs + (h * e.ty) / 100 + e.sy * (y - oyAbs)
  return { x: left, y: top, w: w * e.sx, h: h * e.sy }
}

describe('OPENING_GEOMETRY buckets', () => {
  it('has exactly one entry per opening bucket', () => {
    expect(Object.keys(OPENING_GEOMETRY).sort()).toEqual([...BUCKETS].sort())
  })

  it('every layer is a non-empty rect inside the stage (0–100%)', () => {
    for (const b of BUCKETS) {
      for (const [name, r] of Object.entries(OPENING_GEOMETRY[b]) as [string, Rect][]) {
        const tag = `${b}.${name}`
        expect(r.w, tag).toBeGreaterThan(0)
        expect(r.h, tag).toBeGreaterThan(0)
        expect(r.x, tag).toBeGreaterThanOrEqual(0)
        expect(r.y, tag).toBeGreaterThanOrEqual(0)
        expect(right(r), tag).toBeLessThanOrEqual(100 + EPS)
        expect(bottom(r), tag).toBeLessThanOrEqual(100 + EPS)
      }
    }
  })
})

describe('liquid ↔ lip', () => {
  it('the full coffee surface sits inside the mug lip layer', () => {
    for (const b of BUCKETS) expect(contains(OPENING_GEOMETRY[b].lip, OPENING_GEOMETRY[b].liquid), b).toBe(true)
  })

  // 빈 잔의 수면도 머그 안에 있어야 한다 — 밖으로 새면 붓는 동안 커피가 잔 밖에 보인다
  it('the empty coffee surface (after the empty transform) also stays inside the lip', () => {
    for (const b of BUCKETS) expect(contains(OPENING_GEOMETRY[b].lip, emptyLiquidRect(b)), b).toBe(true)
  })

  it('emptying lowers the surface (positive translate y) and it ends lower on screen than when full', () => {
    for (const b of BUCKETS) {
      const g = OPENING_GEOMETRY[b].liquid
      expect(g.empty.ty, b).toBeGreaterThan(0)
      expect(emptyLiquidRect(b).y, b).toBeGreaterThan(g.y)
    }
  })

  it('the empty transform is a small nudge, not a resize (scale within ±10%, x shift within ±10%)', () => {
    for (const b of BUCKETS) {
      const e = OPENING_GEOMETRY[b].liquid.empty
      expect(Math.abs(e.sx - 1), b).toBeLessThan(0.1)
      expect(Math.abs(e.sy - 1), b).toBeLessThan(0.1)
      expect(Math.abs(e.tx), b).toBeLessThan(10)
    }
  })

  it('transform-origin is inside the liquid box, near its centre', () => {
    for (const b of BUCKETS) {
      const { ox, oy } = OPENING_GEOMETRY[b].liquid
      expect(ox, b).toBeGreaterThan(40)
      expect(ox, b).toBeLessThan(60)
      expect(oy, b).toBeGreaterThan(40)
      expect(oy, b).toBeLessThan(60)
    }
  })

  // 둥근 수면을 el 만큼 내려다보면 가로:세로 ≈ 1/sin(el) — 칸의 기준 화면(px)으로 바꿔 재면 촬영 자세와 맞아야 한다
  it('the coffee surface ellipse aspect (in bucket pixels) matches the camera elevation', () => {
    for (const b of BUCKETS) {
      const { w, h } = OPENING_GEOMETRY[b].liquid
      const px = OPENING_BUCKETS[b]
      const aspect = ((w / 100) * px.w) / ((h / 100) * px.h)
      const expected = 1 / Math.sin(OPENING_SHOTS[b].el)
      expect(Math.abs(aspect / expected - 1), `${b}: ${aspect.toFixed(3)} vs ${expected.toFixed(3)}`).toBeLessThan(0.15)
    }
  })
})

describe('steam', () => {
  it('rises from the mug: starts at the top of the stage and reaches down past the lip top', () => {
    for (const b of BUCKETS) {
      const { steam, lip } = OPENING_GEOMETRY[b]
      expect(steam.y, b).toBe(0)
      expect(bottom(steam), b).toBeGreaterThan(lip.y)
      expect(bottom(steam), b).toBeLessThan(bottom(lip))
    }
  })

  it('is horizontally over the mug (covers the coffee surface span)', () => {
    for (const b of BUCKETS) {
      const { steam, liquid } = OPENING_GEOMETRY[b]
      expect(steam.x, b).toBeLessThanOrEqual(liquid.x)
      expect(right(steam), b).toBeGreaterThanOrEqual(right(liquid))
    }
  })
})

describe('per-bucket composition', () => {
  it('on wide screens the mug sits right of centre (left column is for name/menu); on phones it is roughly centred', () => {
    const centre = (r: Rect) => r.x + r.w / 2
    for (const b of ['wide', 'hd'] as const) expect(centre(OPENING_GEOMETRY[b].lip), b).toBeGreaterThan(55)
    expect(Math.abs(centre(OPENING_GEOMETRY.tall.lip) - 50)).toBeLessThan(15)
  })

  it('the mug takes a larger share of a narrow portrait stage than of a landscape one', () => {
    expect(OPENING_GEOMETRY.tall.lip.w).toBeGreaterThan(OPENING_GEOMETRY.wide.lip.w)
    expect(OPENING_GEOMETRY.tall.lip.w).toBeGreaterThan(OPENING_GEOMETRY.hd.lip.w)
  })
})

describe('OPENING_STEAM', () => {
  it('is a playable seamless loop: positive loop, blend shorter than the loop, non-negative start', () => {
    const { t0, loop, blend } = OPENING_STEAM
    expect(t0).toBeGreaterThanOrEqual(0)
    expect(loop).toBeGreaterThan(0)
    expect(blend).toBeGreaterThan(0)
    expect(blend).toBeLessThan(loop)
  })
})
