// 메뉴에 없는 물건(창 · 게양대 · 전화기 · 명함 꽂이 · 시화 · 스크래치 노트) 위의 작은 아이콘 — 턴테이블 위 음표처럼
// 「누를 수 있다」를 조용히 알린다. HTML 층(Workspace 의 .marks)의 자식(data-mark = 물건)을 그 물건 위 자리로 옮기고,
// 보이는지(data-on) · 포인터가 올라갔는지(data-hot — 이름표가 같은 자리에서 넘겨받는다)를 알린다. 떠 있는 움직임은 CSS 가 맡는다.
import * as THREE from 'three'
import type { Ctx } from './ctx'
import type { HoverTarget } from './index'

export function createMarks(ctx: Ctx) {
  const { opts, room, camera } = ctx
  const el = opts.marks
  const at: Partial<Record<HoverTarget, THREE.Vector3>> = {
    // 창 — 몰딩 바로 위가 아니라 한 뼘 위(몰딩에 걸쳐 보이지 않게)
    window: ctx.windowTop.clone().add(new THREE.Vector3(0, 9, 0)),
    flag: room.flag.tagAt,
    p1s: room.catalog.printerAt,
    phone: room.phone.tagAt,
    card: room.card.tagAt,
    poem: room.poem.tagAt,
    note: room.note.tagAt,
  }
  const items = el
    ? [...el.querySelectorAll<HTMLElement>('[data-mark]')].flatMap((node) => {
        const id = node.dataset.mark as HoverTarget
        const point = at[id]
        return point ? [{ id, node, point, on: '', hot: '', last: '' }] : []
      })
    : []
  const p = new THREE.Vector3()
  return {
    step() {
      const lit = ctx.zone ? null : (ctx.highlighted ?? ctx.hover)
      for (const m of items) {
        p.copy(m.point).project(camera)
        const x = (p.x * 0.5 + 0.5) * ctx.vw
        const y = (-p.y * 0.5 + 0.5) * ctx.vh
        // 다가가 있거나 · 화면 밖이거나 · 그 물건의 카드가 펼쳐져 있으면 걷힌다
        const seen = !ctx.zone && !ctx.held && ctx.tagMute !== m.id && p.z < 1 && x > -30 && x < ctx.vw + 30 && y > -30 && y < ctx.vh + 30 ? '1' : '0'
        if (seen !== m.on) m.node.dataset.on = m.on = seen
        const hot = lit === m.id ? '1' : '0'
        if (hot !== m.hot) m.node.dataset.hot = m.hot = hot
        if (seen === '0') continue
        const t = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
        if (t !== m.last) m.node.style.transform = m.last = t
      }
    },
  }
}
