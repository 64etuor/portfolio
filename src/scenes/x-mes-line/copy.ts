// x-mes-line — 화면 글자(KO/EN). 표준: ../_host/copy.ts
// 라인 · MES 구성도에 실제로 붙는 것만 — 공정 이름 · 프로토콜 · 시스템 이름 · 예산표. 회사 · 기간 키커 · 스택 칩 · 설명문은 두지 않는다.

import { l } from '../_host/copy'

export const COPY = {
  title: l('설비 연동 · OPC UA / TCP/IP', 'Equipment integration · OPC UA / TCP/IP'),
  // STATIONS 와 같은 순서
  stations: [
    { label: l('비전 정렬 · 재단', 'Vision align · cut'), sub: l('01 · 롤 파우치', '01 · roll pouch') },
    { label: l('글라스울 투입', 'Glass-wool insert'), sub: l('02 · 자동', '02 · auto') },
    { label: l('용액 주입 · 밀봉', 'Fluid injection · seal'), sub: l('03 · 자동', '03 · auto') },
    { label: l('크기 · 무게 측정', 'Size · weight check'), sub: l('04 · 자동', '04 · auto') },
    { label: l('비전 검사', 'Vision inspection'), sub: l('05 · 자동', '05 · auto') },
    { label: l('적재', 'Stacking'), sub: l('06 · 자동', '06 · auto') },
  ],
  legacy: l('구형 검사 장비', 'Legacy test rig'),
  legacySub: l('별도 데이터 소스', 'Separate data source'),
  ledgerHead: l('설비 예산 · FAT 이후', 'Equipment budget · post-FAT'),
  rowEquip: l('자동화 설비 예산', 'Automation equipment'),
  rowEquipVal: l('30만불 · 초과', '$300K · over'),
  rowMes: l('MES 외주 개발비', 'MES outsourcing'),
  rowMesMissing: l('누락', 'missing'),
  rowMesBuilt: l('자체 개발', 'in-house'),
  pOpc: l('OPC UA', 'OPC UA'),
  pTcp: l('TCP/IP', 'TCP/IP'),
  pLegacy: l('MS Access → Python', 'MS Access → Python'),
  core: l('PostgreSQL', 'PostgreSQL'),
  coreSub: l('MES DB', 'MES DB'),
  api: l('Django · DRF', 'Django · DRF'),
  apiSub: l('REST API', 'REST API'),
  dash: l('Python Dash', 'Python Dash'),
  dashSub: l('실시간 공정 현황', 'Live process status'),
  client: l('React · TypeScript · Electron', 'React · TypeScript · Electron'),
  clientSub: l('MES 클라이언트 · 바코드 등록 ≤150ms', 'MES client · barcode scan ≤150 ms'),
  headline: l('MES 자체 개발', 'MES built in-house'),
}
