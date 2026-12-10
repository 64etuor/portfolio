// 작업실 셸(페이지 위 막대)의 문구 — 페이지 본문이 아니라 틀의 말이라 여기 모은다.
import type { LocalizedString } from '@/i18n/content'

export const DESK_COPY = {
  /** 막대 왼쪽 — 책상으로 돌아가기 */
  back: { ko: '작업실', en: 'Desk' },
  backLabel: { ko: '작업실로 돌아가기', en: 'Back to the desk' },
  /** 다른 물건으로 바로 가기 */
  switcher: { ko: '다른 물건', en: 'Other objects' },
  /** 낮 · 밤 단추 — 지금이 낮이면 「밤으로」 */
  toNight: { ko: '밤으로', en: 'Night' },
  toDay: { ko: '낮으로', en: 'Day' },
  themeLabel: { ko: '낮 · 밤 전환', en: 'Switch day and night' },
  /** 종이 묶음(이력서) 넘기기 */
} satisfies Record<string, LocalizedString>
