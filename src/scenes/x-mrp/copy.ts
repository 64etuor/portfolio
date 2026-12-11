// x-mrp — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// ERP MRP 화면에 실제로 찍히는 라벨과 예외 메시지만 — 품목 · 소요 · 재고 · 오더 · 페깅. 설명 문구는 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  aria: l(
    'MRP · 자재소요계획 — 저수준코드 순 BOM 전개 · 순소요 · 리드타임 오프셋 · 지연 오더 페깅과 대체 리드타임 긴급조달',
    'MRP — low-level-code BOM explosion · netting · lead-time offset · past-due pegging and alternate-lead-time expedite',
  ),
  title: l('MRP · 자재소요계획', 'MRP · Material Requirements Planning'),
  /** 품목명 — data.ts ITEMS 순서 */
  names: [
    l('배터리팩 48V', 'Battery pack 48V'),
    l('셀 모듈 16S', 'Cell module 16S'),
    l('원통형 셀 21700', '21700 cell'),
    l('니켈 스트립', 'Nickel strip'),
    l('BMS 16S', 'BMS 16S'),
    l('와이어 하네스', 'Wire harness'),
    l('케이스 세트', 'Case set'),
    l('나사 M3', 'Screw M3'),
  ],
  /** 분해 콜아웃 — 부모 1개당 소요량 */
  per: l('/ 상위 1', 'per parent'),
  perPack: l('/ 팩', 'per pack'),
  /** 공용 부품(부모 여럿) */
  shared: l('공용', 'common'),
  /** 저수준코드 */
  llc: l('LLC', 'LLC'),
  ea: l('EA', 'EA'),
  wk: l('주', 'wk'),
  week: l('W', 'W'),
  mps: l('MPS', 'MPS'),
  today: l('오늘', 'Today'),
  pd: l('지연', 'PD'),
  /** 레코드 첫 칸 — 현재고(예상재고 줄) · 지연 발주(발주 줄) */
  ohPd: l('재고/지연', 'OH / PD'),
  lt: l('L/T', 'L/T'),
  l4l: l('L4L', 'L4L'),
  moq: l('MOQ', 'MOQ'),
  ss: l('SS', 'SS'),
  oh: l('현재고', 'On hand'),
  buy: l('구매', 'Buy'),
  make: l('생산', 'Make'),
  po: l('PO', 'PO'),
  wo: l('WO', 'WO'),
  /** MRP 레코드 행 머리 */
  rec: {
    gross: l('총소요', 'Gross req.'),
    sched: l('예정입고', 'Sched. receipts'),
    poh: l('예상재고', 'Proj. on hand'),
    net: l('순소요', 'Net req.'),
    rcpt: l('계획입고', 'Planned receipt'),
    rel: l('계획발주', 'Planned release'),
  },
  /** 예외 카드 */
  ex: {
    head: l('예외 메시지', 'Exception messages'),
    late: l('발주일 경과', 'Release past due'),
    need: l('소요', 'Need'),
    net: l('순소요', 'net'),
    lot: l('로트', 'lot'),
    peg: l('페깅', 'Pegging'),
    risk: l('위험', 'at risk'),
    action: l('조치', 'Action'),
    expedite: l('대체 L/T · 공급사 당김 + 항공(CAO · UN3480)', 'Alt. L/T · supplier pull-in + air (CAO · UN3480)'),
    release: l('발주', 'release'),
    shift: l('뒤로 미루기', 'move out'),
    more: l('외', 'more'),
    none: l('예외 없음', 'No exceptions'),
    firm: l('계획 확정 가능', 'Plan ready to firm'),
    toFirm: l('확정 대상', 'To firm'),
    orders: l('계획오더', 'Planned orders'),
    unit: l('건', ''),
  },
  ctl: {
    up: l('MPS 증가', 'Increase MPS'),
    down: l('MPS 감소', 'Decrease MPS'),
    prev: l('이전 주', 'Previous week'),
    next: l('다음 주', 'Next week'),
    expedite: l('긴급조달', 'Expedite'),
    reset: l('초기화', 'Reset'),
  },
  legend: {
    poh: l('예상재고', 'Proj. on hand'),
    ss: l('안전재고', 'Safety stock'),
    order: l('계획오더 · 로트', 'Planned order · lots'),
    lt: l('리드타임', 'Lead time'),
  },
}
