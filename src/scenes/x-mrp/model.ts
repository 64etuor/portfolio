// x-mrp — MRP 전개(순수 함수) · 페깅 · 예외 · MPS 조작 리듀서. three · DOM · 시간 없음.
// MPS → (저수준코드 순) 총소요 → 순소요(안전재고 포함) → 로트(MOQ · 배수) → 리드타임 오프셋 → 자식 총소요(부모 전부 합산).
// 발주일이 오늘(W1) 앞이면 지연(PD) 계획오더 — 대체 리드타임(공급사 당김 + 항공)으로 늦지 않게 되면 그걸로 낸다.

import { ITEMS, LLC, LLC_ORDER, MPS0, MPS_MAX, MPS_STEP, WEEK0, WEEKS, type Item } from './data'

export interface Order {
  /** 입고 주(0..WEEKS-1) */
  rcpt: number
  /** 발주 주 — 음수면 지연(오늘 이전) */
  rel: number
  qty: number
  /** 로트 올림 전 순소요 */
  net: number
  /** 대체 리드타임으로 낸 오더 */
  exp: boolean
}

export interface Rec {
  gross: number[]
  sched: readonly number[]
  poh: number[]
  net: number[]
  rcpt: number[]
  rel: number[]
  /** 지연 발주 수량(PD 칸) */
  relPD: number
  orders: Order[]
  /** 지연 오더가 있다(예외) */
  late: boolean
}

export interface Plan {
  recs: Rec[]
  /** 구매 · 생산 계획오더 건수 */
  po: number
  wo: number
  /** 예외(지연 발주) 품목 */
  late: number[]
}

const lot = (it: Item, need: number) => (it.min > 0 ? Math.ceil(Math.max(need, it.min) / it.mult) * it.mult : need)

function plan1(it: Item, gross: number[], expedite: boolean): Rec {
  const poh: number[] = []
  const net: number[] = []
  const rcpt: number[] = Array(WEEKS).fill(0)
  const rel: number[] = Array(WEEKS).fill(0)
  const orders: Order[] = []
  let relPD = 0
  let prev = it.onHand
  for (let w = 0; w < WEEKS; w++) {
    let avail = prev + it.sched[w] - gross[w]
    const need = Math.max(0, it.ss - avail)
    net.push(need)
    if (need > 0) {
      const q = lot(it, need)
      // 정상 리드타임으로 늦으면, 대체 리드타임이면 늦지 않는지 본다
      const late = w - it.lt < 0
      const exp = late && expedite && it.ltExp > 0 && w - it.ltExp >= 0
      const r = w - (exp ? it.ltExp : it.lt)
      rcpt[w] = q
      if (r >= 0) rel[r] += q
      else relPD += q
      orders.push({ rcpt: w, rel: r, qty: q, net: need, exp })
      avail += q
    }
    poh.push(avail)
    prev = avail
  }
  return { gross, sched: it.sched, poh, net, rcpt, rel, relPD, orders, late: relPD > 0 }
}

export function explode(mps: readonly number[], expedite: boolean): Plan {
  const recs: Rec[] = []
  // 저수준코드 순 — 공용 부품은 모든 부모의 계획발주가 나온 뒤에 한 번만 전개된다
  for (const i of LLC_ORDER) {
    const it = ITEMS[i]
    let gross: number[]
    if (!it.parents.length) gross = mps.slice()
    else {
      gross = Array(WEEKS).fill(0)
      for (const u of it.parents) {
        const p = recs[u.i]
        p.rel.forEach((q, w) => (gross[w] += q * u.qty))
        // 부모의 지연 발주는 '지금 필요' — 이번 주 총소요로 넣는다
        gross[0] += p.relPD * u.qty
      }
    }
    recs[i] = plan1(it, gross, expedite)
  }
  let po = 0
  let wo = 0
  const late: number[] = []
  recs.forEach((r, i) => {
    if (ITEMS[i].buy) po += r.orders.length
    else wo += r.orders.length
    if (r.late) late.push(i)
  })
  return { recs, po, wo, late }
}

/** 페깅 한 마디 — 이 품목의 오더가 이 주에 발주돼 이 주에 입고된다 */
export interface PegStep {
  item: number
  rel: number
  rcpt: number
}

export interface Pegging {
  steps: PegStep[]
  mpsWeek: number
}

/**
 * 페깅 — 품목 i 의 w 주 소요를 낳은 부모 계획오더를 모두 거슬러 MPS 주까지 오른다.
 * 자식의 w 주 총소요 = 부모들의 w 주 발주(+ w = 0 이면 부모의 지연 발주). 갈래가 여럿이면
 * 가장 이른 MPS 주(먼저 깨지는 약속)로 가는 갈래를 고르고, 같으면 수량이 큰 쪽.
 */
export function peg(plan: Plan, i: number, w: number): Pegging {
  const o = plan.recs[i].orders.find((x) => x.rcpt === w)
  const first: PegStep = { item: i, rel: o ? o.rel : w, rcpt: w }
  const up = (item: number, week: number): { steps: PegStep[]; mpsWeek: number; qty: number } => {
    const it = ITEMS[item]
    if (!it.parents.length) return { steps: [], mpsWeek: week, qty: plan.recs[item].gross[week] }
    let best: { steps: PegStep[]; mpsWeek: number; qty: number } | null = null
    for (const u of it.parents) {
      for (const po of plan.recs[u.i].orders) {
        if (!(po.rel === week || (week === 0 && po.rel < 0))) continue
        const r = up(u.i, po.rcpt)
        const cand = { steps: [{ item: u.i, rel: po.rel, rcpt: po.rcpt }, ...r.steps], mpsWeek: r.mpsWeek, qty: po.qty * u.qty }
        if (!best || cand.mpsWeek < best.mpsWeek || (cand.mpsWeek === best.mpsWeek && cand.qty > best.qty)) best = cand
      }
    }
    if (best) return best
    // 부모 오더가 없으면(예정입고만으로 덮인 소요) 첫 부모의 리드타임 뒤로 잇는다
    const p = it.parents[0].i
    const rcpt = Math.min(WEEKS - 1, week + ITEMS[p].lt)
    const r = up(p, rcpt)
    return { steps: [{ item: p, rel: week, rcpt }, ...r.steps], mpsWeek: r.mpsWeek, qty: 0 }
  }
  const r = up(i, w)
  return { steps: [first, ...r.steps], mpsWeek: r.mpsWeek }
}

/** 예외 한 건 — 지연(발주일 경과) 계획오더 */
export interface Exc {
  item: number
  order: Order
}

/** 예외 목록 — 지연 오더 전부, 저수준코드(위 레벨 먼저) → 입고 주 순. 첫 건이 페깅 대상이다. */
export function exceptions(plan: Plan): Exc[] {
  const out: Exc[] = []
  plan.recs.forEach((r, i) => r.orders.forEach((o) => o.rel < 0 && out.push({ item: i, order: o })))
  return out.sort((a, b) => LLC[a.item] - LLC[b.item] || a.order.rcpt - b.order.rcpt || a.item - b.item)
}

/** 확정 대상 — 확정 구간(W1–W2) 안에 발주가 떨어지는 계획오더 수 */
export const FIRM_FENCE = 2
export const firmCount = (plan: Plan) => plan.recs.reduce((n, r) => n + r.orders.filter((o) => o.rel < FIRM_FENCE).length, 0)

// ── 화면 높이 정규화 — 기본 계획 기준으로 품목마다 한 번 정한다(조작해도 눈금이 흔들리지 않게) ──
const PLAN0 = explode(MPS0, false)
/** 품목별 눈금 상한(이 값이 행 높이 꽉 참) */
export const SCALE = ITEMS.map((it, i) => Math.max(it.onHand, it.ss * 2, ...PLAN0.recs[i].poh, ...PLAN0.recs[i].rcpt) * 1.05)

// ── MPS 조작 리듀서 ──
export interface MpsState {
  mps: readonly number[]
  /** 선택된 주 */
  week: number
  /** 긴급조달 허용 */
  expedite: boolean
}

export type MpsAction =
  { type: 'week'; w: number } | { type: 'shift'; d: number } | { type: 'step'; d: number } | { type: 'set'; v: number } | { type: 'expedite'; on: boolean } | { type: 'reset' }

export const MPS_INIT: MpsState = { mps: MPS0, week: WEEK0, expedite: true }

const snap = (v: number) => Math.max(0, Math.min(MPS_MAX, Math.round(v / MPS_STEP) * MPS_STEP))

export function reduceMps(s: MpsState, a: MpsAction): MpsState {
  switch (a.type) {
    case 'week':
      return a.w === s.week ? s : { ...s, week: Math.max(0, Math.min(WEEKS - 1, a.w)) }
    case 'shift':
      return { ...s, week: (s.week + a.d + WEEKS) % WEEKS }
    case 'step':
      return reduceMps(s, { type: 'set', v: s.mps[s.week] + a.d * MPS_STEP })
    case 'set': {
      const v = snap(a.v)
      return v === s.mps[s.week] ? s : { ...s, mps: s.mps.map((q, i) => (i === s.week ? v : q)) }
    }
    case 'expedite':
      return a.on === s.expedite ? s : { ...s, expedite: a.on }
    case 'reset':
      return s.mps === MPS0 && s.week === WEEK0 && s.expedite ? s : MPS_INIT
  }
}
