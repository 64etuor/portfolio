// 홀로그램 고리에 실을 장 — 그 영역의 작업 + (장이 적으면) 다른 영역의 작업을 흐린 「관련 장면」으로 채운다.
// 고리는 최소 HOLO_MIN_SLOTS 장이어야 원으로 읽힌다(두세 장이면 한 장만 떠 있는 것처럼 보인다).

import { SKILL_AREAS } from '@/components/gallery/data'
import { catalogEntry } from '@/scenes/catalog'
import type { LocalizedString } from '@/i18n/content'

export const HOLO_MIN_SLOTS = 6

export interface HoloSlot {
  file: string
  slug: string
  title: string
  tag: string
  /** 이 영역의 작업이면 0.. (점검표 줄 번호), 다른 영역에서 빌려 온 장이면 null */
  own: number | null
}

/** 영역 at 의 고리 — 자기 작업을 고르게 벌려 놓고, 사이 빈 칸을 다른 영역에서 차례로(영역마다 하나씩 돌아가며) 채운다 */
export function holoSlots(at: number, t: (s: LocalizedString) => string): HoloSlot[] {
  const toSlot = (card: (typeof SKILL_AREAS)[number]['cards'][number], own: number | null): HoloSlot => ({
    file: card.file,
    slug: catalogEntry(card.file)?.slug ?? card.file,
    title: t(card.title),
    tag: t(card.tag),
    own,
  })
  const mine = SKILL_AREAS[at].cards.map((c, i) => toSlot(c, i))
  const total = Math.max(HOLO_MIN_SLOTS, mine.length)
  if (total === mine.length) return mine
  // 다른 영역 — 바로 다음 영역부터 한 장씩 돌아가며
  const others = SKILL_AREAS.map((_, k) => SKILL_AREAS[(at + 1 + k) % SKILL_AREAS.length]).filter((a) => a !== SKILL_AREAS[at])
  const borrowed: HoloSlot[] = []
  for (let round = 0; borrowed.length < total - mine.length; round++) {
    let took = false
    for (const a of others) {
      if (borrowed.length >= total - mine.length) break
      if (a.cards[round]) {
        borrowed.push(toSlot(a.cards[round], null))
        took = true
      }
    }
    if (!took) break
  }
  // 자기 작업을 고리에 고르게 벌린다
  const slots: (HoloSlot | null)[] = Array.from({ length: mine.length + borrowed.length }, () => null)
  mine.forEach((s, i) => (slots[Math.round((i * slots.length) / mine.length)] = s))
  let b = 0
  return slots.map((s) => s ?? borrowed[b++])
}
