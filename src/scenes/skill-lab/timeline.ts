// 각 장의 세 동작을 이어 재생한다. 다음 회차 직전에 첫 자세로 복귀한다.
import { easeInOutCubic as ease, loopT, seg } from '../_host/three/helpers'
export const TIMELINE = { beat: 4, period: 12, settle: 6.35 }
export function phase(time: number) {
  const t = loopT(time, TIMELINE.period),
    step = Math.floor(t / TIMELINE.beat)
  const blend = (start: number, end: number) => ease(seg(t, start, end))
  const reset = 1 - blend(11.15, 12)
  return { t, step, a: blend(3.4, 5.6) * reset, b: blend(7.5, 9.4) * reset, reset, turn: Math.sin((Math.PI * t) / 6), pulse: Math.cos((Math.PI * t) / 6) }
}
export type Phase = ReturnType<typeof phase>
