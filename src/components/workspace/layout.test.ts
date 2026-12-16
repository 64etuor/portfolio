import { expect, it } from 'vitest'
import { clipBackLayout } from './layout'

it.each([
  [100, 432, 84],
  [40, 504, 103],
  [55, 671, 84],
  [175, 183, 84],
  [10, 137, 354],
  [10, 111, 269],
])('keeps Back clear of the clamp and Desk at left=%i, width=%i, top=%i', (left, width, top) => {
  const { stacked, style } = clipBackLayout({ left, right: left + width, top })
  const right = style.left + style.width
  const bottom = style.top + style.height
  expect(style.left).toBe(left)
  expect(bottom).toBeLessThan(top)
  expect(right < left + width * 0.24 || bottom < top - width * 0.19).toBe(true)
  expect(style.left >= 100 || style.top >= (stacked ? 42 : 65)).toBe(true)
})
