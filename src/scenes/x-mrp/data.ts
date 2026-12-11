// x-mrp — 품목 마스터 · BOM · MPS 픽스처(가상 수치) · 배경색.
// 품목 순서는 낮은 레벨 코드 순(부모가 항상 먼저) — 전개는 이 순서대로 한 번 돈다.

export const BG = '#06080a'

export const WEEKS = 8
export const MPS_STEP = 20
export const MPS_MAX = 300

/** 분해된 부품이 어느 품목 행으로 가는지 — 3D 부품 종류 */
export type PartKind = 'pack' | 'module' | 'cells' | 'strips' | 'bms' | 'harness' | 'case' | 'screws'

export interface Item {
  code: string
  /** BOM 레벨 0..2 */
  level: number
  /** 부모 품목 인덱스(최상위는 -1) */
  parent: number
  /** 부모 1개당 소요량 */
  qty: number
  /** 조달 리드타임(주) */
  lt: number
  /** 최소발주량(0 = L4L) */
  min: number
  /** 발주 단위 */
  mult: number
  /** 안전재고 */
  ss: number
  /** 현재고 */
  onHand: number
  /** 예정입고(이미 낸 발주 · 작업지시) */
  sched: readonly number[]
  /** 구매 단가(원). 0 = 사내 생산 */
  price: number
  unit: 'EA' | 'SET'
  part: PartKind
}

const z = (o: Record<number, number> = {}) => Array.from({ length: WEEKS }, (_, i) => o[i] ?? 0)

export const ITEMS: readonly Item[] = [
  { code: 'BP-48V', level: 0, parent: -1, qty: 1, lt: 1, min: 0, mult: 1, ss: 10, onHand: 30, sched: z({ 0: 40 }), price: 0, unit: 'EA', part: 'pack' },
  { code: 'CM-16S', level: 1, parent: 0, qty: 1, lt: 1, min: 0, mult: 1, ss: 0, onHand: 20, sched: z({ 0: 80 }), price: 0, unit: 'EA', part: 'module' },
  { code: 'CL-21700', level: 2, parent: 1, qty: 16, lt: 3, min: 1000, mult: 500, ss: 300, onHand: 1900, sched: z({ 1: 1500 }), price: 3100, unit: 'EA', part: 'cells' },
  { code: 'NI-015', level: 2, parent: 1, qty: 6, lt: 1, min: 1000, mult: 500, ss: 200, onHand: 900, sched: z(), price: 85, unit: 'EA', part: 'strips' },
  { code: 'BMS-16S', level: 1, parent: 0, qty: 1, lt: 2, min: 100, mult: 50, ss: 20, onHand: 130, sched: z({ 1: 100 }), price: 28500, unit: 'EA', part: 'bms' },
  { code: 'WH-M12', level: 1, parent: 0, qty: 2, lt: 1, min: 0, mult: 1, ss: 30, onHand: 260, sched: z(), price: 0, unit: 'EA', part: 'harness' },
  { code: 'CS-A2', level: 1, parent: 0, qty: 1, lt: 2, min: 200, mult: 100, ss: 40, onHand: 170, sched: z(), price: 6200, unit: 'SET', part: 'case' },
  { code: 'SC-M3', level: 1, parent: 0, qty: 8, lt: 1, min: 5000, mult: 5000, ss: 800, onHand: 3200, sched: z(), price: 12, unit: 'EA', part: 'screws' },
]

/** 기본 MPS(완제품 주별 소요) */
export const MPS0: readonly number[] = [60, 80, 0, 120, 100, 0, 140, 120]
/** 처음 선택된 MPS 주(W4) */
export const WEEK0 = 3
