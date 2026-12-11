// x-sn-trace — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 추적성 앱 화면에 실제로 뜨는 것만 — 계층 이름 · 불량/LOT 태그 · 영향 범위 · 투입 차단. 회사 · 기간 키커와 단계 설명은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('공정 추적성 관리', 'Process Traceability'),
  layers: [l('원자재 LOT', 'RAW LOT'), l('서브 조립', 'SUB-ASSY'), l('상위 공정 조립', 'UPPER ASSY'), l('출하 제품 S/N', 'SHIPPED S/N')],
  defect: l('필드 불량 · 원자재', 'FIELD DEFECT · raw material'),
  lotFound: l('원인 LOT', 'ROOT LOT'),
  rangeUnknown: l('영향 범위 ?', 'Affected range ?'),
  rangeKnown: l('영향 S/N', 'Affected S/N'),
  gate: l('미등록 S/N', 'UNREGISTERED S/N'),
  gateSub: l('상위 공정 투입 차단', 'Blocked at upper process'),
  award: l('2024 Core Value Award', '2024 Core Value Award'),
  awardSub: l('필드 원자재 불량 재발 방지', 'Field defect recurrence prevention'),
}
