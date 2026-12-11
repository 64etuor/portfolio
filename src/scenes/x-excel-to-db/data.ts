// 공정 데이터 관리 시스템 — 수치 · 레이아웃 · 타임라인 상수(글자는 copy.ts).
// 성과 수치는 content/projects/process-data.ts 의 metrics 만 사용한다.

/** DB 테이블 슬랩(아래 → 위). tiles = 그 테이블로 흘러드는 시트 아틀라스 인덱스(4×2). 이름은 copy.ts slabs. */
export const SLABS: Array<{ tiles: number[] }> = [{ tiles: [0] }, { tiles: [1] }, { tiles: [2] }, { tiles: [3] }, { tiles: [4, 5] }, { tiles: [6, 7] }]

// ── 타임라인(초) ──
export const T = {
  flyStart: 1.5, // 첫 시트 출발
  flyDur: 1.45,
  validate: 4.15, // 검증 스윕 시작
  dash: 5.0, // 대시보드 등장
  dial: 5.55, // 451 다이얼 스윕
  dialEnd: 7.0,
  ambient: 7.5, // 이후 앰비언트 루프
} as const

export const SAVED_MIN = 451
export const DAY_MIN = 1440

// ── 레이아웃 ──
export const N_MAIN = 360 // 6 슬랩 × 60 타일
export const N_EXTRA = 72 // 앰비언트 트리클(게이트웨이 갱신)
export const COLS = 10
export const ROWS = 6
export const SLAB_GAP = 0.66
export const SLAB_Y0 = -1.7
export const CELL_W = 0.46
export const CELL_D = 0.34
export const TILE_SCALE = 0.42
export const SHEET_W = 1
export const SHEET_H = 0.71
