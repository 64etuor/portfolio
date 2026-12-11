// 30-collision — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 선언 두 줄 · 현업 쪽 낱말 군단 · 양쪽 이름만.

import { l } from '../_host/copy'

export const COPY = {
  // 둘째 줄은 글자 단위로 깨진다 — 문장 통째로 둔다
  line1: l('서로 다른 언어를 사용하는 순간,', 'The moment two sides speak different languages,'),
  line2: l('요구사항은 왜곡되고 프로젝트는 멀어집니다.', 'requirements warp and projects drift apart.'),
  // 현업 쪽 낱말 (개발 쪽은 원래 영어)
  field: [
    l('공정', 'process'), l('불량률', 'defect rate'), l('금형', 'tooling'), l('양산', 'ramp-up'),
    l('치수', 'dimension'), l('납기', 'lead time'), l('현장', 'shop floor'), l('설비', 'equipment'),
    l('타발', 'stamping'), l('검사', 'inspection'), l('로트', 'lot'), l('수율', 'yield'),
  ],
  sideField: l('현업', 'FIELD'),
  sideDev: l('개발', 'DEV'),
}
