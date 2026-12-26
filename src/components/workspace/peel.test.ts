import { describe, expect, it } from 'vitest'
import { area, fold } from './peel'

const W = 300
const H = 400
const C = { x: W, y: H }

describe('fold', () => {
  it('끌지 않으면 접힌 게 없다', () => {
    const f = fold(W, H, C, C)
    expect(f.front).toBeNull()
    expect(f.flap).toBeNull()
  })

  it('대각선으로 조금 끌면 다리 길이가 같은 귀가 생기고, 귀 끝이 끈 자리에 온다', () => {
    const f = fold(W, H, C, { x: W - 30, y: H - 30 })
    expect(area(f.flap)).toBeCloseTo((30 * 30) / 2, 3)
    expect(area(f.front)).toBeCloseTo(W * H - 450, 3)
    expect(f.flap!.some((q) => Math.abs(q.x - (W - 30)) < 1e-6 && Math.abs(q.y - (H - 30)) < 1e-6)).toBe(true)
  })

  it('앞면과 들린 부분의 넓이 합은 종이 한 장', () => {
    for (const p of [
      { x: 120, y: 80 },
      { x: -40, y: 200 },
      { x: 250, y: -100 },
    ]) {
      const f = fold(W, H, C, p)
      expect(area(f.front) + area(f.flap)).toBeCloseTo(W * H, 3)
    }
  })

  it('모서리를 윗변 너머 바로 위로 넘기면 장 전체가 윗변을 축으로 뒤집혀 위에 온다', () => {
    const f = fold(W, H, C, { x: W, y: -H })
    expect(area(f.front)).toBeCloseTo(0, 3)
    expect(area(f.flap)).toBeCloseTo(W * H, 3)
    expect(Math.max(...f.flap!.map((q) => q.y))).toBeCloseTo(0, 3)
  })
})
