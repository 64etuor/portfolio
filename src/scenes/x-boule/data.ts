// Boule — Work Radar 의 agent governance 관제: 사실 · 배치 좌표 · 색.
// 사실은 gantt-cpm(p-radar: bounded 실행 timeout·cost cap·kill, MCP human-gate)과
// content/projects/work-radar.ts(SPEC·PLAN·TASK·SESSION·HANDOFF, readiness, ticker)에서만. 감사 번호는 연출용 값.

export type Vec3 = readonly [number, number, number]

export const BG = '#04070a'

export const PALETTE = {
  teal: '#4fe0c4',
  cyan: '#5ec8e0',
  amber: '#e6a64b',
  rust: '#e0644f',
  human: '#f3e7cf',
  idle: '#3c5560',
} as const

/** 권한 봉투(월드) — 중심 (0, y, 0), 크기 w×h×d. */
export const ENV = { w: 9, h: 3.8, d: 4.6, y: 1.9 } as const

/** 파이프라인: SPEC → PLAN → TASK → SESSION → HANDOFF. readiness 게이트는 SPEC→PLAN 사이. */
export const STAGE_X = [-3.3, -1.65, 0, 1.65, 3.3] as const
export const PIPE = { start: -4.0, end: 3.75, gateX: -2.48, y: 0.42, z: 0.7 } as const

/** 에이전트 — 이름은 copy.agents 와 같은 순서. stage = 행동 펄스가 떨어지는 단계. */
export interface AgentDef {
  home: Vec3
  stage: number
}
export const AGENTS: readonly AgentDef[] = [
  { home: [-3.05, 2.55, -0.85], stage: 0 },
  { home: [-1.45, 2.95, -0.2], stage: 1 },
  { home: [0.15, 2.45, -1.1], stage: 2 },
  { home: [1.7, 2.9, -0.35], stage: 3 },
  { home: [3.15, 2.35, -1.0], stage: 4 },
]
/** 봉투 밖 쓰기를 시도하는 에이전트(codex-runner — 외부 write 는 사람 승인 필요). */
export const ROGUE = 3

/** 이탈 시도: 접근점 → 봉투 앞벽 충돌점 → (승인 시) 바깥 목표. */
export const BREACH = {
  approach: [1.75, 3.4, 1.75] as Vec3,
  latch: [1.55, 3.3, 1.3] as Vec3,
  hit: [1.8, 3.45, ENV.d / 2] as Vec3,
  external: [2.4, 4.4, 4.6] as Vec3,
} as const

/** 사람 승인 노드(봉투 밖, 핸드오프 쪽) · kill 스위치 · 감사 로그 기둥. */
export const HUMAN: Vec3 = [6.6, 1.0, 4.4]
export const KILL_SWITCH: Vec3 = [-6.2, 0, 0.8]
export const LEDGER = { x: 7.9, z: -2.2, top: 3.3, gap: 0.13, slabs: 22, w: 0.82, d: 0.5 } as const
/** 씬 시작 전 쌓여 있던 감사 기록 수(표시 번호 기준). */
export const AUDIT0 = 412
/** 무승인 외부 쓰기 — fail-closed 라 항상 0. */
export const UNAPPROVED_WRITES = 0

export const CAM = {
  from: { pos: [-2.4, 8.2, 22.5] as Vec3, look: [1.2, 1.3, 0] as Vec3 },
  to: { pos: [0.6, 4.9, 15.9] as Vec3, look: [1.4, 1.5, 0] as Vec3 },
} as const
