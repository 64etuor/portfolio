import { expect, it } from 'vitest'
import { SKILL_AREAS } from '@/components/gallery/data'
import { catalogEntry } from '@/scenes/catalog'
import { loaderFor } from '@/scenes/loaders'
import { holoSlots } from './holoItems'

it('모든 역량은 서로 다른 재생 가능한 장면을 가리킨다', () => {
  const files = SKILL_AREAS.flatMap((area) => area.skills.map((card) => card.file))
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
    expect(slots).toHaveLength(area.skills.length)
    expect(new Set(slots.map((slot) => slot.file)).size).toBe(slots.length)
    area.skills.forEach((card, i) => {
      expect(slots[i]).toMatchObject({ file: card.file, title: card.title.ko })
    })
  })
})

it.each([
  ['process', '공정기술', 'x-weld-doe'],
  ['process', '기구 설계', 'x-hw-design'],
  ['manufacturing', '생산관리', 'x-mrp'],
  ['manufacturing', '원가관리', 'x-cost'],
  ['manufacturing', '품질관리', 'x-lab-process-risk'],
])('%s의 %s는 영역 제목과 상세 목록에 모두 표시하고 전용 장면에 연결한다', (key, title, file) => {
  const area = SKILL_AREAS.find((item) => item.key === key)
  expect(area?.label.ko).toContain(title)
  expect(area?.skills.find((item) => item.title.ko === title)?.file).toBe(file)
})

it.each([
  ['dev', '소프트웨어 아키텍처 설계', 'architecture'],
  ['dev', '프론트엔드 개발', 'frontend'],
  ['dev', '데스크톱 앱 개발', 'desktop-app'],
  ['dev', '설비·시스템 연동', 'mes-line'],
  ['dev', '업무용 앱 개발', 'field-app'],
  ['data', '머신러닝', 'machine-learning'],
  ['data', '탐색적 데이터 분석 및 가설 검정', 'hypothesis-test'],
  ['data', '고객 행동 분석', 'cohorts'],
  ['ai', '검색 품질 평가', 'search-ranking'],
  ['process', '설비 관리 및 보전', 'maintenance'],
  ['ops', '팀 관리 및 인력 교육', 'team-allocation'],
])('%s · %s에서 %s 장면을 재생한다', (key, title, slug) => {
  const at = SKILL_AREAS.findIndex((area) => area.key === key)
  expect(holoSlots(at, (s) => s.ko).find((slot) => slot.title === title)?.slug).toBe(slug)
})
