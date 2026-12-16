// x-smart-factory — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 디지털 트윈 · ERP · 바코드 · 태블릿 화면에 실제로 뜨는 것만. 프로그램 · 기간 · 역할 키커와 단계 캡션은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('생산관리 시스템 · ERP 연동', 'Production reporting · ERP integration'),
  // SYSTEMS 와 같은 순서 — 도입 상태
  systems: [l('Ecount ERP', 'Ecount ERP'), l('바코드 · ERP 연계', 'Barcode · ERP-linked'), l('태블릿 생산현황', 'Tablet production status')],
  // LINES 와 같은 순서
  lines: [l('2차전지 배터리팩', 'Battery packs'), l('정수기 부품', 'Water purifier parts'), l('와이어링 하네스', 'Wiring harness')],
  warehouse: l('자재 창고', 'Warehouse'),
  panels: {
    erp: { title: l('ERP', 'ERP'), sub: l('Ecount ERP', 'Ecount ERP') },
    tablet: { title: l('태블릿 생산현황', 'Tablet production'), sub: l('수작업 라인', 'Manual lines') },
    barcode: { title: l('바코드 재고', 'Barcode inventory'), sub: l('ERP 연계', 'ERP-linked') },
  },
  erpModules: [l('품목', 'Items'), l('입고', 'Inbound'), l('출고', 'Outbound'), l('재고', 'Stock')],
  // STOCK_ITEMS 와 같은 순서
  stock: [l('셀 모듈', 'Cell modules'), l('필터 하우징', 'Filter housings'), l('커넥터', 'Connectors'), l('부자재', 'Sub-materials')],
}
