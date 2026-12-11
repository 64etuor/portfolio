// DB 모델링 씬의 순수 모델 — 컬럼 표기 해석, FK 관계 · 인접, 시트 열 띠(중복 판정), 선택 상태 리듀서.
// three · DOM · 시간 없음.

import { DOMAINS, SHEETS, TABLES, TOUR, type Domain } from './data'

export interface Column {
  name: string
  pk: boolean
  /** FK 대상 테이블 인덱스(없으면 -1). */
  fk: number
  fkName: string
}

export interface Table {
  index: number
  name: string
  domain: Domain
  domainIndex: number
  x: number
  z: number
  cols: Column[]
}

/** FK 하나 = N(자식) → 1(부모). */
export interface Relation {
  child: number
  parent: number
  column: string
}

/** 정규화 전 시트의 열 띠 한 장. */
export interface Strip {
  sheet: number
  /** 시트 안 열 순서. */
  slot: number
  /** 시트 열 개수. */
  slots: number
  table: number
  /** 같은 테이블이 다른 시트에도 있음. */
  dup: boolean
}

export interface DbModel {
  tables: Table[]
  relations: Relation[]
  /** 테이블별 관련 관계 인덱스. */
  relsOf: number[][]
  /** 테이블별 FK 로 이어진 이웃 테이블. */
  neighbors: number[][]
  /** 테이블별 참조당하는 수(← N). */
  refCount: number[]
  strips: Strip[]
  dupCount: number
  tour: number[]
  /** 도메인별 소속 테이블. */
  domainTables: number[][]
}

const parseColumn = (spec: string, byName: Map<string, number>): Column => {
  const [head, parent = ''] = spec.split('>')
  const [name, flag] = head.split(':')
  const fk = parent ? (byName.get(parent) ?? -1) : -1
  return { name, pk: flag === 'pk', fk, fkName: parent }
}

export function buildModel(): DbModel {
  const byName = new Map(TABLES.map((t, i) => [t.name, i]))
  const tables: Table[] = TABLES.map((t, i) => ({
    index: i,
    name: t.name,
    domain: t.domain,
    domainIndex: DOMAINS.indexOf(t.domain),
    x: t.x,
    z: t.z,
    cols: t.cols.map((c) => parseColumn(c, byName)),
  }))
  const relations: Relation[] = []
  for (const t of tables) for (const c of t.cols) if (c.fk >= 0) relations.push({ child: t.index, parent: c.fk, column: c.name })

  const relsOf = tables.map(() => [] as number[])
  const neighbors = tables.map(() => new Set<number>())
  const refCount = tables.map(() => 0)
  relations.forEach((r, i) => {
    relsOf[r.child].push(i)
    if (r.parent !== r.child) {
      relsOf[r.parent].push(i)
      neighbors[r.child].add(r.parent)
      neighbors[r.parent].add(r.child)
    }
    refCount[r.parent]++
  })

  const sheetsOf = tables.map(() => new Set<number>())
  SHEETS.forEach((s, si) => s.forEach((name) => sheetsOf[byName.get(name) ?? 0].add(si)))
  const strips: Strip[] = []
  SHEETS.forEach((s, si) =>
    s.forEach((name, slot) => {
      const table = byName.get(name) ?? 0
      strips.push({ sheet: si, slot, slots: s.length, table, dup: sheetsOf[table].size > 1 })
    }),
  )

  return {
    tables,
    relations,
    relsOf,
    neighbors: neighbors.map((s) => [...s]),
    refCount,
    strips,
    dupCount: strips.filter((s) => s.dup).length,
    tour: TOUR.map((n) => byName.get(n) ?? 0),
    domainTables: DOMAINS.map((d) => tables.filter((t) => t.domain === d).map((t) => t.index)),
  }
}

// ── 선택 상태(호버 · 클릭 고정) ──

export interface Selection {
  hover: number
  pinned: number
}

export const initialSelection = (): Selection => ({ hover: -1, pinned: -1 })

/** 포인터가 테이블 위(-1 = 빈 곳)로. */
export const hoverTable = (s: Selection, table: number): Selection => (s.hover === table ? s : { ...s, hover: table })

/** 클릭: 테이블이면 고정/해제 토글, 빈 곳이면 해제. */
export const clickTable = (s: Selection, table: number): Selection => ({ ...s, pinned: table < 0 || s.pinned === table ? -1 : table })

/** 사용자가 지금 비추는 테이블(-1 = 없음 → 자동 투어). */
export const activeTable = (s: Selection): number => (s.pinned >= 0 ? s.pinned : s.hover)
