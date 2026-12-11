// 타임라인 — 자동 재생 박자(초)와 진행도 → 부품별 진행도 매핑. 4.0초에 분해 + 양산 프레임으로 정착.
// 분해(e)·양산(p) 진행도는 0..1 선형 값이고, 부품별 스태거·이징은 아래 함수가 입힌다.

import { easeInOutCubic, easeOutCubic, seg } from '../_host/three/helpers'
import type { FastenerKind } from './data'

export const TIMELINE = {
  edges: [0, 1.0] as const, // 와이어프레임 등장
  solids: [0.35, 1.6] as const, // 솔리드 채움
  dims: [0.45, 1.25] as const, // 외형 치수
  explode: [1.3, 2.7] as const, // 분해(자동)
  labels: [2.2, 2.9] as const, // 콜아웃
  stats: [2.4, 3.0] as const, // 보조 수치
  prod: [2.7, 3.95] as const, // 프로토 → 양산(자동)
  camIntro: [0, 3.6] as const,
  settle: 4.0, // 정착 프레임(갤러리 스틸 4.2s)
  sway: 26, // 정착 후 카메라 흔들림 주기
  toggle: { explode: 1.2, prod: 1.5 }, // 토글 전환 길이(전 구간 기준)
  // 진행도 안의 박자(0..1)
  partSpan: 0.7,
  merge: [0.05, 0.5] as const,
  mergeStagger: 0.05,
  frameIn: [0.3, 0.6] as const,
  fold: [0.4, 0.92] as const,
  drop: [0, 0.35] as const,
  dropStagger: 0.006,
  add: [0.72, 0.97] as const,
  count: [0.1, 0.9] as const,
}

const T = TIMELINE

export const autoExplode = (t: number) => seg(t, T.explode[0], T.explode[1])
export const autoProd = (t: number) => seg(t, T.prod[0], T.prod[1])
/** 버튼 눌림 상태용 — 자동 재생이 향하는 목표. */
export const autoTargets = (t: number) => ({ explode: t >= T.explode[0] ? 1 : 0, prod: t >= T.prod[0] ? 1 : 0 })

export const edgesA = (t: number) => easeOutCubic(seg(t, T.edges[0], T.edges[1]))
export const solidsA = (t: number) => easeInOutCubic(seg(t, T.solids[0], T.solids[1]))
export const dimsA = (t: number) => easeOutCubic(seg(t, T.dims[0], T.dims[1]))
export const labelsA = (t: number) => easeOutCubic(seg(t, T.labels[0], T.labels[1]))
export const statsA = (t: number) => easeOutCubic(seg(t, T.stats[0], T.stats[1]))

/** 부품 하나의 분해 진행도. delay ∈ [0, 0.3]. */
export const partK = (e: number, delay: number) => easeInOutCubic(seg(e, delay, delay + T.partSpan))

/** 브래킷 i 가 프레임으로 빨려 들어가는 진행도. */
export const mergeK = (p: number, i: number) => easeInOutCubic(seg(p, T.merge[0] + i * T.mergeStagger, T.merge[1] + i * T.mergeStagger))
export const frameInK = (p: number) => easeOutCubic(seg(p, T.frameIn[0], T.frameIn[1]))
export const foldK = (p: number) => easeInOutCubic(seg(p, T.fold[0], T.fold[1]))
export const countK = (p: number) => easeInOutCubic(seg(p, T.count[0], T.count[1]))

/** 체결 나사 j(전체 순번)의 크기 배율과 번쩍임(0..1). */
export function fastenerK(kind: FastenerKind, p: number, j: number): { scale: number; flash: number } {
  if (kind === 'keep') return { scale: 1, flash: 0 }
  if (kind === 'drop') {
    const k = seg(p, T.drop[0] + j * T.dropStagger, T.drop[1] + j * T.dropStagger)
    return { scale: 1 - easeInOutCubic(seg(k, 0.4, 1)), flash: Math.sin(Math.PI * Math.min(1, k * 1.4)) }
  }
  const k = seg(p, T.add[0], T.add[1])
  return { scale: easeOutCubic(k), flash: Math.sin(Math.PI * k) }
}

/** 카메라 인트로(1→0)와 정착 후 흔들림. */
export const camIntro = (t: number) => 1 - easeInOutCubic(seg(t, T.camIntro[0], T.camIntro[1]))
export function swayAt(t: number) {
  const a = Math.max(0, t - T.settle)
  return Math.sin((a / T.sway) * Math.PI * 2) * Math.min(1, a / 3)
}
