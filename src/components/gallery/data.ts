// 갤러리 정본 데이터 — /scenes(필름 서사) + /skills(영역별 실작업) 카드. KO/EN 병기.
// file = 씬 basename(catalog key 와 동일).

import { SCENE_CATALOG } from '@/scenes/catalog'
import { copy, type LocalizedString } from '@/i18n/content'

// file = catalog key — 오타/구식 키는 컴파일 실패.
type SceneFileKey = (typeof SCENE_CATALOG)[number]['key']

export interface GalleryCard {
  file: SceneFileKey
  title: LocalizedString
  tag: LocalizedString
  desc: LocalizedString
}

export type SkillAreaKey = 'planning' | 'smart-factory' | 'process' | 'data' | 'ops' | 'ai'

export interface SkillArea {
  key: SkillAreaKey
  label: LocalizedString
  blurb: LocalizedString
  cards: GalleryCard[]
}

const card = (file: SceneFileKey, titleKo: string, titleEn: string, tagKo: string, tagEn: string, descKo: string, descEn: string): GalleryCard => ({
  file,
  title: copy(titleKo, titleEn),
  tag: copy(tagKo, tagEn),
  desc: copy(descKo, descEn),
})

// scenes.html — 부팅 + SCENE 01–10 + 엔딩, 서사 순서대로 (12장).
export const SCENES_GALLERY: GalleryCard[] = [
  card('05-bios-boot', '콜드 오픈 · 시스템 부팅', 'Cold Open · System Boot', 'Boot', 'Boot', 'POST → SYSTEM READY.', 'POST → SYSTEM READY.'),
  card('42-era-shift', 'SCENE 01 · 시대 — THE ACCELERATION', 'SCENE 01 · Era — THE ACCELERATION', 'Scene 01', 'Scene 01', '가속하는 시대.', 'An accelerating era.'),
  card('33-ax-era', 'SCENE 02 · 선언 — AX ERA', 'SCENE 02 · Declaration — AX ERA', 'Scene 02', 'Scene 02', 'DX 다음은 AX. 데이터와 지식이 경쟁력이 된다.', 'After DX comes AX. Data and knowledge become the edge.'),
  card('28-gap-reality', 'SCENE 03 · 현실 — THE DIVERGENCE', 'SCENE 03 · Reality — THE DIVERGENCE', 'Scene 03', 'Scene 03', '기대와 성과가 갈라진다.', 'Expectations and outcomes split apart.'),
  card('29-lost-in-translation', 'SCENE 04 · 소통 — LOST IN TRANSLATION', 'SCENE 04 · Communication — LOST IN TRANSLATION', 'Scene 04', 'Scene 04', '현장과 기술 사이에서 말이 새어 나간다.', 'Meaning leaks between the floor and the tech.'),
  card('41-perspectives', 'SCENE 05 · 관점 — PERSPECTIVES', 'SCENE 05 · Perspective — PERSPECTIVES', 'Scene 05', 'Scene 05', '현장과 시스템, 두 관점.', 'The shop floor and the system, side by side.'),
  card('30-collision', 'SCENE 06 · 충돌 — LEXICAL COLLISION', 'SCENE 06 · Collision — LEXICAL COLLISION', 'Scene 06', 'Scene 06', '언어가 부딪히고 요구사항이 찢긴다.', 'Languages collide. Requirements tear.'),
  card('31-cost-cascade', 'SCENE 07 · 비용 — COST CASCADE', 'SCENE 07 · Cost — COST CASCADE', 'Scene 07', 'Scene 07', '어긋남 하나가 세 갈래 비용으로 번진다.', 'One misalignment spreads into three costs.'),
  card('32-the-connector', 'SCENE 08 · 연결 — THE CONNECTOR', 'SCENE 08 · Connection — THE CONNECTOR', 'Scene 08', 'Scene 08', '현장과 기술을 잇는 사람.', 'The person between the shop floor and technology.'),
  card('36-bridge-experts', 'SCENE 09 · 해결 — THE BRIDGE', 'SCENE 09 · Solution — THE BRIDGE', 'Scene 09', 'Scene 09', '제조와 디지털을 양쪽으로 잇는다.', 'Manufacturing and digital, joined both ways.'),
  card('37-cross-domain', 'SCENE 10 · 핵심 — CROSS-DOMAIN', 'SCENE 10 · Core — CROSS-DOMAIN', 'Scene 10', 'Scene 10', '영역이 겹치는 곳에서 경쟁력이 나온다.', 'The edge is where domains overlap.'),
  card('38-ending-catchphrase', '엔딩 · 미래를 만드는 사람', 'Ending · The Makers', 'Ending', 'Ending', '"미래를 만드는 사람."', '“The people who make the future.”'),
]

// skills — 클립보드 점검표. 영역 하나가 한 줄, 영역 장에서 작업 하나가 한 줄. 커리어 정본(간트)에 근거가 있는 작업만 싣는다
// (간트 자체 · 일반 데모 화면은 싣지 않는다).
export const SKILL_AREAS: SkillArea[] = [
  {
    key: 'planning',
    label: copy('생산계획', 'Production planning'),
    blurb: copy('소요량 · 원가 · 재고', 'Requirements, cost, inventory'),
    cards: [
      card('x-mrp', '생산계획 · MRP', 'Production Planning · MRP', 'MRP', 'MRP', 'MPS → BOM 전개 → 순소요량 → 리드타임만큼 앞당긴 발주. 안전재고 아래로 떨어지는 품목부터.', 'MPS → BOM explosion → net requirements → orders offset by lead time. Items dropping below safety stock first.'),
      card('instrument-rack', '원가 제1원칙 해부 보드', 'Cost First-Principles Board', '원가', 'Cost', 'Capa · 공수 · 자재 · 재고 흐름으로 OPEX를 제1원칙까지 분해. 운영경비 −85%의 근거.', 'OPEX broken down to first principles through capacity, labor, materials, and stock flow. The basis for a −85% cut in operating cost.'),
      card('scada-hmi', '창고물류 SCM · 재고', 'Warehouse SCM · Inventory', 'SCM', 'SCM', '창고물류 이관 개선 TF. 재고회전율 +17%.', 'Warehouse-transfer improvement task force. Inventory turnover +17%.'),
    ],
  },
  {
    key: 'smart-factory',
    label: copy('스마트팩토리', 'Smart factory'),
    blurb: copy('ERP · MES', 'ERP, MES'),
    cards: [
      card('x-smart-factory', 'ERP · 스마트 팩토리 도입', 'ERP · Smart Factory Adoption', 'ERP', 'ERP', '과제 신청부터 PM · 요구사항까지. Ecount ERP · 바코드 입출고 · 태블릿 실적으로 수기 기록 대체.', 'From the program application through PM and requirements. Ecount ERP, barcode stock moves, and tablet logging replaced paper.'),
      card('x-mes-line', '신제품 라인 MES 자체 개발', 'New Line MES, Built In-house', 'MES', 'MES', '글라스울 파우치(배터리 화재 방지) 자동화 라인. 설비 예산에 없던 MES를 자체 개발, 프로토타입 3개월. PostgreSQL · Django · React · OPC UA.', 'Glass-wool pouch line (battery fire prevention). MES was missing from the equipment budget, so I built it; prototype in three months. PostgreSQL, Django, React, OPC UA.'),
    ],
  },
  {
    key: 'process',
    label: copy('공정기술', 'Process engineering'),
    blurb: copy('용착 · 라인 · 설비 · 검사 · 추적성', 'Welding, line, equipment, inspection, traceability'),
    cards: [
      card('x-weld-doe', '초음파 용착 DOE', 'Ultrasonic Welding DOE', '용착', 'Welding', '진폭·가압력·시간 DOE. 용착 불량률 15% → 0%대, 재작업·폐기 연 6,800만원 절감.', 'DOE on amplitude, pressure, and weld time. Weld defects 15% → ~0%; ₩68M a year saved on rework and scrap.'),
      card('x-lob-balance', 'LOB 라인 밸런싱', 'LOB Line Balancing', '라인', 'Line', '지그로 병목 두 공정 단축: Neck C/T 16.72 → 12.76초, Function Test 55 → 28초. 라인 생산성 +24%.', 'Jigs cut two bottlenecks: Neck C/T 16.72 → 12.76 s, function test 55 → 28 s. Line productivity +24%.'),
      card('robot-pendant', '로봇 티칭 · 스팟 용접', 'Robot Teaching · Spot Welding', '설비', 'Equipment', '이랜텍. 티칭 펜던트로 스팟 용접 경로를 교시(PROG[SPOT_WLD]).', 'Elentec. Teaching a spot-weld path on the pendant (PROG[SPOT_WLD]).'),
      card('x-vision-reverse', '비전 검사 · 셀 역삽 검출', 'Vision Inspection · Reversed Cells', '검사', 'Inspection', '배터리 모듈 셀 극성 역삽 검출. 유휴 비전 장비 4대 재활용, 약 400만원 절감.', 'Detects reversed cell polarity in battery modules. Four idle vision machines reused, ≈ ₩4M saved.'),
      card('x-sn-trace', '공정 추적성 · S/N 관리', 'Process Traceability · S/N', '추적성', 'Traceability', '원자재 LOT → 조립 → 출하 S/N 계보 추적. 미등록 제품은 다음 공정 투입 차단. 2024 Core Value Award.', 'LOT → assembly → shipped S/N genealogy; unregistered units are blocked from later stations. 2024 Core Value Award.'),
    ],
  },
  {
    key: 'data',
    label: copy('데이터', 'Data'),
    blurb: copy('DB 전환 · 모델링', 'Databases and modeling'),
    cards: [
      card('x-excel-to-db', '엑셀 → DB 전환', 'Excel → Database', '데이터', 'Data', '담당자별 엑셀 8종을 DB 하나로, Power BI 자동 갱신. 사무 공수 하루 451분 감축.', 'Eight per-owner Excel files into one database, auto-refreshing Power BI. Office work cut by 451 minutes a day.'),
      card('db-architecture', 'DB 모델링', 'DB Modeling', 'DB', 'DB', '엑셀 파편화 → 정규화 관계형 DB(26테이블 ERD).', 'Fragmented spreadsheets → normalized relational DB (26-table ERD).'),
    ],
  },
  {
    key: 'ops',
    label: copy('조직 운영', 'Operations'),
    blurb: copy('운영 OS · 의사결정', 'Operating OS, decisions'),
    cards: [
      card('pipeline-dag', 'Notion OS · DAG', 'Notion OS · DAG', '운영 OS', 'Operating OS', 'Notion 조직 운영 OS를 노드 그래프로. SSOT · 백로그 · PRD · Decision · OKR · Runbook · 연계, 7개 하위 시스템.', 'A Notion operating system for the team, drawn as a node graph. Seven subsystems: SSOT, backlog, PRD, decisions, OKR, runbooks, integrations.'),
      card('decision-os', 'Decision OS', 'Decision OS', '의사결정', 'Decision-making', '결정론적 Gate → Score → Cap, append-only 장부.', 'Deterministic Gate → Score → Cap with an append-only ledger.'),
    ],
  },
  {
    key: 'ai',
    label: copy('AI · 지식', 'AI · Knowledge'),
    blurb: copy('에이전트 · 자동화 · RAG', 'Agents, automation, RAG'),
    cards: [
      card('x-work-radar-rails', 'Work Radar · 두 레일', 'Work Radar · Two Rails', 'AI 워크플로우', 'AI workflow', '일정·PR·백로그 신호는 자동 수집, 승격은 사람이 결정. 자동화는 샌드박스 제안 레일에서만.', 'Calendar, PR, and backlog signals are collected automatically; a person decides what gets promoted. Automation runs only in a sandboxed proposal rail.'),
      card('agent-governance', 'AI 에이전트 거버넌스', 'AI Agent Governance', '거버넌스', 'Governance', 'Boule Control Room. 에이전트 자율성 · 권한 · 감사.', 'Boule Control Room. Agent autonomy, permissions, audit.'),
      card('x-kip-evidence', 'KIP · 출처를 붙이는 RAG', 'KIP · RAG That Cites Its Sources', 'RAG', 'RAG', '사내 문서(HWP·PDF·PPTX·XLSX)를 한 색인으로 묶은 RAG. 답변 문장마다 원문 위치(파일·페이지·블록)를 붙인다.', 'RAG over internal documents (HWP, PDF, PPTX, XLSX) in one index. Every answer sentence cites file, page, and block.'),
    ],
  },
]


// 클립보드(/skills)의 글자 — 허브(영역 점검표)와 영역 장(작업 목록).
export const SKILLS_HUB = {
  title: copy('역량 점검표', 'Skills checklist'),
  works: copy('작업 {count}', '{count} works'),
  areas: copy('영역', 'Areas'),
  allAreas: copy('점검표', 'Checklist'),
  colNo: copy('번호', 'No.'),
  colArea: copy('영역', 'Area'),
  colWorks: copy('작업', 'Works'),
  colCount: copy('수량', 'Qty'),
  colCheck: copy('확인', 'Check'),
  scenes: copy('관련 장면', 'Related scenes'),
  colItem: copy('작업 · 결과', 'Work · result'),
  total: copy('합계', 'Total'),
  sheetNo: copy('문서', 'Doc'),
  revised: copy('개정', 'Rev.'),
  note: copy('줄을 누르면 그 작업의 장면이 열립니다.', 'Open a row to play its scene.'),
  hubNote: copy('영역을 누르면 작업 목록이 나옵니다.', 'Open an area to see its works.'),
}

// 점검표 양식 칸에 펜으로 써 넣는 값(문서 번호 · 개정)
export const SKILLS_FORM = { doc: 'SK-01', rev: '2026.12' }

// 영역별 메타(페이지 제목 · 설명) + 허브 줄의 작업 목록(labelLine).
export const AREA_META: Record<SkillAreaKey, { heading: LocalizedString; sub: LocalizedString; labelLine: LocalizedString }> = {
  planning: {
    heading: copy('생산계획 · 소요량 · 원가 · 재고', 'Production planning · Requirements · Cost · Inventory'),
    sub: copy('MRP, 원가 분해, 창고 SCM.', 'MRP, cost breakdown, warehouse SCM.'),
    labelLine: copy('MRP · 원가 · SCM', 'MRP · Cost · SCM'),
  },
  'smart-factory': {
    heading: copy('스마트팩토리 · ERP · MES', 'Smart factory · ERP · MES'),
    sub: copy('ERP 도입, MES 자체 개발.', 'ERP adoption, an in-house MES.'),
    labelLine: copy('ERP · MES', 'ERP · MES'),
  },
  process: {
    heading: copy('공정기술 · 용착 · 라인 · 설비 · 품질', 'Process engineering · Welding · Line · Equipment · Quality'),
    sub: copy('용착 DOE, 라인 밸런싱, 로봇 티칭, 비전 검사, S/N 추적.', 'Weld DOE, line balancing, robot teaching, vision inspection, S/N tracing.'),
    labelLine: copy('DOE · LOB · 로봇 · 비전 · S/N', 'DOE · LOB · Robot · Vision · S/N'),
  },
  data: {
    heading: copy('데이터 · DB 전환 · 모델링', 'Data · Database migration · Modeling'),
    sub: copy('엑셀 → DB 전환, DB 모델링.', 'Excel → DB, DB modeling.'),
    labelLine: copy('엑셀→DB · DB 모델링', 'Excel→DB · DB modeling'),
  },
  ops: {
    heading: copy('조직 운영 · 운영 OS · 의사결정', 'Operations · Operating OS · Decisions'),
    sub: copy('조직 운영 OS, 의사결정 장부.', 'An org operating system, a decision ledger.'),
    labelLine: copy('Notion OS · Decision OS', 'Notion OS · Decision OS'),
  },
  ai: {
    heading: copy('AI · 에이전트 · 지식', 'AI · Agents · Knowledge'),
    sub: copy('사람이 승격을 정하는 AI 워크플로우, 에이전트 권한 · 감사, 출처를 붙이는 사내 문서 RAG.', 'An AI workflow where people decide promotion, agent permissions and audit, RAG over internal documents that cites its sources.'),
    labelLine: copy('Work Radar · 에이전트 거버넌스 · KIP(RAG)', 'Work Radar · Agent governance · KIP (RAG)'),
  },
}
