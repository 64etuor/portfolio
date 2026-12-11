// x-mrp — 품목 마스터 · BOM(다중 부모) · MPS 픽스처(가상 수치) · 배경색.
// 행 순서 = 페깅 사슬(팩 → 모듈 → 셀)이 이웃하게 놓은 화면 순서일 뿐 — 전개 순서는 저수준코드(LLC)가 정한다.

export const BG = '#06080a'

/** 계획 구간(주) — 누적 리드타임(6주)보다 넉넉히 */
export const WEEKS = 10
export const MPS_STEP = 10
export const MPS_MAX = 160

export type PartKind = 'pack' | 'module' | 'cells' | 'strips' | 'bms' | 'harness' | 'case' | 'screws'

/** BOM 한 줄 — 부모 품목 인덱스 · 부모 1개당 소요량 */
export interface Use {
  i: number
  qty: number
}

export interface Item {
  code: string
  /** 부모들(최상위는 빈 배열) — 공용 부품은 여러 레벨에 걸린다 */
  parents: readonly Use[]
  /** 조달 · 생산 리드타임(주) */
  lt: number
  /** 대체 리드타임(주, 0 = 없음) — 공급사 당김 + 항공(CAO) */
  ltExp: number
  /** 최소발주량(0 = L4L) */
  min: number
  /** 발주 배수 */
  mult: number
  /** 안전재고 */
  ss: number
  /** 현재고 */
  onHand: number
  /** 예정입고(이미 낸 발주 · 작업지시) */
  sched: readonly number[]
  /** true = 구매(PO), false = 사내 생산(WO) */
  buy: boolean
  part: PartKind
}

const z = (o: Record<number, number> = {}) => Array.from({ length: WEEKS }, (_, i) => o[i] ?? 0)

export const ITEMS: readonly Item[] = [
  { code: 'BP-48V', parents: [], lt: 1, ltExp: 0, min: 0, mult: 1, ss: 10, onHand: 30, sched: z({ 0: 40 }), buy: false, part: 'pack' },
  { code: 'CM-16S', parents: [{ i: 0, qty: 2 }], lt: 1, ltExp: 0, min: 0, mult: 1, ss: 0, onHand: 60, sched: z({ 0: 40 }), buy: false, part: 'module' },
  {
    code: 'CL-21700',
    parents: [{ i: 1, qty: 16 }],
    lt: 4,
    ltExp: 2,
    min: 2000,
    mult: 1000,
    ss: 500,
    onHand: 3200,
    sched: z({ 1: 4400 }),
    buy: true,
    part: 'cells',
  },
  { code: 'NI-S04', parents: [{ i: 1, qty: 4 }], lt: 1, ltExp: 0, min: 2000, mult: 1000, ss: 200, onHand: 1500, sched: z(), buy: true, part: 'strips' },
  { code: 'BMS-16S', parents: [{ i: 0, qty: 1 }], lt: 2, ltExp: 0, min: 100, mult: 50, ss: 20, onHand: 120, sched: z({ 1: 100 }), buy: true, part: 'bms' },
  { code: 'WH-M12', parents: [{ i: 0, qty: 1 }], lt: 1, ltExp: 0, min: 0, mult: 1, ss: 0, onHand: 100, sched: z(), buy: true, part: 'harness' },
  { code: 'CS-A2', parents: [{ i: 0, qty: 1 }], lt: 2, ltExp: 0, min: 200, mult: 100, ss: 20, onHand: 180, sched: z(), buy: true, part: 'case' },
  // 공용 부품 — 팩 덮개(8) · 모듈 버스바(4) 양쪽에 쓰인다 → 저수준코드 2
  {
    code: 'SC-M3',
    parents: [
      { i: 0, qty: 8 },
      { i: 1, qty: 4 },
    ],
    lt: 1,
    ltExp: 0,
    min: 5000,
    mult: 5000,
    ss: 500,
    onHand: 4000,
    sched: z(),
    buy: true,
    part: 'screws',
  },
]

/** 저수준코드 — 품목이 BOM 어디에 나오든 가장 낮은 레벨. 모든 부모가 끝나야 이 품목을 전개한다. */
export const LLC: readonly number[] = (() => {
  const out: number[] = ITEMS.map(() => -1)
  const of = (i: number): number => (out[i] >= 0 ? out[i] : (out[i] = ITEMS[i].parents.reduce((m, p) => Math.max(m, of(p.i) + 1), 0)))
  ITEMS.forEach((_, i) => of(i))
  return out
})()

/** 전개 순서 — 저수준코드 오름차순(같으면 화면 순) */
export const LLC_ORDER: readonly number[] = ITEMS.map((_, i) => i).sort((a, b) => LLC[a] - LLC[b] || a - b)

/** 팩 1개당 총소요 — 부모 경로를 모두 더한다 */
export const PER_PACK: readonly number[] = (() => {
  const out: number[] = ITEMS.map(() => 0)
  for (const i of LLC_ORDER) out[i] = ITEMS[i].parents.length ? ITEMS[i].parents.reduce((s, p) => s + p.qty * out[p.i], 0) : 1
  return out
})()

/** 행 인덱스 — 연출이 직접 짚는 품목 */
export const ROW = { pack: 0, module: 1, cells: 2 } as const

/** 기본 MPS(완제품 주별 소요, EA) */
export const MPS0: readonly number[] = [40, 60, 80, 60, 80, 100, 80, 60, 80, 70]
/** 처음 선택된 MPS 주(W6 — 셀 결품이 물고 있는 주) */
export const WEEK0 = 5
