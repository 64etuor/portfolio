// MRP 전개 — 순수 함수. MPS → (레벨 순) 총소요 → 순소요 → 로트 → 리드타임 오프셋 → 자식 총소요.
// 리드타임 안쪽 주(지금 내도 못 받는 주)에는 계획오더를 받을 수 없다 → 그 주의 기말재고가 안전재고 밑으로 떨어지면 결품 위험.

import { ITEMS, WEEKS, type Item } from './data'

export interface Order {
  /** 입고 주(0..7) */
  rcpt: number
  /** 발주 주(0..7) */
  rel: number
  qty: number
}

export interface Rec {
  gross: number[]
  sched: number[]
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

export function explode(mps: number[]): Plan {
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
