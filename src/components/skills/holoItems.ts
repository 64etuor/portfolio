// 선택한 영역의 기술 목록과 홀로그램은 같은 순서를 쓴다.
import { SKILL_AREAS } from '@/components/gallery/data'
import { catalogEntry } from '@/scenes/catalog'
import type { LocalizedString } from '@/i18n/content'

export interface HoloSlot {
  file: string
  slug: string
  title: string
  tag: string
}

export function holoSlots(at: number, t: (s: LocalizedString) => string): HoloSlot[] {
  return SKILL_AREAS[at].skills.map(({ file, title }) => {
    const scene = catalogEntry(file)
    if (!scene) throw new Error('Unknown skill scene: ' + file)
    return { file, slug: scene.slug, title: t(title), tag: t(scene.title) }
  })
}
