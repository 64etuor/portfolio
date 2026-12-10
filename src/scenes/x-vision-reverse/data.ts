// 비전 검사 · 셀 역삽 검출 — 레이아웃 · 타임라인 상수(글자는 copy.ts).
// 사실 출처: content/projects/idle-equipment.ts, content/profile.ts(idle-equipment-2212), coverLetter.ts
// (은성에스아이티 배터리팩 라인 역삽 비전 검사 · 이랜텍 유휴 비전 M/C 4대 재활용)

/** 하단 결과 줄 — 등장 시각(초). 글자는 copy.ts lines. */
export const HUD_LINE_AT = [5.3, 6.1]

export const OK_LABEL = '+ OK'

/** 유휴 비전 M/C 4대 역할 (좌→우). */
export const MACHINES: Array<{ no: string; kind: 'kit' | 'insert' | 'battery' | 'spare' }> = [
  { no: 'M/C 1', kind: 'kit' },
  { no: 'M/C 2', kind: 'insert' },
  { no: 'M/C 3', kind: 'battery' },
  { no: 'M/C 4', kind: 'spare' },
]

// ── 셀 배열 ──
export const COLS = 9
export const ROWS = 5
export const PITCH = 0.205
export const CELL_R = 0.09
export const CELL_H = 0.65
export const TRAY_TOP = 0.07
export const CELL_TOP = TRAY_TOP + CELL_H
/** 역삽 셀 위치. */
export const REV_COL = 6
export const REV_ROW = 1
/** "+ OK" DOM 라벨을 붙일 셀 (col,row). */
export const OK_CELLS: Array<[number, number]> = [
  [1, 3],
  [3, 0],
  [4, 4],
]

export const cellX = (c: number) => (c - (COLS - 1) / 2) * PITCH
export const cellZ = (r: number) => (r - (ROWS - 1) / 2) * PITCH

/** 머신 배치 x (M/C 3 = 원점, 배터리 트레이). */
export const MACHINE_X = [-7.4, -3.7, 0, 3.7]

// ── 타임라인(초) ──
export const T = {
  barStartX: -0.62,
  barEndX: 1.02,
  lockAt: 2.8,
  resumeAt: 4.0,
  sweepEnd: 4.5,
  liftAt: 4.0,
  liftEnd: 5.2,
  goneAt: 6.4,
  wideAt: 7.0,
  ambientStart: 7.6,
  ambientPeriod: 3.6,
}
