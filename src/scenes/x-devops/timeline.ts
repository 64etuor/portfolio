// x-devops 타임라인 — 모든 시간(초)은 여기 한 곳. 인트로(terraform apply) · 태스크 수명 · CI 단계 · 막(배포 · 장애 · 결함 배포)의 박자 · 카메라 컷.
// 4.2s 스틸: apply 가 끝나 자원이 다 서고, 첫 태스크 넷이 HEALTHY 로 트래픽을 받기 시작한 홈 구도.

import { easeInOutCubic, easeOutCubic, seg } from '../_host/three/helpers'
import type { ActKind } from './data'

export const TIMELINE = {
  /** 받침 · VPC 유리 · 기존 자원(public · data 서브넷 · DB primary · 옛 EC2)이 어둠에서 */
  base: [0, 0.9],
  /** terraform 줄 i 가 찍히는 시각(copy.tf.lines 순서). 마지막 줄(옛 EC2 삭제)은 대상이 정상이 되어 DNS 를 옮긴 뒤의 두 번째 apply.
   *  자원은 len 동안 세워지고, 태그는 tag 동안 떠 있다 */
  tf: { at: [0.5, 0.76, 1.02, 1.28, 1.54, 1.8, 2.06, 3.05], len: 0.62, tag: 0.95 },
  /** 첫 apply 가 끝나는 때 */
  tfDone: 2.7,
  hud: [0.2, 1.0],
  /** 인트로 막의 끝 · 첫 자동 막 · 막 사이 쉼 */
  applyEnd: 4.2,
  firstAct: 6.2,
  gap: 2.6,
  /** 정지 프레임 · 움직임 줄이기 화면 */
  settle: 4.2,
  /** 막이 바뀔 때 앞 막의 카메라에서 이어 붙이는 시간 */
  camBlend: 1.4,
  /** 자동 막을 CI 단계에서 끊고 사용자 막을 들일 때의 틈 */
  cut: 0.35,
} as const

/** 태스크 수명 — PROVISIONING(내려앉음) → PENDING(이미지 받아 채움) → RUNNING(헬스체크 2회) → HEALTHY */
export const TASK = { prov: 0.5, pend: 0.6, hc: 0.42, slow: 0.6, drain: 0.8, leave: 0.6, blend: 0.25, fly: 0.8 } as const
/** 인트로 태스크는 빨리 감는다 */
export const INTRO_TASK = { prov: 0.22, pend: 0.22, hc: 0.18, step: 0.07 } as const
export const healthyAfter = (k: { prov: number; pend: number; hc: number }) => k.prov + k.pend + k.hc * 2

/** CI — 단계 길이(lint · test · build · push · migrate), 다음 단계로 옮겨 가는 시간.
 *  push 가 끝나면 이미지가 레지스트리에 앉고, migrate 는 그 이미지로 띄우는 배포 전 일회성 태스크 */
export const CI = { start: 0.3, stages: [0.55, 0.95, 0.85, 0.5, 0.6], move: 0.24, idle: 1.6, fly: 0.3 } as const
export const CI_END = CI.start + CI.stages.reduce((a, b) => a + b, 0)
/** 이미지가 레지스트리에 앉는 때(막 시작 기준) · migrate 가 시작하는 때 */
export const IMAGE_AT = CI.start + CI.stages[0] + CI.stages[1] + CI.stages[2] + CI.stages[3]

/** 막 안의 박자(막 시작 기준 초) */
export const DEPLOY = { launch: 4.3, stagger: 0.22, drainAfter: 0.3, end: 9.9 } as const
export const INCIDENT = {
  /** 헬스체크 2회 실패 → 대상 제외 */
  detect: 0.7,
  /** DB 연결이 끊기는 때 · standby 승격 · 앱 재연결 */
  dbLost: 0.4,
  promote: 2.0,
  reconnect: 0.5,
  /** 아픈 태스크 종료 · 성한 AZ 에 대체 태스크 */
  stop: 1.0,
  replace: 1.15,
  step: 0.25,
  /** AZ 복구 · 재분산 · 옛 primary 자리에 새 standby */
  recover: 5.8,
  rebalance: 6.1,
  rebuild: [6.5, 7.6],
  end: 10.2,
} as const
/** 결함 배포 — 헬스체크 실패 뒤 멈추기까지 · 회로 차단기 뒤 남은 태스크가 실패로 찍히기까지 · 차단기 뒤 모두 멈추기까지.
 *  drop: 롤백이 끝나고 결함 이미지가 선반에서 굴러떨어지는 때(롤백 완료 박자 기준) · 길이 · 사라짐 */
export const BAD = { launch: 4.3, stagger: 0.22, stopAfter: 1.2, rollback: 0.15, stopAll: 0.9, end: 11.4, drop: { after: 0.55, len: 0.55, fade: 0.45 } } as const

// ── 카메라 컷 — 표적 · 거리 · 방위 · 고도(rad) ──
export interface Shot {
  x: number
  y: number
  z: number
  r: number
  az: number
  el: number
}
const S = (x: number, y: number, z: number, r: number, az: number, el: number): Shot => ({ x, y, z, r, az, el })
export const SHOTS = {
  home: S(0.5, 0, 0.3, 18.2, -0.3, 0.72),
  wide: S(0, 0, 0.2, 22.5, -0.6, 0.88),
  /** CI 레일을 따라 낮고 가깝게 — 정거장 · 레지스트리 · migrate 가 한 화면에 */
  pipe: S(-0.9, 0.3, -5.1, 13.4, -0.08, 0.86),
  app: S(0.2, 0.3, 0.6, 14.2, -0.3, 0.64),
  /** 결함 — 붉은 컨테이너 앞까지 낮게 다가간다 */
  red: S(0, 0.35, 0.2, 11.8, -0.12, 0.54),
  /** 결함 이미지가 선반에서 떨어지는 것을 본다 */
  shelf: S(0.6, 0.2, -5.0, 8.8, -0.05, 0.95),
  /** 장애 — 아픈 AZ 쪽으로(x · 방위 변화량에 AZ 부호를 곱한다) */
  inc: S(1.1, 0.3, -0.9, 15.4, 0.16, 0.68),
} as const
type ShotKey = keyof typeof SHOTS
/** 막마다 [막 시각, 컷] — 사이는 천천히 잇고 같은 컷이 이어지면 머문다. 모든 막은 home 에서 시작해 home 으로 끝난다 */
export const CUTS: Record<ActKind, readonly (readonly [number, ShotKey])[]> = {
  apply: [
    [0, 'wide'],
    [3.9, 'home'],
  ],
  deploy: [
    [0, 'home'],
    [1.2, 'pipe'],
    [3.7, 'pipe'],
    [5.1, 'app'],
    [8.2, 'app'],
    [9.9, 'home'],
  ],
  incident: [
    [0, 'home'],
    [1.3, 'inc'],
    [7.6, 'inc'],
    [10.2, 'home'],
  ],
  bad: [
    [0, 'home'],
    [1.2, 'pipe'],
    [3.7, 'pipe'],
    [5.5, 'red'],
    [7.8, 'red'],
    [8.8, 'shelf'],
    [9.9, 'shelf'],
    [11.4, 'home'],
  ],
}

function pose(k: ShotKey, sign: number): Shot {
  const a = SHOTS[k]
  return k === 'inc' ? { ...a, x: a.x * sign, az: SHOTS.home.az + a.az * sign } : a
}
/** 막 시각 rel 의 카메라(sign: 장애 AZ 가 오른쪽이면 +1) */
export function shotAt(kind: ActKind, rel: number, sign: number, out: Shot): Shot {
  const cuts = CUTS[kind]
  let i = 0
  while (i < cuts.length - 1 && rel >= cuts[i + 1][0]) i++
  const [t0, k0] = cuts[i]
  const [t1, k1] = cuts[Math.min(i + 1, cuts.length - 1)]
  const p = t1 > t0 ? easeInOutCubic(seg(rel, t0, t1)) : 0
  return mixShot(pose(k0, sign), pose(k1, sign), p, out)
}
/** 두 구도 사이(p = 0 이면 a) — out 은 a · b 와 같아도 된다 */
export function mixShot(a: Shot, b: Shot, p: number, out: Shot): Shot {
  out.x = a.x + (b.x - a.x) * p
  out.y = a.y + (b.y - a.y) * p
  out.z = a.z + (b.z - a.z) * p
  out.r = a.r + (b.r - a.r) * p
  out.az = a.az + (b.az - a.az) * p
  out.el = a.el + (b.el - a.el) * p
  return out
}

/** 인트로 진행도(0..1) */
export const intro = {
  base: (t: number) => easeOutCubic(seg(t, TIMELINE.base[0], TIMELINE.base[1])),
  hud: (t: number) => easeOutCubic(seg(t, TIMELINE.hud[0], TIMELINE.hud[1])),
  /** terraform 줄 i 가 찍히는 시각 */
  tfAt: (i: number) => TIMELINE.tf.at[i],
  /** 자원 i 가 세워진 정도 */
  tf: (t: number, i: number) => {
    const a = TIMELINE.tf.at[i]
    return easeInOutCubic(seg(t, a, a + TIMELINE.tf.len))
  },
}
