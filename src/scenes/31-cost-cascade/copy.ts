// 31-cost-cascade — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 선언 한 줄 · 시작점 이름 · 세 갈래 비용 이름만.

import { l } from '../_host/copy'

export const COPY = {
  headline: { pre: l('커뮤니케이션 오류는 곧 ', 'Miscommunication turns into '), em: l('비용', 'cost'), post: l('이 됩니다.', '.') },
  origin: l('소통 오류', 'Miscommunication'),
  // LABEL_POS 와 같은 순서
  costs: [l('일정 지연', 'Schedule slip'), l('기능 미스매치', 'Spec mismatch'), l('현장 불만족', 'Unhappy shop floor')],
}
