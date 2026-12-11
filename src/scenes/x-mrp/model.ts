// x-mrp — MRP 전개(순수 함수)와 MPS 조작 리듀서. three · DOM · 시간 없음.
// MPS → (레벨 순) 총소요 → 순소요 → 로트 → 리드타임 오프셋 → 자식 총소요.
// 리드타임 안쪽 주(지금 내도 못 받는 주)에는 계획오더를 받을 수 없다 → 그 주의 기말재고가 안전재고 밑으로 떨어지면 결품 위험.

import { ITEMS, MPS0, MPS_MAX, MPS_STEP, WEEK0, WEEKS, type Item } from './data'

export interface Order {
  /** 입고 주(0..7) */
  rcpt: number
  /** 발주 주(0..7) */
  rel: number
  qty: number
}

export interface Rec {
  gross: number[]
  sched: readonly number[]
  poh: number[]
  net: number[]
  rcpt: number[]
  rel: number[]
  /** 기말재고 < 안전재고 */
  short: boolean[]
  orders: Order[]
  risk: boolean
}

export interface Plan {
  recs: Rec[]
  /** 구매 발주 건수 */
  po: number
  /** 생산 지시 건수 */
  wo: number
  /** 구매 금액(원) */
  amount: number
  risky: number[]
}

const lot = (it: Item, need: number) => Math.ceil(Math.max(need, it.min) / it.mult) * it.mult

function plan1(it: Item, gross: number[]): Rec {
  const poh: number[] = []
  const net: number[] = []
  const rcpt: number[] = Array(WEEKS).fill(0)
  const rel: number[] = Array(WEEKS).fill(0)
  const short: boolean[] = []
  const orders: Order[] = []
  let prev = it.onHand
  for (let w = 0; w < WEEKS; w++) {
    let avail = prev + it.sched[w] - gross[w]
    const need = Math.max(0, it.ss - avail)
    net.push(need)
    // 리드타임 펜스: 이번 주(W1)에 발주해야 w 주에 받을 수 있다
    if (need > 0 && w - it.lt >= 0) {
      const q = lot(it, need)
      rcpt[w] = q
      rel[w - it.lt] = q
      orders.push({ rcpt: w, rel: w - it.lt, qty: q })
      avail += q
    }
    poh.push(avail)
    short.push(avail < it.ss)
    prev = avail
  }
  return { gross, sched: it.sched, poh, net, rcpt, rel, short, orders, risk: short.some(Boolean) }
}

export function explode(mps: readonly number[]): Plan {
  const recs: Rec[] = []
  ITEMS.forEach((it, i) => {
    const gross = it.parent < 0 ? mps.slice() : recs[it.parent].rel.map((q) => q * it.qty)
    recs[i] = plan1(it, gross)
  })
  let po = 0
  let wo = 0
  let amount = 0
  const risky: number[] = []
  recs.forEach((r, i) => {
    const it = ITEMS[i]
    if (it.price > 0) po += r.orders.length
    else wo += r.orders.length
    for (const o of r.orders) amount += o.qty * it.price
    if (r.risk) risky.push(i)
  })
  return { recs, po, wo, amount, risky }
}

/** 처음 결품이 나는 주(없으면 -1) */
export const firstShort = (r: Rec) => r.short.indexOf(true)

// ── 화면 높이 정규화 — 기본 계획 기준으로 품목마다 한 번 정한다(조작해도 눈금이 흔들리지 않게) ──
const PLAN0 = explode(MPS0)
/** 품목별 재고 눈금 상한(이 값이 탱크 꽉 참) */
export const STOCK_SCALE = ITEMS.map((it, i) => Math.max(it.onHand, it.ss * 2, ...PLAN0.recs[i].poh) * 1.15)
/** 품목별 오더 수량 눈금 상한 */
export const QTY_SCALE = ITEMS.map((it, i) => Math.max(it.min, ...PLAN0.recs[i].rcpt, 1))

// ── MPS 조작 리듀서 ──
export interface MpsState {
  mps: readonly number[]
  /** 선택된 주 */
  week: number
}

export type MpsAction = { type: 'week'; w: number } | { type: 'shift'; d: number } | { type: 'step'; d: number } | { type: 'set'; v: number } | { type: 'reset' }

export const MPS_INIT: MpsState = { mps: MPS0, week: WEEK0 }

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
    case 'reset':
      return s.mps === MPS0 ? s : { ...s, mps: MPS0 }
  }
}
