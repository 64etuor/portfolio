// x-mrp — 연출 박자(초)와 박자별 진행도 헬퍼. 다른 파일에 시간 숫자를 두지 않는다.
// 0s 조립된 팩 → 레벨 1 분해 → 레벨 2 분해 → 재고 탱크 → 계획오더가 리드타임만큼 왼쪽으로 → 결품 경보. ~4s 정지 프레임.

import { easeInOutCubic, easeOutCubic, seg } from '../_host/three/helpers'

export const TIMELINE = {
  /** 팩이 어둠에서 떠오른다 */
  assemble: [0, 0.8] as const,
  /** 팩 자전이 멈추는 구간 */
  spin: [0, 1.6] as const,
  /** 레벨 1 분해 — 첫 부품 출발 · 부품 간 간격 · 한 부품의 비행 시간 */
  explode1: { start: 0.55, stagger: 0.1, dur: 0.8 },
  /** 레벨 2 분해(셀 · 니켈 스트립이 모듈에서 갈라진다) */
  explode2: { start: 1.55, stagger: 0.12, dur: 0.75 },
  /** 바닥 주 레인 */
  lanes: [0.3, 1.5] as const,
  /** BOM 트리 선 — 레벨별 */
  tree: [[1.0, 1.7], [1.75, 2.35]] as const,
  /** MPS 기둥 — 주당 지연 */
  pillars: [0.9, 2.0] as const,
  pillarStagger: 0.06,
  /** BP-48V 행 머리의 팩 외곽 유령 */
  ghost: [1.0, 1.9] as const,
  /** 재고 탱크가 차오른다 — 시작 · 레벨당 지연 · 길이 */
  tanks: { start: 1.5, perLevel: 0.22, dur: 0.9 },
  /** 계획오더 — 시작 · 레벨당 · 주당 지연 */
  orders: { start: 1.85, perLevel: 0.28, perWeek: 0.03 },
  /** 한 오더의 동작(오더가 태어난 뒤 초): 솟음 · 리드타임 슬라이드 · 궤적 잦아듦 */
  order: { grow: [0, 0.3] as const, slide: [0.22, 0.95] as const, trail: [0.95, 1.5] as const, trailRest: 0.28 },
  /** 조작 후 재계획 — 레벨당 지연 */
  replanPerLevel: 0.14,
  /** 결품 경보 */
  alert: [2.95, 3.45] as const,
  /** 핵심 수치 카운트업 */
  hero: [2.35, 3.6] as const,
  heroFade: [2.35, 2.85] as const,
  /** 라벨 · 조작 패널 */
  labels: [2.2, 2.9] as const,
  controls: [3.0, 3.6] as const,
  /** 카메라 근접 → 전경 */
  camera: [0, 3.5] as const,
  /** 정지 프레임 시각 — 갤러리 스틸 · reduced-motion */
  settle: 4,
}

type Span = readonly [number, number]
export const span = (t: number, s: Span) => seg(t, s[0], s[1])
export const ease = (t: number, s: Span) => easeInOutCubic(span(t, s))
export const easeOut = (t: number, s: Span) => easeOutCubic(span(t, s))

/** 레벨 1 분해 k번째 부품 진행도 */
export const explode1At = (t: number, k: number) => {
  const e = TIMELINE.explode1
  const a = e.start + k * e.stagger
  return easeInOutCubic(seg(t, a, a + e.dur))
}

/** 레벨 2 분해 k번째 부품 진행도 */
export const explode2At = (t: number, k: number) => {
  const e = TIMELINE.explode2
  const a = e.start + k * e.stagger
  return easeInOutCubic(seg(t, a, a + e.dur))
}

/** w 주 MPS 기둥 높이 진행도 */
export const pillarAt = (t: number, w: number) => {
  const d = w * TIMELINE.pillarStagger
  return easeOutCubic(seg(t, TIMELINE.pillars[0] + d, TIMELINE.pillars[1] + d))
}

/** 레벨별 재고 탱크 높이 진행도 */
export const tankAt = (t: number, level: number) => {
  const k = TIMELINE.tanks
  const a = k.start + level * k.perLevel
  return easeOutCubic(seg(t, a, a + k.dur))
}

/** 인트로에서 오더가 태어나는 시각 */
export const orderBorn = (level: number, week: number) => TIMELINE.orders.start + level * TIMELINE.orders.perLevel + week * TIMELINE.orders.perWeek

/** 태어난 시각 기준 오더 동작 — grow(0..1) · slide(0..1, 입고 주 → 발주 주) · trail(궤적 밝기) */
export function orderPhase(t: number, born: number) {
  const o = TIMELINE.order
  const lt = t - born
  const grow = easeOutCubic(seg(lt, o.grow[0], o.grow[1]))
  const slide = easeInOutCubic(seg(lt, o.slide[0], o.slide[1]))
  const fade = easeInOutCubic(seg(lt, o.trail[0], o.trail[1]))
  const trail = grow * (1 - fade * (1 - o.trailRest))
  return { grow, slide, trail }
}

/** 정지 후 카메라 표류 — 정지 시각부터 서서히 커진다 */
export const driftAmp = (t: number) => easeInOutCubic(seg(t, TIMELINE.camera[1] - 0.5, TIMELINE.camera[1] + 2.5))
