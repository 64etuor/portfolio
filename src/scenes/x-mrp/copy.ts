// x-mrp — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// ERP MRP 화면에 실제로 찍히는 라벨만 — 품목 · 소요 · 재고 · 오더. 설명 문구는 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  aria: l('MRP · 자재소요계획 — BOM 전개 · 계획오더 · 결품 위험', 'MRP — BOM explosion · planned orders · shortage risk'),
  title: l('MRP · 자재소요계획', 'MRP · Material Requirements Planning'),
  mps: l('MPS', 'MPS'),
  week: l('W', 'W'),
  lt: l('L/T', 'L/T'),
  reset: l('초기화', 'Reset'),
  up: l('MPS 증가', 'Increase MPS'),
  down: l('MPS 감소', 'Decrease MPS'),
  prev: l('이전 주', 'Previous week'),
  next: l('다음 주', 'Next week'),
  hero: l('계획오더', 'Planned orders'),
  unitCase: l('건', ''),
  buy: l('구매', 'Buy'),
  make: l('생산', 'Make'),
  amount: l('발주 금액', 'PO value'),
  /** 금액 표기 — 앞 기호 · 단위 · 단위 원화(나눗수) · 소수 자릿수 */
  money: { prefix: l('', '₩'), unit: l('만원', 'M'), per: l('10000', '1000000'), digits: l('0', '2') },
  risk: l('결품 위험', 'Shortage risk'),
  riskNone: l('결품 위험 없음', 'No shortage risk'),
  unitItem: l('품목', 'items'),
  short: l('결품', 'Short'),
  legend: {
    buy: l('구매오더', 'Purchase order'),
    make: l('생산지시', 'Work order'),
    poh: l('기말재고', 'Projected stock'),
    ss: l('안전재고', 'Safety stock'),
  },
}
