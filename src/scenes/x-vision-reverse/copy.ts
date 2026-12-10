// x-vision-reverse — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 비전 검사기 HMI 에 실제로 뜨는 것만 — 스테이션 이름 · 판정 · 설비 역할 · 결과 지표. 서사 줄 · 기간 태그는 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  header: l('배터리 모듈 · 셀 극성 비전 검사', 'Battery module · cell polarity vision check'),
  revMain: l('역삽 검출 · REVERSED', 'REVERSED CELL DETECTED'),
  revSub: l('극성 − / + 반전 · NG 배출', 'Polarity − / + flipped · NG reject'),
  // MACHINES 와 같은 순서
  roles: [
    l('의료키트 조립 설비 · 사급', 'Medical-kit assembly · supplied unit'),
    l('사출 인서트·너트 누락 검사', 'Molded part insert/nut check'),
    l('배터리 모듈 역삽 검사', 'Battery module reverse check'),
    l('예비 보관', 'Spare'),
  ],
  // HUD_LINE_AT 과 같은 순서 — 결과 지표
  lines: [l('유휴 M/C 재활용 4대 · 절감 ≈ 400만원', 'Idle M/Cs reused 4 · saved ≈ ₩4M'), l('필드 불량 0건', 'Field defects 0')],
}
