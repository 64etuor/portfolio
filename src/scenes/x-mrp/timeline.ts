// x-mrp — 연출 박자(초, 한 바퀴 기준)와 진행도 헬퍼. 다른 파일에 시간 숫자를 두지 않는다.
// 팩 분해(BOM) → 부품이 품목 행으로 → 레벨 순 전개 → 셀 발주일 경과 → 페깅 → 긴급조달 → 전경 → 재조립(루프).

import { easeInOutCubic, easeOutCubic, loopT, seg } from '../_host/three/helpers'

export const TIMELINE = {
  /** 한 바퀴 길이 — 끝 프레임 = 첫 프레임(조립된 팩) */
  cycle: 26.5,
  /** 첫 바퀴만: 팩이 어둠에서 떠오른다 */
  appear: [0, 0.9] as const,
  /** 레벨 1 분해(케이스 · 나사 · 모듈 · BMS · 하네스) — 부품 간 지연 · 한 부품 길이 */
  explode1: { start: 0.6, stagger: 0.09, dur: 1.15 },
  /** 레벨 2 분해(모듈 → 셀 · 스트립 · 홀더) */
  explode2: [1.9, 3.2] as const,
  /** 분해 콜아웃 */
  callouts: [2.5, 3.3] as const,
  calloutsOut: [5.0, 5.5] as const,
  /** 바닥(주 레인 · 오늘 선) — 스틸에 은은히 보이게 일찍 시작 */
  floor: [3.0, 6.4] as const,
  /** 부품이 품목 행 머리로 — 시작 · 부품 간 지연 · 길이 */
  travel: { start: 5.3, stagger: 0.06, dur: 1.5 },
  /** 행 라벨 · 주 라벨 · MPS 기둥 */
  labels: [6.4, 7.1] as const,
  mps: [6.6, 7.6] as const,
  mpsStagger: 0.05,
  /** 레벨별 전개 시작(주 스윕) · 주당 지연 */
  level: [7.9, 9.7, 11.5] as const,
  sweep: 0.12,
  /** 한 오더: 태어나 솟고(grow) → 리드타임만큼 발주 핀이 뒤로(slide = base + perWeek × L/T) */
  order: { at: 0.15, grow: 0.3, slideBase: 0.3, slidePerWeek: 0.15 },
  /** 발주 핀 → 자식 행 빔 */
  beam: 0.5,
  /** 레코드 패널 · 예외 카드 */
  record: [7.6, 8.2] as const,
  exception: [13.1, 13.6] as const,
  /** 페깅 추적(셀 → 모듈 → 팩 → MPS) */
  peg: [14.0, 16.3] as const,
  /** 긴급조달 — 리드타임이 줄고 핀이 오늘로 */
  action: [16.9, 17.4] as const,
  resolve: [17.3, 18.8] as const,
  /** 결과 요약 */
  summary: [18.9, 19.6] as const,
  /** 정리 — 바닥 · HUD 가 물러나고 부품이 팩으로 돌아간다 */
  out: [22.6, 23.8] as const,
  back: { start: 22.8, stagger: 0.05, dur: 1.4 },
  implode: [24.5, 26.0] as const,
  /** 조작 중 고정 시각(전경 · 해결 후) · 그곳으로 감는 속도 */
  hold: 20.6,
  scrub: 5,
  /** 정지 프레임(reduced-motion) — 해결된 계획 전경 */
  settle: 20.6,
}

const T = TIMELINE
type Span = readonly [number, number]

export const span = (u: number, s: Span) => seg(u, s[0], s[1])
export const ease = (u: number, s: Span) => easeInOutCubic(span(u, s))
export const easeOut = (u: number, s: Span) => easeOutCubic(span(u, s))
/** 들어왔다 나가는 구간 — in 끝에 1, out 시작부터 0 으로 */
export const inOut = (u: number, a: Span, b: Span) => easeOutCubic(span(u, a)) * (1 - easeInOutCubic(span(u, b)))

/** 바퀴 안 시각 */
export const cycleU = (t: number) => loopT(t, T.cycle)

/** 레벨 1 분해 k번째 부품 */
export const explode1At = (u: number, k: number) => {
  const e = T.explode1
  const a = e.start + k * e.stagger
  return easeInOutCubic(seg(u, a, a + e.dur))
}
export const explode2At = (u: number) => ease(u, T.explode2)

/** 행 머리로 날아가기(k = 순번) — 정리 때는 거꾸로 */
export const travelAt = (u: number, k: number) => {
  const a = T.travel.start + k * T.travel.stagger
  const b = T.back.start + k * T.back.stagger
  return easeInOutCubic(seg(u, a, a + T.travel.dur)) * (1 - easeInOutCubic(seg(u, b, b + T.back.dur)))
}
/** 분해 정도 — 정리 끝에 다시 조립 */
export const implodeAt = (u: number) => 1 - ease(u, T.implode)

/** 품목 행 w 주가 스윕되는 시각 */
export const sweepAt = (level: number, w: number) => T.level[level] + w * T.sweep

/** 오더 한 건의 연출 진행 — grow(0..1) · slide(0..1) · 핀이 내려앉은 시각 */
export function orderAt(u: number, level: number, rcpt: number, lt: number) {
  const o = T.order
  const born = sweepAt(level, rcpt) + o.at
  const slideDur = o.slideBase + o.slidePerWeek * lt
  const grow = easeOutCubic(seg(u, born, born + o.grow))
  const slide = easeInOutCubic(seg(u, born + o.grow * 0.7, born + o.grow * 0.7 + slideDur))
  return { grow, slide, landed: born + o.grow * 0.7 + slideDur }
}

/** 빔 진행 — 발주 핀이 앉은 뒤 자식 행까지(0..1), 이후 잦아듦(fade 0..1) */
export function beamAt(u: number, landed: number) {
  const k = seg(u, landed, landed + T.beam)
  const fade = seg(u, landed + T.beam, landed + T.beam + 0.6)
  return { k, fade }
}

/** 바닥 전체 밝기 — 들어와서 정리 때 빠진다 */
export const floorAt = (u: number) => ease(u, T.floor) * (1 - ease(u, T.out))
/** 라벨 · 패널 */
export const labelsAt = (u: number) => easeOut(u, T.labels) * (1 - ease(u, T.out))
