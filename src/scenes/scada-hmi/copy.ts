// scada-hmi — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 재고·물류 HMI 에 실제로 찍히는 것만 — 태그 이름 · PV 라벨 · 알람/이벤트 로그 · 상태값. 설명문 · 표어 · 원칙 문구는 두지 않는다.

import { l } from '../_host/copy'

const DONE = l('완료', 'Done')

export const COPY = {
  title: l('창고물류 이관 HMI', 'Warehouse Transfer HMI'),
  plant: l('제조창고', 'Mfg. WH'),
  // NAV_TABS 와 같은 키
  tabs: {
    overview: l('개요', 'Overview'),
    line1: l('역량', 'Skills'),
    quality: l('SCM KPI', 'SCM KPI'),
    alarms: l('알람', 'Alarms'),
    history: l('이력', 'History'),
    scmtf: l('TF 개선', 'TF'),
  },
  banner: {
    active: { lvl: l('ALM · 이관 미전산화', 'ALM · Transfers not in ERP'), txt: l('제조→영업 재고 이관 수기 처리 · 재고 정확도 저하 · 과잉/부족 반복', 'Mfg.→sales transfers handled on paper · low stock accuracy · recurring over/under-stock'), btn: l('ACK · 조치 적용', 'ACK · Apply fix') },
    ramping: { lvl: l('ACK · 조치 적용 중', 'ACK · Fix in progress'), txt: l('이관 기준 · ERP 기록 · 창고 3정5S 적용', 'Transfer rules · ERP records · warehouse 5S'), btn: l('적용 중…', 'Applying…') },
    cleared: { lvl: l('RTN · 정상 복귀', 'RTN · Normal'), txt: l('재고 정확도 개선 · 과잉/부족 반복 해소 · 재고회전율 +17%', 'Stock accuracy up · over/under-stock cleared · inventory turnover +17%') },
  },
  mimic: {
    title: l('재고·물류 MIMIC', 'Inventory · logistics MIMIC'),
    tk1: l('구매 입고 · 자재창고', 'Receiving · materials WH'),
    mfg: l('MFG-WH 제조창고', 'MFG-WH'),
    accuracy: l('재고 정확도', 'Stock accuracy'),
    sls: l('영업창고 · 완제품', 'Sales WH · finished goods'),
    conv: l('CONV-1 · 제조→영업 이관', 'CONV-1 · mfg.→sales transfer'),
    match: l('정합', 'Match'),
    ctr: l('TF-CTR · SCM TF 관제', 'TF-CTR · SCM TF control'),
    leds: {
      purchasing: l('구매', 'Purch.'),
      sales: l('영업', 'Sales'),
      mfg: l('제조', 'Mfg.'),
      planning: l('생산관리', 'Prod. ctrl'),
      fiveS: l('3정5S', '5S'),
      erp: l('이관전산', 'ERP xfer'),
    },
  },
  // PV_DEFS 와 같은 순서
  pv: [
    { lbl: l('이관 전산화', 'Transfers in ERP'), sp: DONE },
    { lbl: l('재고 정확도', 'Stock accuracy'), sp: l('개선 후', 'Post-fix') },
    { lbl: l('과잉/부족 해소', 'Over/under-stock cleared'), sp: l('반복 감소', 'Fewer repeats') },
    { lbl: l('부서 승인 흐름', 'Dept. approvals'), sp: l('제조·영업', 'Mfg. · sales') },
    { lbl: l('수기 이관 리스크', 'Manual transfer risk'), sp: l('관리 대상', 'Monitored') },
  ],
  inv: {
    title: l('창고 물류 개선 과제', 'Warehouse logistics project'),
    roleTitle: l('창고 물류 개선', 'Warehouse logistics'),
    tfValue: l('창고물류 개선 TF (2023.03 ~ 2023.05)', 'Warehouse logistics TF (2023.03 – 2023.05)'),
    teamKey: l('구성', 'Team'),
    teamValue: l('TF 5명 · 제조·영업·구매·생산관리', 'TF of 5 · mfg. · sales · purchasing · prod. control'),
    problemKey: l('문제', 'Issue'),
    problemValue: l('제조→영업 재고 이관 미전산화 · 재고 정확도 저하', 'Mfg.→sales transfers not in ERP · low stock accuracy'),
    resultKey: l('성과', 'Result'),
    resultValue: l('재고 정확도 개선 · 과잉/부족 반복 해소', 'Stock accuracy up · over/under-stock cleared'),
    resultKpi: l('재고회전율 +17%', 'Inventory turnover +17%'),
    legendAdoption: l('이관 전산화 정착도', 'ERP transfer adoption'),
    legendAccuracy: l('재고 정확도', 'Stock accuracy'),
  },
  trend: {
    title: l('개선 TREND', 'Improvement trend'),
    risk: l('수기 이관 리스크 지수', 'Manual transfer risk index'),
    accuracy: l('재고 정확도', 'Stock accuracy'),
    limit: l('관리 기준선', 'Control limit'),
  },
  setpoint: {
    title: l('SETPOINT · SCM PV', 'SETPOINT · SCM PV'),
    // SP_DEFS 와 같은 순서
    rows: [
      { nm: l('재고회전율', 'Inventory turnover'), yr: l('보조 KPI', 'Secondary KPI'), pv: l('+17', '+17'), un: l('%UP', '%UP') },
      { nm: l('창고물류 이관 개선', 'Warehouse transfer project'), yr: l('2023.03 – 2023.05', '2023.03 – 2023.05'), pv: l('TF', 'TF'), un: l('3개월', '3 mo') },
      { nm: l('TF 구성', 'TF members'), yr: l('제조·영업·구매·생산관리 4개 부서', '4 depts · mfg. · sales · purchasing · prod. control'), pv: l('5명', '5'), un: l('구성', 'people') },
      { nm: l('제조·영업 이관 프로세스', 'Mfg.→sales transfer process'), yr: l('ERP 기록·승인 흐름 정리', 'ERP records · approval flow'), pv: l('DONE', 'DONE'), un: l('RTN', 'RTN') },
    ],
  },
  recentAlarms: l('최근 알람', 'Recent alarms'),
  // ALM_POOL 과 같은 순서
  alarms: [
    l('문제 정의 -- 제조·영업 간 재고 이관 미전산화 · 재고 정확도 저하', 'Problem -- mfg.→sales transfers not in ERP · low stock accuracy'),
    l('현장 확인 -- 과잉·부족 반복 구간 · 수기 이관 지점 분리', 'Site check -- over/under-stock zones and manual transfer points isolated'),
    l('프로세스 설계 -- 제조창고 출고 · 영업창고 입고 · 부서 승인 기준', 'Process design -- mfg. WH issue · sales WH receipt · approval rules'),
    l('전산 반영 -- ERP 재고 기록 기준 · 이관 처리 흐름 정합화', 'ERP rollout -- stock records aligned with transfer flow'),
    l('현장 표준화 -- 제조·영업 창고 3정5S · 재고 위치 기준', 'Site standards -- 5S and stock locations in both warehouses'),
    l('결과 -- 재고 정확도 개선 · 과잉·부족 반복 해소 · 재고회전율 +17%', 'Result -- accuracy up · over/under-stock cleared · turnover +17%'),
    l('외부 멘토링 4회 · TF 방향 피드백 반영', 'External mentoring ×4 · feedback applied to TF plan'),
    l('TF 5명 구성 · 2023.03~2023.05 창고 물류 개선', 'TF of 5 formed · warehouse logistics · 2023.03–2023.05'),
  ],
  ackEvent: l('개선 적용 확인 -- 재고 정확도 개선 · 과잉/부족 반복 해소 · 재고회전율 +17%', 'Fix confirmed -- accuracy up · over/under-stock cleared · turnover +17%'),
  io: {
    title: l('SCM·제조 역량 I/O', 'SCM · manufacturing skills I/O'),
    // IO_ITEMS 와 같은 순서
    items: [
      l('재고 흐름 분석', 'Stock flow analysis'),
      l('적정재고 기준설정', 'Target stock levels'),
      l('MRP 생산계획', 'MRP planning'),
      l('칸반(간판) 생산', 'Kanban production'),
      l('경제 로트 설계', 'Economic lot sizing'),
      l('면책구역 지정', 'Liability zones'),
      l('이관 전산화', 'Transfers in ERP'),
      l('3정5S', '5S'),
      l('Kitting 대차', 'Kitting carts'),
      l('TF 리딩 · 5명', 'TF lead · 5 people'),
      l('삼성 멘토링 4회', 'Samsung mentoring ×4'),
      l('KPI 보고', 'KPI reporting'),
    ],
    toolsTitle: l('물류·재고 관리 도구', 'Logistics · inventory tools'),
    // SW_ITEMS 와 같은 순서
    tools: [
      l('ERP 재고모듈', 'ERP inventory module'),
      l('MES 연동', 'MES integration'),
      l('재고대장 전산화', 'Digital stock ledger'),
      l('입출고 집계', 'In/out tallies'),
      l('이관 프로세스', 'Transfer process'),
      l('보고서 자동화', 'Report automation'),
    ],
  },
  kpi: {
    title: l('SCM KPI 대시보드', 'SCM KPI dashboard'),
    // Q_DEFS 와 같은 순서
    cards: [
      { big: l('전산화', 'In ERP'), cap: [l('제조→영업 재고 이관', 'Mfg.→sales stock transfers'), l('수기 → ERP 기록', 'Paper → ERP records')] },
      { big: l('3개월', '3 months'), cap: [l('TF 기간', 'TF duration'), l('2023.03 ~ 2023.05', '2023.03 – 2023.05')] },
      { big: l('정확도', 'Accuracy'), cap: [l('재고 위치·수량·책임 기준 정합', 'Location · qty · owner aligned'), l('과잉·부족 반복 해소', 'Over/under-stock cleared')] },
      { big: l('3정5S', '5S'), cap: [l('제조·영업 창고 전면 실시', 'Both warehouses, full rollout')] },
    ],
    trendTitle: l('재고회전율 TREND', 'Inventory turnover trend'),
    turnover: l('재고회전율 PV (%UP)', 'Turnover PV (%UP)'),
    leadTime: l('입출고 리드타임 PV', 'In/out lead time PV'),
  },
  events: l('개선 이벤트 기록', 'Event log'),
  history: {
    title: l('SCM 개선 추진 이력', 'SCM improvement history'),
    // HIST 와 같은 순서
    rows: [
      { when: l('Phase 1', 'Phase 1'), sub: l('분석·기준 정립', 'Analysis'), role: l('재고 흐름 분석 · 문제 정의', 'Stock flow analysis · problem definition'), org: l('SCM 개선 TF · 제조·영업·구매·생산관리', 'SCM TF · mfg. · sales · purchasing · prod. control'), body: l('과잉·부족 반복 구간 · 수기 이관 지점 분리 · 우선순위 수립', 'Over/under-stock zones and manual transfer points isolated; priorities set') },
      { when: l('Phase 2', 'Phase 2'), sub: l('프로세스 설계', 'Process design'), role: l('이관 기준 정리 · ERP 프로세스 설계', 'Transfer rules · ERP process design'), org: l('SCM 개선 TF · 구매·제조·영업 협업', 'SCM TF · purchasing · mfg. · sales'), body: l('제조 출고 · 영업 입고 · 부서 승인 기준 ERP 반영', 'Mfg. issue, sales receipt and approval rules set in ERP') },
      { when: l('Phase 3', 'Phase 3'), sub: l('현장 표준화', 'Site standards'), role: l('창고 3정5S · 재고 위치 기준 정비', 'Warehouse 5S · stock-location rules'), org: l('SCM 개선 TF · 제조창고·영업창고', 'SCM TF · mfg. & sales warehouses'), body: l('재고 위치·수량·책임 기준 정합 · 과잉·부족 반복 해소', 'Location, quantity and ownership aligned; over/under-stock cleared') },
      { when: l('결과', 'Result'), sub: l('KPI 달성', 'KPI met'), role: l('SCM 개선 TF 완료 · 보조 KPI 확인', 'SCM TF closed · secondary KPI confirmed'), org: l('SCM 개선 TF · 전체 부서', 'SCM TF · all departments'), body: l('보조 KPI 재고회전율 +17%', 'Secondary KPI: inventory turnover +17%') },
    ],
    contactTitle: l('운영자 연락 채널', 'Operator contact'),
    contact: l('CONTACT · SCM 개선 TF', 'CONTACT · SCM TF'),
  },
  scm: {
    areasTitle: l('SCM 개선 영역', 'SCM improvement areas'),
    // SCM_AREAS 와 같은 순서
    areas: [
      { root: l('구매', 'Purch.'), nm: l('입고', 'Receipt') },
      { root: l('제조WH', 'Mfg. WH'), nm: l('적정재고', 'Target stock') },
      { root: l('이관', 'Transfer'), nm: l('전산화', 'In ERP') },
      { root: l('영업WH', 'Sales WH'), nm: l('3정5S', '5S') },
      { root: l('출하', 'Shipping'), nm: l('리드타임', 'Lead time') },
    ],
    areaCap: l('개선도', 'Improvement'),
    // SCM_PV_DEFS 와 같은 순서
    pv: [
      { lbl: l('이관 전산화', 'Transfers in ERP'), val: DONE, unit: l('', ''), sp: l('수기→전산', 'Paper→ERP') },
      { lbl: l('재고 정확도', 'Stock accuracy'), val: l('개선', 'Up'), unit: l('', ''), sp: l('제조·영업', 'Mfg. · sales') },
      { lbl: l('과잉/부족 해소', 'Over/under-stock cleared'), val: DONE, unit: l('', ''), sp: l('반복 감소', 'Fewer repeats') },
      { lbl: l('보조 KPI', 'Secondary KPI'), val: l('+17', '+17'), unit: l('%', '%'), sp: l('재고회전율', 'Inventory turnover') },
      { lbl: l('TF 구성 부서', 'TF departments'), val: l('4', '4'), unit: l('개', ''), sp: l('3개월 리딩', '3-month lead') },
    ],
    trendTitle: l('TF 개선 TREND', 'TF improvement trend'),
    turnover: l('재고회전율 개선도 PV (%)', 'Turnover improvement PV (%)'),
    efficiency: l('창고 운영 효율 PV (%)', 'Warehouse efficiency PV (%)'),
    target: l('목표 기준선', 'Target line'),
    itemsTitle: l('TF 추진 항목 · 진행상태', 'TF items · status'),
    // TF_ITEMS 와 같은 순서
    items: [
      { nm: l('재고 흐름 분석', 'Stock flow analysis'), sub: l('제조·영업 창고 전체', 'Both warehouses'), v: DONE },
      { nm: l('면책구역 지정', 'Liability zones'), sub: l('제조-영업 경계 명확화', 'Mfg.–sales boundary set'), v: DONE },
      { nm: l('이관 전산 개선', 'ERP transfer fix'), sub: l('수기->ERP 전산 프로세스', 'Paper->ERP process'), v: DONE },
      { nm: l('3정5S 제조창고', '5S · mfg. WH'), sub: l('정리·정돈·청소·청결·습관화', 'Sort · set · shine · standardize · sustain'), v: DONE },
      { nm: l('3정5S 영업창고', '5S · sales WH'), sub: l('완제품 창고 전면 적용', 'Finished-goods WH, full rollout'), v: DONE },
      { nm: l('TF 킥오프', 'TF kickoff'), sub: l('구매·영업·제조·생산관리', 'Purch. · sales · mfg. · prod. control'), v: DONE },
      { nm: l('외부 멘토링 연계', 'External mentoring'), sub: l('TF 추진 방향 피드백 4회', '4 feedback sessions'), v: DONE },
      { nm: l('보조 KPI', 'Secondary KPI'), sub: l('재고회전율', 'Inventory turnover'), v: l('+17%', '+17%') },
    ],
    actionsTitle: l('개선 액션 큐', 'Action queue'),
    // ACTION_DEFS 와 같은 순서
    actions: [
      { lk: l('재고 정확도 개선', 'Stock accuracy'), sub: l('제조·영업 창고 재고 기준 정합화', 'Stock rules aligned across both WHs') },
      { lk: l('물류 흐름 개선', 'Logistics flow'), sub: l('제조→영업 이관 승인 흐름 표준화', 'Standard mfg.→sales transfer approvals') },
      { lk: l('이관 프로세스 전산화', 'Transfer process in ERP'), sub: l('제조->영업 재고 이관 ERP 처리', 'Mfg.->sales transfers processed in ERP') },
      { lk: l('창고 3정5S 실시', 'Warehouse 5S'), sub: l('제조·영업 창고 전면 정비', 'Both warehouses reorganized') },
      { lk: l('TF 주간 보고', 'Weekly TF report'), sub: l('멘토 피드백 반영', 'Mentor feedback applied') },
    ],
    done: DONE,
  },
  status: {
    state: l('상태', 'Status'),
    closed: l('종료', 'Closed'),
    review: l('검토주기', 'Review'),
    open: l('미결 항목', 'Open items'),
    node: l('노드', 'Node'),
    note: l('SCM 재고·물류 HMI', 'SCM inventory · logistics HMI'),
  },
}
