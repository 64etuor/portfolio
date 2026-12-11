// x-db-model — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 스키마 도구 · 파일 탐색기에 실제로 찍히는 것만 — 파일명 · 도메인 · 테이블 수 · 키 표기. 설명문은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  aria: l('공정 데이터 모델링 — 흩어진 엑셀 시트를 26 테이블 관계형 스키마로 정규화', 'Process data modelling — scattered spreadsheets normalized into a 26-table relational schema'),
  title: l('공정 데이터 모델링', 'Process Data Modelling'),
  engine: l('PostgreSQL · 3NF', 'PostgreSQL · 3NF'),
  heroUnit: l('테이블', 'tables'),
  fk: l('FK', 'FK'),
  domainsLabel: l('도메인', 'domains'),
  dup: l('중복 컬럼', 'Duplicate columns'),
  hint: l('테이블 호버 · 클릭 고정', 'Hover a table · click to pin'),
  cols: l('컬럼', 'cols'),
  refs: l('참조됨', 'referenced'),
  // DOMAINS 와 같은 순서
  domains: [l('마스터', 'MASTER'), l('생산', 'PRODUCTION'), l('품질', 'QUALITY'), l('추적', 'TRACE')],
  // SHEETS 와 같은 순서
  sheets: [
    l('prod_raw.xlsx', 'prod_raw.xlsx'),
    l('att_raw.xlsx', 'att_raw.xlsx'),
    l('불량이력_v3.xlsx', 'defects_v3.xlsx'),
    l('검사성적서_0412.xlsx', 'inspection_0412.xlsx'),
    l('BOM_최종.xlsx', 'BOM_final.xlsx'),
    l('자재입고(사본).xlsx', 'receiving(copy).xlsx'),
    l('출하_SN.xlsx', 'shipping_SN.xlsx'),
    l('라우팅_설비.xlsx', 'routing_equip.xlsx'),
  ],
}
