// 타임라인 — 자동 재생 박자(초)와 진행도 → 부품별 진행도 매핑. 4.0초에 분해 상태로 정착.
// 분해(e) 진행도는 0..1 선형 값이고, 부품별 스태거·이징은 아래 함수가 입힌다.

import { easeInOutCubic, easeOutCubic, seg } from '../_host/three/helpers'

export const TIMELINE = {
  edges: [0, 1.0] as const, // 와이어프레임 등장
  solids: [0.35, 1.6] as const, // 솔리드 채움
  dims: [0.45, 1.25] as const, // 외형 치수
  explode: [1.3, 2.7] as const, // 분해(자동)
  labels: [2.2, 2.9] as const, // 콜아웃
  stats: [2.4, 3.0] as const, // 보조 수치
  camIntro: [0, 3.6] as const,
  settle: 4.0, // 정착 프레임(갤러리 스틸 4.2s)
  sway: 26, // 정착 후 카메라 흔들림 주기
  toggle: 1.2, // 조립/분해 토글 전환 길이(전 구간 기준)
  partSpan: 0.7, // 진행도 안의 부품 하나 구간(0..1)
}

const T = TIMELINE

export const autoExplode = (t: number) => seg(t, T.explode[0], T.explode[1])
/** 버튼 눌림 상태용 — 자동 재생이 향하는 목표. */
export const autoTarget = (t: number) => (t >= T.explode[0] ? 1 : 0)

export const edgesA = (t: number) => easeOutCubic(seg(t, T.edges[0], T.edges[1]))
export const solidsA = (t: number) => easeInOutCubic(seg(t, T.solids[0], T.solids[1]))
export const dimsA = (t: number) => easeOutCubic(seg(t, T.dims[0], T.dims[1]))
export const labelsA = (t: number) => easeOutCubic(seg(t, T.labels[0], T.labels[1]))
export const statsA = (t: number) => easeOutCubic(seg(t, T.stats[0], T.stats[1]))

/** 부품 하나의 분해 진행도. delay ∈ [0, 0.3]. */
export const partK = (e: number, delay: number) => easeInOutCubic(seg(e, delay, delay + T.partSpan))

/** 카메라 인트로(1→0)와 정착 후 흔들림. */
export const camIntro = (t: number) => 1 - easeInOutCubic(seg(t, T.camIntro[0], T.camIntro[1]))
export function swayAt(t: number) {
  const a = Math.max(0, t - T.settle)
  return Math.sin((a / T.sway) * Math.PI * 2) * Math.min(1, a / 3)
}
