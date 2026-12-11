// x-cost 타임라인 — 이름 붙은 비트(초)와 t → 진행도 함수. 4초 정착 프레임(settle)은 여기서 정한다.

import { easeInOutCubic, easeOutCubic, seg } from '../_host/three/helpers'

export const TIMELINE = {
  rise: [0.0, 1.05] as const, // 판이 아래부터 차례로 떠오름
  riseEach: 0.55,
  explode: [0.75, 1.55] as const, // 판 사이가 벌어짐(1원리 분해)
  names: [0.95, 1.6] as const,
  flag0: 1.2, // 낭비분 호박색 표시(판별 시차 flagStagger)
  flagStagger: 0.08,
  flagEach: 0.4,
  dis0: 1.75, // 낭비분 소산(판별 시차 disStagger)
  disStagger: 0.11,
  disEach: 0.8,
  restack: [2.85, 3.75] as const, // 남은 판이 내려앉아 재적층
  restackStagger: 0.05,
  ghost: [2.55, 3.6] as const, // 기준 탑 윤곽 · 치수 레일
  hero: [3.25, 3.9] as const,
  camera: [0, 3.9] as const,
  settle: 3.9,
  loop: 26, // 정착 후 앰비언트 카메라 주기
}

const T = TIMELINE
const riseSpan = T.rise[1] - T.rise[0] - T.riseEach

/** 판 i 의 등장 0..1 (아래부터). */
export const riseK = (t: number, i: number, n: number) => {
  const a = T.rise[0] + (n > 1 ? (i / (n - 1)) * riseSpan : 0)
  return easeOutCubic(seg(t, a, a + T.riseEach))
}
export const explodeK = (t: number) => easeInOutCubic(seg(t, T.explode[0], T.explode[1]))
export const flagK = (t: number, i: number) => easeOutCubic(seg(t, T.flag0 + i * T.flagStagger, T.flag0 + i * T.flagStagger + T.flagEach))
/** 낭비분 소산 시작 시각. */
export const disStart = (i: number) => T.dis0 + i * T.disStagger
export const dissolveK = (t: number, i: number) => easeInOutCubic(seg(t, disStart(i), disStart(i) + T.disEach))
/** 판 i 의 재적층 0..1 (아래부터 시차, 마지막 판이 restack[1] 에 끝남). */
export const restackK = (t: number, i: number, n: number) => {
  const each = T.restack[1] - T.restack[0] - (n - 1) * T.restackStagger
  const a = T.restack[0] + i * T.restackStagger
  return easeInOutCubic(seg(t, a, a + each))
}
export const namesK = (t: number) => easeOutCubic(seg(t, T.names[0], T.names[1]))
export const ghostK = (t: number) => easeOutCubic(seg(t, T.ghost[0], T.ghost[1]))
export const heroK = (t: number) => easeOutCubic(seg(t, T.hero[0], T.hero[1]))
export const cameraK = (t: number) => easeInOutCubic(seg(t, T.camera[0], T.camera[1]))

/** HUD 단계 0..3 — 적층 · 분해 · 낭비 제거 · 재적층. */
export const phase = (t: number) => (t < T.explode[0] + 0.15 ? 0 : t < T.dis0 ? 1 : t < T.restack[0] ? 2 : 3)
