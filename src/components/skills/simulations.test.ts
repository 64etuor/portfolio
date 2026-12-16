import { expect, it } from 'vitest'
import { models, retention, searchMetrics } from '@/scenes/skill-lab/evidence'
import samples from '@/scenes/skill-lab/samples.json'
import { phase, TIMELINE } from '@/scenes/skill-lab/timeline'
import { bookingTrace, capability, schedule } from '@/scenes/skill-lab/model'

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

it('compares all classifiers against the same held-out data', () => {
  expect(samples.points).toHaveLength(120)
  expect(models.map((model) => model.accuracy)).toEqual([111 / 120, 114 / 120, 116 / 120])
  for (const model of models) {
    expect(model.field).toHaveLength(samples.size ** 2)
    expect(model.predicted).toHaveLength(samples.points.length)
    expect(model.field.every((p) => p >= 0 && p <= 1)).toBe(true)
  }
})

it('matches the plotted sample sizes and the reported two-sided test', () => {
  expect(samples.histograms.map((row) => row.reduce((sum, n) => sum + n, 0))).toEqual([64, 64])
  expect(samples.means[1] - samples.means[0]).toBeCloseTo(0.098, 3)
  expect(samples.p).toBeCloseTo(0.00063, 5)
})

it('retention uses the signup population and MRR counts missing results as zero', () => {
  expect(retention(1, 1)).toBeCloseTo(111 / 145)
  expect(retention(1, 6)).toBe(0.4)
  expect(searchMetrics(0)).toEqual({ recall: 0.75, mrr: (1 / 4 + 1 / 7 + 1 / 2) / 4 })
  expect(searchMetrics(2)).toEqual({ recall: 1, mrr: 0.875 })
})

it('예약 API는 입력 오류와 중복을 구분하고 정상 요청만 저장한다', () => {
  expect(bookingTrace(['25:00', '12:00', '12:00', '12:60', '13:00'])).toEqual([
    { time: '25:00', status: 422, count: 0 },
    { time: '12:00', status: 201, count: 1 },
    { time: '12:00', status: 409, count: 1 },
    { time: '12:60', status: 422, count: 1 },
    { time: '13:00', status: 201, count: 2 },
  ])
})
