// 작업실 세트의 치수 — 단위는 cm. 여러 물건(책상 위 · 벽 · 창)이 함께 맞추는 자리만 둔다.

export const DESK_Y = 74
/** 책상 왼 · 오른 끝(x) — 왼쪽은 클립보드와 그 옆 홀로그램 투영기 자리만큼 넓다 */
export const DESK_L = -146
export const DESK_R = 98
/** 전체 이력서 더미 — 한 장 이력서(종이 자리)에서 오른쪽으로 떨어진 거리 */
/** 프린터 출구 축에서 전체 이력서 더미까지(x, 왼쪽이 −) — 한 장 이력서는 나와서 이 더미 위에 얹힌다 */
export const STACK_DX = -24.5
/** 머그 자리 — 프린터 옆의 전체 이력서 더미를 피해 앞쪽으로 */
export const MUG = { x: 72, z: 37 }
/** 뒷벽의 창(구멍) — 가운데 · 크기(cm) */
export const WIN = { x: 148, y: 160, w: 54, h: 82 }

/** 화면 모서리 반지름 — 유리 테(lip)의 구멍 · 페이지가 켜질 구멍 · iframe 모서리가 모두 이 값을 쓴다(어긋나면 모서리로 뒤가 비친다). */
export const SCREEN_R = 1.2
export const SCREEN_W = 22.4
export const SCREEN_R_FRAC = SCREEN_R / SCREEN_W
