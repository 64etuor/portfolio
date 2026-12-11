// 37-cross-domain — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 선언 두 줄 · 두 영역 이름 · 궤도 낱말만.

import { l } from '../_host/copy'

export const COPY = {
  l1: { pre: l('크로스 도메인 지식이 ', 'Cross-domain knowledge is the new '), em: l('경쟁력', 'edge'), post: l('이 되는 시대.', '.') },
  l2: {
    a: l('제조와 IT의 ', 'Those who understand the '),
    em1: l('경계', 'boundary'),
    b: l('를 이해하는 사람이 ', ' between manufacturing and IT '),
    em2: l('변화', 'drive change'),
    c: l('를 만듭니다.', '.'),
  },
  // 캔버스
  mfg: l('제조', 'Factory'),
  // 궤도 · 입자 낱말 (일반어 — 이름 · 수치 없음)
  termsMfg: [l('공정', 'process'), l('설비', 'equipment'), l('양산', 'ramp-up'), l('수율', 'yield'), l('금형', 'tooling'), l('품질', 'quality'), l('계측', 'metrology'), l('현장', 'shop floor')],
  termsIt: [l('데이터', 'data'), l('모델', 'model'), l('파이프라인', 'pipeline'), l('배포', 'deploy'), l('추론', 'inference'), l('스키마', 'schema'), l('센서', 'sensor'), l('학습', 'training')],
}
