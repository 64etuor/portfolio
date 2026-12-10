// 책장: 블로그 책 — 호버면 윗머리를 손가락으로 걸어 살짝 기울여 꺼내고, 누르면 쑥 뽑혔다가 제자리로.
// 축은 책의 앞 · 아래 모서리(room/shelf.ts). 기울기와 미끄러짐을 따로 둔다: 기울기가 먼저 빠르게, 몸통은 조금 늦게 나온다.
import { Spring } from '../anim'
import type { Ctx } from './ctx'

export function createBook(ctx: Ctx) {
  const { opts, room } = ctx
  const book = room.shelf.book
  const bookHome = book.position.clone()
  const bookTilt = new Spring(0, 200, 0.62)
  const bookSlide = new Spring(0, 140, 0.72)
  let bookPulledUntil = 0

  return {
    pull() {
      bookPulledUntil = ctx.clockT + 0.9
    },
    step(dt: number) {
      const pulled = ctx.clockT < bookPulledUntil
      const hovered = !ctx.zone && ctx.hover === 'shelf'
      // 호버: 윗머리를 손가락으로 걸어 당긴 듯 앞으로 젖히며 몸통도 반쯤 빠져나온다(앞 · 아래 모서리가 축).
      //   0.17rad ≈ 10° — 뒤쪽 윗모서리가 윗칸 판(틈 4cm)에 닿지 않는 만큼.
      // 누름: 더 젖힌 채로 몸통이 더 나왔다가 제자리로.
      bookTilt.target = pulled ? 0.2 : hovered ? 0.17 : 0
      bookSlide.target = pulled ? 14 : hovered ? 7 : 0
      const a = bookTilt.step(dt, opts.reducedMotion)
      const b = bookSlide.step(dt, opts.reducedMotion)
      if (!a && !b) return false
      book.position.set(bookHome.x, bookHome.y, bookHome.z + bookSlide.x)
      book.rotation.x = bookTilt.x
      ctx.shadowsDirty = true
      return true
    },
  }
}
