// instrument-rack — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 원가 원장 · 절감 워터폴 · 계측 패널에 실제로 찍히는 것만 — 항목명 · 열 이름 · 레버 · 원장 메모. 설명문 · 슬로건은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('운영경비 원가 원장', 'OPEX Cost Ledger'),
  pills: { defects: l('0불량', '0 defects') },

  ledgerTitle: l('운영경비 원장 · 절감 워터폴', 'OPEX ledger · savings waterfall'),
  cols: { line: l('원가 항목', 'Cost line'), base: l('기준 비중', 'Base share'), after: l('절감 후', 'After') },
  total: l('운영경비 합계 (지수)', 'OPEX total (index)'),
  note: l('원장 메모', 'Ledger note'),
  /** 원장 메모의 「항목 01 / 06」 */
  item: l('항목', 'Line'),
  // LEDGER 와 같은 순서 — q 검토 · a 조치
  ledger: [
    {
      nm: l('재료비 · 조달단가', 'Materials · purchase price'),
      lever: l('LEVER ① 조달단가 재협상', 'LEVER ① Supplier repricing'),
      q: l('공급단가 근거 — 실투입 자원 vs 관행 단가', 'Unit price basis — actual input vs. customary rate'),
      a: l('실투입 기준 단가 재산정 · 협력사 재협상 · 마진 구조 개선', 'Re-costed on actual input · renegotiated with suppliers · margin structure fixed'),
    },
    {
      nm: l('직접 공수', 'Direct labor'),
      lever: l('LEVER ② 라인 운영구조 재설계', 'LEVER ② Line redesign'),
      q: l('제품 요구 공수 vs 라인 배치 손실', 'Labor the product needs vs. loss from line layout'),
      a: l('라인 운영구조 재설계 · 불필요 공수 제거 · 흐름 단축', 'Line restructured · excess labor removed · flow shortened'),
    },
    {
      nm: l('자재 · 소모품', 'Parts · consumables'),
      lever: l('LEVER ① · ② 단가·운영 개선', 'LEVER ① · ② Price · operations'),
      q: l('소모량 — 표준 대비 초과분', 'Consumption above standard'),
      a: l('소모품 사용량 재산정 · 단가·운영 개선에 묶어 정비', 'Usage re-costed · folded into price and operations fixes'),
    },
    {
      nm: l('재고 유지비', 'Inventory carrying cost'),
      lever: l('LEVER ④ 생산계획·재고 개선', 'LEVER ④ Planning · inventory'),
      q: l('수요 연동 재고 vs 계획 부재 적치', 'Demand-driven stock vs. stock from missing plans'),
      a: l('생산계획·재고 관리 정비 · 과잉 재고 축소', 'Production planning and inventory control reset · excess stock cut'),
    },
    {
      nm: l('불량 · 재작업 · 폐기', 'Defects · rework · scrap'),
      lever: l('LEVER ③ 비전검사 · 0불량', 'LEVER ③ Vision inspection · 0 defects'),
      q: l('폐기·재작업 — 검사로 제거 가능 여부', 'Scrap and rework — removable by inspection?'),
      a: l('저비용 비전검사 도입 · 역방향 삽입 원천 차단 · 0불량', 'Low-cost vision inspection · reversed insertion blocked at source · 0 defects'),
    },
    {
      nm: l('간접 · 운영', 'Indirect · operations'),
      lever: l('LEVER ② · ④ 운영 정비', 'LEVER ② · ④ Operations'),
      q: l('간접비 — 운영 필수분 vs 관성 유지분', 'Overhead — essential vs. carried by inertia'),
      a: l('인원·공수 운영 정비 · 간접 운영비 축소', 'Staffing and labor reset · indirect cost cut'),
    },
  ],

  // STEPS 와 같은 순서 — bar 는 워터폴 막대 아래 짧은 이름
  steps: [
    { nm: l('기준 운영경비', 'Baseline OPEX'), sd: l('재검토 전 · 지수 100', 'Pre-review · index 100'), bar: l('기준', 'Base') },
    { nm: l('조달단가 재협상', 'Supplier repricing'), sd: l('재료·조달원가 재산정', 'Material and sourcing cost re-costed'), bar: l('조달단가', 'Pricing') },
    { nm: l('라인 운영구조 재설계', 'Line redesign'), sd: l('직접 공수·간접비 축소', 'Direct labor and overhead cut'), bar: l('라인 운영', 'Line ops') },
    { nm: l('비전검사 · 0불량', 'Vision inspection · 0 defects'), sd: l('불량·재작업·폐기 비용 제거', 'Defect, rework and scrap cost removed'), bar: l('비전검사', 'Vision QC') },
    { nm: l('인원·공수·계획·재고', 'Staffing · planning · inventory'), sd: l('재고 유지비·운영 낭비 축소', 'Carrying cost and operating waste cut'), bar: l('인원·재고', 'Staff/inv.') },
    { nm: l('최종 운영경비', 'Final OPEX'), sd: l('기준 대비 −85%', '−85% vs. baseline'), bar: l('−85%', '−85%') },
  ],
  footnote: l(
    '단계별 값은 예시 지수 · 총 −85%(100→15)는 실적 · 원화 금액 아님',
    'Step values are an illustrative index · the −85% total (100→15) is actual · not KRW amounts',
  ),

  leversTitle: l('절감 레버', 'Savings levers'),
  // LEVERS 와 같은 순서
  levers: [
    { title: l('조달단가 재협상', 'Supplier repricing'), desc: l('실투입 기준 공급단가 재산정 · 마진 구조 개선', 'Supply prices re-costed on actual input · margin structure fixed') },
    { title: l('라인 운영구조 재설계', 'Line redesign'), desc: l('공정·배치·흐름 재설계 · 직접 공수와 간접비 축소', 'Process, layout and flow redesigned · direct labor and overhead cut') },
    { title: l('비전검사 · 0불량', 'Vision inspection · 0 defects'), desc: l('저비용 비전검사 · 역방향 삽입 차단 · 재작업·폐기 제거', 'Low-cost vision inspection · reversed insertion blocked · no rework or scrap') },
    { title: l('인원·공수·계획·재고', 'Staffing · planning · inventory'), desc: l('생산계획·인원·재고 관리 정비 · 유지비 축소', 'Planning, staffing and inventory control reset · carrying cost cut') },
  ],

  instrumentsTitle: l('절감 계측', 'Savings readout'),
  dmm: { title: l('DMM · 절감률', 'DMM · reduction'), label: l('운영경비(OPEX) 절감률', 'OPEX reduction') },
  scopeTitle: l('Scope · 원가 트레이스', 'Scope · cost trace'),
  gaugeTitle: l('Gauge · 잔여 OPEX', 'Gauge · remaining OPEX'),

  systemsTitle: l('품질 · 운영 시스템', 'Quality & operating systems'),
  // INVENTORY 와 같은 순서
  systems: [
    { nm: l('운영경비(OPEX) 구조 재검토', 'OPEX structure review'), cap: l('전 항목 재산정 · 라인 운영구조 재설계', 'Every line re-costed · line redesign'), role: l('생산관리 총괄', 'Production management lead'), status: l('−85% 달성', '−85% reached') },
    { nm: l('비전검사 시스템', 'Vision inspection system'), cap: l('셀 역방향 삽입 차단 · 재작업·폐기 제거', 'Blocks reversed cell insertion · no rework or scrap'), role: l('외부 협력', 'External partner'), status: l('0불량', '0 defects') },
    { nm: l('SQ · ISO · IATF 16949 품질체계', 'SQ · ISO · IATF 16949 quality system'), cap: l('자동차 품질표준 운영 · 고객·필드 불량 0건', 'Automotive quality standards · zero customer/field defects'), role: l('인증 관리', 'Certification'), status: l('적합', 'Compliant') },
    { nm: l('조달단가 재협상 · 계약 갱신', 'Supplier repricing · contract renewal'), cap: l('실투입 기준 공급단가 재산정 · 마진 구조 개선', 'Supply prices re-costed on actual input · margin structure fixed'), role: l('협력사 협상', 'Supplier negotiation'), status: l('재산정', 'Re-costed') },
  ],

  aria: {
    header: l('시스템 헤더', 'System header'),
    board: l('원가 원장 및 워터폴', 'Cost ledger and waterfall'),
    ledger: l('원가 원장', 'Cost ledger'),
    waterfall: l('운영경비 워터폴 차트 — 100에서 15까지 단계 하강', 'OPEX waterfall chart — stepped descent from 100 to 15'),
    levers: l('절감 레버', 'Savings levers'),
    instruments: l('계측 패널', 'Instrument panel'),
    dmm: l('OPEX 절감률 마이너스 85 퍼센트', 'OPEX reduction minus 85 percent'),
    scope: l('기준 100에서 15까지 원가 하강 트레이스', 'Cost descent trace from base 100 to 15'),
    gauge: l('잔여 운영경비 게이지 — 100에서 15로', 'Remaining OPEX gauge — 100 to 15'),
    systems: l('품질·시스템 현황', 'Quality and systems status'),
  },
}
