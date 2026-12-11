// 순수 모델 — 토글 채널 리듀서(자동 재생 ↔ 사용자 전환)와 진행도에 따른 수치 보간.
// three · DOM · 시계 없음: 시각 t 는 인자로만 받는다.

import { seg } from '../_host/three/helpers'
import { METRICS, PART_COUNT } from './data'

/** 0..1 값 하나. 사용자가 건드리기 전엔 자동 재생 값을 따른다. */
export type Channel = { user: boolean; from: number; to: number; t0: number }

export const idleChannel = (): Channel => ({ user: false, from: 0, to: 0, t0: 0 })

/** 현재 값(선형). dur 은 0→1 전 구간 길이 — 남은 거리만큼 짧아진다. */
export function channelValue(ch: Channel, t: number, auto: number, dur: number): number {
  if (!ch.user) return auto
  const d = dur * Math.abs(ch.to - ch.from)
  if (d <= 0) return ch.to
  return ch.from + (ch.to - ch.from) * seg(t, ch.t0, ch.t0 + d)
}

/** 새 목표로 전환 — 현재 값에서 이어서 움직인다. */
export const retarget = (current: number, to: number, t: number): Channel => ({ user: true, from: current, to, t0: t })

export const channelTarget = (ch: Channel, auto: number) => (ch.user ? ch.to : auto)

/** 전환을 즉시 끝낸 채널(정지 프레임·reduced-motion 에서 상호작용할 때). */
export const settled = (ch: Channel): Channel => (ch.user ? { ...ch, from: ch.to } : ch)

export type Metrics = { parts: number; stats: number[] }

/** 양산 진행도 k(0..1, 이징 적용됨)에서의 수치 — 정수로 반올림. */
export function metricsAt(k: number): Metrics {
  const at = ([a, b]: readonly [number, number]) => Math.round(a + (b - a) * k)
  return { parts: at(PART_COUNT), stats: METRICS.map(at) }
}
