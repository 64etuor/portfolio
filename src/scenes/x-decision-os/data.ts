// Decision OS — 결정 파이프라인 사실/픽스처. Gate → Score(± Boost/Drag) → Cap → Rank → 원장 append.
// 규칙 수치(가중치 · 상한 · 임계값)와 D-01~D-08 · L-001~L-006 은 이전 decision-os 씬의 정본을 그대로 옮긴다.
// D-09 이후 후보와 Boost/Drag · 사이클 상위 N 은 그럴듯한 픽스처(성과 주장 아님).

export const BG = '#05070a'

export type DecisionType = 'type1' | 'type2'
export type NodeState = 'decided' | 'deferred' | 'proposed'
export type LedgerState = 'proposed' | 'decided' | 'superseded'

export interface Axes {
  info: number
  irr: number
  dep: number
  ddl: number
  ev: number
}

export interface PriorNode {
  id: string
  state: NodeState
  deps: readonly string[]
}

export interface Candidate {
  id: string
  type: DecisionType
  deps: readonly string[]
  axes: Axes
  /** Boost(+) / Drag(−) — 연결된 OKR · 열린 리스크에서 오는 보정. 0 이면 없음 */
  mod: number
}

export interface LedgerEntry {
  id: string
  node: string
  state: LedgerState
}

/** 5축 가중치(고정) */
export const WEIGHTS: Axes = { info: 0.3, irr: 0.1, dep: 0.26, ddl: 0.14, ev: 0.2 }
/** 비가역 위험이 이 값 이상이면 상한 적용 */
export const CAP_THRESHOLD = 82
/** 상한 점수 */
export const CAP_VALUE = 70
/** 한 사이클에 원장에 기록하는 상위 결정 수 */
export const COMMIT_N = 3

/** 이미 그래프에 있는 결정(게이트가 deps 상태를 본다) */
export const PRIOR: readonly PriorNode[] = [
  { id: 'D-01', state: 'decided', deps: [] },
  { id: 'D-02', state: 'decided', deps: ['D-01'] },
  { id: 'D-03', state: 'decided', deps: ['D-02'] },
  { id: 'D-04', state: 'decided', deps: ['D-02', 'D-03'] },
  { id: 'D-05', state: 'decided', deps: ['D-04'] },
  { id: 'D-06', state: 'deferred', deps: ['D-05'] },
  { id: 'D-07', state: 'deferred', deps: ['D-03', 'D-04'] },
  { id: 'D-08', state: 'proposed', deps: ['D-01', 'D-05'] },
]

/** 이번 실행의 후보 — 이 순서로 게이트에 들어온다(copy.titles 와 같은 순서) */
export const CANDIDATES: readonly Candidate[] = [
  { id: 'D-09', type: 'type1', deps: ['D-02'], axes: { info: 82, irr: 86, dep: 90, ddl: 60, ev: 80 }, mod: 0 },
  { id: 'D-10', type: 'type2', deps: ['D-03'], axes: { info: 70, irr: 30, dep: 84, ddl: 72, ev: 78 }, mod: 0 },
  { id: 'D-11', type: 'type2', deps: ['D-04'], axes: { info: 64, irr: 22, dep: 60, ddl: 80, ev: 70 }, mod: 6 },
  { id: 'D-12', type: 'type1', deps: ['D-05'], axes: { info: 78, irr: 84, dep: 72, ddl: 66, ev: 88 }, mod: 0 },
  { id: 'D-13', type: 'type2', deps: ['D-02', 'D-04'], axes: { info: 86, irr: 28, dep: 88, ddl: 58, ev: 74 }, mod: -3 },
  { id: 'D-14', type: 'type2', deps: ['D-06'], axes: { info: 72, irr: 30, dep: 70, ddl: 50, ev: 60 }, mod: 0 },
  { id: 'D-15', type: 'type2', deps: ['D-07'], axes: { info: 80, irr: 40, dep: 76, ddl: 64, ev: 70 }, mod: 0 },
  { id: 'D-16', type: 'type1', deps: ['D-02'], axes: { info: 62, irr: 76, dep: 58, ddl: 40, ev: 52 }, mod: 0 },
  { id: 'D-17', type: 'type2', deps: ['D-05'], axes: { info: 68, irr: 34, dep: 66, ddl: 70, ev: 64 }, mod: 0 },
  { id: 'D-18', type: 'type2', deps: ['D-03'], axes: { info: 74, irr: 26, dep: 52, ddl: 46, ev: 48 }, mod: 0 },
]

/** 원장(append-only) — 이번 실행 전까지. 새 블록은 model 이 뒤에 붙인다 */
export const LEDGER0: readonly LedgerEntry[] = [
  { id: 'L-001', node: 'D-01', state: 'decided' },
  { id: 'L-002', node: 'D-02', state: 'superseded' },
  { id: 'L-003', node: 'D-03', state: 'decided' },
  { id: 'L-004', node: 'D-04', state: 'decided' },
  { id: 'L-005', node: 'D-05', state: 'decided' },
  { id: 'L-006', node: 'D-08', state: 'proposed' },
]
