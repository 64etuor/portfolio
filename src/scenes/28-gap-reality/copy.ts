// 28-gap-reality — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 선언 두 줄 + 곡선 끝 이름표 + 축 이름만. 범례 · 장면 머리표는 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  // \n 은 줄바꿈(white-space: pre-line)
  s1: { pre: l('많은 기업들이 ', 'Many companies invest in '), em: l('디지털 전환', 'digital transformation'), post: l('에\n투자합니다.', '.') },
  s2: { pre: l('하지만 ', 'Few get the '), emPre: l('기대만큼의 ', ''), void: l('성과', 'results'), post: l('를\n내지 못하는 경우가 많습니다.', ' they expected.') },
  // 캔버스
  expected: l('기대', 'Expected'),
  actual: l('성과', 'Actual'),
  gap: l('격차', 'Gap'),
  axisX: l('투자 · 시간  →', 'Investment · time  →'),
  axisY: l('성과  ↑', 'Results  ↑'),
}
