import { expect, it } from 'vitest'
import { phase, TIMELINE } from '@/scenes/skill-lab/timeline'
import { capability, schedule } from '@/scenes/skill-lab/model'

it('Cpk uses the nearer limit and responds to both centering and variation', () => {
  expect(capability(0).cpk).toBeCloseTo(0.52)
  expect(capability(1).cpk).toBeCloseTo(1.04)
  expect(capability(2).cpk).toBeCloseTo(1.67)
})

it('rescheduling resolves the overlap and moves delivery by two days', () => {
  const plan = schedule(0)
  const delay = schedule(1)
  const revised = schedule(2)
  expect(delay[1].end - delay[2].start).toBe(2)
  expect(revised[2].start).toBe(revised[1].end)
  expect(revised[3].end - plan[3].end).toBe(2)
})

it('the poster captures the settled second step and playback loops to the initial pose', () => {
  expect(phase(TIMELINE.settle)).toMatchObject({ step: 1, a: 1, b: 0 })
  expect(phase(10)).toMatchObject({ step: 2, a: 1, b: 1 })
  expect(phase(TIMELINE.period)).toEqual(phase(0))
})
