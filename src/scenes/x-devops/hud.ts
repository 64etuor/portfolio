// x-devops HUD — Scene.tsx 의 [data-hud=…] 노드를 한 번 모으고, 매 프레임 Snap 을 글자 · 폭 · 상태로 쓴다.
// 쓰기는 _host/three/helpers 의 캐시 쓰기(setText/setStyle/setData)만 — 3D 앵커 라벨 배치는 runtime 이 한다.

import { setData, setStyle, setText } from '../_host/three/helpers'
import type { Resolved } from '../_host/copy'
import type { COPY } from './copy'
import { METRICS, SERVICE } from './data'
import type { Snap } from './model'
import { intro } from './timeline'

type C = Resolved<typeof COPY>
type El = HTMLElement | null

export interface Hud {
  root: HTMLElement
  top: El
  bottom: El
  runNo: El
  sha: El
  msg: El
  elapsed: El
  runSt: El
  deploy: HTMLButtonElement | null
  kill: HTMLButtonElement | null
  gates: El[]
  gateDetail: El[]
  gateDur: El[]
  azs: El[]
  tasks: El[]
  taskRev: El[]
  taskSt: El[]
  tf: El
  tfLines: El[]
  tfApply: El
  revs: El
  state: El
  served: El
  trNew: El
  trOld: El
  trNewT: El
  trOldT: El
  err: El
  p95: El
  errPath: Element | null
  p95Path: Element | null
  deploys: El
}

export function collectHud(container: HTMLElement, gates: number, pool: number, tfLines: number): Hud | null {
  const root = container.parentElement?.querySelector<HTMLElement>('[data-hud="root"]')
  if (!root) return null
  const q = (k: string) => root.querySelector<HTMLElement>(`[data-hud="${k}"]`)
  const list = (k: string, n: number) => Array.from({ length: n }, (_, i) => q(`${k}${i}`))
  return {
    root,
    top: q('top'),
    bottom: q('bottom'),
    runNo: q('runNo'),
    sha: q('sha'),
    msg: q('msg'),
    elapsed: q('elapsed'),
    runSt: q('runSt'),
    deploy: root.querySelector<HTMLButtonElement>('[data-hud="deploy"]'),
    kill: root.querySelector<HTMLButtonElement>('[data-hud="kill"]'),
    gates: list('g', gates),
    gateDetail: list('gd', gates),
    gateDur: list('gt', gates),
    azs: list('az', 2),
    tasks: list('tl', pool),
    taskRev: list('tlr', pool),
    taskSt: list('tls', pool),
    tf: q('tf'),
    tfLines: list('tf', tfLines),
    tfApply: q('tfApply'),
    revs: q('revs'),
    state: q('state'),
    served: q('served'),
    trNew: q('trNew'),
    trOld: q('trOld'),
    trNewT: q('trNewT'),
    trOldT: q('trOldT'),
    err: q('err'),
    p95: q('p95'),
    errPath: root.querySelector('[data-hud="errPath"]'),
    p95Path: root.querySelector('[data-hud="p95Path"]'),
    deploys: q('deploys'),
  }
}

const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))
const fmt = (n: number) => Math.round(n).toLocaleString('en-US')
export const dur = (sec: number) => {
  const x = Math.floor(sec)
  return x < 60 ? `${x}s` : `${Math.floor(x / 60)}m ${String(x % 60).padStart(2, '0')}s`
}
const mmss = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`

// SVG path 속성은 helpers 캐시가 다루지 않는다 — 바뀔 때만 쓴다
const lastD = new WeakMap<Element, string>()
function setPath(el: Element | null, d: string) {
  if (!el || lastD.get(el) === d) return
  lastD.set(el, d)
  el.setAttribute('d', d)
}
function spark(vals: number[], max: number, x0: number, w: number, h: number) {
  const step = w / (vals.length - 2)
  return vals.map((v, i) => `${i ? 'L' : 'M'}${((i - x0) * step).toFixed(1)} ${(h - 2 - (v / max) * (h - 6)).toFixed(1)}`).join(' ')
}
const setDisabled = (b: HTMLButtonElement | null, on: boolean) => {
  if (b && b.disabled !== on) b.disabled = on
}

/** 고정 HUD(머리 · 실행 줄 · terraform · 요청 · 지표) */
export function writeHud(h: Hud, c: C, s: Snap, t: number, spark2: { w: number; h: number }) {
  const hk = intro.hud(t)
  const ok = intro.obs(t)
  setStyle(h.top, 'opacity', hk.toFixed(3))
  setStyle(h.top, 'transform', `translate3d(0, ${((1 - hk) * -8).toFixed(1)}px, 0)`)
  setStyle(h.bottom, 'opacity', ok.toFixed(3))
  setStyle(h.bottom, 'transform', `translate3d(0, ${((1 - ok) * 10).toFixed(1)}px, 0)`)

  const run = s.run
  setText(h.runNo, `#${run.n}`)
  setText(h.sha, run.sha)
  setText(h.msg, c.commits[run.idx % c.commits.length])
  setText(h.elapsed, mmss(s.runSim))
  setText(h.runSt, c.pipeline.status[s.runSt])
  setData(h.runSt, 'st', s.runSt)
  setDisabled(h.deploy, s.busy)
  setDisabled(h.kill, s.busy)

  // 게이트 아래 — 이름 / 세부 / 소요 세 줄
  const last = s.stages.length - 1
  s.stages.forEach((g, i) => {
    const detail = i < last ? fill(c.details[i], { n: SERVICE.pytest, sha: run.sha }) : fill(c.deployDetail[g.st], { n: s.newHealthy, d: SERVICE.desired })
    setText(h.gateDetail[i], detail)
    setText(h.gateDur[i], g.st === 'q' ? '—' : dur(g.sim))
    setData(h.gates[i], 'st', g.st)
  })

  // terraform plan — 줄마다 켜진다. 새 실행의 plan 전까지는 지난 plan 을 흐리게
  if (s.tf) {
    const tf = s.tf
    h.tfLines.forEach((el, i) => {
      setText(el, fill(c.tf.lines[i][1], { sha: tf.run.sha, prev: tf.run.rev - 1 }))
      setData(el, 'on', i < tf.shown ? '1' : '0')
    })
    setData(h.tfApply, 'on', tf.applied ? '1' : '0')
    setData(h.tf, 'stale', tf.stale ? '1' : '0')
  } else {
    h.tfLines.forEach((el, i) => setData(el, 'on', i === 0 ? '1' : '0'))
    setData(h.tfApply, 'on', '0')
  }

  // ECS · 트래픽
  setText(h.revs, s.deploying ? `:${s.headRev - 1} → :${s.headRev}` : `:${s.headRev}`)
  setText(h.state, s.deploying ? c.ecs.state.progress : c.ecs.state.done)
  setData(h.state, 'on', s.deploying ? '1' : '0')
  setText(h.served, fmt(s.served))
  const tot = s.share.neu + s.share.old || 1
  const pn = Math.round((s.share.neu / tot) * 100)
  setStyle(h.trNew, 'width', `${pn}%`)
  setStyle(h.trOld, 'width', `${100 - pn}%`)
  setText(h.trNewT, `:${s.headRev} ${pn}%`)
  setText(h.trOldT, s.share.old > 0 ? `:${s.headRev - 1} ${100 - pn}%` : '')

  // 지표
  setText(h.err, s.errNow.toFixed(2))
  setText(h.p95, String(Math.round(s.p95Now)))
  setPath(h.errPath, spark(s.err, METRICS.errMax, s.sparkX0, spark2.w, spark2.h))
  setPath(h.p95Path, spark(s.p95, METRICS.p95Max, s.sparkX0, spark2.w, spark2.h))
  setText(h.deploys, String(s.deploys))
}
