// 글자는 copy.ts — 여기는 태그 · 색 · 수치만 (copy.ts 의 배열과 같은 순서)

export const NAV_TABS = [
  { id: 'overview', tag: 'OVW' },
  { id: 'line1', tag: 'SKILL' },
  { id: 'quality', tag: 'KPI' },
  { id: 'alarms', tag: 'ALM' },
  { id: 'history', tag: 'HIST' },
  { id: 'scmtf', tag: 'TF-SCM' },
] as const

export type TabId = (typeof NAV_TABS)[number]['id']

export interface PvDef {
  tag: string
  base: number
  unit: string
  cls: string
  dir: string
  track?: 'risk'
}

export const PV_DEFS: readonly PvDef[] = [
  { tag: 'PV-101', base: 100, unit: '%', cls: 'good', dir: 'up' },
  { tag: 'PV-102', base: 94, unit: '%', cls: 'good', dir: 'up' },
  { tag: 'PV-103', base: 90, unit: '%', cls: 'good', dir: 'up' },
  { tag: 'PV-104', base: 100, unit: '%', cls: 'good', dir: 'up' },
  { tag: 'PV-105', base: 4, unit: '', cls: 'warn', dir: 'def', track: 'risk' },
]

export const SP_COLORS = ['#21d07a', '#ffd23f', '#39d6ff', '#21d07a'] as const

export interface AlarmEvent {
  sev: string
  ts: string
  desc: string
  st: 'ALM' | 'ACK' | 'RTN'
  age: number
}

export const ALM_POOL = [
  { sev: '#ff3b3b', ts: 'P0', st: 'ALM' },
  { sev: '#ffb020', ts: 'P1', st: 'ACK' },
  { sev: '#39b6ff', ts: 'P2', st: 'RTN' },
  { sev: '#39b6ff', ts: 'P3', st: 'RTN' },
  { sev: '#21d07a', ts: 'P4', st: 'RTN' },
  { sev: '#21d07a', ts: 'P5', st: 'RTN' },
  { sev: '#39b6ff', ts: 'MT', st: 'RTN' },
  { sev: '#21d07a', ts: 'TF', st: 'RTN' },
] as const satisfies readonly Omit<AlarmEvent, 'age' | 'desc'>[]

export const IO_KINDS = ['I', 'I', 'I', 'Q', 'I', 'I', 'M', 'I', 'Q', 'I', 'M', 'I'] as const

export const SW_KINDS = ['M', 'M', 'I', 'I', 'I', 'Q'] as const

export const Q_DELTAS = ['+17% TURN KPI', 'TF LEAD', 'INVENTORY ACCURACY', 'WH STANDARD UP'] as const

export const SCM_AREA_CNT = [85, 72, 90, 88, 78] as const

export const SCM_PV_TAGS = ['PV-S01', 'PV-S02', 'PV-S03', 'PV-S04', 'PV-S05'] as const

export const TF_ITEM_STYLE = [
  { col: '#21d07a', sp: 'W -> RTN' },
  { col: '#21d07a', sp: 'W -> RTN' },
  { col: '#21d07a', sp: 'W -> RTN' },
  { col: '#21d07a', sp: 'W -> RTN' },
  { col: '#21d07a', sp: 'W -> RTN' },
  { col: '#21d07a', sp: 'W -> RTN' },
  { col: '#21d07a', sp: 'W -> RTN' },
  { col: '#21d07a', sp: 'KPI UP' },
] as const
