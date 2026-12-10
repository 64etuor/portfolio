// 물건 위 이름표 — 포인터가 올라간(메뉴로 밝힌) 것의 자리로 HTML 이름표를 옮긴다.
import * as THREE from 'three'
import type { Ctx } from './ctx'

export function createTag(ctx: Ctx) {
  const { opts, room, camera } = ctx
  const tagAt = new THREE.Vector3()

  return {
    step() {
      const tagZone = ctx.zone ? null : (ctx.highlighted ?? ctx.hover)
      if (!opts.tag) return
      if (tagZone) {
        if (tagZone === 'window') tagAt.copy(ctx.windowTop).project(camera)
        else if (tagZone === 'shelf') tagAt.copy(room.shelf.tagAt).project(camera)
        else if (tagZone === 'flag') tagAt.copy(room.flag.tagAt).project(camera)
        else if (tagZone === 'stack') tagAt.copy(room.stack.tagAt).project(camera)
        else {
          const s = room.surfaces[tagZone]
          s.anchor.updateWorldMatrix(true, false)
          tagAt
            .set(0, s.id === 'paper' ? s.h * 0.5 : s.h * 0.5 + 2, 0)
            .applyMatrix4(s.anchor.matrixWorld)
            .project(camera)
        }
        const x = (tagAt.x * 0.5 + 0.5) * ctx.vw
        const y = (-tagAt.y * 0.5 + 0.5) * ctx.vh
        opts.tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
        opts.tag.dataset.on = '1'
      } else opts.tag.dataset.on = '0'
    },
  }
}
