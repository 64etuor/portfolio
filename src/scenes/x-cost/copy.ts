// x-cost — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 원가 분해 도면에 실제로 찍히는 것만 — 항목명 · 원가 동인 · 레버 · 지수. 설명문 · 슬로건은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('운영경비 원가 분해', 'OPEX cost teardown'),
  sub: l('배터리팩 · 정수기 부품 · 와이어링 하네스', 'Battery packs · purifier parts · wiring harnesses'),
  phases: [l('원가 적층', 'Cost stack'), l('1원리 분해', 'First principles'), l('낭비 제거', 'Waste removed'), l('재적층', 'Restacked')],

  // data.ts LINES 와 같은 순서 — nm 항목, f 원가 동인(1원리), lever 조치
  lines: [
    { nm: l('재료비 · 조달단가', 'Materials · unit price'), f: l('조달단가 × 자재 사용량', 'Unit price × material usage'), lever: l('조달단가 재협상', 'Supplier repricing') },
    { nm: l('직접 공수', 'Direct labor'), f: l('투입 공수 × 임율 ÷ Capa', 'Labor hours × rate ÷ capacity'), lever: l('라인 운영구조 재설계', 'Line redesign') },
    { nm: l('자재 · 소모품', 'Parts · consumables'), f: l('소모량 × 단가', 'Consumption × unit price'), lever: l('사용량 재산정', 'Usage re-costed') },
    { nm: l('재고 유지비', 'Inventory carrying'), f: l('재고 흐름 × 보유 기간', 'Stock flow × days held'), lever: l('생산계획 · 재고 정비', 'Planning · inventory reset') },
    {
      nm: l('불량 · 재작업 · 폐기', 'Defects · rework · scrap'),
      f: l('불량률 × 재작업 공수', 'Defect rate × rework hours'),
      lever: l('비전검사 · 0불량', 'Vision inspection · 0 defects'),
    },
    { nm: l('간접 · 운영', 'Indirect · operations'), f: l('인원 × 운영 공수', 'Headcount × operating hours'), lever: l('인원 · 공수 운영 정비', 'Staffing · labor reset') },
  ],

  idxLabel: l('운영경비 지수', 'OPEX index'),
  hero: l('−85%', '−85%'),
  heroNote: l('조달단가 재협상 · 라인 운영구조 재설계', 'Supplier repricing · line redesign'),
  rail: { base: l('기준 100', 'Base 100'), after: l('15', '15') },
  footnote: l('항목별 지수는 예시 · 합계 −85%는 실적', 'Line values illustrative · −85% total actual'),
  aria: l('운영경비 원가 탑: 원가 동인별로 분해해 낭비를 걷어내고 지수 100에서 15로', 'OPEX cost tower: broken down by cost driver, waste removed, index 100 to 15'),
}
