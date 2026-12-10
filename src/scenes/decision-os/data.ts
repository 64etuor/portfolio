// Decision OS — 가치 변위 콘솔. decision-os.html 의 데이터 모델 + 결정론적 스코어링 이식.
// DAG = SSOT, tree = projection. Deterministic Gate→Score→Cap→Tiebreaker.
// 모든 함수는 순수(동일 입력 ⇒ 동일 출력). 난수는 라이브 레저 스트림에만 존재.

interface Axes {
  info: number
  irr: number
  dep: number
  ddl: number
  ev: number
}

export interface NodeT {
  id: string
  type: 'type1' | 'type2'
  state: 'decided' | 'deferred' | 'proposed'
  row: number
  deps: string[]
  axes: Axes
  _rank?: number | null
}

// 5 axes: information_gain, irreversibility_risk, dependency_enablement,
//         deadline_pressure, evidence_readiness   (each 0..100, fixed)
export const NODES: NodeT[] = [
  {
    id: 'D-01',
    type: 'type1',
    state: 'decided',
    row: 0,
    deps: [],
    axes: { info: 88, irr: 74, dep: 95, ddl: 40, ev: 70 },
  },
  {
    id: 'D-02',
    type: 'type1',
    state: 'decided',
    row: 1,
    deps: ['D-01'],
    axes: { info: 80, irr: 82, dep: 90, ddl: 35, ev: 78 },
  },
  {
    id: 'D-03',
    type: 'type1',
    state: 'decided',
    row: 2,
    deps: ['D-02'],
    axes: { info: 72, irr: 86, dep: 74, ddl: 30, ev: 84 },
  },
  {
    id: 'D-04',
    type: 'type2',
    state: 'decided',
    row: 3,
    deps: ['D-02', 'D-03'],
    axes: { info: 84, irr: 55, dep: 92, ddl: 62, ev: 66 },
  },
  {
    id: 'D-05',
    type: 'type1',
    state: 'decided',
    row: 4,
    deps: ['D-04'],
    axes: { info: 60, irr: 90, dep: 70, ddl: 48, ev: 92 },
  },
  {
    id: 'D-06',
    type: 'type2',
    state: 'deferred',
    row: 5,
    deps: ['D-05'],
    axes: { info: 46, irr: 38, dep: 64, ddl: 55, ev: 42 },
  },
  {
    id: 'D-07',
    type: 'type2',
    state: 'deferred',
    row: 6,
    deps: ['D-03', 'D-04'],
    axes: { info: 58, irr: 50, dep: 58, ddl: 70, ev: 60 },
  },
  {
    id: 'D-08',
    type: 'type1',
    state: 'proposed',
    row: 7,
    deps: ['D-01', 'D-05'],
    axes: { info: 76, irr: 80, dep: 68, ddl: 44, ev: 64 },
  },
]

// hidden_dependency_edges (정보손실 — tree projection이 잘라낸 엣지, 숨기지 않고 추적)
export const HIDDEN_EDGES: [string, string][] = [
  ['D-08', 'D-03'],
  ['D-07', 'D-02'],
]

export interface LedgerEntry {
  id: string
  state: 'proposed' | 'decided' | 'superseded'
  node: string
  by: string
  edited: string
  sync: string
}

export const LEDGER: LedgerEntry[] = [
  { id: 'L-006', state: 'proposed', node: 'D-08', by: 'human', edited: 'T+0m', sync: 'T-3m' },
  { id: 'L-005', state: 'decided', node: 'D-05', by: 'human', edited: 'T-12m', sync: 'T-40m' },
  { id: 'L-004', state: 'decided', node: 'D-04', by: 'agent', edited: 'T-31m', sync: 'T-31m' },
  { id: 'L-003', state: 'decided', node: 'D-03', by: 'human', edited: 'T-58m', sync: 'T-70m' },
  { id: 'L-002', state: 'superseded', node: 'D-02', by: 'agent', edited: 'T-92m', sync: 'T-92m' },
  { id: 'L-001', state: 'decided', node: 'D-01', by: 'human', edited: 'T-110m', sync: 'T-120m' },
]

/* ---------- DETERMINISTIC SCORING: Gate → Score → Cap → Tiebreaker ---------- */
// Fixed weights (frozen). No randomness anywhere. Pure function of node data.
const WEIGHTS = { info: 0.3, dep: 0.26, ev: 0.2, ddl: 0.14, irr: 0.1 }
export const CAP_THRESHOLD = 82 // irreversibility_risk above this triggers a cap
const CAP_VALUE = 70 // capped score ceiling

function gateNode(n: NodeT) {
  // Gate: all hard dependencies must be in {decided}. else BLOCKED.
  const states = Object.fromEntries(NODES.map((x) => [x.id, x.state]))
  const unmet = n.deps.filter((d) => states[d] !== 'decided')
  return { pass: unmet.length === 0, unmet }
}
export function rawScore(n: NodeT) {
  const a = n.axes
  // deadline contributes positively; irreversibility as small positive urgency term
  const s = a.info * WEIGHTS.info + a.dep * WEIGHTS.dep + a.ev * WEIGHTS.ev + a.ddl * WEIGHTS.ddl + a.irr * WEIGHTS.irr
  return Math.round(s * 10) / 10
}
export function capScore(n: NodeT, raw: number) {
  if (n.axes.irr >= CAP_THRESHOLD && raw > CAP_VALUE) {
    return { capped: true, value: CAP_VALUE, from: raw }
  }
  return { capped: false, value: raw, from: raw }
}
function topoIndex(): Record<string, number> {
  // deterministic topological order via Kahn; ties broken by id asc
  const ids = NODES.map((n) => n.id)
  const indeg: Record<string, number> = Object.fromEntries(ids.map((i) => [i, 0]))
  const edges: Record<string, string[]> = {}
  NODES.forEach((n) => {
    edges[n.id] = []
  })
  NODES.forEach((n) =>
    n.deps.forEach((d) => {
      if (edges[d]) {
        edges[d].push(n.id)
        indeg[n.id]++
      }
    })
  )
  const order: string[] = []
  const ready = ids.filter((i) => indeg[i] === 0).sort()
  while (ready.length) {
    const cur = ready.shift() as string
    order.push(cur)
    edges[cur].sort().forEach((t) => {
      if (--indeg[t] === 0) ready.push(t)
    })
    ready.sort()
  }
  return Object.fromEntries(order.map((id, i) => [id, i]))
}
function djb2(str: string) {
  let h = 5381
  for (let i = 0; i < str.length; i++) {
    h = ((h << 5) + h + str.charCodeAt(i)) >>> 0
  }
  return h
}

export interface RankRow {
  n: NodeT
  gate: { pass: boolean; unmet: string[] }
  raw: number
  cap: { capped: boolean; value: number; from: number }
  eff: number
  topo: number
  rank: number
}

export function computeRanking(): { rows: RankRow[]; hash: string } {
  const topo = topoIndex()
  const rows: RankRow[] = NODES.map((n) => {
    const g = gateNode(n)
    const raw = rawScore(n)
    const cap = capScore(n, raw)
    const eff = g.pass ? cap.value : -1 // blocked nodes sink to bottom deterministically
    return { n, gate: g, raw, cap, eff, topo: topo[n.id], rank: 0 }
  })
  // Tiebreaker: eff desc, then topo asc, then id asc  (fully deterministic)
  rows.sort((A, B) => {
    if (B.eff !== A.eff) return B.eff - A.eff
    if (A.topo !== B.topo) return A.topo - B.topo
    return A.n.id < B.n.id ? -1 : 1
  })
  rows.forEach((r, i) => (r.rank = i + 1))
  // deterministic hash of the ranking result
  const sig = rows.map((r) => `${r.n.id}:${r.eff}:${r.gate.pass ? 1 : 0}:${r.cap.capped ? 1 : 0}`).join('|')
  const hash = '0x' + djb2(sig).toString(16).padStart(8, '0')
  return { rows, hash }
}

/* ---------- CONTEXT (Cynefin / Stacey) ---------- */
// 글자(Stacey 설명 · 도메인 이름 · 권고)는 copy.ts 의 contexts 에 같은 키로 있다.
export interface CtxDef {
  label: string
  pin: string
  domains: { n: string; act?: boolean }[]
  stack: string[]
  hot: string
}

export const CTX: Record<string, CtxDef> = {
  complicated: {
    label: 'COMPLICATED',
    pin: 'COMPLICATED',
    domains: [{ n: 'sense' }, { n: 'analyze', act: true }, { n: 'respond' }, { n: 'good-practice' }],
    stack: ['Cynefin', 'Stacey', 'Type1/2', 'OODA', 'Pre-mortem', 'RAPID'],
    hot: 'Pre-mortem',
  },
  complex: {
    label: 'COMPLEX',
    pin: 'COMPLEX',
    domains: [{ n: 'probe', act: true }, { n: 'sense' }, { n: 'respond' }, { n: 'emergent' }],
    stack: ['Cynefin', 'Stacey', 'Type1/2', 'OODA', 'Pre-mortem', 'RAPID'],
    hot: 'OODA',
  },
  chaotic: {
    label: 'CHAOTIC',
    pin: 'CHAOTIC',
    domains: [{ n: 'act', act: true }, { n: 'sense' }, { n: 'respond' }, { n: 'novel' }],
    stack: ['Cynefin', 'OODA', 'Type1/2', 'RAPID', 'Pre-mortem', 'Stacey'],
    hot: 'OODA',
  },
  clear: {
    label: 'CLEAR',
    pin: 'CLEAR',
    domains: [{ n: 'sense' }, { n: 'categorize', act: true }, { n: 'respond' }, { n: 'best-practice' }],
    stack: ['Cynefin', 'Stacey', 'Type1/2', 'RAPID', 'OODA', 'Pre-mortem'],
    hot: 'RAPID',
  },
}

export function tsToMin(t: string) {
  // "T+0m" → 0, "T-58m" → -58
  const m = t.match(/T([+-])(\d+)m/)
  if (!m) return 0
  return (m[1] === '-' ? -1 : 1) * parseInt(m[2], 10)
}
