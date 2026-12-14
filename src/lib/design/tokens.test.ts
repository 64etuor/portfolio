import { describe, expect, it } from 'vitest'
import { DESK, INK, INK_ROOT, MOTION, SHELL, SHELL_BUTTON, WORKSPACE } from './tokens'

const keys = (o: object) => Object.keys(o).sort()

describe('design tokens', () => {
  it.each([
    ['DESK', DESK],
    ['WORKSPACE', WORKSPACE],
    ['SHELL', SHELL],
  ] as const)('%s has the same keys for light and dark (a theme switch never leaves a stale value)', (_, group) => {
    expect(keys(group.dark)).toEqual(keys(group.light))
  })

  it('every INK / INK_ROOT name is also a themed SHELL alias, so themes override all defaults', () => {
    const shell = new Set(Object.keys(SHELL.light))
    for (const k of [...Object.keys(INK), ...Object.keys(INK_ROOT)]) expect(shell.has(k), k).toBe(true)
  })

  it('INK_ROOT does not overlap INK (screen-only values live in one place)', () => {
    for (const k of Object.keys(INK_ROOT)) expect(k in INK, k).toBe(false)
  })

  it('shell button transition reuses the shared fast duration', () => {
    expect(SHELL_BUTTON['transition-duration']).toBe(`${MOTION.dur.fast}ms`)
  })

  it('durations are ascending positive ms (fast < base < slow < page)', () => {
    const { fast, base, slow, page } = MOTION.dur
    expect(0 < fast && fast < base && base < slow && slow < page).toBe(true)
  })

  it('every easing is a valid cubic-bezier with x in [0, 1]', () => {
    for (const [k, v] of Object.entries(MOTION.ease)) {
      const m = v.match(/^cubic-bezier\(([-\d.]+), ([-\d.]+), ([-\d.]+), ([-\d.]+)\)$/)
      expect(m, k).not.toBeNull()
      const [x1, , x2] = m!.slice(1).map(Number)
      expect(x1 >= 0 && x1 <= 1 && x2 >= 0 && x2 <= 1, k).toBe(true)
    }
  })
})
