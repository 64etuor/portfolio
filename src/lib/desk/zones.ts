// 작업실의 물건 ↔ 사이트의 길 — 컨셉의 단일 정본.
//
// 홈(3D 작업실)의 메뉴 · 유리 키 · 물건 이름표, 각 페이지 위 막대(DeskFrame)의 제목, 페이지 바탕(DeskSurface)의
// 재질, 돌아갈 때 카메라가 출발할 자리가 모두 이 표 하나에서 나온다. 길을 하나 더하려면 여기에 한 줄만 보탠다.
import { SITE } from '@content/site'
import type { LocalizedString } from '@/i18n/content'

/** 방 안의 물건(3D 면) */
export type ZoneId = 'computer' | 'poster' | 'board' | 'clipboard' | 'paper'

/**
 * 페이지 바탕의 재질 — 그 물건을 손에 들고 가까이 본 모습.
 * screen = 컴퓨터 화면(어두운 유리), poster = 액자에 든 인쇄물, cork = 코르크 보드,
 * clipboard = 클립보드에 끼운 종이, paper = 책상 위 종이 한 장.
 */
export type SurfaceKind = 'screen' | 'poster' | 'cork' | 'clipboard' | 'paper'

/** 유리 키 윗면 아이콘(workspace/keys/draw 의 KeyIcon 중 메뉴용) */
export type ZoneIcon = 'film' | 'gantt' | 'scenes' | 'skills' | 'resume'

export interface DeskZone {
  id: ZoneId
  /** 메뉴의 순번(01..) */
  index: string
  /** 메뉴가 여는 길 */
  href: string
  /** 이 물건에 속하는 길(앞부분 일치) — 페이지 위 막대 · 돌아가기가 이 표로 물건을 찾는다 */
  routes: readonly string[]
  label: LocalizedString
  /** 방 안에서 부르는 이름 */
  object: LocalizedString
  surface: SurfaceKind
  icon: ZoneIcon
  /** 켜진 유리 키 색 */
  tone: string
}

const nav = SITE.landing.nav
const at = (href: string) => {
  const i = nav.findIndex((n) => n.href === href)
  if (i < 0) throw new Error(`desk zone: no landing nav item for ${href}`)
  return { index: String(i + 1).padStart(2, '0'), href, label: nav[i].label }
}

export const DESK_ZONES: readonly DeskZone[] = [
  { id: 'computer', ...at('/film'), routes: ['/film'], object: { ko: '책상 위 컴퓨터', en: 'The computer' }, surface: 'screen', icon: 'film', tone: '#e8714f' },
  {
    id: 'poster',
    ...at('/s/gantt-cpm'),
    routes: ['/s/gantt-cpm', '/projects'],
    object: { ko: '벽의 간트 차트', en: 'Chart on the wall' },
    surface: 'poster',
    icon: 'gantt',
    tone: '#3d8bff',
  },
  {
    id: 'board',
    ...at('/scenes'),
    // 보드에 꽂힌 장면 한 장(/s/…) · 묶음(/c/…)도 보드에서 꺼낸 것이다
    routes: ['/scenes', '/s/', '/c/'],
    object: { ko: '코르크 보드', en: 'Pinboard' },
    surface: 'cork',
    icon: 'scenes',
    tone: '#8a6cff',
  },
  { id: 'clipboard', ...at('/skills'), routes: ['/skills'], object: { ko: '클립보드', en: 'Clipboard' }, surface: 'clipboard', icon: 'skills', tone: '#3fae63' },
  // 프린터가 뽑는 건 한 장 이력서 — 전체 이력서(/resume)는 이미 뽑혀 프린터 옆에 쌓여 있다
  {
    id: 'paper',
    ...at('/resume'),
    href: '/resume/summary',
    routes: ['/resume'],
    object: { ko: '프린터에서 나온 이력서', en: 'Résumé from the printer' },
    surface: 'paper',
    icon: 'resume',
    tone: '#f0a623',
  },
]

const ZONE_IDS = new Set<string>(DESK_ZONES.map((z) => z.id))

/** 방 안의 물건(영역)인가 — 창 · 책장 · 국기 · 이력서 더미 같은 「그 밖의 과녁」과 가른다. */
export const isZoneId = (id: string | null | undefined): id is ZoneId => !!id && ZONE_IDS.has(id)

const matches = (pathname: string, route: string) => (route.endsWith('/') ? pathname.startsWith(route) : pathname === route || pathname.startsWith(`${route}/`))

/** 이 길이 속한 물건 — 가장 길게 맞는 규칙이 이긴다(/s/gantt-cpm 은 보드가 아니라 포스터). */
export function zoneForPath(pathname: string): DeskZone | null {
  let best: { zone: DeskZone; len: number } | null = null
  for (const zone of DESK_ZONES) for (const route of zone.routes) if (matches(pathname, route) && (!best || route.length > best.len)) best = { zone, len: route.length }
  return best?.zone ?? null
}
