// 창고물류 이관 — 자동 재생 비트(초)와 위상 함수. ~3.9s 에 개선 후 프레임으로 정착(갤러리 스틸 4.2s).

import { easeInOutCubic, easeOutCubic, loopT, seg } from '../_host/three/helpers'

export const TIMELINE = {
  /** HUD 제목 · 창고 라벨 페이드인. */
  intro: [0, 0.7] as [number, number],
  /** 개선 전 정체 — 과잉 적치 맥동, 부족 칸 경고. */
  stagnant: [0, 0.9] as [number, number],
  /** 블렌드 0 → 1: 바닥 적치 → 제조 과잉 순으로 컨베이어를 타고 영업창고 · 출하로. */
  blend: [0.8, 3.6] as [number, number],
  /** 카메라: 넓은 사선 → 정면 쪽으로 다가온다. */
  camIn: [0, 3.9] as [number, number],
  /** 정착 프레임(감속 모션 · 스틸). */
  settle: 3.9,
  /** 정착 후 카메라 궤도 주기. */
  orbit: 32,
}

/** 자동 타임라인의 블렌드 p(선형 — 상자별 시차가 이징을 만든다). */
export const autoBlend = (t: number) => seg(t, TIMELINE.blend[0], TIMELINE.blend[1])

/** 카메라 다가옴 0..1. */
export const camIn = (t: number) => easeInOutCubic(seg(t, TIMELINE.camIn[0], TIMELINE.camIn[1]))

/** 정착 후 궤도 각(rad) — 정착 직후 0 에서 부드럽게 시작. */
export function orbitYaw(t: number) {
  if (t <= TIMELINE.settle) return 0
  const ramp = seg(t, TIMELINE.settle, TIMELINE.settle + 3)
  return Math.sin((loopT(t - TIMELINE.settle, TIMELINE.orbit) / TIMELINE.orbit) * Math.PI * 2) * 0.2 * ramp
}

export const introIn = (t: number) => easeOutCubic(seg(t, TIMELINE.intro[0], TIMELINE.intro[1]))

/** 블렌드 p 에서 파생되는 단계. */
export const flowIn = (p: number) => easeInOutCubic(seg(p, 0.45, 1))
export const heroIn = (p: number) => easeOutCubic(seg(p, 0.5, 1))
export const zoneIn = (p: number) => easeInOutCubic(seg(p, 0.6, 1))
/** 바닥 적치가 빠지기 시작하면 경고색이 식는다. */
export const alarmOut = (p: number) => easeInOutCubic(seg(p, 0, 0.5))
