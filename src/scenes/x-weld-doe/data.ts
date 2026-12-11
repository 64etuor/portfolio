// 타임라인 — profile.ts line-innovation-2211 기준.

export const TL = {
  hornLift: [1.3, 2.4] as const, // 혼 상승·페이드
  ripFade: [1.4, 2.7] as const,
  runs: [0.9, 2.7] as const, // DOE 런 등장
  fit: [2.5, 4.5] as const, // 곡면 적합
  descent: [4.5, 6.4] as const, // 경사 하강 → 최적 창
  opt: [6.1, 7.0] as const,
  cost: [6.3, 7.3] as const,
  ambient: 7.5,
  loop: 24, // 앰비언트 주기(초)
}

export const BG = '#060508'
