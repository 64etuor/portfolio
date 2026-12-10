// 작업실 움직임의 공통 도구 — 감쇠(지수 접근) · 스프링 · 이징. 엔진과 유리 키 판이 같은 손맛을 쓰도록 한곳에 둔다.

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const smooth = (k: number) => k * k * (3 - 2 * k)
export const easeInOut = (k: number) => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2)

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
