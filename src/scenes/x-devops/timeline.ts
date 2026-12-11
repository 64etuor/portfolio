// x-devops 타임라인 — 모든 시간(초)은 여기 한 곳. 인트로 박자 · CI 단계 길이 · 태스크 수명 · 롤링 물결 · 스틸(settle).
// 4.2s 스틸: 첫 물결의 새 태스크 둘이 HEALTHY 로 트래픽을 받고, 옛 태스크 둘은 DRAINING, 나머지 옛 둘은 아직 서비스 중(두 리비전이 함께 보임).

import { easeInOutCubic, easeOutCubic, seg } from '../_host/three/helpers'

export const TIMELINE = {
  /** 바닥 격자 · 플랫폼이 어둠에서 올라온다 */
  floor: [0, 1.2],
  platforms: [0.1, 1.0],
  /** 게이트 하나씩(시작 · 간격 · 길이) */
  gates: { start: 0.25, step: 0.09, len: 0.55 },
  /** 처음부터 돌던 옛 리비전 태스크(시작 · 간격 · 길이) */
  oldTasks: { start: 0.5, step: 0.12, len: 0.6 },
  hud: [0.15, 0.9],
  obs: [1.0, 1.6],
  ribbon: [0.6, 1.6],
  /** 카메라 돌리 인 — 스틸 전에 거의 멈춘다 */
  dolly: [0, 3.4],
  /** 정지 프레임 · 움직임 줄이기 화면 */
  settle: 4.2,
} as const

/** 배포 연출 — 초 */
export const DEPLOY = {
  /** 첫 파이프라인이 도는 시각 */
  run0: 0.3,
  /** CI 단계 길이(마지막 deploy 는 rolling 길이) */
  stages: [0.28, 0.48, 0.22, 0.46, 0.22, 0.39],
  planIdx: 5,
  tfLine: 0.042,
  // 태스크 수명 — PROVISIONING → PENDING → RUNNING(헬스체크 0/2 → 1/2) → HEALTHY
  prov: 0.3,
  pend: 0.3,
  hc: 0.2,
  // 롤링 — 물결마다 AZ 하나에 새 태스크 하나. 새 태스크가 HEALTHY 가 된 뒤에 옛 태스크를 뺀다(min 100%).
  azStagger: 0.12,
  waveGap: 2.1,
  drainAfter: 0.15,
  drain: 0.85,
  /** 장애 — 빨갛게 들고 있는 시간 · 서비스가 알아채고 대체 태스크를 띄우는 지연 */
  killHold: 0.9,
  detect: 0.3,
  /** 블록이 오르내리는 시간 */
  enter: 0.4,
  leave: 0.45,
  /** 상태 사이를 섞는 시간 */
  blend: 0.25,
  /** 요청 창 — 칸 하나 · 칸 수 */
  barStep: 0.15,
  bars: 60,
  /** 지표 스파크라인 — 점 하나 · 점 수 · 표시값 갱신 간격 */
  sparkStep: 0.3,
  sparks: 40,
  readout: 0.9,
} as const

export const HEALTHY = DEPLOY.prov + DEPLOY.pend + DEPLOY.hc * 2
export const PIPE = DEPLOY.stages.reduce((a, b) => a + b, 0)
export const ROLL = DEPLOY.waveGap + DEPLOY.azStagger + HEALTHY + DEPLOY.drainAfter + DEPLOY.drain + 0.08

/** 인트로 진행도(0..1) */
export const intro = {
  floor: (t: number) => easeOutCubic(seg(t, TIMELINE.floor[0], TIMELINE.floor[1])),
  platforms: (t: number) => easeOutCubic(seg(t, TIMELINE.platforms[0], TIMELINE.platforms[1])),
  gate: (t: number, i: number) => {
    const g = TIMELINE.gates
    return easeOutCubic(seg(t, g.start + i * g.step, g.start + i * g.step + g.len))
  },
  oldTask: (t: number, i: number) => {
    const o = TIMELINE.oldTasks
    return easeInOutCubic(seg(t, o.start + i * o.step, o.start + i * o.step + o.len))
  },
  hud: (t: number) => easeOutCubic(seg(t, TIMELINE.hud[0], TIMELINE.hud[1])),
  obs: (t: number) => easeOutCubic(seg(t, TIMELINE.obs[0], TIMELINE.obs[1])),
  ribbon: (t: number) => easeOutCubic(seg(t, TIMELINE.ribbon[0], TIMELINE.ribbon[1])),
  dolly: (t: number) => easeOutCubic(seg(t, TIMELINE.dolly[0], TIMELINE.dolly[1])),
}
