// x-robot-teach — 스팟 용접 교시 프로그램 PROG[SPOT_WLD] 의 사실: 로봇 치수 · 교시점 · TP 라인 · 용접 조건.
// 이랜텍 생산라인(로봇티칭). [확인필요] 좌표·용접조건은 robot-pendant 에서 옮긴 예시값(실측 아님).

export const BG = '#05070a'

export type Six = [number, number, number, number, number, number]

/** 6축 링크 치수(씬 1 = 1000mm). j2 = 어깨(a1, h0) · 상완 l2 · 전완 l3a+l3b · 손목→플랜지 d6 · 플랜지→TCP gun */
export const ARM = { h0: 0.55, a1: 0.15, l2: 0.85, l3a: 0.45, l3b: 0.35, d6: 0.1, gun: 0.5 } as const

/** 서보 건 — j6 좌표(X = 공구축, +Y = 요크 쪽). TCP 는 x = ARM.gun. */
export const GUN = { open: 0.07, lowerTip: 0.522, yokeX: 0.57, yokeY: 0.22 } as const

/** 공작물 — 로봇 둘레 호(弧) 위 2겹 플랜지 + 세로 벽, 지그 위에 클램프 */
export const PART = { rIn: 1.18, rOut: 1.42, top: 0.62, sheet: 0.01, wallBottom: 0.3, half: 28 } as const

export type PointKind = 'via' | 'spot' | 'home'

export interface Polar {
  /** 로봇 축에서의 수평 거리 */
  r: number
  /** 방위각(도) — 월드 (r·cos a, y, r·sin a) */
  a: number
  y: number
}

export interface TaughtPoint {
  /** 펜던트 표기 */
  id: string
  kind: PointKind
  /** 공구 수직 자세로 IK 를 푸는 TCP 점 */
  at: Polar
  /** 손목 롤 오프셋(rad) [q4, q6] — 공구 자세가 상관없는 대기점만 */
  roll?: [number, number]
}

/** 실행 순서: P[1] 플랜지 끝 바깥 접근 → P[2..4] 스팟(건이 플랜지를 따라 미끄러짐) → P[5] 반대 끝으로 빠짐 → HOME(높이 — 요크가 플랜지를 넘는다) */
export const POINTS: readonly TaughtPoint[] = [
  { id: 'P[1]', kind: 'via', at: { r: 1.3, a: 42, y: 0.62 } },
  { id: 'P[2]', kind: 'spot', at: { r: 1.3, a: 18, y: PART.top } },
  { id: 'P[3]', kind: 'spot', at: { r: 1.3, a: 0, y: PART.top } },
  { id: 'P[4]', kind: 'spot', at: { r: 1.3, a: -18, y: PART.top } },
  { id: 'P[5]', kind: 'via', at: { r: 1.3, a: -42, y: 0.62 } },
  { id: 'HOME', kind: 'home', at: { r: 0.6, a: 10, y: 1.3 }, roll: [0.25, -0.5] },
]

export const HOME = 5

/** 스팟 용접 스케줄(SD) — 가압력 kN · 전류 kA · 통전 cyc */
export interface WeldSchedule {
  sd: number
  force: number
  current: number
  cyc: number
}

export const WELD: Partial<Record<number, WeldSchedule>> = {
  1: { sd: 1, force: 2.45, current: 9.6, cyc: 14 },
  2: { sd: 2, force: 1.9, current: 7.8, cyc: 9 },
  3: { sd: 1, force: 2.45, current: 9.4, cyc: 14 },
}

/** TP 프로그램 라인(코드 글자는 그대로, 주석은 copy.lines 같은 순서) */
export const LINES: readonly string[] = [
  'J P[1] 30% FINE',
  'L P[2] 400mm/sec FINE',
  '  SPOT[SD=1,P=1,t=1]',
  'L P[3] 400mm/sec FINE',
  '  SPOT[SD=2,P=1,t=2]',
  'L P[4] 400mm/sec FINE',
  '  SPOT[SD=1,P=1,t=3]',
  'J P[5] 30% FINE',
  'J PR[1:HOME] 60% FINE',
  '[END]',
]

export const PROG = { name: '/PROG  SPOT_WLD', tag: 'SPOT_WLD · UFRAME[1] · UTOOL[1]' } as const

export type Step = { k: 'move'; to: number; line: number } | { k: 'weld'; at: number; line: number } | { k: 'dwell'; line: number }

/** 한 사이클의 실행 단계(길이는 timeline.ts TIMELINE.program.dur 같은 순서) */
export const STEPS: readonly Step[] = [
  { k: 'move', to: 0, line: 0 },
  { k: 'move', to: 1, line: 1 },
  { k: 'weld', at: 1, line: 2 },
  { k: 'move', to: 2, line: 3 },
  { k: 'weld', at: 2, line: 4 },
  { k: 'move', to: 3, line: 5 },
  { k: 'weld', at: 3, line: 6 },
  { k: 'move', to: 4, line: 7 },
  { k: 'move', to: HOME, line: 8 },
  { k: 'dwell', line: 9 },
]
