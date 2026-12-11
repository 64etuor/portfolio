// 33-ax-era — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 선언 두 줄만. 지층 이름표 · 단계 표시 · 바닥글은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  // 첫 줄은 다섯 조각이 차례로 떠오른다 — DX · (w1) · (w2: 넘어, 밑줄이 그어짐) · AX · (w4)
  l1: { w1: l('를', ''), w2: l('넘어', '→'), w4: l('의 시대.', 'era.') },
  l2: {
    lead: l('이제 제조업의 경쟁력은', 'The edge in manufacturing now starts with'),
    data: l('데이터', 'data'),
    and: l('와 ', ' and '),
    knowledge: l('지식', 'knowledge'),
    post: l('에서 시작됩니다.', '.'),
  },
}
