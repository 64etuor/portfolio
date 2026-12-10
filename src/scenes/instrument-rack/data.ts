// 숫자 · 종류만 — 글자는 copy.ts 에 같은 순서로 둔다
export const LEDGER = [
  { base: 38, cut: 11 },
  { base: 22, cut: 7 },
  { base: 12, cut: 5 },
  { base: 10, cut: 3 },
  { base: 11, cut: 0 },
  { base: 7, cut: 4 },
] as const

export const STEPS = [
  { kind: 'baseline', si: '100', val: 100, drop: 0 },
  { kind: 'step', si: '①', val: 73, drop: 27 },
  { kind: 'step', si: '②', val: 51, drop: 22 },
  { kind: 'step', si: '③', val: 27, drop: 24 },
  { kind: 'step', si: '④', val: 15, drop: 12 },
  { kind: 'final', si: '=15', val: 15, drop: 0 },
] as const

export const LEVERS = ['LEVER ①', 'LEVER ②', 'LEVER ③', 'LEVER ④'] as const

export const INVENTORY_TONES = ['ok', 'ok', 'ok', 'amb'] as const
