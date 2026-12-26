'use client'

// 메모장 맨 위 장을 넘겨 뜯는 손놀림 — 오른쪽 아래 귀를 잡아 끌면 종이가 손끝을 따라 접혀 올라가고(peel.ts 의 fold),
// 덜 끌고 놓으면 통 튀듯 제자리로, 충분히 끌면 윗변(절취선)을 축으로 넘어간다. 가만히 있을 땐 귀 크기(ear)만큼 접혀 있다.
// 모양은 매 프레임 직접 그린다(React 렌더 없이) — 앞면(form)은 clip-path 로 잘라 내고, 귀(종이 뒷면)는 flapPaper 를 접힌 모양대로 자른다.
import { useEffect, useRef, type RefObject } from 'react'
import { area, fold, polygon, type Pt } from './peel'

/** 귀를 끝까지 넘기는 시간(가만히 있던 귀에서) */
const FLIP_MS = 640
/** 놓았을 때 이만큼(장 넓이의 비율) 넘게 들려 있으면 끝까지 넘긴다 */
const TEAR_AT = 0.22
/** 귀 종이는 장보다 넓게 깔려 있다(넘어간 귀가 장 밖으로 나가도 보이게) — CSS .flapPaper 의 inset 과 같다 */
const SPREAD = { left: 1, top: 1.3, w: 3, h: 2.6 }
const NONE = 'polygon(0 0, 0 0, 0 0)'

type Refs = {
  sheet: RefObject<HTMLElement | null>
  flap: RefObject<HTMLElement | null>
  flapPaper: RefObject<HTMLElement | null>
}

export function usePeel({ sheet, flap, flapPaper }: Refs, ear: number, onFlipped: () => void) {
  const g = useRef({
    p: { x: 0, y: 0 } as Pt,
    v: { x: 0, y: 0 } as Pt,
    target: null as Pt | null,
    ear,
    mode: 'spring' as 'spring' | 'drag' | 'flip',
    drag: null as null | { cx: number; cy: number; p0: Pt; t0: number; moved: number },
    flip: null as null | { from: Pt; t0: number; dur: number },
    flipped: false,
    raf: 0,
    last: 0,
  })
  const flipped = useRef(onFlipped)
  useEffect(() => {
    flipped.current = onFlipped
  })

  const size = () => ({ w: sheet.current?.offsetWidth ?? 0, h: sheet.current?.offsetHeight ?? 0 })
  const restAt = (e: number): Pt => {
    const { w, h } = size()
    return { x: w - e, y: h - e }
  }

  /** 지금 손끝(p)으로 앞면을 잘라 내고 귀를 그린다 */
  function draw() {
    const f = sheet.current
    const fp = flapPaper.current
    if (!f || !fp) return
    const { w, h } = size()
    const { p } = g.current
    const { front, flap: lid, mid, n } = fold(w, h, { x: w, y: h }, p)
    f.style.clipPath = front ? (front.length ? polygon(front) : NONE) : ''
    if (!lid) {
      fp.style.clipPath = NONE
      return
    }
    const ox = w * SPREAD.left
    const oy = h * SPREAD.top
    fp.style.clipPath = polygon(lid, ox, oy)
    // 접힌 줄 가까이가 밝고(굽은 데 빛이 걸린다) 끝으로 갈수록 그늘 — 줄에서 귀 쪽으로 가는 그라데이션.
    // CSS 그라데이션 축 위에서 접힌 줄이 놓이는 자리(t0)를 구해 거기서부터 색을 놓는다
    const bw = w * SPREAD.w
    const bh = h * SPREAD.h
    const ang = Math.atan2(n.x, -n.y)
    const sin = Math.sin(ang)
    const cos = Math.cos(ang)
    const len = Math.abs(bw * sin) + Math.abs(bh * cos)
    const t0 = (mid.x + ox - (bw / 2 - (sin * len) / 2)) * sin - (mid.y + oy - (bh / 2 + (cos * len) / 2)) * cos
    const at = (d: number) => `${(t0 + d).toFixed(0)}px`
    fp.style.backgroundImage = `linear-gradient(${((ang * 180) / Math.PI).toFixed(1)}deg, rgba(255,255,255,0.55) ${at(0)}, rgba(255,255,255,0.12) ${at(26)}, rgba(70,50,20,0) ${at(90)}, rgba(70,50,20,0.1) ${at(Math.max(160, h * 0.9))}), var(--memo-grain)`
    // 들린 만큼 그림자가 멀어진다
    flap.current?.style.setProperty('--lift', Math.min(1, Math.hypot(w - p.x, h - p.y) / Math.hypot(w, h)).toFixed(3))
  }

  function loop(now: number) {
    const s = g.current
    const dt = Math.min(0.032, (now - (s.last || now)) / 1000 || 0.016)
    s.last = now
    let more = true
    if (s.mode === 'flip' && s.flip) {
      // 모서리가 위 왼쪽으로 말려 오르다 윗변 너머로 넘어간다(이차 베지어, 천천히-빠르게-천천히)
      const { w, h } = size()
      const k = Math.min(1, (now - s.flip.t0) / s.flip.dur)
      const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
      const a = s.flip.from
      const c = { x: w * 0.3, y: h * 0.2 }
      const b = { x: w * 0.97, y: -h }
      s.p = { x: (1 - e) ** 2 * a.x + 2 * (1 - e) * e * c.x + e * e * b.x, y: (1 - e) ** 2 * a.y + 2 * (1 - e) * e * c.y + e * e * b.y }
      if (k >= 1) {
        s.flipped = true
        s.flip = null
        more = false
        flipped.current()
      }
    } else if (s.mode === 'spring' && s.target) {
      // 살짝 덜 감쇠한 용수철 — 놓으면 통 튀듯 제자리로
      const K = 260
      const D = 2 * Math.sqrt(K) * 0.62
      for (const ax of ['x', 'y'] as const) {
        s.v[ax] += (-K * (s.p[ax] - s.target[ax]) - D * s.v[ax]) * dt
        s.p[ax] += s.v[ax] * dt
      }
      if (Math.hypot(s.p.x - s.target.x, s.p.y - s.target.y) < 0.2 && Math.hypot(s.v.x, s.v.y) < 2) {
        s.p = { ...s.target }
        s.v = { x: 0, y: 0 }
        more = false
      }
    } else if (s.mode !== 'drag') more = false
    draw()
    s.raf = more ? requestAnimationFrame(loop) : 0
  }
  function kick() {
    const s = g.current
    if (s.raf) return
    s.last = 0
    s.raf = requestAnimationFrame(loop)
  }
  function springTo(e: number) {
    const s = g.current
    s.ear = e
    if (s.mode === 'drag' || s.mode === 'flip' || s.flipped) return
    s.mode = 'spring'
    s.target = restAt(e)
    kick()
  }

  // 귀 크기가 바뀌면 용수철로 — 처음엔 튀지 않고 바로 그 자리
  useEffect(() => {
    const s = g.current
    if (!s.target) {
      s.ear = ear
      s.p = restAt(ear)
      s.target = s.p
      draw()
      return
    }
    springTo(ear)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ear])
  // 글꼴이 늦게 실려 장 크기가 바뀌면 — 가만히 있는 귀를 새 모서리에 다시 맞춘다
  useEffect(() => {
    const f = sheet.current
    if (!f) return
    const ro = new ResizeObserver(() => {
      const s = g.current
      if (s.mode !== 'spring' || s.raf || s.flipped) return
      s.p = restAt(s.ear)
      s.target = s.p
      draw()
    })
    ro.observe(f)
    const s = g.current
    return () => {
      ro.disconnect()
      cancelAnimationFrame(s.raf)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  return {
    /** 귀를 잠깐 이 크기로 — 이따금 들썩일 때 */
    nudge: springTo,
    grab(e: React.PointerEvent<HTMLElement>) {
      e.currentTarget.setPointerCapture(e.pointerId)
      const s = g.current
      s.mode = 'drag'
      s.v = { x: 0, y: 0 }
      s.drag = { cx: e.clientX, cy: e.clientY, p0: { ...s.p }, t0: performance.now(), moved: 0 }
      sheet.current?.setAttribute('data-pulling', '')
    },
    move(e: React.PointerEvent) {
      const s = g.current
      if (s.mode !== 'drag' || !s.drag) return
      const { w, h } = size()
      const dx = e.clientX - s.drag.cx
      const dy = e.clientY - s.drag.cy
      s.drag.moved = Math.max(s.drag.moved, Math.hypot(dx, dy))
      // 손끝을 그대로 따라간다 — 종이 밖으로 너무 멀리는 못 간다
      s.p = { x: Math.min(w + 8, Math.max(-w * 0.35, s.drag.p0.x + dx)), y: Math.min(h + 8, Math.max(-h * 1.05, s.drag.p0.y + dy)) }
      draw()
    },
    /** 놓는다 — 톡 눌렀거나 충분히 들었으면 true(끝까지 넘길 차례), 아니면 제자리로 */
    release(cancel = false) {
      const s = g.current
      if (s.mode !== 'drag' || !s.drag) return false
      const d = s.drag
      s.drag = null
      sheet.current?.removeAttribute('data-pulling')
      const { w, h } = size()
      const lifted = area(fold(w, h, { x: w, y: h }, s.p).flap) / (w * h)
      const tap = performance.now() - d.t0 < 280 && d.moved < 6
      if (!cancel && (tap || lifted > TEAR_AT)) return true
      s.mode = 'spring'
      s.target = restAt(s.ear)
      kick()
      return false
    },
    /** 끝까지 넘긴다 — 다 넘어가면 onFlipped. 이미 많이 들려 있으면 그만큼 빨리 */
    flip() {
      const s = g.current
      const { w, h } = size()
      const gone = Math.hypot(w - s.p.x, h - s.p.y) / Math.hypot(w, h)
      s.mode = 'flip'
      s.flip = { from: { ...s.p }, t0: performance.now(), dur: FLIP_MS * Math.max(0.45, 1 - gone) }
      s.flipped = false
      kick()
    },
    /** 넘어갔던 장을 제자리로(못 보냈을 때) */
    settle() {
      const s = g.current
      s.flipped = false
      s.flip = null
      s.mode = 'spring'
      s.target = restAt(s.ear)
      kick()
    },
    isFlipped: () => g.current.flipped,
  }
}
