// 물건 위 이름표 — 포인터가 올라간(메뉴로 밝힌) 것의 자리로 HTML 이름표를 옮긴다.
import * as THREE from 'three'
import type { Ctx } from './ctx'
import { easeOut } from '../anim'

/** 다른 물건으로 옮겨 갈 때 이름표가 미끄러지는 시간 · 꺼진 뒤 사라지는 시간(Workspace.module.css .tag 의 opacity 0.2s) */
const GLIDE_MS = 220
const FADE_MS = 200

export function createTag(ctx: Ctx) {
  const { opts, room, camera } = ctx
  const tagAt = new THREE.Vector3()
  // 지금 그린 자리 · 미끄러지기 시작한 자리와 시각 — 켜진(또는 아직 사라지는 중인) 이름표만 미끄러진다. 다 사라진 뒤면 새 자리에 바로 선다
  let shown: string | null = null
  let on = false
  let offAt = -Infinity
  let glideAt = -Infinity
  const at = { x: 0, y: 0 }
  const from = { x: 0, y: 0 }

  return {
    step(now: number) {
      const lit = ctx.zone ? null : (ctx.highlighted ?? ctx.hover)
      // 걷힌 물건(연락 카드가 열린 전화기)은 이름표 없이 — 꺼진 것으로 다뤄, 다른 물건으로 옮겨 갈 때 미끄러져 오지 않는다
      const tagZone = lit && lit === ctx.tagMute ? null : lit
      if (!opts.tag) return
      if (tagZone) {
        if (tagZone === 'window') tagAt.copy(ctx.windowTop).project(camera)
        else if (tagZone === 'poem') tagAt.copy(room.poem.tagAt).project(camera)
        else if (tagZone === 'note') tagAt.copy(room.note.tagAt).project(camera)
        else if (tagZone === 'mumu') tagAt.copy(room.mumu.tagAt).project(camera)
        else if (tagZone === 'organizer') tagAt.copy(room.organizer.tagAt).project(camera)
        else if (tagZone === 'p1s') tagAt.copy(room.catalog.printerAt).project(camera)
        else if (tagZone === 'shelf') tagAt.copy(room.shelf.tagAt).project(camera)
        else if (tagZone === 'flag') tagAt.copy(room.flag.tagAt).project(camera)
        else if (tagZone === 'music') tagAt.copy(room.turntable.tagAt).project(camera)
        else if (tagZone === 'phone') tagAt.copy(room.phone.tagAt).project(camera)
        else if (tagZone === 'card') tagAt.copy(room.card.tagAt).project(camera)
        else {
          const s = room.surfaces[tagZone]
          s.anchor.updateWorldMatrix(true, false)
          tagAt
            .set(0, s.id === 'paper' ? s.h * 0.5 : s.h * 0.5 + 2, 0)
            .applyMatrix4(s.anchor.matrixWorld)
            .project(camera)
        }
        let x = (tagAt.x * 0.5 + 0.5) * ctx.vw
        let y = (-tagAt.y * 0.5 + 0.5) * ctx.vh
        if (tagZone !== shown) {
          if (shown && (on || now - offAt < FADE_MS) && !opts.reducedMotion) {
            from.x = at.x
            from.y = at.y
            glideAt = now
          } else glideAt = -Infinity
          shown = tagZone
        }
        // 미끄러지는 동안은 떠난 자리 → 새 자리(매 프레임 다시 잰 자리)로 --ease-out 곡선을 따라간다
        const k = (now - glideAt) / GLIDE_MS
        if (k < 1) {
          const e = easeOut(k)
          x = from.x + (x - from.x) * e
          y = from.y + (y - from.y) * e
        }
        at.x = x
        at.y = y
        opts.tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
        opts.tag.dataset.on = '1'
        on = true
      } else {
        if (on) offAt = now
        on = false
        opts.tag.dataset.on = '0'
      }
    },
  }
}
