// x-devops HUD — Scene.tsx 의 [data-hud=…] 노드를 한 번 모으고, 매 프레임 Frame 을 글자 · 폭 · 상태 · 3D 앵커 위치로 쓴다.
// 쓰기는 _host/three/helpers 의 캐시 쓰기(setText/setStyle/setData/placeLabel)만.

import type * as THREE_NS from 'three'
import { op3, placeLabel, projectToScreen, seg, setData, setStyle, setText } from '../_host/three/helpers'
import type { ThreeContext } from '../_host/three/types'
import type { Resolved } from '../_host/copy'
import type { COPY } from './copy'
import { LAYOUT, regX, slotX, tierTop } from './build'
import { METRICS, NAT_AZ, SERVICE, TF_IDX, type ActKind, type Az } from './data'
import { FLEET } from './fleet'
import { TF_SUM, actAt, locked, metricsAt, taskSt, type Act, type CiSnap, type DbSnap, type Task, type World, type shelf } from './model'
import { TIMELINE, intro } from './timeline'

type C = Resolved<typeof COPY>
type El = HTMLElement | null

/** runtime 이 한 프레임에 계산한 것 — HUD 가 읽기만 한다 */
export interface Frame {
  t: number
  w: World
  occ: (Task | null)[]
  share: number[]
  db: DbSnap
  ci: CiSnap
  shelf: ReturnType<typeof shelf>
  imp: [number, number]
  pres: number[]
  anchors: THREE_NS.Vector3[]
}

/** HUD 덩어리 사각형(루트 기준 px) — 3D 라벨이 이 위로 오면 걷힌다 */
interface Rect {
  x0: number
  y0: number
  x1: number
  y1: number
}
export interface Hud {
  root: HTMLElement
  blocks: El[]
  rects: Rect[]
  /** 위 HUD 아래 끝 · 아래 HUD 위 끝(px) — 카메라가 디오라마를 이 띠 가운데에 둔다 */
  band: { top: number; bottom: number }
  acts: El[]
  btn: { deploy: HTMLButtonElement | null; bad: HTMLButtonElement | null; fail: HTMLButtonElement | null }
  rows: El[]
  rowT: El[]
  rowX: El[]
  p95: El
  p95Box: El
  err: El
  errBox: El
  alarm: El
  budget: El
  budgetBar: El
  cost: El
  costBar: El
  costSub: El
  lab: Record<string, El>
  alarms: El[]
  azs: El[]
  tiers: El[]
  dbs: El[]
  dbr: El[]
  imgs: El[]
  imgT: El[]
  cis: El[]
  slots: El[]
  slotR: El[]
  slotS: El[]
  tfs: El[]
}

const ACTS: readonly ActKind[] = ['apply', 'deploy', 'incident', 'bad']
const ROWS = 5

export function collectHud(container: HTMLElement): Hud | null {
  const root = container.parentElement?.querySelector<HTMLElement>('[data-hud="root"]')
  if (!root) return null
  const q = (k: string) => root.querySelector<HTMLElement>(`[data-hud="${k}"]`)
  const list = (k: string, n: number) => Array.from({ length: n }, (_, i) => q(`${k}${i}`))
  return {
    root,
    blocks: ['head', 'control', 'log', 'metrics'].map(q),
    rects: [],
    band: { top: 0, bottom: 0 },
    acts: list('act', ACTS.length),
    btn: { deploy: q('bDeploy') as HTMLButtonElement | null, bad: q('bBad') as HTMLButtonElement | null, fail: q('bFail') as HTMLButtonElement | null },
    rows: list('row', ROWS),
    rowT: list('rowT', ROWS),
    rowX: list('rowX', ROWS),
    p95: q('p95'),
    p95Box: q('p95Box'),
    err: q('err'),
    errBox: q('errBox'),
    alarm: q('alarm'),
    budget: q('budget'),
    budgetBar: q('budgetBar'),
    cost: q('cost'),
    costBar: q('costBar'),
    costSub: q('costSub'),
    lab: Object.fromEntries(['region', 'vpc', 'alb', 'split', 'azSplit', 'nat', 'natSub', 'vpce', 'legacy', 'reg'].map((k) => [k, q(k)])),
    alarms: list('alarmL', 2),
    azs: list('az', 2),
    tiers: list('tier', 3),
    dbs: list('db', 2),
    dbr: list('dbr', 2),
    imgs: list('img', 4),
    imgT: list('imgT', 4),
    cis: list('ci', 5),
    slots: list('slot', FLEET.slots),
    slotR: list('slotR', FLEET.slots),
    slotS: list('slotS', FLEET.slots),
    tfs: list('tf', TF_IDX.legacy + 1),
  }
}

/** HUD 덩어리 사각형을 잰다 — 크기가 바뀔 때만(매 프레임 레이아웃을 읽지 않는다) */
export function measureHud(h: Hud) {
  const o = h.root.getBoundingClientRect()
  h.rects = []
  let top = 0
  let bottom = o.height
  h.blocks.forEach((el, i) => {
    if (!el || el.offsetParent === null) return
    const r = el.getBoundingClientRect()
    if (r.width === 0 || r.height === 0) return
    const x = { x0: r.left - o.left, y0: r.top - o.top, x1: r.right - o.left, y1: r.bottom - o.top }
    h.rects.push(x)
    // head · control 은 위, log · metrics 는 아래
    if (i < 2) top = Math.max(top, x.y1)
    else bottom = Math.min(bottom, x.y0)
  })
  h.band = { top, bottom }
}

const pad2 = (n: number) => String(Math.floor(n)).padStart(2, '0')
/** 막 안 시각(초) → 운영 시계 mm:ss */
const clock = (rel: number) => {
  const s = Math.max(0, rel * SERVICE.sim)
  return `${pad2(s / 60)}:${pad2(s % 60)}`
}
const dur = (rel: number) => {
  const s = Math.round(rel * SERVICE.sim)
  return `${Math.floor(s / 60)}m ${pad2(s % 60)}s`
}
const fill = (tpl: string, v: Record<string, string | number>) => tpl.replace(/\{(\w+)\}/g, (_, k: string) => String(v[k] ?? ''))

function vars(c: C, a: Act, t: number): Record<string, string | number> {
  const msgs = a.kind === 'bad' ? c.commits.bad : c.commits.good
  return {
    sha: SERVICE.shas[a.commit % SERVICE.shas.length],
    msg: msgs[a.commit % msgs.length],
    tests: SERVICE.tests,
    rev: a.rev,
    prev: a.prev,
    az: c.labels.azs[a.az],
    other: c.labels.azs[1 - a.az],
    mttr: a.curve ? dur(a.curve.impactEnd) : '',
    burn: a.curve ? a.curve.burn.toFixed(1) : '',
    n: Math.max(1, a.fails.filter((x) => x <= t).length),
    max: SERVICE.breaker,
    a: TF_SUM.a,
    c: TF_SUM.c,
  }
}
/** 박자 줄 색 — 장애 첫 줄 · 결함 실패 · 롤백 줄은 붉게, 끝맺음 줄은 초록 */
function tone(kind: ActKind, i: number, n: number) {
  if ((kind === 'incident' && i === 0) || (kind === 'bad' && (i === 2 || i === 3))) return 'bad'
  return i === n - 1 ? 'ok' : ''
}
/** 라벨이 HUD 덩어리에서 떨어진 정도(0 = 위에 있음 · 1 = 충분히 떨어짐). 라벨 크기를 모르니 앵커점에 여백을 준다 */
const PAD = { x: 44, y: 18, fade: 22 }
function clear(h: Hud, x: number, y: number, w: number) {
  let k = seg(Math.min(x, w - x), PAD.x * 0.5, PAD.x * 1.5)
  for (const r of h.rects) {
    const d = Math.max(r.x0 - PAD.x - x, x - r.x1 - PAD.x, r.y0 - PAD.y - y, y - r.y1 - PAD.y)
    k = Math.min(k, seg(d, 0, PAD.fade))
  }
  return k
}
const BTN: Record<Exclude<ActKind, 'apply'>, 'deploy' | 'bad' | 'fail'> = { deploy: 'deploy', bad: 'bad', incident: 'fail' }

export function writeHud(h: Hud, c: C, f: Frame, ctx: ThreeContext, reduced: boolean) {
  const { t, w } = f
  const act = actAt(w, t)
  const hk = intro.hud(t)
  const bk = intro.base(t)
  for (const el of h.blocks) setStyle(el, 'opacity', op3(hk))

  // 막 레일 · 버튼 — 자동 막은 버튼을 막지 않는다. 사용자 막이 기다리거나 도는 동안만 잠그고, 그 버튼에 진행 막대
  const ai = ACTS.indexOf(act.kind)
  h.acts.forEach((el, i) => setData(el, 'on', i === ai ? (t < act.end ? 'run' : 'done') : '0'))
  const lk = locked(w, t)
  const mine = lk && lk.kind !== 'apply' ? BTN[lk.kind] : null
  for (const k of ['deploy', 'bad', 'fail'] as const) {
    const btn = h.btn[k]
    if (!btn) continue
    const dis = !!lk
    if (btn.disabled !== dis) btn.disabled = dis
    const run = k === mine && lk ? (t < lk.start ? 'q' : '1') : '0'
    setData(btn, 'run', run)
    setStyle(btn, '--p', lk && k === mine ? seg(t, lk.asked, lk.end).toFixed(3) : '0')
    if (btn.getAttribute('aria-busy') !== String(run !== '0')) btn.setAttribute('aria-busy', String(run !== '0'))
  }

  // 박자 — 켜질 때만 글자를 바꾼다(꺼지며 사라지는 줄의 글자가 바뀌지 않게)
  const tpl = c.beats[act.kind]
  const v = vars(c, act, t)
  for (let i = 0; i < ROWS; i++) {
    const on = i < act.beats.length && t >= act.beats[i]
    if (on) {
      setText(h.rowT[i], act.kind === 'apply' ? '' : clock(act.beats[i] - act.start))
      setText(h.rowX[i], fill(tpl[i], v))
      setData(h.rows[i], 'tone', tone(act.kind, i, act.beats.length))
    }
    setData(h.rows[i], 'on', on ? '1' : '0')
  }

  // 지표 — 0.5초마다 갱신(숫자가 떨지 않게)
  const m = metricsAt(w, reduced ? t : Math.floor(t * 2) / 2)
  setText(h.p95, String(Math.round(m.p95)))
  setData(h.p95Box, 'st', m.p95 > METRICS.p95Slo ? 'warn' : 'ok')
  setText(h.err, m.err.toFixed(2))
  setData(h.errBox, 'st', m.alarm > 0.5 ? 'alarm' : 'ok')
  setText(h.alarm, m.alarm > 0.5 ? c.metrics.alarm : c.metrics.ok)
  setText(h.budget, m.budget.toFixed(1))
  setStyle(h.budgetBar, 'width', `${m.budget.toFixed(1)}%`)
  setText(h.cost, `$${m.hourly.toFixed(2)}`)
  setStyle(h.costBar, 'width', `${((m.tasks / (SERVICE.slotsPerAz * 2)) * 100).toFixed(1)}%`)
  setText(h.costSub, fill(c.metrics.tasks, { n: m.tasks }))

  // ── 3D 앵커 라벨 ──
  const v3 = scratch(ctx)
  const scr = { x: 0, y: 0, visible: false }
  const place = (el: El, x: number, y: number, z: number, o: number) => {
    if (!el) return
    projectToScreen(ctx, v3.set(x, y, z), scr)
    placeLabel(el, scr.x, scr.y, scr.visible && o > 0 ? o * hk * clear(h, scr.x, scr.y, ctx.size.w) : 0)
  }
  const L = LAYOUT
  // region · vpc — 인트로 동안만(그 뒤엔 디오라마가 스스로 말한다)
  const introOnly = 1 - seg(t, TIMELINE.applyEnd, TIMELINE.applyEnd + 0.8)
  place(h.lab.region, L.plinth.x0 + 0.6, 0, L.plinth.z0 + 0.35, bk * introOnly)
  place(h.lab.vpc, L.vpc.x0, L.vpc.h, L.vpc.z0, bk * introOnly)
  ;([0, 1] as Az[]).forEach((a) => {
    setData(h.azs[a], 'imp', f.imp[a] > 0.3 ? '1' : '0')
    place(h.azs[a], L.bay.cx[a] - L.bay.w / 2 + 0.2, tierTop(2), L.tier[2].z0 + 0.25, bk)
  })
  L.tier.forEach((tr, i) => place(h.tiers[i], L.bay.cx[0] - L.bay.w / 2 - 0.12, tr.y, (tr.z0 + tr.z1) / 2, i === 1 ? intro.tf(t, TF_IDX.app) : bk))

  // ALB — 리비전별 · AZ별 몫
  const byRev = new Map<number, number>()
  let azA = 0
  f.occ.forEach((k, i) => {
    if (!k || f.share[i] <= 0) return
    byRev.set(k.rev, (byRev.get(k.rev) ?? 0) + f.share[i])
    if (k.az === 0) azA += f.share[i]
  })
  const revs = [...byRev].sort((x, y) => y[0] - x[0])
  const pct = revs.map(([, s]) => Math.round(s * 100))
  if (pct.length === 2) pct[1] = 100 - pct[0]
  setText(h.lab.split, revs.map(([r], i) => `:${r} ${pct[i]}%`).join(' · '))
  const pa = Math.round(azA * 100)
  setText(h.lab.azSplit, revs.length ? `${c.labels.azs[0]} ${pa}% · ${c.labels.azs[1]} ${100 - pa}%` : '')
  place(h.lab.alb, 0, tierTop(0), L.alb.z + L.alb.d / 2 + 0.25, intro.tf(t, TF_IDX.alb))
  // NAT 하나 — 그 AZ 가 끊기면 egress 만 끊긴다(이미지 · 로그는 VPC 엔드포인트)
  const natDown = f.imp[NAT_AZ] > 0.3
  setData(h.lab.nat, 'down', natDown ? '1' : '0')
  setText(h.lab.natSub, natDown ? c.labels.natDown : '')
  place(h.lab.nat, L.nat.x, tierTop(0) + L.nat.s, L.nat.z, intro.tf(t, TF_IDX.nat))
  place(h.lab.vpce, L.vpce.x[1] + 0.3, L.vpce.y + 0.2, L.vpc.z0, intro.tf(t, TF_IDX.vpce))
  place(h.lab.legacy, L.legacy.x, tierTop(0) + L.legacy.h + 0.1, L.legacy.z, (1 - intro.tf(t, TF_IDX.legacy)) * bk)
  h.alarms.forEach((el, i) => {
    setData(el, 'on', (i === 0 ? m.alarm > 0.5 : m.p95 > METRICS.p95Slo) ? '1' : '0')
    place(el, L.alarms.x - 0.1, L.alarms.h + 0.06, L.alarms.z[i], intro.tf(t, TF_IDX.alarms))
  })

  // RDS
  const standby0 = 1 - SERVICE.dbPrimary
  ;([0, 1] as Az[]).forEach((a) => {
    const role = f.db.node[a]
    setText(h.dbr[a], c.db[role])
    setData(h.dbs[a], 'role', role)
    place(h.dbs[a], L.bay.cx[a], tierTop(2), L.db.z + L.db.r + 0.14, a === standby0 ? intro.tf(t, TF_IDX.db) : bk)
  })

  // CI · 레지스트리
  L.pipe.x.forEach((x, i) => {
    setData(h.cis[i], 'st', f.ci.lit > 0.5 ? f.ci.st[i] : 'q')
    place(h.cis[i], x, 0, L.pipe.z + 0.38, bk)
  })
  place(h.lab.reg, regX(1), 0.62, L.reg.z - 0.3, bk)
  h.imgs.forEach((el, j) => {
    const e = f.shelf[j]
    if (!e) return place(el, 0, 0, 0, 0)
    setText(h.imgT[j], `:${e.img.rev}`)
    setData(el, 'bad', e.bad > 0.5 ? '1' : '0')
    place(el, regX(e.pos), 0.1, L.reg.z + 0.36, e.vis * (1 - seg(e.drop, 0, 0.3)) * bk)
  })

  // 태스크 — 리비전 · 상태
  for (let i = 0; i < FLEET.slots; i++) {
    const k = f.occ[i]
    const el = h.slots[i]
    if (!k) {
      place(el, 0, 0, 0, 0)
      continue
    }
    const st = taskSt(k, t)
    const sick = t < k.fail && k.healthy <= t && f.imp[k.az] > 0.3
    setText(h.slotR[i], `:${k.rev}`)
    setText(h.slotS[i], c.st[sick ? 'sick' : st])
    setData(el, 'st', sick ? 'fail' : st)
    place(el, slotX(k.az, k.slot), tierTop(1), L.slot.z + L.box.d / 2 + 0.1, f.pres[i])
  }

  // terraform 태그 — 자원이 설 때 잠깐
  h.tfs.forEach((el, i) => {
    const a = intro.tfAt(i)
    const o = seg(t, a, a + 0.2) * (1 - seg(t, a + TIMELINE.tf.tag - 0.35, a + TIMELINE.tf.tag))
    const p = f.anchors[i]
    if (p) place(el, p.x, p.y, p.z, o)
  })
}

let v3s: THREE_NS.Vector3 | null = null
const scratch = (ctx: ThreeContext) => (v3s ??= new ctx.THREE.Vector3())
