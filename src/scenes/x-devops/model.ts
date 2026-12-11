// x-devops 모델 — 세계(태스크 · 막 · 이미지 · DB 페일오버)와 그 위의 순수 함수. three.js · DOM 없음.
// 막(배포 · AZ 장애 · 결함 배포)은 새 World 를 돌려주는 리듀서이고, 화면 상태는 시각 t 로 새로 계산한다 — 같은 t 면 같은 값(스틸 결정적).

import { easeInOutCubic, easeOutCubic, seg } from '../_host/three/helpers'
import { METRICS, SERVICE, TASK_HOURLY, TF, TF_IDX, type ActKind, type Az } from './data'
import { BAD, CI, CI_END, DEPLOY, IMAGE_AT, INCIDENT, INTRO_TASK, TASK, TIMELINE, healthyAfter, intro } from './timeline'

export const INF = Number.POSITIVE_INFINITY

export interface Task {
  id: number
  rev: number
  az: Az
  slot: number
  launch: number
  prov: number
  pend: number
  hc: number
  /** 결함 빌드 — 헬스체크 두 번 다 실패 */
  bad: boolean
  /** HEALTHY 가 되는 때(결함이면 INF) · 대상에서 빠지는 때(헬스체크 실패 · AZ 장애) · 드레이닝 · 종료 */
  healthy: number
  fail: number
  drain: number
  stop: number
  /** 레지스트리에서 이미지를 받아 오는 모습을 보이나(인트로 태스크는 아님) */
  pull: boolean
}
export interface Act {
  kind: ActKind
  start: number
  end: number
  /** 새 리비전 · 그 전에 돌던 리비전 */
  rev: number
  prev: number
  /** 장애 AZ · 몇 번째 장애인가(오류 예산) */
  az: Az
  seq: number
  commit: number
  /** 박자(절대 초) */
  beats: number[]
  /** 결함 — 헬스체크 실패 시각들 · 회로 차단기 */
  fails: number[]
  trip: number
  /** 사용자가 누른 막인가 · 누른 시각(자동 막이면 시작 시각) */
  user: boolean
  asked: number
  /** 태스크 · DB 가 다 가라앉는 때 · 다음 이미지가 선반에 앉아도 되는 때 */
  settle: number
  free: number
  /** CI 단계에서 사용자 막에 밀려 끊긴 때(아니면 INF) */
  cut: number
  /** 장애 — 상태에서 적분한 오류 곡선(없으면 null) */
  curve: Curve | null
}
/** 장애 막의 오류 곡선 — 막 시작부터 dt 간격. cum: 5xx 몫의 누적 적분(장면 초) · load: 용량 부족(0..1)의 누적 적분 */
export interface Curve {
  dt: number
  cum: Float32Array
  load: Float32Array
  /** 고객 영향이 끝난 때 · 1분 평균이 알람 문턱 아래로 돌아온 때(막 시작 기준) · 이 장애가 태운 오류 예산(%p) */
  impactEnd: number
  okAt: number
  burn: number
}
export interface Image {
  rev: number
  at: number
  /** 롤백으로 표시되는 때 · 선반에서 떨어지기 시작하는 때 */
  bad: number
  drop: number
}
export interface Failover {
  at: number
  from: Az
  to: Az
}
export interface World {
  tasks: readonly Task[]
  acts: readonly Act[]
  images: readonly Image[]
  failovers: readonly Failover[]
  /** 서비스 리비전 · 다음 태스크 정의 리비전 · DB primary(일정 끝 기준) */
  run: number
  next: number
  primary: Az
  id: number
  commits: number
  incidents: number
  /** 다음 자동 막 */
  autoAt: number
  autoIdx: number
  /** 마지막 막을 넣기 전의 세계(CI 단계에서 끊을 때 되돌린다) */
  pre: World | null
}

export type TaskSt = 'prov' | 'pend' | 'run' | 'up' | 'drain' | 'fail' | 'gone'

const SLOT_ORDER = [1, 2, 0, 3]
const CYCLE: readonly ActKind[] = ['deploy', 'incident', 'bad']

const alive = (k: Task) => k.stop === INF && k.fail === INF && k.drain === INF
const occupied = (tasks: readonly Task[], az: Az, slot: number, at: number) => tasks.some((k) => k.az === az && k.slot === slot && k.stop + TASK.leave > at)
function pickSlot(tasks: readonly Task[], az: Az, at: number) {
  for (const s of SLOT_ORDER) if (!occupied(tasks, az, s, at)) return s
  return SLOT_ORDER[0]
}

type Timing = { prov: number; pend: number; hc: number }
function mk(id: number, rev: number, az: Az, slot: number, launch: number, tm: Timing, bad: boolean, pull: boolean): Task {
  const done = launch + healthyAfter(tm)
  return { id, rev, az, slot, launch, ...tm, bad, healthy: bad ? INF : done, fail: bad ? done : INF, drain: INF, stop: bad ? done + BAD.stopAfter : INF, pull }
}
const lastStop = (ks: readonly Task[], S: number) => Math.max(S, ...ks.filter((k) => k.stop < INF).map((k) => k.stop)) + TASK.leave

const blankAct = (kind: ActKind, start: number, end: number, w: World): Act => ({
  kind,
  start,
  end,
  rev: w.run,
  prev: w.run,
  az: w.primary,
  seq: w.incidents,
  commit: w.commits,
  beats: [],
  fails: [],
  trip: INF,
  user: false,
  asked: start,
  settle: start,
  free: start,
  cut: INF,
  curve: null,
})

export function createWorld(): World {
  const tasks: Task[] = []
  const L0 = intro.tfAt(TF_IDX.ecs)
  for (let i = 0; i < SERVICE.perAz * 2; i++) {
    const az = (i % 2) as Az
    tasks.push(mk(i, SERVICE.baseRev, az, pickSlot(tasks, az, 0), L0 + i * INTRO_TASK.step, INTRO_TASK, false, false))
  }
  const w: World = {
    tasks,
    acts: [],
    images: [{ rev: SERVICE.baseRev, at: -INF, bad: INF, drop: INF }],
    failovers: [],
    run: SERVICE.baseRev,
    next: SERVICE.baseRev + 1,
    primary: SERVICE.dbPrimary,
    id: tasks.length,
    commits: 0,
    incidents: 0,
    autoAt: TIMELINE.firstAct,
    autoIdx: 0,
    pre: null,
  }
  const apply = blankAct('apply', 0, TIMELINE.applyEnd, w)
  const gone = intro.tfAt(TF_IDX.legacy) + TIMELINE.tf.len
  apply.beats = [intro.tfAt(0) - 0.1, TIMELINE.tfDone, Math.max(...tasks.map((k) => k.healthy)), gone]
  apply.settle = gone
  return { ...w, acts: [apply] }
}

/** 좋은 배포(시각 S) — CI → 이미지 → 새 태스크 넷(max 200%) → HEALTHY 하나마다 같은 AZ 의 옛 태스크 하나를 드레이닝(min 100%) */
export function scheduleDeploy(w: World, S: number): World {
  const rev = w.next
  const tasks = w.tasks.map((k) => ({ ...k }))
  const old = tasks.filter(alive)
  let id = w.id
  const fresh: Task[] = []
  for (let i = 0; i < SERVICE.perAz * 2; i++) {
    const az = (i % 2) as Az
    const L = S + DEPLOY.launch + i * DEPLOY.stagger
    const k = mk(id++, rev, az, pickSlot(tasks, az, L), L, TASK, false, true)
    tasks.push(k)
    fresh.push(k)
  }
  for (const az of [0, 1] as Az[]) {
    const olds = old.filter((k) => k.az === az).sort((a, b) => a.slot - b.slot)
    const news = fresh.filter((k) => k.az === az).sort((a, b) => a.healthy - b.healthy)
    olds.forEach((o, j) => {
      const n = news[Math.min(j, news.length - 1)]
      o.drain = n.healthy + DEPLOY.drainAfter
      o.stop = o.drain + TASK.drain
    })
  }
  const act = blankAct('deploy', S, S + DEPLOY.end, w)
  act.rev = rev
  act.settle = lastStop(old, Math.max(...fresh.map((k) => k.healthy)))
  act.beats = [S, S + CI_END, Math.max(...fresh.map((k) => k.healthy)), act.settle - TASK.leave * 0.4]
  return { ...w, tasks, id, acts: [...w.acts, act], images: [...w.images, { rev, at: S + IMAGE_AT, bad: INF, drop: INF }], run: rev, next: rev + 1, commits: w.commits + 1 }
}

/** AZ 장애(시각 S) — DB primary 가 있는 AZ 가 끊긴다. 대상 제외 → 성한 AZ 에 대체 태스크 → standby 승격 → 복구 뒤 재분산 · 새 standby */
export function injectFailure(w: World, S: number): World {
  const f = w.primary
  const o = (1 - f) as Az
  const I = INCIDENT
  const tasks = w.tasks.map((k) => ({ ...k }))
  const sick = tasks.filter((k) => k.az === f && alive(k)).sort((a, b) => a.slot - b.slot)
  sick.forEach((k, j) => {
    k.fail = S + I.detect
    k.stop = S + I.stop + j * 0.12
  })
  let id = w.id
  const reps: Task[] = []
  sick.forEach((_, j) => {
    const L = S + I.replace + j * I.step
    const k = mk(id++, w.run, o, pickSlot(tasks, o, L), L, TASK, false, true)
    tasks.push(k)
    reps.push(k)
  })
  // 복구 뒤 — 끊겼던 AZ 에 다시 띄우고, 성한 AZ 의 대체 태스크를 뺀다(AZ 고르게)
  reps.forEach((r, j) => {
    const L = S + I.rebalance + j * I.step
    const k = mk(id++, w.run, f, pickSlot(tasks, f, L), L, TASK, false, true)
    tasks.push(k)
    r.drain = k.healthy + DEPLOY.drainAfter
    r.stop = r.drain + TASK.drain
  })
  const act = blankAct('incident', S, S + I.end, w)
  act.az = f
  act.seq = w.incidents + 1
  act.settle = Math.max(lastStop(tasks, S), S + I.rebuild[1] + 0.5)
  const x: World = { ...w, tasks, id, acts: [...w.acts, act], failovers: [...w.failovers, { at: S, from: f, to: o }], primary: o, incidents: w.incidents + 1 }
  act.curve = curveOf(x, S, I.end)
  act.beats = [S, S + I.detect, S + I.promote, S + act.curve.okAt, Math.max(S, ...reps.map((k) => k.stop)) + TASK.leave * 0.6]
  return x
}

/** 결함 배포(시각 S) — CI 는 통과하지만 새 태스크가 헬스체크를 못 넘는다. 실패 3개 → 회로 차단기 → 롤백. 트래픽은 옛 리비전에서 움직이지 않는다 */
export function scheduleBad(w: World, S: number): World {
  const rev = w.next
  const tasks = w.tasks.map((k) => ({ ...k }))
  let id = w.id
  const fresh: Task[] = []
  for (let i = 0; i < SERVICE.perAz * 2; i++) {
    const az = (i % 2) as Az
    const L = S + BAD.launch + i * BAD.stagger
    const k = mk(id++, rev, az, pickSlot(tasks, az, L), L, TASK, true, true)
    tasks.push(k)
    fresh.push(k)
  }
  const fails = fresh.map((k) => k.fail).sort((a, b) => a - b)
  const trip = fails[Math.min(SERVICE.breaker, fails.length) - 1]
  // 회로 차단기 — 아직 검사 중인 태스크도 실패로 찍고, ROLLBACK_IN_PROGRESS 가 새 태스크를 모두 멈춘다
  for (const k of fresh) {
    if (k.fail > trip) k.fail = trip + BAD.rollback
    k.stop = Math.min(k.stop, trip + BAD.stopAll, k.fail + BAD.stopAfter)
  }
  const act = blankAct('bad', S, S + BAD.end, w)
  act.rev = rev
  act.fails = fails.slice(0, SERVICE.breaker)
  act.trip = trip
  act.settle = lastStop(fresh, S)
  const done = act.settle - TASK.leave * 0.4
  const drop = done + BAD.drop.after
  act.free = drop + BAD.drop.len + BAD.drop.fade
  act.beats = [S, S + CI_END, fails[0], trip + 0.12, done]
  return { ...w, tasks, id, acts: [...w.acts, act], images: [...w.images, { rev, at: S + IMAGE_AT, bad: trip, drop }], next: rev + 1, commits: w.commits + 1 }
}

const REDUCE: Record<Exclude<ActKind, 'apply'>, (w: World, S: number) => World> = { deploy: scheduleDeploy, incident: injectFailure, bad: scheduleBad }

function runAct(w: World, kind: Exclude<ActKind, 'apply'>, S: number, autoIdx: number, asked: number | null): World {
  const x = REDUCE[kind](w, S)
  const act = x.acts[x.acts.length - 1]
  act.user = asked !== null
  act.asked = asked ?? S
  // 다 내려간 태스크 · 오래된 이미지는 버린다(보이지 않으니 그림은 같다)
  const tasks = x.tasks.filter((k) => k.stop + TASK.leave > S - 1)
  const images = x.images.slice(-6)
  return { ...x, tasks, images, autoAt: act.end + TIMELINE.gap, autoIdx, pre: { ...w, pre: null } }
}

/** 자동 재생 — t 까지 시작했어야 할 막을 일정에 넣는다(배포 → 장애 → 결함 배포 → …) */
export function ensure(w: World, t: number): World {
  let x = w
  while (x.autoAt <= t) x = runAct(x, CYCLE[x.autoIdx % CYCLE.length] as Exclude<ActKind, 'apply'>, x.autoAt, x.autoIdx + 1, null)
  return x
}

export const lastAct = (w: World) => w.acts[w.acts.length - 1]
/** 사용자 막이 기다리거나 도는 중 — 그동안만 버튼을 잠근다(자동 막은 잠그지 않는다) */
export function locked(w: World, t: number): Act | null {
  const a = lastAct(w)
  return a.user && t < a.end ? a : null
}
/** 앞 막(a)의 꼬리와 겹쳐도 되는 가장 이른 시작 — 장애는 함대 · DB 가 다 가라앉은 뒤, 배포는 CI 가 그 꼬리 위에서 돌아도 된다 */
function earliest(kind: Exclude<ActKind, 'apply'>, a: Act) {
  if (kind === 'incident') return a.settle
  return Math.max(a.settle - DEPLOY.launch + 0.2, a.free - IMAGE_AT + 0.1)
}

/** 사용자 막(시각 t). 사용자 막이 도는 중이면 그대로.
 *  자동 막은 앞지른다 — CI 단계(이미지가 앉기 전)면 그 막을 걷어 내고 곧바로, 아니면 그 막의 꼬리가 허락하는 가장 이른 때에 시작한다.
 *  자동 재생은 이 막 다음 순서로 이어 간다 */
export function trigger(w: World, kind: Exclude<ActKind, 'apply'>, t: number): World {
  const cur = lastAct(w)
  const next = CYCLE.indexOf(kind) + 1
  if (cur.user && t < cur.end) return w
  if (t >= cur.end) return runAct(w, kind, t, next, t)
  if ((cur.kind === 'deploy' || cur.kind === 'bad') && t - cur.start < IMAGE_AT - 0.1 && w.pre) {
    const S = t + TIMELINE.cut
    const cutAct: Act = { ...cur, end: S, cut: t, beats: cur.beats.filter((b) => b <= t) }
    return runAct({ ...w.pre, acts: [...w.pre.acts, cutAct], commits: w.commits }, kind, S, next, t)
  }
  const S = Math.max(t, earliest(kind, cur))
  return runAct({ ...w, acts: [...w.acts.slice(0, -1), { ...cur, end: S }] }, kind, S, next, t)
}

/** t 에 보이는 막(지금 도는 것, 아니면 마지막으로 끝난 것) */
export function actAt(w: World, t: number): Act {
  for (let i = w.acts.length - 1; i >= 0; i--) if (w.acts[i].start <= t) return w.acts[i]
  return w.acts[0]
}
/** a 바로 앞의 막(없으면 null) — 막이 바뀔 때 카메라를 이어 붙인다 */
export function prevAct(w: World, a: Act): Act | null {
  const i = w.acts.indexOf(a)
  return i > 0 ? w.acts[i - 1] : null
}
function lastOf(w: World, t: number, kinds: readonly ActKind[]): Act | null {
  for (let i = w.acts.length - 1; i >= 0; i--) {
    const a = w.acts[i]
    if (a.start <= t && kinds.includes(a.kind)) return a
  }
  return null
}

// ── 태스크 ──
export function taskSt(k: Task, t: number): TaskSt {
  if (t >= k.stop) return 'gone'
  if (t >= k.fail) return 'fail'
  if (t >= k.drain) return 'drain'
  if (t >= k.healthy) return 'up'
  const a = t - k.launch
  if (a < k.prov) return 'prov'
  if (a < k.prov + k.pend) return 'pend'
  return 'run'
}
/** 지금 상태가 시작된 시각 — 상태 사이를 시간으로 섞을 때 */
export function stStart(k: Task, t: number) {
  const marks = [k.launch, k.launch + k.prov, k.launch + k.prov + k.pend, k.healthy, k.drain, k.fail, k.stop]
  let s = -INF
  for (const m of marks) if (m <= t && m > s) s = m
  return s
}
/** 헬스체크 두 칸: 0 아직 · 1 통과 · -1 실패 */
export function hcAt(k: Task, t: number): [number, number] {
  if (!k.bad && k.fail < INF) return [t >= k.fail - 0.35 ? -1 : 1, t >= k.fail ? -1 : 1]
  const c = k.launch + k.prov + k.pend
  const v = k.bad ? -1 : 1
  return [t >= c + k.hc ? v : 0, t >= c + k.hc * 2 ? v : 0]
}
/** 헬스체크 칸이 보이는 정도 — 검사 중 · 실패 때만 */
export function hcShow(k: Task, t: number) {
  const c = k.launch + k.prov + k.pend
  const run = seg(t, c, c + 0.2) * (1 - seg(t, k.healthy + 0.6, k.healthy + 1.0))
  const failing = !k.bad && k.fail < INF ? seg(t, k.fail - 0.5, k.fail - 0.3) : 0
  return Math.max(run, failing)
}
/** ALB 가 이 대상에 보내는 몫의 가중치(0..1) — slow start 로 오르고, 빠질 때 잠깐 줄어든다 */
export function weight(k: Task, t: number) {
  const up = k.healthy < INF ? easeInOutCubic(seg(t, k.healthy, k.healthy + TASK.slow)) : 0
  const cut = Math.min(k.drain, k.fail)
  return up * (cut < INF ? 1 - easeOutCubic(seg(t, cut, cut + 0.3)) : 1)
}
/** 이 태스크보다 새 리비전이 HEALTHY 가 된 정도 — 「옛」 색으로 */
export function oldK(w: World, k: Task, t: number) {
  let s = INF
  for (const o of w.tasks) if (o.rev > k.rev && o.healthy < s) s = o.healthy
  return easeInOutCubic(seg(t, s, s + 0.6))
}

// ── AZ · DB ──
/** AZ 가 끊긴 정도(0..1) */
export function impair(w: World, t: number, az: Az) {
  const a = lastOf(w, t, ['incident'])
  if (!a || a.az !== az) return 0
  const r = t - a.start
  return easeOutCubic(seg(r, 0, 0.35)) * (1 - easeInOutCubic(seg(r, INCIDENT.recover, INCIDENT.recover + 0.9)))
}

export interface DbSnap {
  /** 지금 primary · 왕관 위치(0 = from, 1 = to) */
  primary: Az
  from: Az
  to: Az
  crown: number
  /** 앱 → DB 연결(0..1) · 복제 링크(0..1) */
  link: number
  repl: number
  /** 노드 상태 */
  node: [NodeSt, NodeSt]
  /** 노드가 살아 있는 정도(0..1) */
  health: [number, number]
}
export type NodeSt = 'primary' | 'standby' | 'down' | 'promote' | 'rebuild'

export function dbAt(w: World, t: number, out: DbSnap): DbSnap {
  let F: Failover | null = null
  for (let i = w.failovers.length - 1; i >= 0; i--)
    if (w.failovers[i].at <= t) {
      F = w.failovers[i]
      break
    }
  if (!F) {
    const p = SERVICE.dbPrimary
    out.primary = p
    out.from = p
    out.to = p
    out.crown = 1
    out.link = 1
    out.repl = 1
    out.node[p] = 'primary'
    out.node[1 - p] = 'standby'
    out.health[0] = 1
    out.health[1] = 1
    return out
  }
  const I = INCIDENT
  const r = t - F.at
  const promoted = r >= I.promote
  out.primary = promoted ? F.to : F.from
  out.from = F.from
  out.to = F.to
  out.crown = easeInOutCubic(seg(r, I.promote - 0.3, I.promote + 0.45))
  out.link = promoted ? easeInOutCubic(seg(r, I.promote, I.promote + I.reconnect)) : 1 - easeOutCubic(seg(r, I.dbLost, I.dbLost + 0.25))
  const down = easeOutCubic(seg(r, 0, 0.4))
  const back = easeInOutCubic(seg(r, I.rebuild[0], I.rebuild[1]))
  out.health[F.from] = 1 - down + down * back
  out.health[F.to] = 1
  out.repl = 1 - easeOutCubic(seg(r, 0, 0.3)) + easeInOutCubic(seg(r, I.rebuild[1], I.rebuild[1] + 0.5))
  out.node[F.to] = r < I.promote - 0.6 ? 'standby' : r < I.promote ? 'promote' : 'primary'
  out.node[F.from] = r < I.rebuild[0] ? (r < 0.15 ? 'primary' : 'down') : r < I.rebuild[1] ? 'rebuild' : 'standby'
  return out
}

// ── CI · 레지스트리 ──
export type StageSt = 'q' | 'run' | 'ok'
export interface CiSnap {
  act: Act | null
  st: StageSt[]
  p: number[]
  /** 커밋 칩 위치(-1 = 왼쪽 밖, 0..3 = 정거장 lint · test · build · push, 4 = 레지스트리) · 칩 → 이미지 · 보임 · 정거장 불 */
  pos: number
  morph: number
  vis: number
  lit: number
  /** migrate — 선반의 새 이미지에서 migrate 정거장으로 날아간 정도 · 보임 */
  mig: number
  migVis: number
}
export function ciAt(w: World, t: number, out: CiSnap): CiSnap {
  const a = lastOf(w, t, ['deploy', 'bad'])
  out.act = a
  const rel = a ? t - a.start : -INF
  // 끊긴 막은 그 자리에서 불이 꺼지고 칩이 사라진다
  const gone = a && a.cut < INF ? 1 - seg(t, a.cut, a.cut + TIMELINE.cut * 0.8) : 1
  let acc = CI.start
  out.pos = -1
  const PUSH = 3
  CI.stages.forEach((len, i) => {
    const s0 = acc
    acc += len
    out.st[i] = rel < s0 ? 'q' : rel < acc ? 'run' : 'ok'
    out.p[i] = seg(rel, s0, acc)
    if (i > PUSH) return
    if (rel >= s0) out.pos = i - 1 + easeInOutCubic(seg(rel, s0, s0 + CI.move))
    if (i === PUSH && rel >= s0 + CI.move) out.pos = i + easeInOutCubic(seg(rel, s0 + CI.move + 0.04, acc))
  })
  const build = CI.start + CI.stages[0] + CI.stages[1]
  out.morph = easeInOutCubic(seg(rel, build, build + CI.stages[2]))
  out.vis = seg(rel, 0, 0.25) * (rel < IMAGE_AT ? 1 : 0) * gone
  out.mig = easeInOutCubic(seg(rel, IMAGE_AT, IMAGE_AT + CI.fly))
  out.migVis = rel >= IMAGE_AT ? (1 - seg(rel, CI_END, CI_END + 0.35)) * gone : 0
  out.lit = (1 - seg(rel, CI_END + CI.idle, CI_END + CI.idle + 1.2)) * gone
  return out
}
/** 레지스트리 선반 — 이미지마다 자리(0 = 막 들어온 것, 오른쪽으로 밀린다) · 보임 · 롤백 표시 · 떨어진 정도.
 *  떨어진 결함 이미지는 자리를 비우고, 뒤의 이미지들이 한 칸씩 돌아온다 */
export function shelf(w: World, t: number) {
  const out: { img: Image; pos: number; vis: number; bad: number; drop: number }[] = []
  const imgs = w.images.filter((m) => m.at <= t)
  const D = BAD.drop
  for (let i = imgs.length - 1; i >= 0 && out.length < 4; i--) {
    const m = imgs[i]
    let pos = 0
    for (let j = i + 1; j < imgs.length; j++) {
      const n = imgs[j]
      pos += easeInOutCubic(seg(t, n.at, n.at + 0.6)) * (1 - easeInOutCubic(seg(t, n.drop + D.len, n.drop + D.len + 0.6)))
    }
    const drop = seg(t, m.drop, m.drop + D.len)
    const fade = seg(t, m.drop + D.len, m.drop + D.len + D.fade)
    if (fade >= 1) continue
    out.push({ img: m, pos, vis: (1 - seg(pos, 2.2, 3)) * (1 - fade), bad: easeOutCubic(seg(t, m.bad, m.bad + 0.4)), drop })
  }
  return out
}

// ── 지표 — 모두 상태에서 ──
const dbScratch: DbSnap = { primary: 0, from: 0, to: 0, crown: 1, link: 1, repl: 1, node: ['standby', 'primary'], health: [1, 1] }
/** t 순간의 5xx 몫(0..1) · 용량 부족(0..1).
 *  5xx = 끊긴 AZ 에 아직 등록된 대상으로 가는 몫 + 나머지 중 DB 를 거치는 요청이 primary 없이 실패하는 몫 */
function instant(w: World, t: number): [number, number] {
  let tot = 0
  let sick = 0
  let up = 0
  for (const k of w.tasks) {
    const wt = weight(k, t)
    if (wt <= 0) continue
    tot += wt
    const imp = k.healthy <= t && t < k.fail ? impair(w, t, k.az) : 0
    sick += wt * imp
    up += wt * (1 - imp)
  }
  const s = tot > 0 ? sick / tot : 0
  const link = dbAt(w, t, dbScratch).link
  const err = s + (1 - s) * METRICS.dbShare * (1 - link)
  const load = Math.max(0, Math.min(1, (1 - up / (SERVICE.perAz * 2)) * 2))
  return [err, load]
}
/** 장애 막의 오류 곡선을 한 번 적분해 둔다(뒤에 태스크를 버려도 지표가 같다) */
function curveOf(w: World, S: number, len: number): Curve {
  const dt = 0.05
  const n = Math.ceil(len / dt) + 1
  const cum = new Float32Array(n)
  const load = new Float32Array(n)
  let impactEnd = 0
  let e0 = 0
  let l0 = 0
  for (let i = 0; i < n; i++) {
    const [e, l] = instant(w, S + i * dt)
    if (i > 0) {
      cum[i] = cum[i - 1] + ((e + e0) / 2) * dt
      load[i] = load[i - 1] + ((l + l0) / 2) * dt
    }
    if (e > 0.002) impactEnd = i * dt
    e0 = e
    l0 = l
  }
  const c: Curve = { dt, cum, load, impactEnd, okAt: impactEnd, burn: budgetOf(cum[n - 1]) }
  // 알람 해제 — 1분 평균이 문턱 아래로 돌아온 첫 때
  for (let r = impactEnd; r < len; r += dt)
    if (avg(c, cum, r) * 100 <= METRICS.errAlarm) {
      c.okAt = r
      break
    }
  return c
}
/** 누적 배열에서 막 기준 시각 r 의 값(선형 보간) */
function at(c: Curve, arr: Float32Array, r: number) {
  const x = Math.max(0, Math.min(arr.length - 1, r / c.dt))
  const i = Math.floor(x)
  const j = Math.min(arr.length - 1, i + 1)
  return arr[i] + (arr[j] - arr[i]) * (x - i)
}
/** 1분 평균(막 기준 r 에서 창만큼 뒤로) */
const avg = (c: Curve, arr: Float32Array, r: number) => (at(c, arr, r) - at(c, arr, r - METRICS.window)) / METRICS.window
/** 5xx 적분(장면 초) → 30일 오류 예산에서 태운 몫(%p) */
function budgetOf(errSec: number) {
  const budgetSec = 30 * 86400 * (1 - METRICS.slo / 100)
  return ((errSec * SERVICE.sim) / budgetSec) * 100
}

export interface Metrics {
  p95: number
  /** 5xx 1분 평균(%) */
  err: number
  budget: number
  /** 5xx 알람 — 보이는 1분 평균이 문턱을 넘었나(0 | 1) */
  alarm: number
  /** 과금 중인 태스크 수 · 시간당 비용(USD) */
  tasks: number
  hourly: number
}
export function metricsAt(w: World, t: number): Metrics {
  let p95 = METRICS.p95 + 5 * Math.sin(t * 0.31) + 3 * Math.sin(t * 0.83 + 1)
  let err = METRICS.err + 0.006 * Math.sin(t * 0.27 + 2)
  let budget = METRICS.budget0
  for (const a of w.acts) {
    if (!a.curve || a.start > t) continue
    const r = t - a.start
    budget -= r >= a.end - a.start ? a.curve.burn : budgetOf(at(a.curve, a.curve.cum, r))
    if (r < a.end - a.start + METRICS.window) {
      err += 100 * avg(a.curve, a.curve.cum, r)
      p95 += (METRICS.p95Peak - METRICS.p95) * avg(a.curve, a.curve.load, r)
    }
  }
  const dep = lastOf(w, t, ['deploy'])
  if (dep && dep.beats.length > 2) p95 += METRICS.warm * Math.sin(Math.PI * seg(t, dep.beats[2] - 0.6, dep.beats[2] + 1.4))
  let tasks = 0
  for (const k of w.tasks) if (t >= k.launch + k.prov && t < k.stop) tasks++
  err = Math.max(0.01, err)
  return { p95, err, budget: Math.max(0, budget), alarm: err > METRICS.errAlarm ? 1 : 0, tasks, hourly: tasks * TASK_HOURLY }
}

/** 첫 terraform apply 합계 — 그린 자원 수와 같다(옛 EC2 삭제는 다음 apply) */
export const TF_SUM = {
  a: TF.filter((x) => x.op === '+').reduce((s, x) => s + x.n, 0),
  c: TF.filter((x) => x.op === '~').reduce((s, x) => s + x.n, 0),
}
