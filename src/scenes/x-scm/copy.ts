// x-scm — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 창고 현장 표지 · 상태값 · KPI 만. 설명문 · 표어는 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  aria: l('창고물류 이관 개선 TF · 재고회전율 +17%', 'Warehouse transfer TF · inventory turnover +17%'),
  title: l('창고물류 이관 개선 TF', 'Warehouse Transfer TF'),
  mfg: l('제조창고', 'Mfg. WH'),
  sales: l('영업창고', 'Sales WH'),
  unit: l('PLT', 'PLT'),
  over: l('과잉', 'Overstock'),
  short: l('부족', 'Short'),
  ok: l('적정', 'Balanced'),
  xferManual: l('이관 · 수기 전표', 'Transfer · paper slip'),
  xferErp: l('이관 · ERP 전산', 'Transfer · ERP'),
  zone: l('면책 구역', 'Liability zone'),
  heroLabel: l('재고회전율', 'Inventory turnover'),
  heroSub: l('구매 · 영업 · 제조 · 생산관리 TF', 'Purch. · Sales · Mfg. · Prod. ctrl TF'),
  before: l('개선 전', 'Before'),
  after: l('개선 후', 'After'),
  toggle: l('개선 전후', 'Before / after'),
  foot: l('상자 = 팔레트 · 수량은 예시', 'Box = pallet · illustrative qty'),
}
