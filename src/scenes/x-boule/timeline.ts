// x-boule 타임라인 — 모든 박자(초)를 한 객체에. 4초에 이탈 → 차단 → latch → 사람 링크까지 정착한다.
// 상호작용 박자(승인 · kill)는 그 이벤트 시각 기준 상대 초.

import { easeInOutCubic, easeOutCubic, seg } from '../_host/three/helpers'

export const TIMELINE = {
  camera: [0, 2.8],
  envelope: [0, 1.2],
  agents: { start: 0.35, step: 0.13, dur: 0.65 },
  pipe: [0.7, 1.7],
  ringStep: 0.12,
  ledger: [0.9, 1.8],
  human: [1.0, 1.6],
  heartbeat: { start: 1.25, period: 1.2, life: 2.0 },
  emit: { start: 1.2, period: 2.6, step: 0.4 },
  pulse: { drop: 0.55, speed: 3.4, hold: 0.45, ribbon: 0.75 },
  /** 첫 이탈 시각, 승인 후 다음 이탈까지 · kill 해제 후 유예. */
  breach: { first: 1.8, again: 9, afterResume: 1.5 },
  /** 이탈 상대 박자 */
  attempt: { move: [0, 0.8], fire: [0.6, 1.0], impact: 1.0, recoil: [1.0, 1.6], latch: [1.2, 1.8], human: [1.4, 1.9], link: [1.6, 2.2], ripple: [1.0, 2.2] },
  /** 승인 상대 박자 */
  approve: { beam: [0, 0.6], unlatch: [0.5, 0.9], open: [0.7, 1.0], out: [0.9, 1.6], close: [1.6, 2.1], home: [1.4, 2.6], unlink: [1.6, 2.4], done: 2.6 },
  kill: { fade: 0.6, wake: 0.8 },
  /** 감사 기둥 쌓임 */
  stack: 0.4,
  /** 정지 프레임(갤러리 · reduced-motion) */
  settle: 4.0,
  /** reduced-motion 에서 클릭 한 번에 앞당기는 시간(결과 상태로 정착) */
  reducedStep: 6,
} as const

export type Span = readonly [number, number]

/** 구간 진행도(선형/이징). */
export const at = (t: number, s: Span) => seg(t, s[0], s[1])
export const atOut = (t: number, s: Span) => easeOutCubic(seg(t, s[0], s[1]))
export const atInOut = (t: number, s: Span) => easeInOutCubic(seg(t, s[0], s[1]))

/** 가우시안 종 — c 근처에서 1. */
export const bell = (t: number, c: number, w: number) => Math.exp(-(((t - c) / w) ** 2))

/** 히어로 이후 앰비언트 진입(카메라 흔들림 등). */
export const ambient = (t: number) => seg(t, TIMELINE.camera[1], TIMELINE.camera[1] + 1.5)
