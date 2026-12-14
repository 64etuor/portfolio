// 메뉴에 없는 물건(창 · 게양대 · 블로그 책장 · 이력서 더미 · 전화기 · 명함 꽂이) 위의 작은 아이콘 — 턴테이블 위 음표처럼
// 「누를 수 있다」를 조용히 알린다. HTML 층(Workspace 의 .marks)의 자식(data-mark = 물건)을 그 물건 위 자리로 옮기고,
// 보이는지(data-on) · 포인터가 올라갔는지(data-hot — 이름표가 같은 자리에서 넘겨받는다)를 알린다. 떠 있는 움직임은 CSS 가 맡는다.
import * as THREE from 'three'
import type { Ctx } from './ctx'
import { SHELF_AT } from '../room/shelf'
import type { HoverTarget } from './index'

export function createMarks(ctx: Ctx) {
  const { opts, room, camera } = ctx
  const el = opts.marks
  // 블로그 책 — 책장 위는 턴테이블 음표 자리라, 책장 왼쪽 옆(책과 같은 높이)에 띄운다
  const book = new THREE.Box3().setFromObject(room.shelf.book).getCenter(new THREE.Vector3())
  book.x = SHELF_AT.x - 33 - 6
  const at: Partial<Record<HoverTarget, THREE.Vector3>> = {
    window: ctx.windowTop,
    flag: room.flag.tagAt,
    shelf: book,
    stack: room.stack.tagAt,
    phone: room.phone.tagAt,
    card: room.card.tagAt,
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
        const seen = !ctx.zone && ctx.tagMute !== m.id && p.z < 1 && x > -30 && x < ctx.vw + 30 && y > -30 && y < ctx.vh + 30 ? '1' : '0'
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
