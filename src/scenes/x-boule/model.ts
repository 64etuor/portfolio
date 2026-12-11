// x-boule 모델 — 상호작용(승인 · kill) 리듀서와, 시각 t 를 받는 순수 파생값(이탈 일정 · 펄스 위치 · 감사 수).
// three.js · DOM 없음. 시각은 인자로만 받는다(시계를 읽지 않는다).

import { seg } from '../_host/three/helpers'
import { AGENTS, AUDIT0, LEDGER, PIPE, ROGUE, STAGE_X, type Vec3 } from './data'
import { TIMELINE } from './timeline'

const { emit, pulse, breach, attempt, approve: AP, kill } = TIMELINE

export interface Interval {
  a: number
  b: number
}

/** 상호작용 기록 — 승인 시각 목록, kill 구간(b=Infinity 면 정지 중). 시각순. */
export interface Ix {
  approvals: number[]
  kills: Interval[]
}

export const initialIx = (): Ix => ({ approvals: [], kills: [] })

// ─────────────────────────── 파이프 · 리본 형상 ───────────────────────────

export const pipeY = (x: number) => PIPE.y + 0.04 * Math.sin(x * 1.1)
export const pipeZ = (x: number) => PIPE.z + 0.22 * Math.sin(x * 0.5 + 0.4)

/** 핸드오프 끝 → 봉투 벽 → 감사 기둥 꼭대기. */
export function ribbonPoints(): Vec3[] {
  const x = PIPE.end
  return [
    [x, pipeY(x), pipeZ(x)],
    [4.3, 0.85, 0.3],
    [4.7, 1.7, -0.6],
    [6.4, 3.0, -1.8],
    [LEDGER.x, LEDGER.top + 0.35, LEDGER.z],
  ]
}

// ─────────────────────────── kill ───────────────────────────

export const killedAt = (ix: Ix, t: number) => ix.kills.some((k) => t >= k.a && t < k.b)

/** 에이전트 활성도 0..1 — kill 이면 사그라들고, 재가동이면 깨어난다. */
export function alive(ix: Ix, t: number): number {
  let k = 1
  for (const v of ix.kills) if (t >= v.a) k = t < v.b ? 1 - seg(t, v.a, v.a + kill.fade) : seg(t, v.b, v.b + kill.wake)
  return k
}

/** kill 로 멈춘 시간을 뺀 '활동 시각' — 정지 중엔 자전 · 부유가 그 자리에 멈춘다. */
export function activeTime(ix: Ix, t: number): number {
  let off = 0
  for (const v of ix.kills) if (t > v.a) off += Math.min(t, v.b) - v.a
  return t - off
}

/** kill 구간 안에 떨어진 시각은 재가동 뒤로 미룬다. */
function outOfKills(ix: Ix, x: number): number {
  let y = x
  for (const v of ix.kills) if (y >= v.a && y < v.b) y = v.b + breach.afterResume
  return y
}

// ─────────────────────────── 이탈 · latch · 승인 ───────────────────────────

export const breachStart = (ix: Ix, k: number) => outOfKills(ix, k === 0 ? breach.first : ix.approvals[k - 1] + breach.again)

/** 진행 중인 이탈: b = 이탈 시작 후 경과, a = 승인 후 경과(없으면 null). */
export interface Breach {
  k: number
  b: number
  a: number | null
}

export function breachAt(ix: Ix, t: number): Breach | null {
  for (let k = ix.approvals.length; k >= 0; k--) {
    const B = breachStart(ix, k)
    if (B > t) continue
    const A = ix.approvals[k]
    return { k, b: t - B, a: A === undefined || A > t ? null : t - A }
  }
  return null
}

export const isLatched = (br: Breach | null) => br !== null && br.a === null && br.b >= attempt.latch[0]

export const canApprove = (ix: Ix, t: number) => isLatched(breachAt(ix, t)) && !killedAt(ix, t)

/** 리듀서: latch 가 걸린 상태에서만 1회 승인. */
export const approve = (ix: Ix, t: number): Ix => (canApprove(ix, t) ? { ...ix, approvals: [...ix.approvals, t] } : ix)

/** 리듀서: kill ↔ 재가동. */
export function toggleKill(ix: Ix, t: number): Ix {
  const last = ix.kills[ix.kills.length - 1]
  if (last && last.b === Infinity) return { ...ix, kills: [...ix.kills.slice(0, -1), { a: last.a, b: Math.max(t, last.a) }] }
  return { ...ix, kills: [...ix.kills, { a: t, b: Infinity }] }
}

// ─────────────────────────── 행동 펄스 ───────────────────────────

export const emitBase = (i: number) => emit.start + (4 - AGENTS[i].stage) * emit.step
const crossesGate = (i: number) => STAGE_X[AGENTS[i].stage] < PIPE.gateX
const toGate = (i: number) => (PIPE.gateX - STAGE_X[AGENTS[i].stage]) / pulse.speed
const travel = (i: number) => (PIPE.end - STAGE_X[AGENTS[i].stage]) / pulse.speed + (crossesGate(i) ? pulse.hold : 0)
export const pulseLife = (i: number) => pulse.drop + travel(i) + pulse.ribbon

/** 펄스가 readiness 게이트를 떠나는 나이(게이트를 안 지나면 null). */
export const gateRelease = (i: number) => (crossesGate(i) ? pulse.drop + toGate(i) + pulse.hold : null)

export interface PulsePhase {
  kind: 'drop' | 'pipe' | 'ribbon'
  /** drop/ribbon 진행도 0..1 */
  p: number
  /** pipe 위 x */
  x: number
  holding: boolean
}

/** 에이전트 i 가 낸 펄스의 나이 → 위치 단계. 수명 밖이면 null. */
export function pulseAt(i: number, age: number): PulsePhase | null {
  if (age < 0) return null
  const x0 = STAGE_X[AGENTS[i].stage]
  if (age < pulse.drop) return { kind: 'drop', p: age / pulse.drop, x: x0, holding: false }
  const s = age - pulse.drop
  const tr = travel(i)
  if (s < tr) {
    if (!crossesGate(i)) return { kind: 'pipe', p: 0, x: x0 + s * pulse.speed, holding: false }
    const t1 = toGate(i)
    if (s < t1) return { kind: 'pipe', p: 0, x: x0 + s * pulse.speed, holding: false }
    if (s < t1 + pulse.hold) return { kind: 'pipe', p: 0, x: PIPE.gateX, holding: true }
    return { kind: 'pipe', p: 0, x: PIPE.gateX + (s - t1 - pulse.hold) * pulse.speed, holding: false }
  }
  const r = (s - tr) / pulse.ribbon
  return r < 1 ? { kind: 'ribbon', p: r, x: PIPE.end, holding: false } : null
}

/** 에이전트 i 의 행동이 멈춰 있던 구간(kill · 이탈~재봉인). 시각순 병합. */
export function suppressed(ix: Ix, i: number): Interval[] {
  const list: Interval[] = ix.kills.map((v) => ({ ...v }))
  if (i === ROGUE) {
    for (let k = 0; k <= ix.approvals.length; k++) {
      const A = ix.approvals[k]
      list.push({ a: breachStart(ix, k), b: A === undefined ? Infinity : A + AP.done })
    }
  }
  list.sort((x, y) => x.a - y.a)
  const out: Interval[] = []
  for (const v of list) {
    const last = out[out.length - 1]
    if (last && v.a <= last.b) last.b = Math.max(last.b, v.b)
    else out.push(v)
  }
  return out
}

export const allowedEmit = (iv: Interval[], e: number) => !iv.some((v) => e >= v.a && e < v.b)

/** 에이전트 i 의 k 번째 행동 시각. */
export const emitTime = (i: number, k: number) => emitBase(i) + k * emit.period

/** 시각 t 에 날고 있을 수 있는 최근 두 발의 번호(최신 먼저). */
export function inFlight(i: number, t: number): number[] {
  const k = Math.floor((t - emitBase(i)) / emit.period)
  return [k, k - 1].filter((j) => j >= 0)
}

// ─────────────────────────── 감사 로그 ───────────────────────────

const countUpTo = (base: number, u: number) => (u < base ? 0 : Math.floor((u - base) / emit.period) + 1)
const ceilK = (base: number, x: number) => (x <= base ? 0 : Math.ceil((x - base) / emit.period))

export type AuditKind = 'act' | 'deny' | 'allow'
export interface AuditEvent {
  time: number
  kind: AuditKind
}

export interface Audit {
  total: number
  blocked: number
  approved: number
  /** 최신 먼저, 최대 LEDGER.slabs 개 */
  recent: AuditEvent[]
}

/** 시각 t 까지 감사 로그에 쌓인 것 — 행동 착지 · 차단 · 승인. */
export function auditAt(ix: Ix, t: number): Audit {
  let acts = 0
  const recent: AuditEvent[] = []
  const horizon = t - LEDGER.slabs * 0.6
  AGENTS.forEach((_, i) => {
    const base = emitBase(i)
    const life = pulseLife(i)
    const u = t - life
    const iv = suppressed(ix, i)
    let n = countUpTo(base, u)
    for (const v of iv) n -= Math.max(0, ceilK(base, Math.min(v.b, u + 1e-9)) - ceilK(base, v.a))
    acts += Math.max(0, n)
    for (let k = Math.floor((u - base) / emit.period); k >= 0; k--) {
      const e = emitTime(i, k)
      if (e + life < horizon) break
      if (allowedEmit(iv, e)) recent.push({ time: e + life, kind: 'act' })
    }
  })
  let blocked = 0
  let approved = 0
  for (let k = 0; k <= ix.approvals.length; k++) {
    const deny = breachStart(ix, k) + attempt.impact
    if (deny <= t) {
      blocked++
      recent.push({ time: deny, kind: 'deny' })
    }
    const A = ix.approvals[k]
    if (A !== undefined && A + AP.out[1] <= t) {
      approved++
      recent.push({ time: A + AP.out[1], kind: 'allow' })
    }
  }
  recent.sort((x, y) => y.time - x.time)
  recent.length = Math.min(recent.length, LEDGER.slabs)
  return { total: AUDIT0 + acts + blocked + approved, blocked, approved, recent }
}

export const auditId = (n: number) => `e${String(n).padStart(4, '0')}`
