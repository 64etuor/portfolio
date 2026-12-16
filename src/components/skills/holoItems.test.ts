import { expect, it } from 'vitest'
import { SKILL_AREAS } from '@/components/gallery/data'
import { catalogEntry } from '@/scenes/catalog'
import { loaderFor } from '@/scenes/loaders'
import { holoSlots } from './holoItems'

it('모든 역량은 서로 다른 재생 가능한 장면을 가리킨다', () => {
  const files = SKILL_AREAS.flatMap((area) => area.cards.map((card) => card.file))
  const slugs = files.map((file) => {
    expect(loaderFor(file)).toBeTypeOf('function')
    const slug = catalogEntry(file)?.slug
    expect(slug).toBeTruthy()
    return slug
  })
  expect(new Set(slugs).size).toBe(files.length)
})

SKILL_AREAS.forEach((area, at) => {
  it(`${area.key} 고리는 장면을 중복 없이 배치하고 각 역량의 줄 번호를 유지한다`, () => {
    const slots = holoSlots(at, (s) => s.ko)
    expect(new Set(slots.map((slot) => slot.file)).size).toBe(slots.length)
    area.cards.forEach((card, i) => {
      expect(slots.find((slot) => slot.own === i)).toMatchObject({ file: card.file, title: card.title.ko })
    })
  })
})
