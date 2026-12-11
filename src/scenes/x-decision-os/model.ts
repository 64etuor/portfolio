// Decision OS — 결정론적 파이프라인(순수 함수). 같은 입력 ⇒ 같은 순위 · 같은 det_hash · 같은 원장 해시.
// Gate(deps 전부 decided) → Score(5축 가중합 ± Boost/Drag) → Cap(비가역 ≥ 82 → 70) → Rank(점수 ↓ · 위상순서 ↑ · ID ↑) → 상위 N 원장 기록.

import { CANDIDATES, CAP_THRESHOLD, CAP_VALUE, COMMIT_N, LEDGER0, PRIOR, WEIGHTS, type Candidate, type LedgerEntry } from './data'

export type Outcome = 'committed' | 'queued' | 'blocked'

export interface Row {
  c: Candidate
  /** CANDIDATES 안의 순서(게이트 진입 순) */
  index: number
  pass: boolean
  /** 미충족 deps */
  unmet: string[]
  /** 5축 가중합 */
  raw: number
  /** raw + Boost/Drag */
  score: number
  capped: boolean
  /** 최종 점수(상한 적용). 차단이면 -1 */
  eff: number
  topo: number
  /** 통과한 후보 안의 순위(1부터). 차단이면 0 */
  rank: number
  /** 통과한 후보 안의 게이트 통과 순서(0부터). 차단이면 -1 */
  slot: number
  /** 같은 eff 를 가진 다른 후보가 있어 위상순서로 갈렸는지 */
  tie: boolean
  outcome: Outcome
  /** 기록된 원장 블록 id(committed 만) */
  ledger: string | null
}

export interface Block extends LedgerEntry {
  hash: string
  prev: string
  /** 이번 실행에서 붙은 블록이면 커밋 순서(0부터), 아니면 -1 */
  fresh: number
}

export interface Run {
  rows: Row[]
  passed: Row[]
  /** 순위순 */
  ranked: Row[]
  blocks: Block[]
  detHash: string
  counts: { candidates: number; blocked: number; capped: number; committed: number }
}

const r1 = (v: number) => Math.round(v * 10) / 10

export const hex8 = (h: number) => '0x' + h.toString(16).padStart(8, '0')

export function djb2(str: string) {
  let h = 5381
  for (let i = 0; i < str.length; i++) h = ((h << 5) + h + str.charCodeAt(i)) >>> 0
  return h
}

export function rawScore(c: Candidate) {
  const a = c.axes
  return r1(a.info * WEIGHTS.info + a.dep * WEIGHTS.dep + a.ev * WEIGHTS.ev + a.ddl * WEIGHTS.ddl + a.irr * WEIGHTS.irr)
}

/** 전체 그래프(기존 + 후보) 위상순서 — Kahn, 동점은 id 오름차순 */
function topoIndex(): Record<string, number> {
  const nodes = [...PRIOR.map((p) => ({ id: p.id, deps: p.deps })), ...CANDIDATES.map((c) => ({ id: c.id, deps: c.deps }))]
  const indeg: Record<string, number> = {}
  const out: Record<string, string[]> = {}
  for (const n of nodes) {
    indeg[n.id] = 0
    out[n.id] = []
  }
  for (const n of nodes)
    for (const d of n.deps) {
      if (!out[d]) continue
      out[d].push(n.id)
      indeg[n.id]++
    }
  const ready = nodes.filter((n) => indeg[n.id] === 0).map((n) => n.id)
  const order: string[] = []
  while (ready.length) {
    ready.sort()
    const cur = ready.shift() as string
    order.push(cur)
    for (const t of out[cur]) if (--indeg[t] === 0) ready.push(t)
  }
  return Object.fromEntries(order.map((id, i) => [id, i]))
}

export function computeRun(): Run {
  const states = Object.fromEntries(PRIOR.map((p) => [p.id, p.state]))
  const topo = topoIndex()
  let slot = 0
  const rows: Row[] = CANDIDATES.map((c, index) => {
    const unmet = c.deps.filter((d) => states[d] !== 'decided')
    const pass = unmet.length === 0
    const raw = rawScore(c)
    const score = r1(raw + c.mod)
    const capped = c.axes.irr >= CAP_THRESHOLD && score > CAP_VALUE
    const eff = pass ? (capped ? CAP_VALUE : score) : -1
    return { c, index, pass, unmet, raw, score, capped, eff, topo: topo[c.id], rank: 0, slot: pass ? slot++ : -1, tie: false, outcome: 'blocked', ledger: null }
  })
  const passed = rows.filter((r) => r.pass)
  const ranked = [...passed].sort((A, B) => B.eff - A.eff || A.topo - B.topo || (A.c.id < B.c.id ? -1 : 1))
  ranked.forEach((r, i) => {
    r.rank = i + 1
    r.tie = ranked.some((o) => o !== r && o.eff === r.eff)
    r.outcome = i < COMMIT_N ? 'committed' : 'queued'
  })

  const sig = [...rows]
    .sort((A, B) => (B.rank ? 1 : 0) - (A.rank ? 1 : 0) || A.rank - B.rank || A.index - B.index)
    .map((r) => `${r.c.id}:${r.eff}:${r.pass ? 1 : 0}:${r.capped ? 1 : 0}`)
    .join('|')
  const detHash = hex8(djb2(sig))

  // 원장: 기존 블록 + 상위 N 을 decided 로 append. 각 블록 해시 = djb2(prev|id|node|state)
  const entries: (LedgerEntry & { fresh: number })[] = LEDGER0.map((e) => ({ ...e, fresh: -1 }))
  ranked.slice(0, COMMIT_N).forEach((r, k) => {
    const id = `L-${String(LEDGER0.length + k + 1).padStart(3, '0')}`
    r.ledger = id
    entries.push({ id, node: r.c.id, state: 'decided', fresh: k })
  })
  let prev = hex8(0)
  const blocks: Block[] = entries.map((e) => {
    const hash = hex8(djb2(`${prev}|${e.id}|${e.node}|${e.state}`))
    const b = { ...e, hash, prev }
    prev = hash
    return b
  })

  return {
    rows,
    passed,
    ranked,
    blocks,
    detHash,
    counts: {
      candidates: rows.length,
      blocked: rows.length - passed.length,
      capped: passed.filter((r) => r.capped).length,
      committed: Math.min(COMMIT_N, passed.length),
    },
  }
}

/** 상호작용 선택 — 후보 토큰 또는 원장 블록 */
export type Selection = { kind: 'token'; index: number } | { kind: 'block'; index: number } | null
