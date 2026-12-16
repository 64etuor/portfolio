// 포팅된 React 씬의 단일 lazy-loader 맵 (SSOT).
// 키 = 씬 디렉토리명 = public/lab 파일 basename(.html 제거). registry/Film/갤러리/단독
// 라우트가 모두 이 맵을 통해 동일 컴포넌트를 코드스플릿 로드한다.
import type { ComponentType } from 'react'
import type { SceneProps } from './_host/types'

type SceneLoader = () => Promise<{ default: ComponentType<SceneProps> }>

// 같은 캔버스와 재생 컨트롤을 쓰는 역량 시뮬레이션은 한 청크에서 불러온다.
const lab = (id: import('./skill-lab/copy').LabId): SceneLoader => async () => {
  const { createLab } = await import('./skill-lab/Scene')
  return { default: createLab(id) }
}

// import() 리터럴은 Next 코드스플릿을 위해 반드시 정적 문자열로 남는다(catalog 로 추출 금지).
const SCENE_LOADERS = {
  '05-bios-boot': () => import('./05-bios-boot/Scene'),
  'x-lab-architecture': lab('architecture'),
  'x-lab-frontend': lab('frontend'),
  'x-lab-field-app': lab('field-app'),
  'x-lab-machine-learning': lab('machine-learning'),
  'x-lab-hypothesis-test': lab('hypothesis-test'),
  'x-lab-cohorts': lab('cohorts'),
  'x-lab-search-ranking': lab('search-ranking'),
  'x-lab-maintenance': lab('maintenance'),
  'x-lab-team-allocation': lab('team-allocation'),
  'x-lab-api-flow': lab('api-flow'),
  'x-lab-desktop-app': lab('desktop-app'),
  'x-lab-spatial-ui': lab('spatial-ui'),
  'x-lab-av-sync': lab('av-sync'),
  'x-lab-data-validation': lab('data-validation'),
  'x-lab-capability': lab('capability'),
  'x-lab-cloud-layout': lab('cloud-layout'),
  'x-lab-infra-code': lab('infra-code'),
  'x-lab-failover': lab('failover'),
  'x-lab-observability': lab('observability'),
  'x-lab-fixture': lab('fixture'),
  'x-lab-process-risk': lab('process-risk'),
  'x-lab-quality-audit': lab('quality-audit'),
  'x-lab-requirements': lab('requirements'),
  'x-lab-schedule': lab('schedule'),
  // ── three.js 씬 ──
  'x-smart-factory': () => import('./x-smart-factory/Scene'),
  'x-mes-line': () => import('./x-mes-line/Scene'),
  'x-excel-to-db': () => import('./x-excel-to-db/Scene'),
  'x-vision-reverse': () => import('./x-vision-reverse/Scene'),
  'x-sn-trace': () => import('./x-sn-trace/Scene'),
  'x-weld-doe': () => import('./x-weld-doe/Scene'),
  'x-lob-balance': () => import('./x-lob-balance/Scene'),
  'x-mrp': () => import('./x-mrp/Scene'),
  'x-robot-teach': () => import('./x-robot-teach/Scene'),
  'x-boule': () => import('./x-boule/Scene'),
  'x-hw-design': () => import('./x-hw-design/Scene'),
  'x-devops': () => import('./x-devops/Scene'),
  'x-decision-os': () => import('./x-decision-os/Scene'),
  'x-db-model': () => import('./x-db-model/Scene'),
  'x-scm': () => import('./x-scm/Scene'),
  'x-cost': () => import('./x-cost/Scene'),
  'x-notion-os': () => import('./x-notion-os/Scene'),
  'x-kip-evidence': () => import('./x-kip-evidence/Scene'),
  'x-work-radar-rails': () => import('./x-work-radar-rails/Scene'),
  '28-gap-reality': () => import('./28-gap-reality/Scene'),
  '29-lost-in-translation': () => import('./29-lost-in-translation/Scene'),
  '30-collision': () => import('./30-collision/Scene'),
  '31-cost-cascade': () => import('./31-cost-cascade/Scene'),
  '32-the-connector': () => import('./32-the-connector/Scene'),
  '33-ax-era': () => import('./33-ax-era/Scene'),
  '36-bridge-experts': () => import('./36-bridge-experts/Scene'),
  '37-cross-domain': () => import('./37-cross-domain/Scene'),
  '38-ending-catchphrase': () => import('./38-ending-catchphrase/Scene'),
  '41-perspectives': () => import('./41-perspectives/Scene'),
  '42-era-shift': () => import('./42-era-shift/Scene'),
  'gantt-cpm': () => import('./gantt-cpm/Scene'),
} satisfies Record<string, SceneLoader>

/** 정본 씬 키 = 로더 키 = 씬 디렉토리명 = public/lab basename(.html 제거). */
export type SceneKey = keyof typeof SCENE_LOADERS

export { SCENE_LOADERS }

/** "x-mrp.html" | "x-mrp" → loader (없으면 undefined). */
export function loaderFor(fileOrName: string): SceneLoader | undefined {
  return (SCENE_LOADERS as Record<string, SceneLoader>)[fileOrName.replace(/\.html$/, '')]
}
