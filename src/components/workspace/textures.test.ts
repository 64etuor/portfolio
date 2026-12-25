import { describe, expect, it } from 'vitest'
import { once } from './textures'

describe('once', () => {
  it('같은 인자면 처음 그린 것을 돌려주고, 인자가 다르면 새로 그린다', () => {
    let calls = 0
    const draw = once('test-once', (w: number, tone: string) => ({ w, tone, n: ++calls }))
    const a = draw(4, 'oak')
    expect(draw(4, 'oak')).toBe(a)
    expect(draw(8, 'oak')).not.toBe(a)
    expect(calls).toBe(2)
  })
})
