// 세계의 한 점에 HTML 층을 붙인다 — 전화기 옆 연락 카드. 엔진이 매 프레임 자리(transform)만 옮기고,
// 다가가 있거나(다른 물건 앞) 점이 화면 밖이면 data-on="0" 으로 알린다(나타나고 사라지는 건 CSS 가 맡는다).
import * as THREE from 'three'
import type { Ctx } from './ctx'

/** onAway — 점이 화면 밖으로 나가거나 물건 앞으로 다가갔을 때(보이던 것이 걷힐 때) 한 번 */
export function createPin(ctx: Ctx, el: HTMLElement | null | undefined, point: THREE.Vector3, onAway?: () => void) {
  const { camera } = ctx
  const p = new THREE.Vector3()
  let last = ''
  let on = ''
  return {
    step() {
      if (!el) return
      p.copy(point).project(camera)
      const x = (p.x * 0.5 + 0.5) * ctx.vw
      const y = (-p.y * 0.5 + 0.5) * ctx.vh
      const seen = !ctx.zone && p.z < 1 && x > -40 && x < ctx.vw + 40 && y > -40 && y < ctx.vh + 40 ? '1' : '0'
      if (seen !== on) {
        if (on === '1' && seen === '0') onAway?.()
        el.dataset.on = on = seen
      }
      const t = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      if (t !== last) el.style.transform = last = t
    },
  }
}
