// Decision OS — 타임라인(초). 모든 박자는 여기 한 곳 — runtime 은 phase 헬퍼로만 읽는다.
// 0 → 게이트 통과/차단 → 점수 높이로 상승 → 상한 누름 → 순위 재배열 → 상위 3 원장 append → ~4s 정착.

import { easeInOutCubic, easeOutCubic, seg } from '../_host/three/helpers'

export const TIMELINE = {
  intro: [0, 0.7],
  /** 토큰 i 출발 = travel[0] + i·stagger, 통과 토큰은 dur 동안 슬롯까지 */
  travel: { start: 0.1, stagger: 0.085, dur: 0.95 },
  /** 차단 토큰: 출발 후 hit 초에 게이트에 막히고 fall 초 동안 바닥으로 */
  reject: { hit: 0.5, fall: 0.62 },
  /** 슬롯 도착 직후 점수 높이로 상승 */
  rise: { lead: -0.05, dur: 0.45 },
  capPlate: [2.0, 2.3],
  capPress: [2.22, 2.6],
  rank: [2.6, 3.05],
  /** 순위 k(0부터) 토큰이 원장으로 날아가는 구간 = at + k·stagger … + dur */
  commit: { at: 3.0, stagger: 0.1, dur: 0.5 },
  metrics: [3.3, 3.9],
  camera: [0, 4],
  settle: 4.2,
  /** 정착 뒤 앰비언트 루프(해시 검증 펄스) 주기 */
  loop: 4.2,
} as const

export const travelStart = (i: number) => TIMELINE.travel.start + i * TIMELINE.travel.stagger
export const travelEnd = (i: number) => travelStart(i) + TIMELINE.travel.dur

/** 통과 토큰의 경로 진행도(0..1) */
export const travelP = (t: number, i: number) => easeInOutCubic(seg(t, travelStart(i), travelEnd(i)))

/** 차단 토큰: 게이트까지 감속 접근(0..1) */
export const approachP = (t: number, i: number) => easeOutCubic(seg(t, travelStart(i), travelStart(i) + TIMELINE.reject.hit))
/** 차단 토큰: 낙하 경과 초(게이트 충돌 이후), 낙하 전이면 0 */
export const fallTime = (t: number, i: number) => Math.max(0, t - travelStart(i) - TIMELINE.reject.hit)

export const riseP = (t: number, i: number) => {
  const a = travelEnd(i) + TIMELINE.rise.lead
  return easeOutCubic(seg(t, a, a + TIMELINE.rise.dur))
}

export const capPlateP = (t: number) => easeOutCubic(seg(t, TIMELINE.capPlate[0], TIMELINE.capPlate[1]))
export const capPressP = (t: number) => easeInOutCubic(seg(t, TIMELINE.capPress[0], TIMELINE.capPress[1]))
export const rankP = (t: number) => easeInOutCubic(seg(t, TIMELINE.rank[0], TIMELINE.rank[1]))

export const commitStart = (k: number) => TIMELINE.commit.at + k * TIMELINE.commit.stagger
export const commitEnd = (k: number) => commitStart(k) + TIMELINE.commit.dur
export const commitP = (t: number, k: number) => easeInOutCubic(seg(t, commitStart(k), commitEnd(k)))

export const metricsP = (t: number) => easeOutCubic(seg(t, TIMELINE.metrics[0], TIMELINE.metrics[1]))
export const cameraP = (t: number) => easeInOutCubic(seg(t, TIMELINE.camera[0], TIMELINE.camera[1]))
export const introP = (t: number) => easeOutCubic(seg(t, TIMELINE.intro[0], TIMELINE.intro[1]))
/** 정착 후 앰비언트 가중치(0 → 1) */
export const ambientP = (t: number) => seg(t, TIMELINE.settle - 0.4, TIMELINE.settle + 1.2)
