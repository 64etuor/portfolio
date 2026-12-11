// x-devops 모델 — 배포 세계(태스크 · 실행)와 그 위의 순수 함수. 재배포 · 장애 주입은 새 World 를 돌려주는 리듀서,
// 화면 상태는 derive(world, t) 가 시각 t(초)에서 새로 계산한다 — 같은 t 면 언제나 같은 값(스틸 결정적). three.js · DOM 없음.

import { fractHash } from '../_host/random'
import { METRICS, SERVICE, STAGE_SIM } from './data'
import { DEPLOY, HEALTHY, PIPE, ROLL } from './timeline'

export const INF = Number.POSITIVE_INFINITY

export type Az = 0 | 1
export interface Task {
  id: string
  rev: number
  az: Az
  /** 처음부터 돌던 태스크의 순번(인트로용) — 배포로 뜬 태스크는 -1 */
  intro: number
  launch: number
  drain: number
  stop: number
  kill: number
  /** 배포 물결로 뜬 태스크 — 이미지가 deploy 게이트에서 내려온다(장애 대체는 false) */
  wave: boolean
}
export interface Run {
  n: number
  idx: number
  rev: number
  sha: string
  start: number
  deploy: number
  end: number
}
export interface World {
  tasks: readonly Task[]
  runs: readonly Run[]
  seed: number
  busyUntil: number
  killAz: Az
}

export type StageSt = 'q' | 'run' | 'ok'
export type TaskSt = 'prov' | 'pend' | 'run' | 'up' | 'drain' | 'killed' | 'gone'
export interface Stage {
  st: StageSt
  p: number
  sim: number
  at: number
}
export interface Snap {
  run: Run
  stages: Stage[]
  runSim: number
  runSt: StageSt
  newHealthy: number
  tf: { run: Run; shown: number; applied: boolean; stale: boolean } | null
  headRev: number
  share: { neu: number; old: number }
  deploying: boolean
  served: number
  /** 요청 창 — 칸마다 「그 순간 서비스 중인 가장 새 리비전」의 몫(0..1). 첫 칸의 창 안 위치(0..1) */
  bars: number[]
  barX0: number
  err: number[]
  p95: number[]
  sparkX0: number
  errNow: number
  p95Now: number
  deploys: number
  busy: boolean
}

const nextSeed = (s: number) => (s * 1103515245 + 12345) % 2147483648
const idOf = (s: number) => (s % 0xffffff).toString(16).padStart(6, '0')

const alive = (k: Task) => k.drain === INF && k.stop === INF && k.kill === INF
export const inService = (k: Task, t: number) => t >= k.launch + HEALTHY && t < Math.min(k.drain, k.stop, k.kill)
/** 블록이 내려가기 시작하는 시각 */
export const endAt = (k: Task) => (k.kill < INF ? k.kill + DEPLOY.killHold : k.stop)

export function createWorld(): World {
  let seed = 20260311
  const tasks: Task[] = []
  for (let i = 0; i < SERVICE.desired; i++) {
    seed = nextSeed(seed)
    tasks.push({ id: idOf(seed), rev: SERVICE.baseRev, az: (i % 2) as Az, intro: i, launch: -1000 + i, drain: INF, stop: INF, kill: INF, wave: false })
  }
  return scheduleRun({ tasks, runs: [], seed, busyUntil: 0, killAz: 1 }, DEPLOY.run0)
}

/** 커밋 하나(시각 c) — 파이프라인이 끝나면 두 물결 롤링. 옛 태스크는 같은 AZ 의 새 태스크가 HEALTHY 가 된 뒤에 뺀다. */
export function scheduleRun(w: World, c: number): World {
  const idx = w.runs.length
  const prevRev = idx > 0 ? w.runs[idx - 1].rev : SERVICE.baseRev
  const deploy = c + PIPE
  const run: Run = { n: SERVICE.runBase + idx, idx, rev: prevRev + 1, sha: SERVICE.shas[idx % SERVICE.shas.length], start: c, deploy, end: deploy + ROLL }
  const tasks = w.tasks.map((k) => ({ ...k }))
  let seed = w.seed
  for (const az of [0, 1] as Az[]) {
    const old = tasks.filter((k) => k.az === az && alive(k)).sort((a, b) => a.launch - b.launch)
    for (let v = 0; v < 2; v++) {
      const L = deploy + v * DEPLOY.waveGap + az * DEPLOY.azStagger
      seed = nextSeed(seed)
      tasks.push({ id: idOf(seed), rev: run.rev, az, intro: -1, launch: L, drain: INF, stop: INF, kill: INF, wave: true })
      const o = old[v]
      if (o) {
        o.drain = L + HEALTHY + DEPLOY.drainAfter
        o.stop = o.drain + DEPLOY.drain
      }
    }
  }
  return { ...w, tasks, runs: [...w.runs, run], seed, busyUntil: run.end }
}

/** 장애 주입(시각 c) — 한 AZ 의 서비스 중 태스크를 죽인다. 서비스가 같은 AZ 에 같은 리비전으로 대체 태스크를 띄운다. */
export function injectKill(w: World, c: number): World {
  const az = w.killAz
  const target = w.tasks.filter((k) => k.az === az && inService(k, c)).sort((a, b) => a.launch - b.launch)[0]
  if (!target) return w
  const seed = nextSeed(w.seed)
  const rep: Task = { id: idOf(seed), rev: target.rev, az, intro: -1, launch: c + DEPLOY.detect, drain: INF, stop: INF, kill: INF, wave: false }
  const tasks = w.tasks.map((k) => (k === target ? { ...k, kill: c } : k))
  return { ...w, tasks: [...tasks, rep], seed, busyUntil: rep.launch + HEALTHY + 0.15, killAz: (1 - az) as Az }
}

export function taskSt(k: Task, t: number): TaskSt {
  if (t >= k.kill) return t < k.kill + DEPLOY.killHold ? 'killed' : 'gone'
  if (t >= k.stop) return 'gone'
  if (t >= k.drain) return 'drain'
  const a = t - k.launch
  if (a < DEPLOY.prov) return 'prov'
  if (a < DEPLOY.prov + DEPLOY.pend) return 'pend'
  if (a < HEALTHY) return 'run'
  return 'up'
}
/** 헬스체크 통과 수(0..2) */
export function hcAt(k: Task, t: number) {
  const a = t - k.launch - DEPLOY.prov - DEPLOY.pend
  return a < DEPLOY.hc ? 0 : a < DEPLOY.hc * 2 ? 1 : 2
}
/** 지금 상태가 시작된 시각 — 상태 사이를 시간으로 섞을 때 */
export function stStart(k: Task, t: number) {
  const marks = [k.launch, k.launch + DEPLOY.prov, k.launch + DEPLOY.prov + DEPLOY.pend, k.launch + HEALTHY, k.drain, k.stop, k.kill, k.kill + DEPLOY.killHold]
  let s = -INF
  for (const m of marks) if (m <= t && m > s) s = m
  return s
}
/** 이 태스크보다 새 리비전이 처음 뜬 시각 — 이때부터 「옛」 색으로 바뀐다 */
export function oldSince(w: World, k: Task) {
  let s = INF
  for (const o of w.tasks) if (o.rev > k.rev && o.launch < s) s = o.launch
  return s
}

const errAt = (i: number) => 0.028 + 0.012 * Math.sin(i * 0.13) + fractHash(i, 7) * 0.014
function p95At(w: World, i: number) {
  const t = i * DEPLOY.sparkStep
  let bump = 0
  // 새 태스크가 막 트래픽을 받기 시작하면 잠깐 데워지는 지연
  for (const k of w.tasks) {
    if (k.intro >= 0) continue
    const age = t - (k.launch + HEALTHY)
    if (age >= 0 && age < 1.5) bump += 24 * Math.exp(-age / 0.42)
  }
  return 172 + 9 * Math.sin(i * 0.17) + fractHash(i, 3) * 12 + bump
}

export function derive(w: World, t: number): Snap {
  const run = w.runs[w.runs.length - 1]
  let acc = run.start
  const lens = [...DEPLOY.stages, ROLL]
  const sims = [...STAGE_SIM, ROLL * SERVICE.simPerSec]
  const stages = lens.map((d, i): Stage => {
    const a = acc
    acc += d
    const p = Math.max(0, Math.min(1, (t - a) / d))
    return { st: t < a ? 'q' : t >= acc ? 'ok' : 'run', p, sim: sims[i] * p, at: a }
  })
  const runSt: StageSt = t < run.start ? 'q' : t >= run.end ? 'ok' : 'run'

  let headRev: number = SERVICE.baseRev
  for (const k of w.tasks) if (k.launch <= t && k.rev > headRev) headRev = k.rev
  let neu = 0
  let old = 0
  let newHealthy = 0
  for (const k of w.tasks) {
    if (!inService(k, t)) continue
    if (k.rev === headRev) neu++
    else old++
    if (k.rev === run.rev) newHealthy++
  }

  const planStart = stages[DEPLOY.planIdx].at
  const prevRun = w.runs.length > 1 ? w.runs[w.runs.length - 2] : null
  const tfRun = t >= planStart ? run : prevRun
  const tf = tfRun
    ? { run: tfRun, shown: tfRun === run ? Math.floor((t - planStart) / DEPLOY.tfLine) + 1 : 99, applied: t >= tfRun.deploy, stale: tfRun !== run }
    : null

  // 요청 창 — 리비전이 바뀌어도 지나간 칸의 뜻(그때 가장 새 리비전의 몫)이 뒤집히지 않는다
  const win = DEPLOY.bars * DEPLOY.barStep
  const t0 = t - win
  const i0 = Math.floor(t0 / DEPLOY.barStep) + 1
  const bars: number[] = []
  for (let i = i0; i <= Math.floor(t / DEPLOY.barStep); i++) {
    const ti = i * DEPLOY.barStep
    let top = 0
    let n = 0
    let tot = 0
    for (const k of w.tasks) {
      if (!inService(k, ti)) continue
      tot++
      if (k.rev > top) {
        top = k.rev
        n = 1
      } else if (k.rev === top) n++
    }
    bars.push(tot ? n / tot : 1)
  }

  const s1 = Math.floor(t / DEPLOY.sparkStep)
  const err: number[] = []
  const p95: number[] = []
  for (let i = s1 - DEPLOY.sparks + 1; i <= s1; i++) {
    err.push(Math.min(METRICS.errMax, errAt(i)))
    p95.push(Math.min(METRICS.p95Max, p95At(w, i)))
  }
  const per = DEPLOY.readout / DEPLOY.sparkStep
  const show = Math.floor(s1 / per) * per

  return {
    run,
    stages,
    runSim: stages.reduce((s, x) => s + x.sim, 0),
    runSt,
    newHealthy,
    tf,
    headRev,
    share: { neu, old },
    deploying: t >= run.deploy && t < run.end,
    served: Math.max(0, Math.round((Math.min(t, run.end) - run.deploy) * SERVICE.simPerSec * METRICS.rps)),
    bars,
    barX0: (i0 * DEPLOY.barStep - t0) / win,
    err,
    p95,
    sparkX0: (t - s1 * DEPLOY.sparkStep) / DEPLOY.sparkStep,
    errNow: errAt(show),
    p95Now: p95At(w, show),
    deploys: METRICS.deploys30d + w.runs.filter((r) => t >= r.end).length,
    busy: t < w.busyUntil,
  }
}
