// x-robot-teach — 순수 함수: 교시점 IK(기록 관절각) · 정기구학(FK) · 프로그램 실행 상태 · 클릭 조그 리듀서.
// three.js · DOM 없음. 시간은 인자로만 받는다(t 하나로 프레임 전체가 결정).

import { clamp, lerp } from '../_host/math'
import { ARM, HOME, POINTS, STEPS, type Six, type Step } from './data'
import { CYCLE, TIMELINE } from './timeline'

export type Vec3 = [number, number, number]

const TOOL = ARM.d6 + ARM.gun
const RAD = Math.PI / 180

/** 공구 수직(아래) 자세 IK — 팔꿈치 위. q4 = q6 = 0 이면 j6 +Y 가 반경 바깥을 향한다. */
export function ik(r: number, aDeg: number, y: number): Six {
  const a = aDeg * RAD
  const x = r * Math.cos(a)
  const z = r * Math.sin(a)
  const q1 = Math.atan2(-z, x)
  const wx = r - ARM.a1
  const wy = y + TOOL - ARM.h0
  const d = Math.hypot(wx, wy)
  const L2 = ARM.l2
  const L3 = ARM.l3a + ARM.l3b
  const b = Math.acos(clamp((L2 * L2 + d * d - L3 * L3) / (2 * L2 * d), -1, 1))
  const a1 = Math.atan2(wy, wx) + b
  const ex = L2 * Math.cos(a1)
  const ey = L2 * Math.sin(a1)
  const a2 = Math.atan2(wy - ey, wx - ex)
  const q2 = Math.PI / 2 - a1
  const q3 = -a2 - q2
  const q5 = Math.PI / 2 - q2 - q3
  return [q1, q2, q3, 0, q5, 0]
}

/** 교시점별 기록 관절각 */
export const Q: readonly Six[] = POINTS.map((p) => {
  const q = ik(p.at.r, p.at.a, p.at.y)
  if (p.roll) [q[3], q[5]] = p.roll
  return q
})

// ── 정기구학(build 의 관절 계층과 같은 규약: j1 rot.y=q1 · j2 rot.z=-q2 · j3 rot.z=-q3 · j4 rot.x=q4 · j5 rot.z=-q5 · j6 rot.x=q6) ──
const rz = (p: Vec3, th: number): Vec3 => [p[0] * Math.cos(th) - p[1] * Math.sin(th), p[0] * Math.sin(th) + p[1] * Math.cos(th), p[2]]
const rx = (p: Vec3, th: number): Vec3 => [p[0], p[1] * Math.cos(th) - p[2] * Math.sin(th), p[1] * Math.sin(th) + p[2] * Math.cos(th)]
const ry = (p: Vec3, th: number): Vec3 => [p[0] * Math.cos(th) + p[2] * Math.sin(th), p[1], -p[0] * Math.sin(th) + p[2] * Math.cos(th)]
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]]

/** j6 좌표의 점 → 월드 */
export function fk(q: Six, local: Vec3 = [ARM.gun, 0, 0]): Vec3 {
  let p = rx(local, q[5])
  p = rz(add([ARM.d6, 0, 0], p), -q[4])
  p = rx(add([ARM.l3b, 0, 0], p), q[3])
  p = rz(add([ARM.l3a, 0, 0], p), -q[2])
  p = rz(add([0, ARM.l2, 0], p), -q[1])
  return ry(add([ARM.a1, ARM.h0, 0], p), q[0])
}

export function lerpSix(a: Six, b: Six, k: number, out: Six): Six {
  for (let i = 0; i < 6; i++) out[i] = lerp(a[i], b[i], k)
  return out
}

/** 관절 보간 이징 — 가감속(FINE) */
export const moveEase = (x: number) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2)

// ── 프로그램 실행 ───────────────────────────────────────────────────
const N = STEPS.length
const OFF: number[] = []
TIMELINE.program.dur.reduce((acc, d, i) => ((OFF[i] = acc), acc + d), 0)

const stepAt = (j: number): Step => STEPS[((j % N) + N) % N]
const durAt = (j: number): number => TIMELINE.program.dur[((j % N) + N) % N]

/** 단계 j 직전에 로봇이 서 있는 점 */
export function pointBefore(j: number): number {
  for (let i = 1; i <= N; i++) {
    const s = stepAt(j - i)
    if (s.k === 'move') return s.to
  }
  return HOME
}

/** 점 k 에 도착한 직후(스팟이면 용접까지 끝난 뒤)의 단계 번호 */
export function stepAfter(k: number): number {
  const m = STEPS.findIndex((s) => s.k === 'move' && s.to === k)
  const next = stepAt(m + 1)
  return (m + (next.k === 'weld' ? 2 : 1)) % N
}

const moveLine = (k: number) => STEPS.find((s) => s.k === 'move' && s.to === k)?.line ?? 0
const weldLine = (k: number) => STEPS.find((s) => s.k === 'weld' && s.at === k)?.line ?? 0

export interface Jog {
  from: Six
  to: number
  t0: number
  dur: number
  weld: boolean
  /** 클릭이 스팟 도중이면 그 스팟을 끝까지 마치고(SPOT 명령은 끊지 않는다) t0 에 출발 */
  finish: { at: number; tau: number; t: number } | null
}

/** 실행 상태(런타임의 작은 상호작용 객체) */
export interface Drive {
  /** AUTO 가 base 시각에 단계 from 부터 돈다 */
  base: number
  from: number
  jog: Jog | null
  /** 조그 이전 기록: 마지막 HOME 도착 · 점별 마지막 스팟 시각 */
  memoHome: number
  memoWeld: number[]
}

export interface FrameState {
  q: Six
  line: number
  /** 향하는(또는 서 있는) 점 */
  point: number
  /** 스팟 중인 점(-1 = 없음)과 그 스팟 시작 후 경과 */
  weldAt: number
  weldTau: number
  /** 마지막 HOME 도착 · 점별 마지막 스팟 시작(이번 사이클 너깃 표시용) */
  home: number
  weldT: number[]
  manual: boolean
  /** 실행 경로 진행(이동 구간 수, 0..POINTS.length) · 밝은 경로 불투명도(사이클 끝 대기에서 사라짐) */
  travel: number
  pathA: number
}

export const initialDrive = (): Drive => ({ base: TIMELINE.program.start, from: 0, jog: null, memoHome: -Infinity, memoWeld: POINTS.map(() => -Infinity) })

export const newFrame = (): FrameState => ({
  q: [0, 0, 0, 0, 0, 0],
  line: 0,
  point: 0,
  weldAt: -1,
  weldTau: 0,
  home: -Infinity,
  weldT: POINTS.map(() => -Infinity),
  manual: false,
  travel: 0,
  pathA: 1,
})

function evalAuto(d: Drive, t: number, out: FrameState) {
  const tau = t - d.base
  out.home = -Infinity
  out.weldT.fill(-Infinity)
  out.weldAt = -1
  out.pathA = 1
  if (tau < 0) {
    const k = pointBefore(d.from)
    out.q = lerpSix(Q[k], Q[k], 0, out.q)
    out.point = k
    out.travel = k + 1
    out.line = stepAt(d.from - 1).line
    return
  }
  const lap = Math.floor(tau / CYCLE)
  const local = tau - lap * CYCLE
  // 회전된 순서(r)의 시작 오프셋
  let acc = 0
  let cur = N - 1
  const rStart: number[] = []
  for (let r = 0; r < N; r++) {
    rStart[r] = acc
    if (local >= acc && local < acc + durAt(d.from + r)) cur = r
    acc += durAt(d.from + r)
  }
  const lapBase = d.base + lap * CYCLE
  // 지난 단계 기록(이번 랩: r ≤ cur, 지난 랩: r > cur)
  for (let r = 0; r < N; r++) {
    const s = stepAt(d.from + r)
    const t0 = r <= cur ? lapBase + rStart[r] : lap > 0 ? lapBase - CYCLE + rStart[r] : -Infinity
    if (t0 > t) continue
    if (s.k === 'weld') out.weldT[s.at] = Math.max(out.weldT[s.at], t0)
    if (s.k === 'move' && s.to === HOME && t0 + durAt(d.from + r) <= t) out.home = Math.max(out.home, t0 + durAt(d.from + r))
  }
  const j = d.from + cur
  const s = stepAt(j)
  const p = (local - rStart[cur]) / durAt(j)
  out.line = s.line
  if (s.k === 'move') {
    lerpSix(Q[pointBefore(j)], Q[s.to], moveEase(p), out.q)
    out.point = s.to
    out.travel = s.to + p
  } else {
    const k = s.k === 'weld' ? s.at : pointBefore(j)
    lerpSix(Q[k], Q[k], 0, out.q)
    out.point = k
    out.travel = k + 1
    if (s.k === 'dwell') out.pathA = 1 - p
    if (s.k === 'weld') {
      out.weldAt = k
      out.weldTau = local - rStart[cur]
    }
  }
}

/** 조그 스팟(도착 시각)을 너깃 기록에 반영 */
function jogWeld(jog: Jog, t: number, out: FrameState) {
  const at = jog.t0 + jog.dur
  if (jog.weld && at <= t && at > out.weldT[jog.to]) out.weldT[jog.to] = at
}

/** t 의 프레임 상태 — 조그 중이면 조그, 아니면 AUTO. 순수. */
export function evaluate(d: Drive, t: number, out: FrameState): FrameState {
  const jog = d.jog
  if (jog && t < d.base) {
    out.manual = true
    out.home = d.memoHome <= t ? d.memoHome : -Infinity
    for (let i = 0; i < out.weldT.length; i++) out.weldT[i] = d.memoWeld[i] <= t ? d.memoWeld[i] : -Infinity
    out.weldAt = -1
    out.point = jog.to
    out.pathA = 1
    const fin = jog.finish
    if (fin && t < jog.t0) {
      lerpSix(jog.from, jog.from, 0, out.q)
      out.travel = fin.at + 1
      out.weldAt = fin.at
      out.weldTau = fin.tau + (t - fin.t)
      out.line = weldLine(fin.at)
      return out
    }
    const p = jog.dur > 0 ? clamp((t - jog.t0) / jog.dur, 0, 1) : 1
    lerpSix(jog.from, Q[jog.to], moveEase(p), out.q)
    out.travel = jog.to + p
    jogWeld(jog, t, out)
    const tau = t - jog.t0 - jog.dur
    out.line = moveLine(jog.to)
    if (jog.weld && tau >= 0 && tau < TIMELINE.weld.end) {
      out.weldAt = jog.to
      out.weldTau = tau
      out.line = weldLine(jog.to)
    }
    return out
  }
  out.manual = false
  evalAuto(d, t, out)
  if (d.jog) {
    if (d.memoHome <= t && d.memoHome > out.home) out.home = d.memoHome
    for (let i = 0; i < out.weldT.length; i++) if (d.memoWeld[i] <= t && d.memoWeld[i] > out.weldT[i]) out.weldT[i] = d.memoWeld[i]
    jogWeld(d.jog, t, out)
  }
  return out
}

/**
 * 클릭/스텝 → 새 Drive. 현재 프레임(cur)에서 점 k 로 관절 보간 이동, 스팟이면 용접, idle 후 다음 단계부터 AUTO.
 * instant(reduced-motion): 이동·용접 없이 즉시 그 점.
 */
export function jogTo(d: Drive, cur: FrameState, k: number, t: number, instant: boolean): Drive {
  const J = TIMELINE.jog
  let maxD = 0
  for (let i = 0; i < 6; i++) maxD = Math.max(maxD, Math.abs(Q[k][i] - cur.q[i]))
  const dur = instant ? 0 : clamp(maxD / J.speed, J.min, J.max)
  const weld = !instant && POINTS[k].kind === 'spot'
  const finish = !instant && cur.weldAt >= 0 ? { at: cur.weldAt, tau: cur.weldTau, t } : null
  const t0 = finish ? t + TIMELINE.weld.end - cur.weldTau : t
  const end = t0 + dur + (weld ? TIMELINE.weld.end : 0)
  const memoWeld = cur.weldT.slice()
  return {
    base: instant ? Infinity : end + J.idle,
    from: stepAfter(k),
    jog: { from: [...cur.q] as Six, to: k, t0, dur, weld, finish },
    memoHome: k === HOME ? t0 + dur : cur.home,
    memoWeld,
  }
}

/** FWD/BWD — 실행 순서상 다음/이전 점 */
export const stepPoint = (point: number, dir: 1 | -1) => (point + dir + POINTS.length) % POINTS.length

/** TP 라인 → 그 라인이 가리키는 점(-1 = 없음) */
export function linePoint(line: number): number {
  const s = STEPS.find((x) => x.line === line)
  return !s || s.k === 'dwell' ? -1 : s.k === 'move' ? s.to : s.at
}
