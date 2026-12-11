// 순수 함수 — 궤도 · 링크 곡선 · 조각 경로 · 코어 적층 · 선택 리듀서. three.js · DOM · 시간 없음.

import { CORE_LAYERS, LINK, ORBIT } from './data'

export interface Vec3 {
  x: number
  y: number
  z: number
}

/** 기울어진 궤도 링 위의 점(코어 중심 원점). */
export function orbitPoint(angle: number, out: Vec3): Vec3 {
  const z0 = Math.sin(angle) * ORBIT.r
  out.x = Math.cos(angle) * ORBIT.r
  out.y = -Math.sin(ORBIT.tilt) * z0
  out.z = Math.cos(ORBIT.tilt) * z0
  return out
}

/** 코어(a) → 모듈(b) 아치 곡선(2차 베지어, 중간점을 위로 들어 올림). */
export function linkPoint(a: Vec3, b: Vec3, s: number, out: Vec3): Vec3 {
  const cx = (a.x + b.x) / 2
  const cy = (a.y + b.y) / 2 + LINK.lift
  const cz = (a.z + b.z) / 2
  const u = 1 - s
  out.x = u * u * a.x + 2 * u * s * cx + s * s * b.x
  out.y = u * u * a.y + 2 * u * s * cy + s * s * b.y
  out.z = u * u * a.z + 2 * u * s * cz + s * s * b.z
  return out
}

/** 조각 경로: 시작점 → 코어 도착점, 이동 중간에 나선 축으로 휘어 감겨 들어간다. */
export function fragmentPoint(start: Vec3, swirl: Vec3, target: Vec3, e: number, out: Vec3): Vec3 {
  const bend = Math.sin(Math.PI * e) * 2.2 * (1 - e * 0.5)
  out.x = start.x + (target.x - start.x) * e + swirl.x * bend
  out.y = start.y + (target.y - start.y) * e + swirl.y * bend + Math.sin(Math.PI * e) * 0.6
  out.z = start.z + (target.z - start.z) * e + swirl.z * bend
  return out
}

/** 코어 층 k 의 출현도 0..1 — 흡수 비율에 따라 아래층부터 쌓인다. 바닥층은 처음부터 희미하게 있다. */
export function coreLayer(k: number, absorbed: number): number {
  const v = absorbed * CORE_LAYERS - k + 0.6
  const x = v < 0 ? 0 : v > 1 ? 1 : v
  return k === 0 ? 0.35 + 0.65 * x : x
}

/** 선택 리듀서: 같은 모듈 다시 클릭 · 빈 곳 클릭 → 해제(-1). */
export function nextSelection(current: number, hit: number): number {
  if (hit < 0 || hit === current) return -1
  return hit
}
