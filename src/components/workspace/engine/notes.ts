// 턴테이블 위 음표 — HTML 층(Workspace 의 .notes)을 판 위 자리로 옮기고, 판이 실제로 울리는지(바늘이 내려앉았는지)를 알린다.
// 떠오르고 흩어지는 움직임은 CSS(opacity · transform)가 맡는다 — 3D 를 다시 그리지 않고, 메인 스레드가 막혀도 돈다.
import * as THREE from 'three'
import type { Ctx } from './ctx'

/** 판 가운데에서 음표가 피어나는 자리(cm) — 판 오른쪽(톤암 위)으로 비켜 — 이름표의 줄 · 알약(판 가운데 위)과 겹치지 않게 */
const FROM = new THREE.Vector3(11, 9, 0)

export function createNotes(ctx: Ctx) {
  const { opts, room, camera } = ctx
  const el = opts.notes
  const p = new THREE.Vector3()
  let last = ''
  let on = ''
  let play = ''
  return {
    step() {
      if (!el) return
      room.turntable.disc.getWorldPosition(p).add(FROM).project(camera)
      const x = (p.x * 0.5 + 0.5) * ctx.vw
      const y = (-p.y * 0.5 + 0.5) * ctx.vh
      // 다가가 있거나(다른 물건 앞) 판이 화면 밖이면 걷힌다(폰 — 책장이 화면 밖)
      const seen = !ctx.zone && p.z < 1 && x > -40 && x < ctx.vw + 40 && y > -40 && y < ctx.vh + 40 ? '1' : '0'
      if (seen !== on) el.dataset.on = on = seen
      const pl = room.turntable.needleDown ? '1' : '0'
      if (pl !== play) el.dataset.play = play = pl
      const t = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
      if (t !== last) el.style.transform = last = t
    },
  }
}
