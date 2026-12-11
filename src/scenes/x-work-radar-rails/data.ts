// Work Radar · 두 레일 — 색 · 타임라인 · 레이아웃 상수(글자는 copy.ts). 성과 수치 없음.

/** 앰비언트 루프 주기(초). 0–PERIOD 첫 사이클이 히어로 시퀀스. */
export const PERIOD = 8

export const COLORS = {
  bg: '#050706',
  phosphor: '#d7d7d7',
  dim: '#8d8d8d',
  teal: '#4fe0c4',
  blue: '#4ab3cc',
  amber: '#d98a3d',
  red: '#ff4a3a',
  proposal: '#f2c48d',
}

/** 신호 소스 — 3D 글리프 모양과 범례가 1:1. */
export const SOURCES = [
  { key: 'calendar', glyph: '■', color: '#4ab3cc' },
  { key: 'pr', glyph: '◆', color: '#4fe0c4' },
  { key: 'notion', glyph: '▬', color: '#d7d7d7' },
  { key: 'worktree', glyph: '▲', color: '#7fb0c8' },
  { key: 'agent', glyph: '●', color: '#c9ad86' },
] as const

export const SIGNALS_PER_SOURCE = 16

/** 루프 내 이벤트 시각(tc, 초). D=결정 토큰, J=제안이 되는 job, X=한도에 걸려 kill 되는 job. */
export const TL = {
  dLift: 0.9,
  dGo: 1.25,
  dWait: 2.7,
  dPass: 3.45,
  dArrive: 4.4,
  dFade: 5.0,
  gate1: [3.2, 3.5, 3.95, 4.3] as const,

  jLift: 1.5,
  jGo: 1.85,
  jIn: 3.0,
  jOut: 4.95,
  jProp: 5.25,
  jWait: 6.3,
  jPass: 6.7,
  jArrive: 7.45,
  jFade: 7.85,
  gate2: [6.45, 6.75, 7.1, 7.5] as const,

  xLift: 2.0,
  xGo: 2.35,
  xIn: 3.5,
  xHit: 4.55,
  xDead: 5.3,

  /** 로그 행 등장 시각 */
  log: [3.1, 4.6, 5.0, 6.8] as const,
}

/** 월드 좌표 레이아웃(y-up). */
export const LAYOUT = {
  matrix: { x: -5.6, z: 0, size: 4.8 },
  gate: [1.7, 2.35, -1.2] as const,
  join: [0.45, 2.35, -1.2] as const,
  waitU: 0.6,
  box: { c: [1.1, 0.62, 3.0] as const, w: 1.7, h: 1.15, d: 1.7 },
  pads: [
    [5.6, 3.0, -3.4],
    [6.1, 2.35, -1.2],
    [5.6, 1.7, 1.0],
  ] as const,
  // 토큰이 떠오르는 사분면 지점
  qD: [-6.8, 0.1, -1.2] as const,
  qJ: [-4.5, 0.1, 1.1] as const,
  qX: [-6.6, 0.1, 1.4] as const,
}
