import { describe, expect, it } from 'vitest'
import { MOTION } from '@/lib/design/tokens'
import { Spring, cssBezier, cubicBezier, damp, dampK, easeOut } from './anim'

// 기준 해 — x(t) = k 를 이분법으로 풀고 y(t) 를 돌려준다(뉴턴법과 독립인 정답).
function reference(x1: number, y1: number, x2: number, y2: number) {
  const b = (t: number, a: number, c: number) => 3 * a * t * (1 - t) ** 2 + 3 * c * t * t * (1 - t) + t ** 3
  return (k: number) => {
    let lo = 0
    let hi = 1
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2
      if (b(mid, x1, x2) < k) lo = mid
      else hi = mid
    }
    return b((lo + hi) / 2, y1, y2)
  }
}

const parseBezier = (css: string) => {
  const m = /^cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)$/.exec(css)
  if (!m) throw new Error(`not a cubic-bezier: ${css}`)
  return [Number(m[1]), Number(m[2]), Number(m[3]), Number(m[4])] as const
}

const samples = Array.from({ length: 101 }, (_, i) => i / 100)

describe('cubicBezier', () => {
  it('is the identity for the linear curve', () => {
    const lin = cubicBezier(0, 0, 1, 1)
    for (const k of samples) expect(lin(k)).toBeCloseTo(k, 6)
  })

  it('matches the known value of CSS "ease" at the midpoint', () => {
    // cubic-bezier(0.25, 0.1, 0.25, 1) @ 0.5 ≈ 0.8024 (브라우저 · WebKit UnitBezier 와 같은 값)
    expect(cubicBezier(0.25, 0.1, 0.25, 1)(0.5)).toBeCloseTo(0.80240339, 5)
  })

  it('is point-symmetric for a symmetric ease-in-out curve', () => {
    const f = cubicBezier(0.42, 0, 0.58, 1)
    expect(f(0.5)).toBeCloseTo(0.5, 6)
    for (const k of [0.1, 0.25, 0.4]) expect(f(k) + f(1 - k)).toBeCloseTo(1, 5)
  })

  it('clamps outside 0..1 to the endpoints', () => {
    const f = cubicBezier(0.2, 0.8, 0.2, 1)
    expect(f(-0.5)).toBe(0)
    expect(f(0)).toBe(0)
    expect(f(1)).toBe(1)
    expect(f(1.7)).toBe(1)
  })

  // 모든 MOTION 토큰 곡선(+ 기울기 0 에서 출발하는 곡선)이 정답 해와 1e-4 안에서 맞아야 CSS 전환과 프레임 곡선이 어긋나지 않는다
  const curves: Record<string, readonly [number, number, number, number]> = {
    ...Object.fromEntries(Object.entries(MOTION.ease).map(([k, v]) => [`token ${k}`, parseBezier(v)])),
    'flat start (0,0,0.58,1)': [0, 0, 0.58, 1],
    'flat end (0.42,0,1,1)': [0.42, 0, 1, 1],
  }
  for (const [name, c] of Object.entries(curves)) {
    it(`agrees with a bisection solver for ${name}`, () => {
      const f = cubicBezier(...c)
      const ref = reference(...c)
      for (const k of samples) expect(Math.abs(f(k) - ref(k)), `k=${k}`).toBeLessThan(1e-4)
    })
  }
})

describe('easeOut', () => {
  it('is the same curve as the --ease-out token (MOTION.ease.out)', () => {
    const ref = cubicBezier(...parseBezier(MOTION.ease.out))
    for (const k of samples) expect(easeOut(k)).toBeCloseTo(ref(k), 6)
  })

  it('front-loads motion: past halfway by 20% of the time, monotone, ends at 1', () => {
    expect(easeOut(0.2)).toBeGreaterThan(0.5)
    for (let i = 1; i < samples.length; i++) expect(easeOut(samples[i])).toBeGreaterThanOrEqual(easeOut(samples[i - 1]) - 1e-9)
    expect(easeOut(1)).toBe(1)
  })
})

describe('dampK / damp — frame-rate independence', () => {
  it('two half steps cover the same distance as one full step', () => {
    for (const [rate, dt] of [
      [4, 1 / 60],
      [12, 1 / 30],
      [0.7, 0.25],
    ]) {
      const half = dampK(rate, dt / 2)
      // 남은 거리 비율이 곱해진다: (1-kh)^2 == 1-kf
      expect((1 - half) * (1 - half)).toBeCloseTo(1 - dampK(rate, dt), 12)
      const full = damp(0, 10, rate, dt)
      const twice = damp(damp(0, 10, rate, dt / 2), 10, rate, dt / 2)
      expect(twice).toBeCloseTo(full, 10)
    }
  })

  it('60 fps and 144 fps reach the same value after one second', () => {
    let a = 0
    let b = 0
    for (let i = 0; i < 60; i++) a = damp(a, 1, 5, 1 / 60)
    for (let i = 0; i < 144; i++) b = damp(b, 1, 5, 1 / 144)
    expect(a).toBeCloseTo(b, 10)
    // rate 의 뜻: 1초에 남은 거리가 e^-rate 배
    expect(1 - a).toBeCloseTo(Math.exp(-5), 10)
  })

  it('never overshoots, and dt = 0 does not move', () => {
    expect(dampK(3, 0)).toBe(0)
    expect(dampK(3, 100)).toBeLessThanOrEqual(1)
    expect(damp(0, 1, 50, 10)).toBeLessThanOrEqual(1)
  })
})

describe('Spring', () => {
  it('settles on the target and reports when it stops moving', () => {
    const s = new Spring(0)
    s.target = 1
    let moved = true
    for (let i = 0; i < 600 && moved; i++) moved = s.step(1 / 60)
    expect(moved).toBe(false)
    expect(s.x).toBe(1)
  })

  it('a long frame hitch does not blow up the integration', () => {
    const s = new Spring(0, 900, 0.3)
    s.target = 1
    s.step(0.5)
    expect(Number.isFinite(s.x)).toBe(true)
    expect(Math.abs(s.x)).toBeLessThan(3)
  })

  it('an underdamped spring overshoots the target before settling', () => {
    const s = new Spring(0, 260, 0.3)
    s.target = 1
    let peak = 0
    for (let i = 0; i < 120; i++) {
      s.step(1 / 60)
      peak = Math.max(peak, s.x)
    }
    expect(peak).toBeGreaterThan(1.05)
    // 임계 감쇠(zeta = 1)는 넘치지 않는다
    const c = new Spring(0, 260, 1)
    c.target = 1
    for (let i = 0; i < 120; i++) {
      c.step(1 / 60)
      expect(c.x).toBeLessThanOrEqual(1 + 1e-6)
    }
  })

  it('reduced motion jumps straight to the target', () => {
    const s = new Spring(0)
    s.target = 2
    expect(s.step(1 / 60, true)).toBe(true)
    expect(s.x).toBe(2)
    expect(s.v).toBe(0)
    expect(s.step(1 / 60, true)).toBe(false)
  })
})

describe('cssBezier', () => {
  it('reads a CSS cubic-bezier string into the same curve', () => {
    const f = cssBezier('cubic-bezier(0.4, 0, 0.2, 1)')
    const g = cubicBezier(0.4, 0, 0.2, 1)
    for (const k of [0, 0.1, 0.33, 0.5, 0.8, 1]) expect(f(k)).toBeCloseTo(g(k), 9)
  })
  it.each(['cubic-bezier(,,,)', 'cubic-bezier(0.2, 0.8, 0.2)', 'ease-out', 'cubic-bezier(1.2, 0, 0.2, 1)', 'cubic-bezier(0.2, 0, -0.1, 1)', 'cubic-bezier(a, 0, 0.2, 1)'])(
    'rejects %s',
    (css) => expect(() => cssBezier(css)).toThrow(),
  )
})
