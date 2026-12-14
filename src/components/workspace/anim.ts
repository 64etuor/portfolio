// 작업실 움직임의 공통 도구 — 감쇠(지수 접근) · 스프링 · 이징. 엔진과 유리 키 판이 같은 손맛을 쓰도록 한곳에 둔다.

import { MOTION } from '@/lib/design/tokens'

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const smooth = (k: number) => k * k * (3 - 2 * k)
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)

/**
 * CSS cubic-bezier(x1, y1, x2, y2) 와 같은 곡선 — 진행 k(0..1) → 값. HTML 쪽 CSS 전환과 같은 곡선을 프레임 단위로 쓸 때.
 * x(t) = k 인 t 를 뉴턴법으로 찾는다(곡선이 단조라 몇 번이면 수렴한다).
 */
export function cubicBezier(x1: number, y1: number, x2: number, y2: number) {
  const at = (t: number, a: number, b: number) => ((1 - 3 * b + 3 * a) * t + (3 * b - 6 * a)) * t * t + 3 * a * t
  const slope = (t: number, a: number, b: number) => 3 * (1 - 3 * b + 3 * a) * t * t + 2 * (3 * b - 6 * a) * t + 3 * a
  return (k: number) => {
    if (k <= 0) return 0
    if (k >= 1) return 1
    let t = k
    for (let i = 0; i < 8; i++) {
      const d = slope(t, x1, x2)
      if (Math.abs(d) < 1e-6) break
      t = clamp01(t - (at(t, x1, x2) - k) / d)
    }
    return at(t, y1, y2)
  }
}
/** 'cubic-bezier(a, b, c, d)' → 곡선 함수 — CSS 와 같은 토큰 문자열을 그대로 쓴다 */
export function cssBezier(css: string) {
  const n = css
    .match(/^cubic-bezier\(([^)]+)\)$/)?.[1]
    .split(',')
    .map((p) => (p.trim() === '' ? NaN : Number(p)))
  // x1 · x2 는 0..1 이어야 곡선이 시간에 대해 함수가 된다(CSS 와 같은 제약)
  const ok = n?.length === 4 && !n.some(Number.isNaN) && n[0] >= 0 && n[0] <= 1 && n[2] >= 0 && n[2] <= 1
  if (!n || !ok) throw new Error(`cubic-bezier 가 아니다: ${css}`)
  return cubicBezier(n[0], n[1], n[2], n[3])
}

/** --ease-out 과 같은 곡선(정본 src/lib/design/tokens.ts 의 MOTION.ease.out) */
export const easeOut = cssBezier(MOTION.ease.out)

/** 지수 접근에서 이번 프레임에 남은 거리 중 다가갈 몫(rate = 1초에 e 배로 줄어드는 정도). */
export const dampK = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)

/** 프레임 속도와 무관한 지수 접근(rate = 1초에 e 배로 줄어드는 정도). */
export const damp = (v: number, target: number, rate: number, dt: number) => v + (target - v) * dampK(rate, dt)

/**
 * 1차원 스프링 — 누름 · 들림 · 튀어 오름처럼 「손에 닿는」 움직임용. zeta < 1 이면 살짝 넘쳤다 돌아온다.
 * 작은 고정 간격으로 쪼개 적분해 프레임이 끊겨도 폭주하지 않는다.
 */
export class Spring {
  x: number
  v = 0
  target: number
  constructor(
    value: number,
    public stiffness = 260,
    public zeta = 0.7,
  ) {
    this.x = value
    this.target = value
  }
  /** 움직였으면 true */
  step(dt: number, reduced = false): boolean {
    if (reduced) {
      const moved = this.x !== this.target
      this.x = this.target
      this.v = 0
      return moved
    }
    if (Math.abs(this.target - this.x) < 1e-4 && Math.abs(this.v) < 1e-4) {
      if (this.x !== this.target) {
        this.x = this.target
        return true
      }
      return false
    }
    const k = this.stiffness
    const c = 2 * Math.sqrt(k) * this.zeta
    let left = dt
    while (left > 0) {
      const h = Math.min(left, 1 / 120)
      this.v += (k * (this.target - this.x) - c * this.v) * h
      this.x += this.v * h
      left -= h
    }
    return true
  }
}
