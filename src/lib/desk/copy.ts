// 작업실 셸(페이지 위 막대)의 문구 — 페이지 본문이 아니라 틀의 말이라 여기 모은다.
import type { LocalizedString } from '@/i18n/content'

export const DESK_COPY = {
  /** 막대 왼쪽 — 책상으로 돌아가기 */
  back: { ko: '작업실', en: 'Desk' },
  backLabel: { ko: '작업실로 돌아가기', en: 'Back to the desk' },
  /** 다른 물건으로 바로 가기 */
  switcher: { ko: '다른 물건', en: 'Other objects' },
  /** 테마 단추 — 누르면 갈 쪽을 보인다(지금이 Light 면 「Dark」). 표기는 두 언어 모두 Light / Dark 로 같다 */
  toDark: { ko: 'Dark', en: 'Dark' },
  toLight: { ko: 'Light', en: 'Light' },
  /** 스크린 리더 · 툴팁 — 풀어서 */
  toDarkLabel: { ko: '다크 모드로 전환', en: 'Switch to dark mode' },
  toLightLabel: { ko: '라이트 모드로 전환', en: 'Switch to light mode' },
  /** 종이 묶음(이력서) 넘기기 */
} satisfies Record<string, LocalizedString>
