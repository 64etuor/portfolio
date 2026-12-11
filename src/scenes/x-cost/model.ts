// x-cost 순수 모델 — 탑 배치(기준/분해/재적층 높이), 지수 계산, 항목 선택 리듀서. three·DOM·시간 없음.

import { lerp } from '../_host/math'
import { INDEX_BASE, LINES } from './data'

// ── 배치(월드 단위) ──
export const W = 1.5 // 탑 단면 한 변
export const H = 4.2 // 기준 높이(지수 100)
export const U = H / INDEX_BASE // 지수 1 의 높이
export const GAP = 0.2 // 분해 때 판 사이 간격
export const STACK_GAP = 0.012 // 재적층 후 판 사이 틈

/** 기준 탑에서 판 i 의 바닥 높이. */
export const GHOST_Y: readonly number[] = LINES.map((_, i) => LINES.slice(0, i).reduce((a, r) => a + r.base * U, 0))
/** 재적층 후 판 i 의 바닥 높이(0 인 항목은 틈 없이 사라짐). */
export const AFTER_Y: readonly number[] = LINES.map((_, i) => LINES.slice(0, i).reduce((a, r) => a + r.after * U + (r.after > 0 ? STACK_GAP : 0), 0))
/** 재적층 후 탑 높이. */
export const AFTER_H = LINES.reduce((a, r) => a + r.after * U + (r.after > 0 ? STACK_GAP : 0), 0)

/** 항목 절감률(%) — 0..100. */
export const cutPct = (i: number) => Math.round((1 - LINES[i].after / LINES[i].base) * 100)

export type SlabFrame = {
  /** 판 바닥 높이 */
  y: number
  /** 남는 몫 높이 */
  keptH: number
  /** 남은 낭비분 높이(소산 중 위에서부터 줄어듦) */
  wasteH: number
}

/** 판 i 의 순간 모양 — explode: 분해 0..1, dissolve: 낭비분 소산 0..1, restack: 재적층 0..1. */
export function slabFrame(i: number, explode: number, dissolve: number, restack: number): SlabFrame {
  const r = LINES[i]
  const exploded = GHOST_Y[i] + i * GAP * explode
  return { y: lerp(exploded, AFTER_Y[i], restack), keptH: r.after * U, wasteH: (r.base - r.after) * U * (1 - dissolve) }
}

/** 소산 진행도 배열 → 현재 운영경비 지수. */
export const indexAt = (dissolve: ArrayLike<number>) => LINES.reduce((a, r, i) => a + r.after + (r.base - r.after) * (1 - (dissolve[i] ?? 0)), 0)

// ── 항목 선택(호버 · 클릭 고정) ──
export type Pick = { hover: number; lock: number }
export type PickEvent = { type: 'hover'; i: number } | { type: 'leave' } | { type: 'click'; i: number }

export const PICK0: Pick = { hover: -1, lock: -1 }

export function pickReduce(s: Pick, e: PickEvent): Pick {
  if (e.type === 'hover') return s.hover === e.i ? s : { ...s, hover: e.i }
  if (e.type === 'leave') return { ...s, hover: -1 }
  // 같은 판을 다시 누르거나 빈 곳을 누르면 해제
  return { ...s, lock: e.i === s.lock || e.i < 0 ? -1 : e.i }
}

/** 강조할 항목 — 고정이 우선. 없으면 -1. */
export const activeOf = (s: Pick) => (s.lock >= 0 ? s.lock : s.hover)
