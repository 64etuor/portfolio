// 조합(Composition) — 청중/메시지별 시안 시퀀스. 각 조합은 "한 문장 결론"을 가진다.
// 관점(프로젝트+경력 / 제조×데이터 / 스킬 / 지식관리) 위에서 owner 시안 위주로 구성.

import { SCENE_CATALOG } from '@/scenes/catalog'
import { l, type L } from '@/scenes/_host/copy'

// scene id = registry 시안 번호("01" 등). catalog 의 id 만 허용 — sceneById 로 해석된다.
type SceneId = NonNullable<Extract<(typeof SCENE_CATALOG)[number], { id: string }>['id']>

export interface Composition {
  slug: string
  title: L
  audience: L
  blurb: L // 한 줄 — 무엇을 묶었는지
  scenes: SceneId[] // scene id 순서
}

export const COMPOSITIONS: Composition[] = [
  {
    slug: 'overview',
    title: l('전체 둘러보기', 'Overview'),
    audience: l('처음 보는 사람', 'First-time visitors'),
    blurb: l('프로젝트 · 제조 현장 · 데이터 · 지식관리에서 하나씩.', 'One each from projects, the shop floor, data, and knowledge management.'),
    scenes: ['13', '18', '01', '26'],
  },
  {
    slug: 'project-career',
    title: l('프로젝트 · 경력', 'Projects · Career'),
    audience: l('채용 담당 · 리더', 'Hiring managers · leads'),
    blurb: l('스타트업 · 개인 프로젝트와 제조 3社에서 성과를 낸 작업.', 'Work that delivered results at a startup, on my own, and at three manufacturers.'),
    scenes: ['03', '13', '06', '20', '18', '10', '15', '17'],
  },
  {
    slug: 'skill',
    title: l('스킬', 'Skills'),
    audience: l('기술 면접', 'Technical interviews'),
    blurb: l('용접 · 로봇 티칭 · 아키텍처 · DB 모델링.', 'Welding, robot teaching, architecture, DB modeling.'),
    scenes: ['11', '16', '19', '22'],
  },
  {
    slug: 'manufacturing-data',
    title: l('제조 × 데이터', 'Manufacturing × Data'),
    audience: l('제조 · DX 조직', 'Manufacturing and DX teams'),
    blurb: l('엑셀 → DB · S/N 추적 · 비전 검사 · MES.', 'Excel → DB, S/N tracing, vision inspection, MES.'),
    scenes: ['08', '04', '12', '01'],
  },
  {
    slug: 'knowledge',
    title: l('지식관리', 'Knowledge management'),
    audience: l('AI · 플랫폼', 'AI · platform'),
    blurb: l('에이전트 거버넌스 · Decision OS · KIP(RAG).', 'Agent governance, Decision OS, KIP (RAG).'),
    scenes: ['23', '25', '26'],
  },
]

export const compBySlug = (slug: string) => COMPOSITIONS.find((c) => c.slug === slug)
