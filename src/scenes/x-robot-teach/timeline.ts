// x-robot-teach — 시간 박자 한 곳: 인트로 · 프로그램 단계 길이 · 스팟 세부(가압→통전→유지) · 조그 · 정착 프레임.
// 정착(settle 4.2s) = P[4] 세 번째 스팟 통전 중 — 경로 P[1]→P[4] 가 그려지고 불꽃이 튄다.

import { easeInOutCubic, easeOutCubic, seg } from '../_host/three/helpers'

export const TIMELINE = {
  /** 바닥·관절 링이 어둠에서 떠오름 */
  intro: [0, 1.1] as const,
  /** 교시점 마커가 차례로 켜짐(첫 점 시작, 마지막 점 시작) + 각 점 페이드 길이 */
  markers: [0.15, 1.0] as const,
  markerFade: 0.55,
  /** 교시 경로(옅은 전체 선) */
  path: [0.3, 1.5] as const,
  hud: [0.3, 1.3] as const,
  /** 카메라 돌리인 → 이후 아주 느린 흔들림 */
  camera: [0, 4.0] as const,
  sway: { start: 4.6, ramp: 4, period: 28 },
  /** 프로그램 사이클: STEPS 와 같은 순서의 단계 길이(초). 스팟 단계 = weld.end */
  program: { start: 0, dur: [0.8, 0.5, 0.8, 0.45, 0.8, 0.45, 0.8, 0.6, 0.9, 0.9] as const },
  /** 스팟 한 점: 가압 0→squeeze, 통전 squeeze→current, 유지 current→end */
  weld: { squeeze: 0.25, current: 0.55, end: 0.8, close: [0.04, 0.22] as const, open: [0.62, 0.78] as const },
  /** 너깃 식는 시간 */
  cool: 1.6,
  /** HOME 도착 후 너깃이 사라지는 시간(다음 공작물) */
  clear: 0.6,
  spark: { life: [0.3, 0.62] as const, gravity: -3.6 },
  /** 클릭 조그: 관절 최대 각속도(rad/s) · 최소/최대 이동 시간 · 도착 후 AUTO 재개까지 */
  jog: { speed: 1.7, min: 0.5, max: 1.4, idle: 3.5 },
  /** 갤러리 스틸·reduced-motion 정지 프레임 */
  settle: 4.2,
}

export const CYCLE = TIMELINE.program.dur.reduce((a, b) => a + b, 0)

export type WeldPhase = 'squeeze' | 'current' | 'hold'

export function weldPhase(tau: number): WeldPhase {
  const w = TIMELINE.weld
  return tau < w.squeeze ? 'squeeze' : tau < w.current ? 'current' : 'hold'
}

/** 건 닫힘 0..1 (가압에서 닫고 유지 끝에서 연다) */
export function gunClose(tau: number): number {
  const w = TIMELINE.weld
  return easeInOutCubic(seg(tau, w.close[0], w.close[1])) * (1 - easeInOutCubic(seg(tau, w.open[0], w.open[1])))
}

/** 통전 세기 0..1 — 부드럽게 오르고 내린다 */
export function currentK(tau: number): number {
  const w = TIMELINE.weld
  return seg(tau, w.squeeze, w.squeeze + 0.05) * (1 - seg(tau, w.current - 0.06, w.current))
}

/** 교시점 i 의 등장 0..1 */
export function markerIn(t: number, i: number, n: number): number {
  const [a, b] = TIMELINE.markers
  const t0 = a + ((b - a) * i) / Math.max(1, n - 1)
  return easeOutCubic(seg(t, t0, t0 + TIMELINE.markerFade))
}

export const introIn = (t: number) => easeOutCubic(seg(t, TIMELINE.intro[0], TIMELINE.intro[1]))
export const pathIn = (t: number) => easeInOutCubic(seg(t, TIMELINE.path[0], TIMELINE.path[1]))
export const hudIn = (t: number) => easeOutCubic(seg(t, TIMELINE.hud[0], TIMELINE.hud[1]))
export const cameraK = (t: number) => easeInOutCubic(seg(t, TIMELINE.camera[0], TIMELINE.camera[1]))

/** 정착 이후 흔들림 위상(rad)과 세기(0..1) */
export function sway(t: number): { ph: number; k: number } {
  const s = TIMELINE.sway
  const amb = Math.max(0, t - s.start)
  return { ph: (amb / s.period) * Math.PI * 2, k: Math.min(1, amb / s.ramp) }
}
