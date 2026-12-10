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

export type SkillAreaKey = 'pm' | 'process' | 'dev' | 'infra' | 'pkm'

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
  card('29-lost-in-translation', 'SCENE 04 · 소통 — LOST IN TRANSLATION', 'SCENE 04 · Communication — LOST IN TRANSLATION', 'Scene 04', 'Scene 04', '기술은 손실 있는 번역. 핵심은 소통.', 'Technology translates with loss. Communication is the point.'),
  card('41-perspectives', 'SCENE 05 · 관점 — PERSPECTIVES', 'SCENE 05 · Perspective — PERSPECTIVES', 'Scene 05', 'Scene 05', 'RACK FOCUS. 현장과 시스템 사이를 오가는 초점.', 'RACK FOCUS. Focus moves between the floor and the system.'),
  card('30-collision', 'SCENE 06 · 충돌 — LEXICAL COLLISION', 'SCENE 06 · Collision — LEXICAL COLLISION', 'Scene 06', 'Scene 06', '언어가 부딪히고 요구사항이 찢긴다.', 'Languages collide. Requirements tear.'),
  card('31-cost-cascade', 'SCENE 07 · 비용 — COST CASCADE', 'SCENE 07 · Cost — COST CASCADE', 'Scene 07', 'Scene 07', '어긋남 하나가 세 갈래 비용으로 번진다.', 'One misalignment spreads into three costs.'),
  card('32-the-connector', 'SCENE 08 · 연결 — THE CONNECTOR', 'SCENE 08 · Connection — THE CONNECTOR', 'Scene 08', 'Scene 08', '현장과 기술을 잇는 사람.', 'The person between the shop floor and technology.'),
  card('36-bridge-experts', 'SCENE 09 · 해결 — THE BRIDGE', 'SCENE 09 · Solution — THE BRIDGE', 'Scene 09', 'Scene 09', '제조와 디지털을 양쪽으로 잇는다. 필름에선 Work Radar·KIP 장면이 뒤따른다.', 'Manufacturing and digital, joined both ways. In the film, Work Radar and KIP follow.'),
  card('37-cross-domain', 'SCENE 10 · 핵심 — CROSS-DOMAIN', 'SCENE 10 · Core — CROSS-DOMAIN', 'Scene 10', 'Scene 10', '영역이 겹치는 곳에서 경쟁력이 나온다. 필름에선 스마트 팩토리·엑셀→DB·MES 장면이 뒤따른다.', 'The edge is where domains overlap. In the film, smart factory, Excel → DB, and MES follow.'),
  card('38-ending-catchphrase', '엔딩 · 미래를 만드는 사람', 'Ending · The Makers', 'Ending', 'Ending', '"미래를 만드는 사람."', '“The people who make the future.”'),
]

// skills.html (허브) + skills-<area>.html (그리드).
export const SKILL_AREAS: SkillArea[] = [
  {
    key: 'pm',
    label: copy('PM', 'PM'),
    blurb: copy('경영 · 관리 · 의사결정', 'Business, management, decisions'),
    cards: [
      card('instrument-rack', '원가 제1원칙 해부 보드', 'Cost First-Principles Board', '원가', 'Cost', 'OPEX 원가를 제1원칙으로 분해한 장부.', 'An OPEX ledger built from first principles.'),
      card('gantt-cpm', '커리어 타임라인', 'Career Timeline', 'PM', 'PM', '회사와 프로젝트를 한 장의 간트로. 역할 · 기간 · 수치.', 'Companies and projects on one gantt. Role, period, key figures.'),
      card('pipeline-dag', 'Notion OS · DAG', 'Notion OS · DAG', '운영 OS', 'Operating OS', '조직 운영을 노드 그래프(DAG)로.', 'Team operations as a node graph (DAG).'),
      card('scada-hmi', '창고물류 SCM HMI', 'Warehouse SCM HMI', '물류·SCM', 'Logistics · SCM', '창고물류 이관 개선 TF. 재고회전율 +17%.', 'Warehouse-transfer improvement task force. Inventory turnover +17%.'),
      card('decision-os', 'Decision OS', 'Decision OS', '의사결정', 'Decision-making', '결정론적 Gate → Score → Cap, append-only 장부.', 'Deterministic Gate → Score → Cap with an append-only ledger.'),
    ],
  },
  {
    key: 'process',
    label: copy('공정', 'Process'),
    blurb: copy('제조 · 품질 · 로보틱스', 'Manufacturing, quality, robotics'),
    cards: [
      card('x-weld-doe', '초음파 용착 DOE', 'Ultrasonic Welding DOE', '용착', 'Welding', '진폭·가압력·시간 DOE. 용착 불량률 15% → 0%대, 재작업·폐기 연 6,800만원 절감.', 'DOE on amplitude, pressure, and weld time. Weld defects 15% → ~0%; ₩68M a year saved on rework and scrap.'),
      card('weld-thermal', 'Nd:YAG 레이저 용접기', 'Nd:YAG Laser Welder', '용접', 'Welding', '1064nm 펄스. 키홀 · 심 · 패턴 용접.', '1064 nm pulses. Keyhole, seam, and pattern welds.'),
      card('robot-pendant', '티칭 펜던트 · 스팟용접', 'Teaching Pendant · Spot Welding', '로보틱스', 'Robotics', 'PROG[SPOT_WLD] 로봇 스팟 용접 교시.', 'PROG[SPOT_WLD] robot spot-weld teaching.'),
      card('gcode-printer', '적층제조 치공구 빌드', 'Additive-manufacturing Jig Build', '적층제조', 'Additive manufacturing', '지그 제작. FDM 빌드와 슬라이싱 파라미터.', 'Jig build. FDM print and slicing parameters.'),
      card('x-vision-reverse', '비전 검사 · 셀 역삽 검출', 'Vision Inspection · Reversed Cells', '검사', 'Inspection', '배터리 모듈 셀 극성 역삽 비전 검출. 이랜텍 유휴 비전 장비 4대 재활용, 약 400만원 절감.', 'Vision check for reversed cell polarity in battery modules. Four idle vision machines reused at Elentec, ≈ ₩4M saved.'),
      card('x-smart-factory', '스마트 팩토리 도입', 'Smart Factory Adoption', '스마트팩토리', 'Smart factory', '은성, 2021.08–2022.01. 과제 신청 · PM · 요구사항. Ecount ERP · 바코드 · 태블릿으로 수기 기록 대체.', 'Eunsung, 2021.08–2022.01. Program application, PM, requirements. Ecount ERP, barcodes, and tablets replaced paper logs.'),
      card('x-lob-balance', 'LOB 라인 밸런싱', 'LOB Line Balancing', '라인', 'Line', '지그로 병목 두 공정 단축: Neck C/T 16.72 → 12.76초, Function Test 55 → 28초. 라인 생산성 +24%.', 'Jigs cut two bottlenecks: Neck C/T 16.72 → 12.76 s, function test 55 → 28 s. Line productivity +24%.'),
    ],
  },
  {
    key: 'dev',
    label: copy('개발', 'Development'),
    blurb: copy('소프트웨어 · 데이터', 'Software and data'),
    cards: [
      card('pid-scheme', 'P&ID 시스템 토폴로지', 'P&ID System Topology', '아키텍처', 'Architecture', 'ISA-5.1 P&ID로 그린 소프트웨어 아키텍처.', 'Software architecture drawn as an ISA-5.1 P&ID.'),
      card('db-architecture', 'DB 모델링 / 데이터 아키텍처', 'DB Modeling / Data Architecture', '데이터·DB', 'Data · DB', '엑셀 파편화 → 정규화 관계형 DB(26테이블 ERD).', 'Fragmented spreadsheets → normalized relational DB (26-table ERD).'),
      card('x-mes-line', '신제품 라인 MES 자체 개발', 'New Line MES, Built In-house', 'MES', 'MES', '배터리 화재 방지용 글라스울 파우치 자동화 라인. 설비 예산에 없던 MES를 자체 개발. PostgreSQL · Django · React, OPC UA 설비 · 비전 연동. 프로토타입 3개월.', 'Automated line for glass-wool pouches (battery fire prevention). MES was missing from the equipment budget, so I built it: PostgreSQL, Django, React, OPC UA equipment and vision data. Prototype in three months.'),
      card('x-excel-to-db', '엑셀 → DB 전환', 'Excel → Database', '데이터', 'Data', '담당자별 엑셀 8종을 DB 하나로, Power BI 자동 갱신. 사무 공수 하루 451분 감축.', 'Eight per-owner Excel files into one database, auto-refreshing Power BI. Office work cut by 451 minutes a day.'),
      card('x-sn-trace', '공정 추적성 · S/N 관리', 'Process Traceability · S/N', '추적성', 'Traceability', '원자재 LOT → 조립 → 출하 S/N 계보 추적. 미등록 제품은 상위 공정 투입 차단. 2024 Core Value Award.', 'Genealogy from raw-material LOT through assembly to shipped S/N; unregistered units are blocked from later stations. 2024 Core Value Award.'),
      card('ide-coding', 'IDE 코딩 화면', 'IDE Coding Screen', '개발', 'Development', '라이브 타이핑과 터미널 테스트(pnpm test → 6 passed).', 'Live typing and a terminal test run (pnpm test → 6 passed).'),
    ],
  },
  {
    key: 'infra',
    label: copy('인프라', 'Infrastructure'),
    blurb: copy('시스템 · 운영', 'Systems and operations'),
    cards: [
      card('x-work-radar-rails', 'Work Radar · 두 레일', 'Work Radar · Two Rails', '개인 프로젝트', 'Personal project', '일정·PR·백로그 신호는 자동 수집, 승격은 사람이 결정. 자동화(Codex job)는 샌드박스 제안 레일에서만 실행.', 'Calendar, PR, and backlog signals are collected automatically; a person decides what gets promoted. Automation (Codex jobs) runs only in a sandboxed proposal rail.'),
      card('agent-governance', 'AI 에이전트 거버넌스', 'AI Agent Governance', '거버넌스', 'Governance', 'Boule Control Room. 에이전트 자율성 · 권한 · 감사.', 'Boule Control Room. Agent autonomy, permissions, audit.'),
    ],
  },
  {
    key: 'pkm',
    label: copy('PKM', 'PKM'),
    blurb: copy('지식관리', 'Knowledge management'),
    cards: [
      card('x-kip-evidence', 'KIP · 근거 위치 검색', 'KIP · Search with Source Locations', '지식 검색', 'Knowledge search', 'HWP·PDF·PPTX·XLSX를 한 색인으로. 답변 문장마다 원문 위치(파일·페이지·블록), 표는 별도 단위.', 'HWP, PDF, PPTX, and XLSX in one index. Each answer sentence cites file, page, and block; tables stay separate units.'),
    ],
  },
]

// 허브/스킬 페이지 헤더 (skills.html). label 라인은 .al 텍스트.
export const SKILLS_HUB = {
  title: copy('Skills · 영역별 작업', 'Skills · Work by Area'),
  sub: copy('PM · 공정 · 개발 · 인프라 · PKM', 'PM · Process · Development · Infrastructure · PKM'),
}

// 영역별 헤더 (skills-<area>.html) + 허브 카드 라벨 라인(.al).
export const AREA_META: Record<SkillAreaKey, { heading: LocalizedString; sub: LocalizedString; labelLine: LocalizedString }> = {
  pm: {
    heading: copy('PM · 경영 · 관리 · 의사결정', 'PM · Business · Management · Decisions'),
    sub: copy('원가 분해, 커리어 간트, 조직 운영 OS, 창고물류 SCM, 의사결정 시스템.', 'Cost breakdown, career gantt, an org operating system, warehouse SCM, decision systems.'),
    labelLine: copy('원가 · 간트 · Notion OS · 창고물류 SCM · Decision OS', 'Cost · Gantt · Notion OS · Warehouse SCM · Decision OS'),
  },
  process: {
    heading: copy('공정 · 제조 · 품질 · 로보틱스', 'Process · Manufacturing · Quality · Robotics'),
    sub: copy('용착 DOE, 레이저 용접, 비전 검사, 로봇 교시, 적층, 스마트 팩토리, 라인 밸런싱.', 'Weld DOE, laser welding, vision inspection, robot teaching, additive manufacturing, smart factory, line balancing.'),
    labelLine: copy('DOE · 레이저 · 비전 · 로봇 · 적층 · 스마트팩토리 · LOB', 'DOE · Laser · Vision · Robot · Additive · Smart factory · LOB'),
  },
  dev: {
    heading: copy('개발 · 소프트웨어 · 데이터', 'Development · Software · Data'),
    sub: copy('P&ID 도면, DB 모델링, MES, 엑셀 → DB, S/N 추적, IDE.', 'P&ID drawings, DB modeling, MES, Excel → DB, S/N tracing, IDE.'),
    labelLine: copy('P&ID · DB · MES · 엑셀→DB · S/N · IDE', 'P&ID · DB · MES · Excel→DB · S/N · IDE'),
  },
  infra: {
    heading: copy('인프라 · 시스템 · 운영', 'Infrastructure · Systems · Operations'),
    sub: copy('업무 신호 정리와 에이전트 거버넌스.', 'Work-signal triage and agent governance.'),
    labelLine: copy('Work Radar · 거버넌스', 'Work Radar · Governance'),
  },
  pkm: {
    heading: copy('PKM · 지식관리', 'PKM · Knowledge Management'),
    sub: copy('KIP: 답변마다 원문 위치를 붙이는 문서 검색.', 'KIP: document search that cites the source of every answer.'),
    labelLine: copy('KIP', 'KIP'),
  },
}
