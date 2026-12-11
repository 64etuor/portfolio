// x-mrp — HUD([data-hud]) 찾기와 쓰기: MRP 레코드 패널 · 예외 카드 · 조작 패널. 3D 라벨 투영은 runtime 몫.
// 숫자는 전부 model 의 Plan 에서 — 화면에 쓰는 말은 copy 에서만 온다.

import type { Resolved } from '../_host/copy'
import { setData, setStyle, setText } from '../_host/three/helpers'
import { ROWS } from './build'
import type { COPY } from './copy'
import { ITEMS, LLC, WEEKS } from './data'
import { FIRM_FENCE, firmCount, type Exc, type Plan, type PegStep } from './model'

type Copy = Resolved<typeof COPY>
const REC_ROWS = ['gross', 'sched', 'poh', 'net', 'rcpt', 'rel'] as const
type RecRow = (typeof REC_ROWS)[number]

const NF = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
export const fmt = (v: number) => NF.format(Math.round(v))

export function findHud(container: HTMLElement) {
  const root = container.parentElement?.querySelector<HTMLElement>('[data-hud="root"]') ?? null
  const q = (k: string) => root?.querySelector<HTMLElement>(`[data-hud="${k}"]`) ?? null
  const many = (k: string, n: number) => Array.from({ length: n }, (_, i) => q(`${k}-${i}`))
  const cells = {} as Record<RecRow, (HTMLElement | null)[]>
  for (const r of REC_ROWS) cells[r] = Array.from({ length: WEEKS + 1 }, (_, c) => q(`rc-${r}-${c}`))
  return {
    root,
    veil: q('veil'),
    callouts: many('co', 8),
    rows: many('row', ROWS),
    tags: many('tag', ROWS),
    weeks: many('wk', WEEKS),
    mps: many('mps', WEEKS),
    qty: many('q', WEEKS),
    pd: q('pd'),
    today: q('today'),
    ex: q('ex'),
    exHead: q('exHead'),
    exLate: q('exLate'),
    exNeed: q('exNeed'),
    exPeg: q('exPeg'),
    exAct: q('exAct'),
    exSum: q('exSum'),
    rec: q('rec'),
    recCode: q('recCode'),
    recName: q('recName'),
    recMeta: q('recMeta'),
    cells,
    ctl: q('ctl'),
    ctlWeek: q('ctlWeek'),
    ctlVal: q('ctlVal'),
    exp: q('exp'),
    buttons: (['dec', 'inc', 'prev', 'next', 'reset', 'exp'] as const).map((k) => ({ k, el: q(k) })),
  }
}

export type Hud = ReturnType<typeof findHud>

/** 레코드 패널 — 품목 i, 주별 드러남(0..1)과 발주 칸 드러남으로 값을 채운다 */
export function writeRecord(h: Hud, c: Copy, plan: Plan, i: number, shown: (w: number) => boolean, relShown: (w: number) => number, relPDShown: number) {
  const it = ITEMS[i]
  const r = plan.recs[i]
  setText(h.recCode, it.code)
  setText(h.recName, c.names[i])
  const lot = it.min > 0 ? `${c.moq} ${fmt(it.min)} ×${fmt(it.mult)}` : c.l4l
  setText(h.recMeta, `${c.llc} ${LLC[i]} · ${c.lt} ${it.lt}${c.wk} · ${lot} · ${c.ss} ${fmt(it.ss)}`)
  const lateRcpt = new Set(r.orders.filter((o) => o.rel < 0).map((o) => o.rcpt))
  const expRel = new Set(r.orders.filter((o) => o.exp).map((o) => o.rel))
  const val: Record<RecRow, (w: number) => number | null> = {
    gross: (w) => r.gross[w],
    sched: (w) => r.sched[w],
    poh: (w) => r.poh[w],
    net: (w) => r.net[w],
    rcpt: (w) => r.rcpt[w],
    rel: (w) => relShown(w),
  }
  for (const row of REC_ROWS) {
    const cells = h.cells[row]
    // 첫 칸(PD): 예상재고 줄엔 현재고, 발주 줄엔 지연 발주
    const pd = row === 'poh' ? fmt(it.onHand) : row === 'rel' && relPDShown > 0 ? fmt(relPDShown) : ''
    setText(cells[0], pd)
    setData(cells[0], 's', row === 'rel' && relPDShown > 0 ? 'late' : '')
    for (let w = 0; w < WEEKS; w++) {
      const el = cells[w + 1]
      const v = shown(w) ? val[row](w) : null
      setText(el, v ? fmt(v) : '')
      let s = ''
      if (v && row === 'rcpt' && lateRcpt.has(w)) s = 'late'
      else if (v && row === 'rel' && expRel.has(w)) s = 'exp'
      else if (v && (row === 'rcpt' || row === 'rel')) s = 'ord'
      setData(el, 's', s)
    }
  }
}

/** 예외 카드 — 예외 목록(최대 3줄) · 첫 건의 소요(순소요 · 로트) · 페깅 경로(steps 개수만큼 드러남) · 조치 · 요약 */
export interface ExState {
  /** 예외 목록(저수준코드 → 입고 주 순) — 첫 건이 페깅 대상 */
  exc: Exc[]
  peg: { steps: PegStep[]; mpsWeek: number; mpsQty: number } | null
  /** 페깅 경로에서 드러난 마디 수 */
  pegShown: number
  /** 조치 문구: 'exp' 대체 리드타임 · 'shift' MPS 이동 · '' 없음 */
  action: 'exp' | 'shift' | ''
  /** 대체 리드타임으로 낸 오더의 발주 주(없으면 -1) */
  expRel: number
  /** 예외가 풀렸다 */
  ok: boolean
  plan: Plan
}

/** 예외 카드에 쓰는 줄 수 */
const EX_LINES = 3
/** 글자 덩어리 안에서는 줄을 바꾸지 않는다(화살표에서만) */
const nb = (s: string) => s.replace(/ /g, '\u00a0')

export function writeException(h: Hud, c: Copy, e: ExState) {
  setData(h.ex, 'state', e.ok ? 'ok' : 'hot')
  const W = c.week
  setText(h.exHead, e.ok ? `${c.ex.none} · ${c.ex.firm}` : e.exc.length > 1 ? `${c.ex.head} · ${e.exc.length}${c.ex.unit}` : c.ex.head)
  if (e.exc.length) {
    const lines = e.exc.slice(0, EX_LINES).map(({ item, order: o }) => {
      const it = ITEMS[item]
      return `${it.code} ${it.buy ? c.po : c.wo} · ${c.ex.late} ${-o.rel}${c.wk} · ${W}${o.rcpt + 1} ${fmt(o.qty)}`
    })
    if (e.exc.length > EX_LINES) lines.push(`+${e.exc.length - EX_LINES} ${c.ex.more}`)
    setText(h.exLate, lines.join('\n'))
    const { item, order: o } = e.exc[0]
    const it = ITEMS[item]
    const lot = o.qty !== o.net ? ` · ${c.ex.lot} ${fmt(o.qty)}` : ''
    setText(h.exNeed, `${c.ex.need} ${W}${o.rcpt + 1} · ${c.ex.net} ${fmt(o.net)} ${c.ea}${lot} · ${c.lt} ${it.lt}${c.wk}`)
  } else {
    setText(h.exLate, '')
    setText(h.exNeed, '')
  }
  if (e.peg && e.pegShown > 0) {
    const wk = (w: number) => (w < 0 ? c.pd : `${W}${w + 1}`)
    const parts = e.peg.steps.slice(0, e.pegShown).map((s, k) => nb(k === 0 ? `${ITEMS[s.item].code} ${wk(s.rcpt)}` : `${ITEMS[s.item].code} ${wk(s.rel)}→${wk(s.rcpt)}`))
    if (e.pegShown > e.peg.steps.length) parts.push(nb(`${c.mps} ${W}${e.peg.mpsWeek + 1} · ${fmt(e.peg.mpsQty)} ${c.ea} ${c.ex.risk}`))
    setText(h.exPeg, `${c.ex.peg}  ${parts.join(' → ')}`)
  } else setText(h.exPeg, '')
  const alt = ITEMS.find((it) => it.ltExp > 0)
  if (e.action === 'exp' && alt) {
    const rel = e.expRel >= 0 ? ` · ${c.ex.release} ${W}${e.expRel + 1}` : ''
    setText(h.exAct, `${c.ex.action} · ${alt.code} ${c.ex.expedite} · ${c.lt} ${alt.lt}→${alt.ltExp}${c.wk}${rel}`)
  } else if (e.action === 'shift' && e.peg) setText(h.exAct, `${c.ex.action} · ${c.mps} ${W}${e.peg.mpsWeek + 1} ${c.ex.shift}`)
  else setText(h.exAct, '')
  setText(
    h.exSum,
    e.ok
      ? `${c.ex.orders} ${e.plan.po + e.plan.wo}${c.ex.unit} · ${c.buy} ${e.plan.po} · ${c.make} ${e.plan.wo} · ${c.ex.toFirm} ${firmCount(e.plan)}${c.ex.unit} (${W}1–${W}${FIRM_FENCE})`
      : '',
  )
}

export function writeControls(h: Hud, c: Copy, week: number, value: number, expedite: boolean, opacity: number) {
  setStyle(h.ctl, 'opacity', opacity.toFixed(3))
  setStyle(h.ctl, 'pointer-events', opacity > 0.5 ? 'auto' : 'none')
  setText(h.ctlWeek, `${c.week}${week + 1}`)
  setText(h.ctlVal, String(value))
  h.exp?.setAttribute('aria-pressed', expedite ? 'true' : 'false')
}
