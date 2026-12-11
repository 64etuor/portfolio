// 시간 축 — 이름 붙은 비트(초)와 t → 진행도 헬퍼. 다른 파일은 시각 숫자를 두지 않는다.
// 흩어진 조각 → 코어로 수렴(0.35–3.0) → 7개 모듈 방출(2.05–3.8) → 라벨 · 흐름 → 4.4초 정착.

import { easeInOutCubic, easeOutCubic, loopT, seg } from '../_host/three/helpers'
import { AMBIENT_FRAGS, ORBIT, SUBSYSTEMS } from './data'

export const TIMELINE = {
  fadeIn: [0, 0.9], // 조각이 어둠에서 떠오름(조각별 0.3s 분산)
  pull: { start: 0.35, spread: 1.55, dur: 1.05 }, // 조각별 출발 = start + spread·order
  emit: { start: 2.05, stagger: 0.11, dur: 1.05 }, // 모듈 i 출발 = start + i·stagger
  link: { lag: 0.15, dur: 0.65 },
  scattered: [0.2, 0.7, 1.5, 2.1], // '분산 문서' 라벨: 들어옴 · 나감
  core: [1.0, 1.6], // '단일 정본' 라벨
  hero: [2.9, 3.6],
  labels: { start: 3.1, stagger: 0.07, dur: 0.5 },
  flow: [3.35, 3.95],
  camera: [0, 4.4],
  settle: 4.4,
  hint: [4.4, 5.2],
  ambient: { period: 7.5, sway: 6, travel: [1.4, 3.3] },
} as const

/** 조각 i 의 수렴 단계: vis(떠오름), e(이동 0..1), gone(흡수됨). 정착 뒤엔 앞쪽 조각이 주기적으로 다시 흘러든다. */
export interface FragPhase {
  vis: number
  e: number
  gone: boolean
  /** 흡수 후 경과(초) — 코어 펄스. 아직이면 음수. */
  since: number
}

/** 히어로 수렴에서 조각이 코어에 닿는 시각. */
export const fragmentArrive = (order: number) => TIMELINE.pull.start + TIMELINE.pull.spread * order + TIMELINE.pull.dur

export function fragmentPhase(i: number, order: number, fade: number, t: number, out: FragPhase): FragPhase {
  const arrive = fragmentArrive(order)
  const depart = arrive - TIMELINE.pull.dur
  out.since = t - arrive
  if (t < arrive) {
    out.vis = easeOutCubic(seg(t, TIMELINE.fadeIn[0] + 0.3 * fade, TIMELINE.fadeIn[1] + 0.3 * fade))
    out.e = easeInOutCubic(seg(t, depart, arrive))
    out.gone = false
    return out
  }
  out.gone = true
  out.vis = 0
  out.e = 1
  if (i >= AMBIENT_FRAGS || t < TIMELINE.settle) return out
  // 앰비언트: 조각 i 는 settle + i·step 부터 주기적으로 등장 → 천천히 흡수.
  const A = TIMELINE.ambient
  const local = t - TIMELINE.settle - (i * A.period) / AMBIENT_FRAGS
  if (local < 0) return out
  const u = loopT(local, A.period)
  out.since = u - A.travel[1]
  if (u > A.travel[1]) return out
  out.gone = false
  out.vis = easeOutCubic(seg(u, 0, 0.9))
  out.e = easeInOutCubic(seg(u, A.travel[0], A.travel[1]))
  return out
}

/** 모듈 i 방출 진행도 0..1. */
export const moduleEmit = (i: number, t: number) => {
  const E = TIMELINE.emit
  const a = E.start + i * E.stagger
  return easeOutCubic(seg(t, a, a + E.dur))
}

/** 링크 i 그리기 진행도 0..1(모듈 출발 뒤 조금 늦게 따라 그린다). */
export const linkDraw = (i: number, t: number) => {
  const a = TIMELINE.emit.start + i * TIMELINE.emit.stagger + TIMELINE.link.lag
  return easeInOutCubic(seg(t, a, a + TIMELINE.link.dur))
}

/** 모듈 라벨 i 투명도. */
export const labelIn = (i: number, t: number) => {
  const L = TIMELINE.labels
  const a = L.start + i * L.stagger
  return easeOutCubic(seg(t, a, a + L.dur))
}

export const fade = (t: number, r: readonly [number, number]) => easeOutCubic(seg(t, r[0], r[1]))
/** 들어왔다 나가는 구간 [in0, in1, out0, out1]. */
export const inOut = (t: number, r: readonly [number, number, number, number]) => easeOutCubic(seg(t, r[0], r[1])) * (1 - easeInOutCubic(seg(t, r[2], r[3])))

/** 궤도 각도: 모듈 i 의 기준각 + 느린 공전(처음부터 돈다 — t 에 대해 연속). */
export const orbitAngle = (i: number, t: number) => (i / SUBSYSTEMS) * Math.PI * 2 + Math.PI * 0.5 + ORBIT.speed * t

/** 작업 패킷 위상 0..1(링크 i, 패킷 k). */
export const packetPhase = (i: number, k: number, count: number, t: number) => loopT(t * 0.3 + k / count + i * 0.137, 1)

/** 카메라: 히어로 동안 돌리 인, 정착 뒤엔 느린 흔들림(진폭을 서서히 올려 이음매 없음). */
export function cameraPose(t: number) {
  const hp = easeInOutCubic(seg(t, TIMELINE.camera[0], TIMELINE.camera[1]))
  const sway = easeInOutCubic(seg(t, TIMELINE.settle, TIMELINE.settle + TIMELINE.ambient.sway))
  const u = t - TIMELINE.settle
  return {
    az: 0.34 - 0.28 * hp + 0.14 * sway * Math.sin((u * Math.PI * 2) / 42),
    dist: 25 - 6.2 * hp,
    elev: 7.4 - 2.2 * hp + 0.6 * sway * Math.sin((u * Math.PI * 2) / 29),
  }
}
