// x-excel-to-db — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 엑셀 시트 · DB 테이블 · Power BI 리포트에 실제로 찍히는 것과 결과 지표만. 회사 · 기간 키커 · 단계 캡션은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  aria: l('공정 데이터 관리 시스템 — 엑셀 문서 · DB · Power BI', 'Process data management — Excel files · database · Power BI'),
  project: l('공정 데이터 관리 시스템', 'Process Data Management System'),
  unit: l('분 / 일', 'min / day'),
  heroLabel: l('사무 공수 감축', 'Office labor reduced'),
  heroNote: l('연 약 5천만원', '≈ ₩50M / yr'),
  st: l('제품 ST −50%', 'Product ST −50%'),
  award: l('2023 MOC Best Employee', '2023 MOC Best Employee'),
  gateway: l('On-prem Gateway · 자동 갱신', 'On-prem Gateway · auto refresh'),
  // SLABS 와 같은 순서(DB 테이블)
  slabs: [l('생산실적', 'Production'), l('공수', 'Labor hours'), l('불량', 'Defects'), l('KPI', 'KPI'), l('BOM · ST', 'BOM · ST'), l('워크오더 · OPEX', 'Work order · OPEX')],
  // 시트 아틀라스 순서(4×2)
  sheetTabs: [l('생산실적', 'Output'), l('공수', 'Labor'), l('불량', 'Defects'), l('KPI', 'KPI'), l('BOM', 'BOM'), l('ST', 'ST'), l('워크오더', 'Work orders'), l('OPEX', 'OPEX')],
  sheetSuffixes: [l('_v3_최종.xlsx', '_v3_final.xlsx'), l('_0412.xlsx', '_0412.xlsx'), l('_rev2.xlsx', '_rev2.xlsx'), l('(사본).xlsx', '(copy).xlsx')],
  // Power BI 리포트 페이지
  report: {
    title: l('공정 데이터 대시보드', 'Process Data Dashboard'),
    subtitle: l('생산 · 품질 · 원가 · 2023년 11월', 'Production · quality · cost · Nov 2023'),
    period: l('기간', 'Period'),
    periodV: l('2023-11-01 ~ 11-30', '2023-11-01 – 11-30'),
    line: l('라인', 'Line'),
    proc: l('공정', 'Process'),
    all: l('전체', 'All'),
    tabs: [l('생산현황', 'Production'), l('불량현황', 'Defects'), l('KPI', 'KPI')],
    refresh: l('마지막 새로 고침', 'Last refresh'),
    refreshing: l('새로 고침 중…', 'Refreshing…'),
    gw: l('On-premises Gateway', 'On-premises Gateway'),
    trend: l('일별 생산량 · 목표 대비', 'Daily output vs target'),
    output: l('생산량', 'Output'),
    target: l('목표', 'Target'),
    stacked: l('라인 · 교대별 생산량', 'Output by line · shift'),
    day: l('주간', 'Day'),
    night: l('야간', 'Night'),
    pareto: l('불량 유형 파레토', 'Defect Pareto'),
    count: l('건수', 'Count'),
    cum: l('누적 %', 'Cum. %'),
    wo: l('워크오더 현황', 'Work orders'),
    woCols: [l('WO', 'WO'), l('품목', 'Item'), l('계획', 'Plan'), l('실적', 'Actual'), l('달성률', 'Attain.'), l('상태', 'Status')],
    woState: { done: l('완료', 'Done'), run: l('진행', 'Running'), late: l('지연', 'Delayed'), wait: l('대기', 'Queued') },
    // KPIS 와 같은 순서
    kpis: [
      { label: l('생산량 · 일평균', 'Output · daily avg'), unit: l('EA', 'EA'), note: l('목표 600', 'Target 600') },
      { label: l('FPY · 직행률', 'FPY · first pass yield'), unit: l('%', '%'), note: l('목표 97.0%', 'Target 97.0%') },
      { label: l('불량률', 'Defect rate'), unit: l('%', '%'), note: l('관리 상한 0.50%', 'Limit 0.50%') },
      { label: l('OPEX · 월', 'OPEX · month'), unit: l('백만원', 'M KRW'), note: l('예산 125백만원', 'Budget ₩125M') },
    ],
    // PARETO 와 같은 순서
    paretoNames: [l('납땜', 'Solder'), l('커넥터', 'Connector'), l('스크래치', 'Scratch'), l('라벨', 'Label'), l('기능 NG', 'Func. NG'), l('기타', 'Other')],
  },
}
