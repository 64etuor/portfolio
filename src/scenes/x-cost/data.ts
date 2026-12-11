// x-cost 도메인 사실 — 은성 생산관리 운영경비(OPEX) 원가 항목(gantt-cpm COMPANIES 'eun' · profile.ts).
// 정본: 조달단가 재협상 + 라인 운영구조 재설계로 운영경비 −85%(지수 100 → 15), 비전검사로 0불량.
// 항목별 base/after 는 예시 지수(합계 100 → 15 만 실적). 글자는 copy.ts 의 lines 와 같은 순서.

export type CostLine = { readonly base: number; readonly after: number }

/** 아래 → 위 적층 순서. base: 기준 지수, after: 절감 후 지수. */
export const LINES: readonly CostLine[] = [
  { base: 38, after: 6 }, // 재료비 · 조달단가
  { base: 22, after: 4 }, // 직접 공수
  { base: 12, after: 2 }, // 자재 · 소모품
  { base: 10, after: 1 }, // 재고 유지비
  { base: 11, after: 0 }, // 불량 · 재작업 · 폐기 — 비전검사 0불량
  { base: 7, after: 2 }, // 간접 · 운영
] as const

/** 운영경비 지수 기준 / 절감 후(실적 −85%). */
export const INDEX_BASE = 100
export const INDEX_AFTER = 15

export const BG = '#05070a'
