// x-mrp — 카메라 길: 바퀴 시각 u → 위치 · 시선. 열쇠 시각은 TIMELINE 박자, 좌표만 여기서 정한다.
// 주인공 팩 근접 → 시간 바닥 → 셀 결품 근접 → 페깅을 따라 MPS 로 → 해결 → 전경 → 다시 팩(루프).

import { clamp } from '../_host/math'
import { TIMELINE } from './timeline'

type V3 = readonly [number, number, number]

/** 카메라 열쇠 — [바퀴 시각, 위치, 시선]. 첫 · 끝이 같아 루프가 이어진다. */
const HERO_CAM: [V3, V3] = [
  [3.9, 4.4, 5.6],
  [0.8, 2.12, -0.6],
]
const OVER_CAM: [V3, V3] = [
  [-0.2, 13.0, 9.1],
  [-0.25, 0, -0.05],
]
/** 결품 근접 — 페깅 사슬(셀 → 모듈 → 팩 → MPS)이 예외 카드 왼쪽에 들도록 시선을 오른쪽으로 비킨다 */
const CLIMAX: [V3, V3] = [
  [0.2, 6.5, 3.9],
  [-0.05, 0.1, -1.35],
]
const CAM_KEYS: [number, V3, V3][] = [
  [0, ...HERO_CAM],
  [TIMELINE.travel.start - 0.2, [2.8, 4.6, 6.0], [0.7, 2.1, -0.6]],
  [TIMELINE.level[0], [-0.55, 9.6, 6.4], [-0.65, 0, -0.45]],
  [TIMELINE.level[2], [-0.85, 9.7, 7.0], [-0.95, 0, 0.0]],
  [TIMELINE.exception[0], ...CLIMAX],
  // 페깅이 MPS 로 오르는 동안 시선도 기둥 쪽으로 반 걸음
  [TIMELINE.peg[1], [0.4, 6.8, 3.5], [0.1, 0.2, -1.6]],
  [TIMELINE.resolve[1], ...CLIMAX],
  [TIMELINE.hold, ...OVER_CAM],
  [TIMELINE.out[0], [-0.25, 12.6, 8.9], [-0.25, 0, 0.0]],
  [TIMELINE.cycle, ...HERO_CAM],
]
/** 비균일 캣멀롬 접선 + 에르미트 — 열쇠 사이 속도가 이어진다(첫 · 끝은 멈춤) */
export function camAt(u: number, out: number[]) {
  const K = CAM_KEYS
  let i = 0
  while (i < K.length - 2 && u > K[i + 1][0]) i++
  const [t0, p0, a0] = K[i]
  const [t1, p1, a1] = K[i + 1]
  const h = t1 - t0
  const s = clamp((u - t0) / h, 0, 1)
  const s2 = s * s
  const s3 = s2 * s
  const h00 = 2 * s3 - 3 * s2 + 1
  const h10 = s3 - 2 * s2 + s
  const h01 = -2 * s3 + 3 * s2
  const h11 = s3 - s2
  const tan = (j: number, c: number, sel: 1 | 2) => {
    if (j <= 0 || j >= K.length - 1) return 0
    return (K[j + 1][sel][c] - K[j - 1][sel][c]) / (K[j + 1][0] - K[j - 1][0])
  }
  for (let c = 0; c < 3; c++) {
    out[c] = h00 * p0[c] + h10 * h * tan(i, c, 1) + h01 * p1[c] + h11 * h * tan(i + 1, c, 1)
    out[c + 3] = h00 * a0[c] + h10 * h * tan(i, c, 2) + h01 * a1[c] + h11 * h * tan(i + 1, c, 2)
  }
}
