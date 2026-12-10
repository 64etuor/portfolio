// 씬 메타데이터의 단일 출처(SSOT).
//
// 이전엔 씬 정체성/메타데이터가 loaders.ts(로더) · registry.ts(레지스트리) ·
// gallery/data.ts(갤러리 카드) · film/acts.ts(필름 비트) · compositions(조합)에
// 흩어져 드리프트했다. 이제 이 catalog 가 정본이며, registry SCENES/sceneById 와
// 단독 라우트(/s)가 모두 여기서 파생된다.
//
// key = loaders.ts 의 로더 키(= 씬 디렉토리명 = public/lab basename, .html 제거).
//   → SceneKey 리터럴 유니온으로 타입 안전성을 강제(오타/구식 키는 컴파일 실패).
//
// 플래그
//   registry  : registry.SCENES 로 노출 + 조합(compositions) 후보.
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
  // --- registry 메타: registry:true 인 씬만 채운다 ---
  id?: string // "01" 등 시안 번호(조합/레거시 색인 키)
  domain?: L
  // --- 위치 플래그 ---
  registry?: boolean // registry.SCENES + 조합 후보
  filmBeat?: boolean // 필름 내러티브 비트
  gallery?: boolean // 갤러리 카드
}

// helper: key 와 file 은 항상 1:1 — file 은 key + ".html". 템플릿 리터럴 타입을
// 보존해 file 유니온도 리터럴로 좁혀진다(acts.ts Shot.file 타입 안전성).
const f = <K extends SceneKey>(key: K): `${K}.html` => `${key}.html`

export const SCENE_CATALOG = [
  // ── 진입(부팅) — registry + 필름 비트 + 갤러리 ──
  { key: '05-bios-boot', file: f('05-bios-boot'), slug: 'bios-boot', title: l('BIOS / POST 부팅', 'BIOS / POST Boot'), bg: '#050805', id: '05', domain: l('펌웨어', 'Firmware'), registry: true, filmBeat: true, gallery: true },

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
  { key: 'pipeline-dag', file: f('pipeline-dag'), slug: 'pipeline-dag', title: l('Notion OS — 조직 운영 시스템', 'Notion OS — Organizational Operating System'), bg: '#0c0e12', id: '03', domain: l('프로젝트', 'Project'), registry: true, gallery: true },
  { key: 'x-work-radar-rails', file: f('x-work-radar-rails'), slug: 'work-radar', title: l('Work Radar · 결정 레일과 자동화 레일', 'Work Radar · Decision Rail and Automation Rail'), bg: '#050706', id: '13', domain: l('프로젝트', 'Project'), registry: true, gallery: true },

  // ── 프로젝트 + 경력 — 경력(제조 3社) ──
  { key: 'instrument-rack', file: f('instrument-rack'), slug: 'instrument-rack', title: l('생산관리 · 원가 제1원칙', 'Production Operations · Cost First Principles'), bg: '#0b0d0f', id: '20', domain: l('제조·원가', 'Manufacturing · Cost'), registry: true, gallery: true },
  { key: 'x-weld-doe', file: f('x-weld-doe'), slug: 'weld-doe', title: l('초음파 용착 DOE', 'Ultrasonic Welding DOE'), bg: '#060508', id: '18', domain: l('제조·용착', 'Manufacturing · Welding'), registry: true, gallery: true },
  { key: 'x-lob-balance', file: f('x-lob-balance'), slug: 'line-balance', title: l('LOB 라인 밸런싱', 'LOB Line Balancing'), bg: '#050607', id: '10', domain: l('제조·라인', 'Manufacturing · Line'), registry: true, gallery: true },
  { key: 'scada-hmi', file: f('scada-hmi'), slug: 'scada-hmi', title: l('SCM · 재고 최적화', 'SCM · Inventory Optimisation'), bg: '#0e1217', id: '15', domain: l('물류·SCM', 'Logistics · SCM'), registry: true, gallery: true },
  { key: 'gantt-cpm', file: f('gantt-cpm'), slug: 'gantt-cpm', title: l('프로젝트 타임라인 — 회사별 프로젝트', 'Project Timeline — Projects by Company'), bg: '#0c0f14', id: '17', domain: l('경력 종합', 'Career Overview'), registry: true, gallery: true },
  { key: 'x-mes-line', file: f('x-mes-line'), slug: 'mes-line', title: l('신제품 라인 MES 자체 개발', 'New Line MES, Built In-house'), bg: '#04070a', id: '01', domain: l('제조·MES', 'Manufacturing · MES'), registry: true, gallery: true },
  { key: 'x-sn-trace', file: f('x-sn-trace'), slug: 'sn-trace', title: l('공정 추적성 · S/N 관리', 'Process Traceability · S/N Tracking'), bg: '#05060a', id: '04', domain: l('품질·추적성', 'Quality · Traceability'), registry: true, gallery: true },
  { key: 'x-excel-to-db', file: f('x-excel-to-db'), slug: 'excel-to-db', title: l('엑셀 → DB 전환', 'Excel → Database'), bg: '#06070a', id: '08', domain: l('데이터·DB', 'Data · Database'), registry: true, gallery: true },
  { key: 'x-vision-reverse', file: f('x-vision-reverse'), slug: 'vision-inspection', title: l('비전 검사 · 셀 역삽 검출', 'Vision Inspection · Reversed-cell Detection'), bg: '#040506', id: '12', domain: l('품질·검사', 'Quality · Inspection'), registry: true, gallery: true },

  // ── 스킬 ──
  { key: 'weld-thermal', file: f('weld-thermal'), slug: 'weld-thermal', title: l('산업 용접 기술', 'Industrial Welding Engineering'), bg: '#0a0410', id: '11', domain: l('공정기술', 'Process Engineering'), registry: true, gallery: true },
  { key: 'robot-pendant', file: f('robot-pendant'), slug: 'robot-pendant', title: l('설비·로봇 티칭', 'Equipment · Robot Teaching'), bg: '#0c0e12', id: '16', domain: l('설비', 'Equipment'), registry: true, gallery: true },
  { key: 'pid-scheme', file: f('pid-scheme'), slug: 'pid-scheme', title: l('시스템 토폴로지', 'System Topology'), bg: '#0c0f14', id: '19', domain: l('아키텍처', 'Architecture'), registry: true, gallery: true },
  { key: 'db-architecture', file: f('db-architecture'), slug: 'db-architecture', title: l('DB 모델링', 'Database Modelling'), bg: '#0c0f14', id: '22', domain: l('데이터·DB', 'Data · Database'), registry: true, gallery: true },

  // ── 개발(갤러리 dev 영역 전용) ──
  { key: 'ide-coding', file: f('ide-coding'), slug: 'ide-coding', title: l('IDE 코딩 화면', 'IDE Coding Screen'), bg: '#050608', gallery: true },

  // ── 크로스도메인 ──
  { key: 'x-smart-factory', file: f('x-smart-factory'), slug: 'smart-factory', title: l('스마트 팩토리 도입', 'Smart Factory Adoption'), bg: '#05070a', id: '06', domain: l('제조·스마트팩토리', 'Manufacturing · Smart Factory'), registry: true, gallery: true },

  // ── 지식관리 ──
  { key: 'agent-governance', file: f('agent-governance'), slug: 'agent-governance', title: l('Boule 거버넌스', 'Boule Governance'), bg: '#0a0d0f', id: '23', domain: l('AI 거버넌스', 'AI Governance'), registry: true, gallery: true },
  { key: 'decision-os', file: f('decision-os'), slug: 'decision-os', title: l('Decision OS', 'Decision OS'), bg: '#0a0d12', id: '25', domain: l('의사결정', 'Decision-making'), registry: true, gallery: true },
  { key: 'x-kip-evidence', file: f('x-kip-evidence'), slug: 'kip-evidence', title: l('KIP · 출처를 붙이는 RAG', 'KIP · RAG That Cites Its Sources'), bg: '#05060a', id: '26', domain: l('지식·RAG', 'Knowledge · RAG'), registry: true, gallery: true },

  // ── 보류(parked) — 홈/릴 제외 ──
  { key: 'gcode-printer', file: f('gcode-printer'), slug: 'gcode-printer', title: l('G-code 3D 프린터 빌드', 'G-code 3D Printer Build'), bg: '#0e1116', id: '07', domain: l('적층제조', 'Additive Manufacturing'), registry: true, gallery: true },
] as const satisfies readonly SceneEntry[]

/** 한 언어로 푼 씬 — 화면 · 메타데이터가 쓰는 모양 */
export type LocalizedScene = Omit<SceneEntry, 'title' | 'domain'> & { title: string; domain?: string }

export function sceneForLocale(scene: SceneEntry, locale: Locale): LocalizedScene {
  return { ...scene, title: tr(scene.title, locale), domain: scene.domain ? tr(scene.domain, locale) : undefined }
}

export type SceneSlug = (typeof SCENE_CATALOG)[number]['slug']

// 속성 접근/순회용 widened 뷰(optional 필드가 유니온 멤버에서 사라지지 않게).
// 리터럴 유니온(SceneKey/SceneSlug/file)은 위 const 배열에서 그대로 파생된다.
export const SCENES_CATALOG: readonly SceneEntry[] = SCENE_CATALOG

/** key | slug | file basename | "<x>.html" → catalog 항목. */
export function catalogEntry(idOrSlug: string): SceneEntry | undefined {
  const base = idOrSlug.replace(/\.html$/, '')
  return SCENES_CATALOG.find(
    (s) => s.key === base || s.slug === base || s.id === idOrSlug,
  )
}

/** public/lab 에 정적 HTML 원본이 있는 씬인지. three.js 씬(x-*)은 React 전용이라 없다. */
export const hasLabPage = (s: { file: string }): boolean => !s.file.startsWith('x-')
