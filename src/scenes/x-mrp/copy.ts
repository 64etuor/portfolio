// x-mrp — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// ERP MRP 화면에 실제로 찍히는 라벨만 — 품목 · 소요 · 재고 · 오더. 설명 문구는 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('MRP · 자재소요계획', 'MRP · Material Requirements Planning'),
  basis: l('재고 기준 ERP 일마감', 'Stock as of ERP daily close'),
  horizon: l('주 단위', 'Weekly buckets'),
  mps: l('MPS', 'MPS'),
  reset: l('초기화', 'Reset'),
  up: l('MPS 증가', 'Increase MPS'),
  down: l('MPS 감소', 'Decrease MPS'),
  bom: l('BOM', 'BOM'),
  bomCols: { code: l('품번', 'Item'), qty: l('소요', 'Qty'), lt: l('L/T', 'L/T'), lot: l('로트', 'Lot') },
  make: l('생산', 'Make'),
  buy: l('구매', 'Buy'),
  rows: [
    l('총소요량', 'Gross requirements'),
    l('예정입고', 'Scheduled receipts'),
    l('기말재고(예상)', 'Projected on hand'),
    l('순소요량', 'Net requirements'),
    l('계획오더 입고', 'Planned receipts'),
    l('계획오더 발주', 'Planned releases'),
  ],
  master: {
    lt: l('리드타임', 'Lead time'),
    lot: l('로트', 'Lot sizing'),
    ss: l('안전재고', 'Safety stock'),
    onHand: l('현재고', 'On hand'),
    price: l('단가', 'Unit cost'),
    parent: l('상위', 'Parent'),
  },
  weekUnit: l('주', 'wk'),
  moq: l('최소', 'MOQ'),
  fence: l('L/T 펜스', 'L/T fence'),
  releases: l('계획오더 발주 · 전 품목', 'Planned releases · all items'),
  kpi: {
    po: l('구매발주', 'Purchase orders'),
    wo: l('생산지시', 'Work orders'),
    risk: l('결품 위험', 'Shortage risk'),
    amount: l('발주 금액', 'PO value'),
  },
  unitCase: l('건', ''),
  unitItem: l('품목', 'items'),
  manwon: l('만원', ''),
  won: l('원', 'KRW'),
  risk: l('결품 위험', 'Short'),
  items: [
    l('배터리팩 모듈 48V', 'Battery pack module 48V'),
    l('셀 모듈 16S', 'Cell module 16S'),
    l('원통형 셀 21700', 'Cylindrical cell 21700'),
    l('니켈 스트립 0.15t', 'Nickel strip 0.15t'),
    l('BMS 보드 16S', 'BMS board 16S'),
    l('와이어링 하네스', 'Wiring harness'),
    l('케이스 상·하', 'Case, top/bottom'),
    l('나사 M3×8', 'Screw M3×8'),
  ],
}
