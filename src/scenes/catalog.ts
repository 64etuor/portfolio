// 씬 메타데이터의 단일 출처(SSOT).
//
// 씬 정체성 · 메타데이터는 여기 하나에만 둔다. 갤러리 카드(gallery/data.ts) · 필름 비트(film/acts.ts) ·
// 단독 라우트(/s)가 모두 이 표를 읽는다.
//
// key = loaders.ts 의 로더 키(= 씬 디렉토리명 = public/lab basename, .html 제거).
//   → SceneKey 리터럴 유니온으로 타입 안전성을 강제(오타/구식 키는 컴파일 실패).
//
// 플래그
//   filmBeat  : 필름 내러티브 비트(film/acts.ts).
//   gallery   : 갤러리 카드로 노출(/scenes · /skills).
//   route 는 별도 플래그 없이 "catalog 의 모든 씬은 /s 단독 라우트를 가진다"로 통일
//   (로더가 존재하므로 전부 단독 뷰 가능 — 이로써 필름 비트 카드의 404 가 해소된다).

import type { Locale } from '@/i18n/content'
import { l, tr, type L } from './_host/copy'
import type { SceneKey } from './loaders'

export type { SceneKey }

export interface SceneEntry {
  key: SceneKey
  file: string // "<key>.html"
  slug: string // 단독 라우트 /s/<slug>
  title: L
  bg: string
  // --- 작업 장면 메타 ---
  id?: string // "01" 등 시안 번호(레거시 색인 키)
  domain?: L
  // --- 위치 플래그 ---
  filmBeat?: boolean // 필름 내러티브 비트
  gallery?: boolean // 갤러리 카드
}

// helper: key 와 file 은 항상 1:1 — file 은 key + ".html". 템플릿 리터럴 타입을
// 보존해 file 유니온도 리터럴로 좁혀진다(acts.ts Shot.file 타입 안전성).
const f = <K extends SceneKey>(key: K): `${K}.html` => `${key}.html`

export const SCENE_CATALOG = [
  // ── 진입(부팅) — 필름 비트 + 갤러리 ──
  { key: '05-bios-boot', file: f('05-bios-boot'), slug: 'bios-boot', title: l('BIOS / POST 부팅', 'BIOS / POST Boot'), bg: '#050805', id: '05', domain: l('펌웨어', 'Firmware'), filmBeat: true, gallery: true },

  // ── 필름 비트(내러티브 전용) + 갤러리 ──
  { key: '42-era-shift', file: f('42-era-shift'), slug: 'era-shift', title: l('SCENE 01 · 시대 — THE ACCELERATION', 'SCENE 01 · Era — THE ACCELERATION'), bg: '#0a0b0e', filmBeat: true, gallery: true },
  { key: '33-ax-era', file: f('33-ax-era'), slug: 'ax-era', title: l('SCENE 02 · 선언 — AX ERA', 'SCENE 02 · Declaration — AX ERA'), bg: '#030303', filmBeat: true, gallery: true },
  { key: '28-gap-reality', file: f('28-gap-reality'), slug: 'gap-reality', title: l('SCENE 03 · 현실 — THE DIVERGENCE', 'SCENE 03 · Reality — THE DIVERGENCE'), bg: '#020202', filmBeat: true, gallery: true },
  { key: '29-lost-in-translation', file: f('29-lost-in-translation'), slug: 'lost-in-translation', title: l('SCENE 04 · 소통 — LOST IN TRANSLATION', 'SCENE 04 · Communication — LOST IN TRANSLATION'), bg: '#020202', filmBeat: true, gallery: true },
  { key: '41-perspectives', file: f('41-perspectives'), slug: 'perspectives', title: l('SCENE 05 · 관점 — PERSPECTIVES', 'SCENE 05 · Perspectives — PERSPECTIVES'), bg: '#030303', filmBeat: true, gallery: true },
  { key: '30-collision', file: f('30-collision'), slug: 'collision', title: l('SCENE 06 · 충돌 — LEXICAL COLLISION', 'SCENE 06 · Collision — LEXICAL COLLISION'), bg: '#020202', filmBeat: true, gallery: true },
  { key: '31-cost-cascade', file: f('31-cost-cascade'), slug: 'cost-cascade', title: l('SCENE 07 · 비용 — COST CASCADE', 'SCENE 07 · Cost — COST CASCADE'), bg: '#020202', filmBeat: true, gallery: true },
  { key: '32-the-connector', file: f('32-the-connector'), slug: 'the-connector', title: l('SCENE 08 · 연결 — THE CONNECTOR', 'SCENE 08 · Connection — THE CONNECTOR'), bg: '#030303', filmBeat: true, gallery: true },
  { key: '36-bridge-experts', file: f('36-bridge-experts'), slug: 'bridge-experts', title: l('SCENE 09 · 해결 — THE BRIDGE', 'SCENE 09 · Solution — THE BRIDGE'), bg: '#030303', filmBeat: true, gallery: true },
  { key: '37-cross-domain', file: f('37-cross-domain'), slug: 'cross-domain', title: l('SCENE 10 · 핵심 — CROSS-DOMAIN', 'SCENE 10 · Core — CROSS-DOMAIN'), bg: '#020202', filmBeat: true, gallery: true },
  { key: '38-ending-catchphrase', file: f('38-ending-catchphrase'), slug: 'ending-catchphrase', title: l('엔딩 · 미래를 만드는 사람', 'Ending · The People Who Make the Future'), bg: '#020202', filmBeat: true, gallery: true },

  // ── 프로젝트 + 경력 — 프로젝트(자기주도) ──
  { key: 'x-work-radar-rails', file: f('x-work-radar-rails'), slug: 'work-radar', title: l('Work Radar · 결정 레일과 자동화 레일', 'Work Radar · Decision Rail and Automation Rail'), bg: '#050706', id: '13', domain: l('프로젝트', 'Project'), gallery: true },

  // ── 프로젝트 + 경력 — 경력(제조 3社) ──
  { key: 'x-weld-doe', file: f('x-weld-doe'), slug: 'weld-doe', title: l('초음파 용착 DOE', 'Ultrasonic Welding DOE'), bg: '#060508', id: '18', domain: l('제조·용착', 'Manufacturing · Welding'), gallery: true },
  { key: 'x-lob-balance', file: f('x-lob-balance'), slug: 'line-balance', title: l('LOB 라인 밸런싱', 'LOB Line Balancing'), bg: '#050607', id: '10', domain: l('제조·라인', 'Manufacturing · Line'), gallery: true },
  { key: 'x-robot-teach', file: f('x-robot-teach'), slug: 'robot-teaching', title: l('로봇 티칭 · 스팟 용접', 'Robot Teaching · Spot Welding'), bg: '#05070a', id: '35', domain: l('설비·로봇', 'Equipment · Robotics'), gallery: true },
  { key: 'gantt-cpm', file: f('gantt-cpm'), slug: 'gantt-cpm', title: l('프로젝트 타임라인 — 회사별 프로젝트', 'Project Timeline — Projects by Company'), bg: '#0c0f14', id: '17', domain: l('경력 종합', 'Career Overview'), gallery: true },
  { key: 'x-mes-line', file: f('x-mes-line'), slug: 'mes-line', title: l('설비 연동 · OPC UA와 MES', 'Equipment integration · OPC UA and MES'), bg: '#04070a', id: '01', domain: l('제조·MES', 'Manufacturing · MES'), gallery: true },
  { key: 'x-sn-trace', file: f('x-sn-trace'), slug: 'sn-trace', title: l('공정 추적성 · S/N 관리', 'Process Traceability · S/N Tracking'), bg: '#05060a', id: '04', domain: l('품질·추적성', 'Quality · Traceability'), gallery: true },
  { key: 'x-excel-to-db', file: f('x-excel-to-db'), slug: 'excel-to-db', title: l('엑셀 → DB 전환', 'Excel → Database'), bg: '#06070a', id: '08', domain: l('데이터·DB', 'Data · Database'), gallery: true },
  { key: 'x-vision-reverse', file: f('x-vision-reverse'), slug: 'vision-inspection', title: l('비전 검사 · 셀 역삽 검출', 'Vision Inspection · Reversed-cell Detection'), bg: '#040506', id: '12', domain: l('품질·검사', 'Quality · Inspection'), gallery: true },

  // ── 제조 시스템 · 설계 ──
  { key: 'x-smart-factory', file: f('x-smart-factory'), slug: 'smart-factory', title: l('생산관리 시스템 · ERP와 생산실적 연동', 'Manufacturing systems · ERP and production reporting'), bg: '#05070a', id: '06', domain: l('제조·스마트팩토리', 'Manufacturing · Smart Factory'), gallery: true },
  { key: 'x-mrp', file: f('x-mrp'), slug: 'mrp', title: l('MRP · 자재소요계획', 'MRP · Material Requirements Planning'), bg: '#06080a', id: '27', domain: l('제조·생산계획', 'Manufacturing · Planning'), gallery: true },
  { key: 'x-cost', file: f('x-cost'), slug: 'cost', title: l('원가 · 제1원칙 분해', 'Cost · First-Principles Breakdown'), bg: '#05070a', id: '29', domain: l('생산관리·원가', 'Production · Cost'), gallery: true },
  { key: 'x-scm', file: f('x-scm'), slug: 'scm', title: l('창고물류 SCM · 재고', 'Warehouse SCM · Inventory'), bg: '#050607', id: '31', domain: l('물류·SCM', 'Logistics · SCM'), gallery: true },
  { key: 'x-hw-design', file: f('x-hw-design'), slug: 'hardware-design', title: l('하드웨어 설계 · 키오스크', 'Hardware Design · Kiosk'), bg: '#050708', id: '34', domain: l('설계·하드웨어', 'Design · Hardware'), gallery: true },

  // ── 개발 · 인프라 · 데이터 ──
  { key: 'x-devops', file: f('x-devops'), slug: 'devops', title: l('배포 자동화 · 롤링 배포와 복구', 'Deployment automation · Rolling updates and recovery'), bg: '#05070a', id: '28', domain: l('개발·인프라', 'Dev · Infrastructure'), gallery: true },
  { key: 'x-db-model', file: f('x-db-model'), slug: 'db-model', title: l('DB 모델링', 'Database Modelling'), bg: '#05070a', id: '32', domain: l('데이터·DB', 'Data · Database'), gallery: true },

  // ── 조직 운영 · AI ──
  { key: 'x-notion-os', file: f('x-notion-os'), slug: 'notion-os', title: l('Notion OS — 조직 운영 시스템', 'Notion OS — Organisational Operating System'), bg: '#05060a', id: '30', domain: l('조직 운영', 'Operations'), gallery: true },
  { key: 'x-decision-os', file: f('x-decision-os'), slug: 'decision-os', title: l('Decision OS', 'Decision OS'), bg: '#05070a', id: '33', domain: l('의사결정', 'Decision-making') },
  { key: 'x-boule', file: f('x-boule'), slug: 'boule', title: l('Boule · 에이전트 거버넌스', 'Boule · Agent Governance'), bg: '#04070a', id: '36', domain: l('AI·거버넌스', 'AI · Governance'), gallery: true },
  { key: 'x-kip-evidence', file: f('x-kip-evidence'), slug: 'kip-evidence', title: l('KIP · 출처를 붙이는 RAG', 'KIP · RAG That Cites Its Sources'), bg: '#05060a', id: '26', domain: l('지식·RAG', 'Knowledge · RAG'), gallery: true },
  { key: 'x-lab-architecture', file: f('x-lab-architecture'), slug: 'architecture', title: l('서비스 계층과 데이터 흐름', 'Service layers and data flow'), bg: '#030609', gallery: true },
  { key: 'x-lab-frontend', file: f('x-lab-frontend'), slug: 'frontend', title: l('예약 UI와 상태 관리', 'Booking interface and state'), bg: '#030609', gallery: true },
  { key: 'x-lab-field-app', file: f('x-lab-field-app'), slug: 'field-app', title: l('현장 검사와 성적서 발행', 'Inspection and reporting'), bg: '#030609', gallery: true },
  { key: 'x-lab-machine-learning', file: f('x-lab-machine-learning'), slug: 'machine-learning', title: l('분류 모델의 결정 경계', 'Classifier decision boundaries'), bg: '#030609', gallery: true },
  { key: 'x-lab-hypothesis-test', file: f('x-lab-hypothesis-test'), slug: 'hypothesis-test', title: l('두 표본의 분포와 평균 차이', 'Comparing sample means'), bg: '#030609', gallery: true },
  { key: 'x-lab-cohorts', file: f('x-lab-cohorts'), slug: 'cohorts', title: l('코호트별 재방문율', 'Cohort retention'), bg: '#030609', gallery: true },
  { key: 'x-lab-search-ranking', file: f('x-lab-search-ranking'), slug: 'search-ranking', title: l('검색 순위와 정답 문서', 'Search ranking and relevance'), bg: '#030609', gallery: true },
  { key: 'x-lab-maintenance', file: f('x-lab-maintenance'), slug: 'maintenance', title: l('모터 진동과 베어링 점검', 'Motor vibration and bearing inspection'), bg: '#030609', gallery: true },
  { key: 'x-lab-team-allocation', file: f('x-lab-team-allocation'), slug: 'team-allocation', title: l('공정별 인력 배치와 직무 훈련', 'Staff allocation and training'), bg: '#030609', gallery: true },
  { key: 'x-lab-api-flow', file: f('x-lab-api-flow'), slug: 'api-flow', title: l('백엔드 개발 · 예약 REST API', 'Backend development · Booking REST API'), bg: '#08131e', gallery: true },
  { key: 'x-lab-desktop-app', file: f('x-lab-desktop-app'), slug: 'desktop-app', title: l('웹과 데스크톱의 상태 동기화', 'Web and desktop state'), bg: '#08131e', gallery: true },
  { key: 'x-lab-spatial-ui', file: f('x-lab-spatial-ui'), slug: 'spatial-ui', title: l('3D 작업실과 카메라 이동', '3D workspace navigation'), bg: '#08131e', gallery: true },
  { key: 'x-lab-av-sync', file: f('x-lab-av-sync'), slug: 'av-sync', title: l('화면과 소리의 동기화', 'Animation and audio cues'), bg: '#08131e' },
  { key: 'x-lab-data-validation', file: f('x-lab-data-validation'), slug: 'data-validation', title: l('생산 데이터 검증', 'Production data validation'), bg: '#08131e', gallery: true },
  { key: 'x-lab-capability', file: f('x-lab-capability'), slug: 'capability', title: l('공정능력과 규격 한계', 'Process capability'), bg: '#08131e', gallery: true },
  { key: 'x-lab-cloud-layout', file: f('x-lab-cloud-layout'), slug: 'cloud-layout', title: l('클라우드 서비스 구성', 'Cloud architecture'), bg: '#08131e', gallery: true },
  { key: 'x-lab-infra-code', file: f('x-lab-infra-code'), slug: 'infra-code', title: l('코드로 관리하는 인프라', 'Infrastructure as code'), bg: '#08131e', gallery: true },
  { key: 'x-lab-failover', file: f('x-lab-failover'), slug: 'failover', title: l('가용 영역 장애와 복구', 'Multi-zone failover'), bg: '#08131e', gallery: true },
  { key: 'x-lab-observability', file: f('x-lab-observability'), slug: 'observability', title: l('오류 추적과 비용 관제', 'Errors and cloud spend'), bg: '#08131e', gallery: true },
  { key: 'x-lab-fixture', file: f('x-lab-fixture'), slug: 'fixture', title: l('검사 지그의 위치 결정', 'Inspection fixture'), bg: '#08131e', gallery: true },
  { key: 'x-lab-process-risk', file: f('x-lab-process-risk'), slug: 'process-risk', title: l('공정 위험과 관리계획', 'Process risk and controls'), bg: '#08131e', gallery: true },
  { key: 'x-lab-quality-audit', file: f('x-lab-quality-audit'), slug: 'quality-audit', title: l('품질 심사와 시정조치', 'Quality audit trail'), bg: '#08131e', gallery: true },
  { key: 'x-lab-requirements', file: f('x-lab-requirements'), slug: 'requirements', title: l('제품 요구사항과 인수 조건', 'Product requirements'), bg: '#08131e', gallery: true },
  { key: 'x-lab-schedule', file: f('x-lab-schedule'), slug: 'schedule', title: l('프로젝트 일정과 의존 관계', 'Project dependencies'), bg: '#08131e', gallery: true },
] as const satisfies readonly SceneEntry[]

/** 한 언어로 푼 씬 — 화면 · 메타데이터가 쓰는 모양 */
type LocalizedScene = Omit<SceneEntry, 'title' | 'domain'> & { title: string; domain?: string }

export function sceneForLocale(scene: SceneEntry, locale: Locale): LocalizedScene {
  return { ...scene, title: tr(scene.title, locale), domain: scene.domain ? tr(scene.domain, locale) : undefined }
}

// 속성 접근/순회용 widened 뷰(optional 필드가 유니온 멤버에서 사라지지 않게).
// 리터럴 유니온(SceneKey/SceneSlug/file)은 위 const 배열에서 그대로 파생된다.
const SCENES_CATALOG: readonly SceneEntry[] = SCENE_CATALOG

/** key | slug | file basename | "<x>.html" → catalog 항목. */
export function catalogEntry(idOrSlug: string): SceneEntry | undefined {
  const base = idOrSlug.replace(/\.html$/, '')
  return SCENES_CATALOG.find(
    (s) => s.key === base || s.slug === base || s.id === idOrSlug,
  )
}

/** public/lab 에 정적 HTML 원본이 있는 씬인지. three.js 씬(x-*)은 React 전용이라 없다. */
export const hasLabPage = (s: { file: string }): boolean => !s.file.startsWith('x-')
