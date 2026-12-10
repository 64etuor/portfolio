'use client'

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { useLocale } from '@/components/LocaleProvider'
import { constrain, curl, polygon, type Pt } from './pageCurl'
import { isInTv, TV_CMD, TV_PAGES, type TvCommand } from '@/lib/tv-embed'

/**
 * 종이 묶음 — 책상 위 문서(이력서)를 A4 비율의 낱장으로 나눠 한 장씩 넘겨 본다.
 *
 * 본문은 DOM 에 한 줄기(flow)로 그대로 있다(검색 · 스크린리더 · 인쇄 · 테스트가 보는 글은 그대로).
 * 화면에는 그 줄기의 한 구간만 「한 장」 크기의 창으로 비춘다:
 *  - 나눌 자리: 블록 경계만. 문단 · 목록 줄 · 카드 · 표 줄은 자르지 않고, 제목은 다음 블록과 함께 넘어간다.
 *  - 넘기기: 종이 귀퉁이 · 가장자리를 잡아 끌면 그 자리에서 접혀 넘어간다(pageCurl.ts) — 오른쪽은 다음 장, 왼쪽은 앞 장.
 *    넉넉히(폭의 40%) 끌었거나 휙 던지면 마저 넘어가고, 아니면 제자리로 돌아온다. 귀퉁이를 누르기만 해도 넘어간다.
 *    아래 장은 넘기는 동안만 본문을 한 벌 더 복제해 비춘다(inert · aria-hidden) — 평소 DOM 의 본문은 한 벌.
 *    ← → · PageUp/PageDown(장 끝에 닿았을 때) 키로도 넘긴다. 움직임 줄이기 설정이면 바로 바뀐다.
 *  - 좁은 화면(폰)에서는 나누지 않고 긴 한 장으로 둔다 — 손바닥만 한 A4 를 스무 번 넘기는 건 읽기가 아니다.
 *  - 다른 장 안의 링크로 Tab 이 가면 그 장으로 넘어간다.
 */

const MIN_W = 760
/** 장 안쪽 여백(위 · 아래) — 첫 장 위는 문서 자체 여백을 쓴다 */
const marginFor = (w: number) => Math.round(Math.min(72, Math.max(40, w * 0.06)))
/** 자르지 않는 것들 */
const ATOMIC = 'p, li, h1, h2, h3, h4, h5, h6, article, figure, img, svg, table, tr, pre, blockquote, .rz-card, .rz-chips, .rz-list-row, .rz-entry-head, .rz-contact'
/** 다음 블록과 붙어 다니는 것들 */
const KEEP_WITH_NEXT = 'h2, h3, .rz-entry-head, .rz-projects-lead'

interface Page {
  start: number
  end: number
}

function paginate(flow: HTMLElement, pageH: number, margin: number): Page[] {
  const base = flow.getBoundingClientRect().top
  const total = flow.scrollHeight
  const spans: [number, number][] = []
  const cands = new Set<number>()
  flow.querySelectorAll<HTMLElement>(ATOMIC).forEach((el) => {
    if (el.closest('[aria-hidden="true"]') && el.tagName !== 'svg') return
    const r = el.getBoundingClientRect()
    if (r.height === 0) return
    const top = r.top - base
    spans.push([top, r.bottom - base])
    cands.add(Math.floor(top))
  })
  flow.querySelectorAll<HTMLElement>(KEEP_WITH_NEXT).forEach((el) => {
    const next = el.nextElementSibling as HTMLElement | null
    const r = el.getBoundingClientRect()
    if (!next) return
    const n = next.getBoundingClientRect()
    spans.push([r.top - base, Math.min(n.bottom, n.top + 90) - base])
  })
  const ok = (y: number) => !spans.some(([a, b]) => a < y - 0.5 && b > y + 0.5)
  const sorted = [...cands].sort((a, b) => a - b)
  // 꼭 여기서 끊는 자리(data-page-break) — 한 장 이력서처럼 그 앞이 통째로 한 장인 것
  const forced = [...flow.querySelectorAll<HTMLElement>('[data-page-break]')].map((el) => Math.round(el.getBoundingClientRect().top - base)).sort((a, b) => a - b)

  const pages: Page[] = []
  let start = 0
  while (start < total - 1) {
    const avail = pageH - margin - (pages.length === 0 ? 0 : margin)
    const limit = start + avail
    // 끊는 자리가 이 장 안(여백까지 쳐서 한 장 높이 안)에 있으면 거기서 끊는다
    const brk = forced.find((y) => y > start + 1 && y <= start + pageH + 1)
    if (brk !== undefined) {
      pages.push({ start, end: brk })
      start = brk
      continue
    }
    if (limit >= total) {
      pages.push({ start, end: total })
      break
    }
    let cut = -1
    for (let i = sorted.length - 1; i >= 0; i--) {
      const y = sorted[i]
      if (y > limit) continue
      if (y <= start + avail * 0.35) break
      if (ok(y)) {
        cut = y
        break
      }
    }
    if (cut < 0) cut = Math.floor(limit) // 아주 긴 한 덩어리 — 어쩔 수 없이 자른다
    // 자른 자리 바로 위의 빈 여백은 다음 장으로 넘기지 않는다
    pages.push({ start, end: cut })
    start = cut
  }
  return pages.length ? pages : [{ start: 0, end: total }]
}

type Dir = 1 | -1
/** 지금 쥔 종이 — 넘기는 쪽 · 잡은 귀퉁이 · 귀퉁이가 끌려간 자리(장 좌표) */
interface Grip {
  dir: Dir
  c: Pt
  m: Pt
}
interface Drag {
  id: number
  x0: number
  y0: number
  zone: string | undefined
  touch: boolean
  live: boolean
  m0: Pt
  samples: { t: number; x: number }[]
}

const easeOut = (t: number) => 1 - (1 - t) ** 3
const easeInOut = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)
/** CSS cubic-bezier 와 같은 곡선(x 로 t 를 풀어 y) */
const bezier = (x1: number, y1: number, x2: number, y2: number) => {
  const f = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  return (x: number) => {
    let lo = 0
    let hi = 1
    for (let i = 0; i < 22; i++) {
      const m = (lo + hi) / 2
      if (f(x1, x2, m) < x) lo = m
      else hi = m
    }
    return f(y1, y2, (lo + hi) / 2)
  }
}
/** 손으로 넘기는 장 — 귀퉁이를 쥐고 망설임 없이 들어 올렸다가, 넘어가는 쪽으로 길게 흘러 내려앉는다 */
const easeTurn = bezier(0.42, 0.04, 0.2, 1)
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function PaperPages({ children }: { children: ReactNode }) {
  const { locale } = useLocale()
  const host = useRef<HTMLDivElement>(null)
  const flow = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const flap = useRef<HTMLDivElement>(null)
  const flapShadow = useRef<HTMLDivElement>(null)
  const underSlot = useRef<HTMLDivElement>(null)
  const [paged, setPaged] = useState(false)
  const [pages, setPages] = useState<Page[]>([{ start: 0, end: 0 }])
  const [geo, setGeo] = useState({ pageH: 0, margin: 0 })
  const [at, setAt] = useState(0)
  /** 넘기는 중일 때 아래에서 드러나는 장 */
  const [under, setUnder] = useState<number | null>(null)
  const live = useRef({ at: 0, pages, margin: 0 })
  useLayoutEffect(() => {
    live.current = { at, pages, margin: geo.margin }
  })

  // 나누기 — 폭 · 글꼴 · 언어 · 본문 높이가 바뀌면 다시
  useEffect(() => {
    const el = host.current
    const fl = flow.current
    if (!el || !fl) return
    const mq = matchMedia(`(min-width: ${MIN_W}px)`)
    const embed = document.documentElement.dataset.embed === 'tv'
    let raf = 0
    const measure = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => {
        const on = mq.matches || embed
        setPaged(on)
        if (!on) return
        const w = el.getBoundingClientRect().width
        const pageH = Math.round(w * Math.SQRT2)
        const margin = marginFor(w)
        const next = paginate(fl, pageH, margin)
        setGeo({ pageH, margin })
        setPages(next)
        setAt((a) => Math.min(a, next.length - 1))
      })
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(fl)
    ro.observe(el)
    mq.addEventListener('change', measure)
    document.fonts?.ready.then(measure)
    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
      mq.removeEventListener('change', measure)
    }
  }, [locale])

  // 바깥 종이(#main)에 상태를 알린다 — 아래 깔린 장 수(그림자 겹)
  useEffect(() => {
    const main = host.current?.closest<HTMLElement>('#main')
    if (!main) return
    if (paged) {
      main.dataset.paged = ''
      main.dataset.under = String(Math.min(3, pages.length - 1 - at))
    } else {
      delete main.dataset.paged
      delete main.dataset.under
    }
    return () => {
      delete main.dataset.paged
      delete main.dataset.under
    }
  }, [paged, pages.length, at])

  // ── 넘김 엔진 — 매 프레임은 React 를 거치지 않고 style 만 바꾼다 ──
  const grip = useRef<Grip | null>(null)
  const drag = useRef<Drag | null>(null)
  const anim = useRef<{ raf: number; done: () => void } | null>(null)
  const frame = useRef(0)
  const hover = useRef<Dir | 0>(0)
  const turning = useRef<number | null>(null)

  const size = () => ({ w: host.current?.clientWidth ?? 0, h: host.current?.clientHeight ?? 0 })
  const cornerOf = (dir: Dir, bottom = true): Pt => {
    const { w, h } = size()
    return { x: dir > 0 ? w : 0, y: bottom ? h : 0 }
  }
  const isCorner = (c: Pt) => c.y <= 0.5 || c.y >= size().h - 0.5
  /** 가장자리 띠 · 손가락 밀기 — 그 높이의 가장자리를 쥔다 */
  const edgeAt = (dir: Dir, clientY: number): Pt => {
    const { w, h } = size()
    const top = host.current?.getBoundingClientRect().top ?? 0
    return { x: dir > 0 ? w : 0, y: Math.max(28, Math.min(h - 28, clientY - top)) }
  }
  /** 마우스를 대면 살짝 들리는 자리 — 귀퉁이는 모서리가, 가장자리는 그 높이의 띠가 들린다 */
  const liftOf = (g: Grip, size0?: number): Pt => {
    const s = size0 ?? Math.min(52, Math.max(30, size().w * 0.05))
    if (!isCorner(g.c)) return { x: g.c.x - g.dir * s * 0.9, y: g.c.y - s * 0.04 }
    return { x: g.c.x - g.dir * s, y: g.c.y + (g.c.y > 0 ? -1 : 1) * s * 0.82 }
  }

  const unpaint = () => {
    const el = host.current
    if (!el) return
    delete el.dataset.curl
    if (sheet.current) sheet.current.style.clipPath = ''
    for (const n of [flap.current, flapShadow.current]) {
      if (!n) continue
      n.style.transform = ''
      n.style.clipPath = ''
    }
  }
  /** 뒷면에 비치는 글 — 지금 장을 한 벌 복제해 뒷면에 아주 옅게 깐다(뒤집힌 거울이라 실제 종이처럼 거꾸로 비친다) */
  const ghostOf = useRef(-1)
  const fillGhost = () => {
    const fl = flap.current
    const src = flow.current
    const at0 = live.current.at
    if (!fl || !src || ghostOf.current === at0) return
    ghostOf.current = at0
    const copy = src.cloneNode(true) as HTMLElement
    copy.removeAttribute('tabindex')
    copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
    copy.className = 'paper-pages__ghost'
    fl.replaceChildren(copy)
  }
  const paint = () => {
    const el = host.current
    const g = grip.current
    if (!el || !g || !sheet.current || !flap.current || !flapShadow.current) return
    fillGhost()
    const { w, h } = size()
    const k = curl(w, h, g.c, g.m)
    if (!k) return unpaint()
    el.dataset.curl = drag.current?.live ? 'drag' : 'on'
    el.style.setProperty('--curl-a', `${k.angle.toFixed(2)}deg`)
    el.style.setProperty('--curl-f', `${k.fold.toFixed(1)}px`)
    el.style.setProperty('--curl-d', `${k.depth.toFixed(1)}px`)
    sheet.current.style.clipPath = polygon(k.sheet)
    const mirror = `matrix(${k.matrix.map((v) => v.toFixed(5)).join(',')})`
    const clip = polygon(k.flap)
    flap.current.style.transform = mirror
    flap.current.style.clipPath = clip
    // 들린 장이 아래 장 위에 드리우는 부드러운 그늘 — 많이 들릴수록 멀리 · 옅게 번진다
    const lift = Math.min(1, k.depth / (w * 0.5))
    const off = 2 + 10 * Math.sin(Math.PI * Math.min(1, lift))
    flapShadow.current.style.transform = `translate(${(off * 0.5).toFixed(1)}px, ${off.toFixed(1)}px) ${mirror}`
    flapShadow.current.style.clipPath = clip
    flapShadow.current.style.opacity = (0.75 - 0.35 * lift).toFixed(3)
  }

  const stop = () => {
    if (anim.current) cancelAnimationFrame(anim.current.raf)
    anim.current = null
  }
  /** 하던 움직임을 끝 장면으로 건너뛴다 */
  const finishNow = () => {
    const a = anim.current
    if (!a) return
    cancelAnimationFrame(a.raf)
    anim.current = null
    a.done()
  }
  /** 귀퉁이를 target 으로 옮긴다 — lift 는 가는 길에 종이가 들리는 높이 */
  const tween = (to: Pt | (() => Pt), ms: number, ease: (t: number) => number, lift: number, done: () => void) => {
    stop()
    const g = grip.current
    if (!g) return
    const from = { ...g.m }
    const up = g.c.y > 0 ? -1 : 1
    const t0 = performance.now()
    const step = (now: number) => {
      const t = Math.min(1, (now - t0) / ms)
      const e = ease(t)
      const { w, h } = size()
      const target = typeof to === 'function' ? to() : to
      g.m = constrain({ x: from.x + (target.x - from.x) * e, y: from.y + (target.y - from.y) * e + up * lift * Math.sin(Math.PI * e) }, g.c, w, h, g.dir)
      paint()
      if (t < 1 && anim.current) anim.current.raf = requestAnimationFrame(step)
      else {
        anim.current = null
        done()
      }
    }
    anim.current = { raf: requestAnimationFrame(step), done }
  }

  /** 아래 장을 깐다 — 본문을 한 벌 복제해 그 장 구간만 비춘다 */
  const beginTurn = (to: number) => {
    turning.current = to
    flushSync(() => setUnder(to))
    const src = flow.current
    const slot = underSlot.current
    const p = live.current.pages[to]
    if (!src || !slot || !p) return
    const copy = src.cloneNode(true) as HTMLElement
    copy.removeAttribute('tabindex')
    copy.querySelectorAll('[id]').forEach((n) => n.removeAttribute('id'))
    const canvases = src.querySelectorAll('canvas')
    copy.querySelectorAll('canvas').forEach((cv, i) => {
      const o = canvases[i]
      if (!o?.width || !o.height) return
      cv.width = o.width
      cv.height = o.height
      cv.getContext('2d')?.drawImage(o, 0, 0)
    })
    const off = to === 0 ? 0 : live.current.margin
    copy.style.transform = `translateY(${off - p.start}px)`
    copy.style.clipPath = `inset(${p.start}px 0 calc(100% - ${p.end}px) 0)`
    slot.replaceChildren(copy)
  }
  /** 다 넘겼다 — 아래 장이 이제 지금 장 */
  const commit = (to: number) => {
    turning.current = null
    grip.current = null
    flushSync(() => {
      setAt(to)
      setUnder(null)
    })
    ghostOf.current = -1
    unpaint()
    // 넘긴 장은 맨 위부터 — 종이 윗변이 막대 아래로 오게
    const top = host.current?.closest('#main')?.getBoundingClientRect().top ?? 0
    const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk-bar-h')) || 0
    if (top < bar) window.scrollBy({ top: top - bar - 12 })
  }
  /** 덜 넘겼다 — 제자리로(마우스가 아직 귀퉁이에 있으면 살짝 든 채로) */
  const springBack = () => {
    const g = grip.current
    if (!g) return
    const rest = hover.current === g.dir && !reducedMotion() ? liftOf(g) : g.c
    const settle = () => {
      turning.current = null
      flushSync(() => setUnder(null))
      if (rest === g.c) {
        grip.current = null
        unpaint()
      }
    }
    if (reducedMotion()) {
      g.m = rest
      paint()
      settle()
    } else tween(rest, 300, easeOut, 0, settle)
  }
  /** 끝까지 넘긴다 */
  const complete = (ms: number, ease: (t: number) => number, lift: number) => {
    const g = grip.current
    const to = turning.current
    if (!g || to === null) return
    if (reducedMotion()) return commit(to)
    const { w } = size()
    tween({ x: g.dir > 0 ? -w : 2 * w, y: g.c.y }, ms, ease, lift, () => commit(to))
  }

  /** 키 · 귀퉁이 누름 · 다른 장으로 간 포커스 — 이웃 장이면 넘기는 모습으로, 멀면 바로 */
  const go = (to: number) => {
    finishNow()
    const from = live.current.at
    const n = Math.max(0, Math.min(live.current.pages.length - 1, to))
    if (n === from || turning.current !== null) return
    if (reducedMotion() || Math.abs(n - from) > 1) {
      grip.current = null
      unpaint()
      turning.current = n
      return commit(n)
    }
    const dir: Dir = n > from ? 1 : -1
    if (!grip.current || grip.current.dir !== dir) {
      const c = cornerOf(dir)
      grip.current = { dir, c, m: { ...c } }
    }
    beginTurn(n)
    complete(880, easeTurn, size().h * 0.1)
  }
  const goBy = (step: number) => {
    finishNow()
    go(live.current.at + step)
  }
  /** 처음 펼칠 때 한 번 — 보이는 자리의 오른쪽 가장자리를 살짝 들었다 놓아 넘길 수 있음을 알린다 */
  const peek = () => {
    const el = host.current
    if (!el || grip.current || turning.current !== null || drag.current || live.current.at !== 0 || reducedMotion()) return
    const { w, h } = size()
    const visible = Math.min(h, innerHeight - el.getBoundingClientRect().top)
    if (visible < 200) return
    const c = { x: w, y: Math.max(80, Math.min(visible - 110, h - 80)) }
    const g: Grip = { dir: 1, c, m: { ...c } }
    grip.current = g
    const s = Math.min(96, Math.max(56, w * 0.09))
    tween({ x: w - s * 0.9, y: c.y - s * 0.22 }, 560, easeInOut, 0, () => {
      window.setTimeout(() => {
        if (grip.current !== g || hover.current || drag.current) return
        tween(c, 460, easeInOut, 0, () => {
          if (grip.current !== g) return
          grip.current = null
          unpaint()
        })
      }, 700)
    })
  }
  const goRef = useRef(goBy)
  const peekRef = useRef(peek)
  useLayoutEffect(() => {
    goRef.current = goBy
    peekRef.current = peek
  })
  const turnableNow = paged && pages.length > 1
  // 작업실(홈) 안 — 종이가 작게 비스듬히 보이므로 넘김 화살표는 홈이 종이 옆에 단다. 장 상태를 올려 보내고 명령을 받는다
  useEffect(() => {
    if (!isInTv()) return
    window.parent.postMessage({ type: TV_PAGES, at, total: paged ? pages.length : 0 }, window.location.origin)
  }, [paged, at, pages.length])
  useEffect(() => {
    if (!isInTv()) return
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      const cmd = e.data as TvCommand | null
      if (cmd?.type === TV_CMD && cmd.cmd === 'page') goRef.current(cmd.step)
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])
  useEffect(() => {
    if (!turnableNow) return
    const t = window.setTimeout(() => peekRef.current(), 1200)
    return () => window.clearTimeout(t)
  }, [turnableNow])

  // ← → · PageUp/PageDown 으로 넘기기(글 입력 중이 아닐 때). PageUp/Down 은 장 끝에 닿았을 때만 — 그 전엔 스크롤
  useEffect(() => {
    if (!paged) return
    const onKey = (e: KeyboardEvent) => {
      if (e.altKey || e.metaKey || e.ctrlKey) return
      const tgt = e.target as HTMLElement | null
      if (tgt && (tgt.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(tgt.tagName))) return
      // 포커스가 종이 밖(빈 곳을 누른 뒤 등)에서 Tab 을 누르면 문서 맨 앞(1쪽)이 아니라 지금 펼친 장의 첫 단추 · 링크부터
      const inPage = (n: Element | null, base: number, p: Page) => {
        if (!n) return false
        const r = n.getBoundingClientRect()
        return r.height <= p.end - p.start && r.top - base >= p.start && r.top - base < p.end
      }
      if (e.key === 'Tab' && !e.shiftKey && flow.current) {
        const fl = flow.current
        const p = live.current.pages[live.current.at]
        const base = fl.getBoundingClientRect().top
        const act = document.activeElement
        if (!p || (fl.contains(act) && act !== fl && inPage(act, base, p))) return
        // 이 장에 없으면 뒤 장의 첫 것으로(앞 장으로 되돌아가지 않는다)
        const all = [...fl.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])')]
        const first = all.find((n) => inPage(n, base, p)) ?? all.find((n) => n.getBoundingClientRect().top - base >= p.end)
        if (first) {
          e.preventDefault()
          first.focus({ preventScroll: true })
        }
        return
      }
      let step = 0
      if (e.key === 'ArrowRight') step = 1
      else if (e.key === 'ArrowLeft') step = -1
      else if ((e.key === 'PageDown' || e.key === 'PageUp') && host.current) {
        const r = host.current.getBoundingClientRect()
        const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk-bar-h')) || 0
        if (e.key === 'PageDown' && r.bottom <= innerHeight + 2) step = 1
        if (e.key === 'PageUp' && r.top >= bar - 2) step = -1
      }
      if (!step) return
      e.preventDefault()
      goRef.current(step)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [paged])

  // 떠날 때 돌던 움직임을 멈춘다
  useEffect(
    () => () => {
      if (anim.current) cancelAnimationFrame(anim.current.raf)
      cancelAnimationFrame(frame.current)
    },
    [],
  )

  // 다른 장 안으로 Tab 이 가면 그 장을 편다
  // 마우스로 빈 곳을 누르면 그곳을 감싼 큰 상자(맨 위에서 시작)가 포커스를 받는다 — 그건 장을 옮길 이유가 아니다.
  // 키보드 포커스(:focus-visible)이고, 한 장 안에 들어가는 요소일 때만 따라간다
  const onFocusIn = (e: React.FocusEvent) => {
    if (!paged || !flow.current) return
    const tgt = e.target as HTMLElement
    if (!tgt.matches(':focus-visible')) return
    const r = tgt.getBoundingClientRect()
    if (r.height > geo.pageH) return
    const base = flow.current.getBoundingClientRect().top
    const y = r.top - base
    const i = pages.findIndex((p) => y >= p.start && y < p.end)
    if (i >= 0 && i !== live.current.at) go(i)
  }

  // ── 손으로 넘기기 ──
  // 마우스: 가장자리 띠 · 귀퉁이에서만 잡힌다(본문 위 끌기는 글 고르기). 손가락: 귀퉁이는 바로, 그 밖은 옆으로 밀 때만(세로는 스크롤).
  const onPointerDown = (e: React.PointerEvent) => {
    if (!paged || pages.length < 2 || e.button !== 0 || drag.current) return
    const zone = (e.target as HTMLElement).closest<HTMLElement>('[data-zone]')?.dataset.zone
    const touch = e.pointerType !== 'mouse'
    if (!zone && !touch) return
    if (turning.current !== null && !drag.current) finishNow()
    if (turning.current !== null) return
    drag.current = { id: e.pointerId, x0: e.clientX, y0: e.clientY, zone, touch, live: false, m0: { x: 0, y: 0 }, samples: [{ t: e.timeStamp, x: e.clientX }] }
    if (zone) {
      // 글 고르기 · 포커스 이동을 막는다 — 작업실 안(iframe)에서도 이어서 키로 넘길 수 있게 창에는 포커스를 준다
      e.preventDefault()
      window.focus()
      host.current?.setPointerCapture(e.pointerId)
    }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    const el = host.current
    if (!d) return hoverEdge(e)
    if (d.id !== e.pointerId || !el) return
    const dx = e.clientX - d.x0
    const dy = e.clientY - d.y0
    d.samples.push({ t: e.timeStamp, x: e.clientX })
    while (d.samples.length > 2 && e.timeStamp - d.samples[0].t > 90) d.samples.shift()
    if (!d.live) {
      if (Math.hypot(dx, dy) < (d.touch ? 10 : 4)) return
      let dir: Dir
      if (d.zone) dir = d.zone.startsWith('next') ? 1 : -1
      else {
        // 손가락이 본문 위에서 — 옆으로 밀 때만 넘긴다
        dir = dx < 0 ? 1 : -1
        const blocked = dir > 0 ? live.current.at >= live.current.pages.length - 1 : live.current.at <= 0
        if (Math.abs(dx) < Math.abs(dy) * 1.2 || blocked) {
          drag.current = null
          return
        }
        el.setPointerCapture(e.pointerId)
      }
      const { h } = size()
      const corner = !!d.zone?.endsWith('corner')
      // 살짝 들린 자리를 잡았으면 그 모양에서 이어 간다
      let g0 = grip.current
      if (!g0 || g0.dir !== dir || !d.zone || isCorner(g0.c) !== corner) {
        const c = corner ? cornerOf(dir, d.y0 - el.getBoundingClientRect().top > h / 2) : edgeAt(dir, d.y0)
        g0 = grip.current = { dir, c, m: { ...c } }
      }
      stop()
      d.m0 = { ...g0.m }
      d.live = true
      beginTurn(live.current.at + dir)
    }
    const g = grip.current
    if (!g) return
    const { w, h } = size()
    g.m = constrain({ x: d.m0.x + dx, y: d.m0.y + dy }, g.c, w, h, g.dir)
    if (!frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        paint()
      })
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || d.id !== e.pointerId) return
    drag.current = null
    cancelAnimationFrame(frame.current)
    frame.current = 0
    if (!d.live) {
      // 귀퉁이 · 가장자리를 누르기만 했다 — 한 장 넘긴다
      if (d.zone && e.type === 'pointerup') goBy(d.zone.startsWith('next') ? 1 : -1)
      return
    }
    const g = grip.current
    if (!g) return
    const { w } = size()
    const first = d.samples[0]
    const dt = e.timeStamp - first.t
    const toward = dt > 0 ? (-(e.clientX - first.x) / dt) * g.dir : 0 // px/ms, 넘기는 쪽이 +
    const progress = ((g.c.x - g.m.x) * g.dir) / w
    if (e.type === 'pointerup' && (toward > 0.5 || (progress > 0.4 && toward > -0.3))) {
      complete(Math.round(Math.min(620, Math.max(260, (1.6 - progress) * 420))), easeOut, 0)
    } else springBack()
  }

  // 귀퉁이에 마우스를 대면 살짝 들린다
  const onCornerEnter = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== 'mouse') return
    const dir: Dir = e.currentTarget.dataset.zone === 'prev-corner' ? -1 : 1
    hover.current = dir
    if (drag.current || turning.current !== null || reducedMotion()) return
    const c = cornerOf(dir, e.currentTarget.dataset.pos !== 'top')
    let g = grip.current
    if (!g || g.dir !== dir || g.c.y !== c.y) g = grip.current = { dir, c, m: { ...c } }
    tween(liftOf(g), 260, easeOut, 0, () => {})
  }
  // 가장자리 띠 위에서는 마우스 높이의 가장자리가 들려 따라온다
  const hoverEdge = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || turning.current !== null || reducedMotion()) return
    const zone = (e.target as HTMLElement).closest<HTMLElement>('[data-zone]')?.dataset.zone
    if (!zone) {
      // 본문 위로 왔는데 마우스로 든 자리가 아직 들려 있으면(떠남 이벤트를 놓친 경우) 내려놓는다
      if (hover.current) onCornerLeave(e)
      return
    }
    if (!zone.endsWith('edge')) return
    const dir: Dir = zone.startsWith('next') ? 1 : -1
    hover.current = dir
    const c = edgeAt(dir, e.clientY)
    const g = grip.current
    if (!g || g.dir !== dir || isCorner(g.c)) {
      const g1: Grip = (grip.current = { dir, c, m: { ...c } })
      return tween(
        () => liftOf(g1),
        220,
        easeOut,
        0,
        () => {},
      )
    }
    g.c = c
    if (anim.current) return
    g.m = liftOf(g)
    if (!frame.current)
      frame.current = requestAnimationFrame(() => {
        frame.current = 0
        paint()
      })
  }
  const onCornerLeave = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') return
    hover.current = 0
    const g = grip.current
    if (!g || drag.current || turning.current !== null) return
    tween(g.c, 220, easeOut, 0, () => {
      if (grip.current !== g) return
      grip.current = null
      unpaint()
    })
  }

  const page = pages[Math.min(at, pages.length - 1)]
  const total = pages.length
  const offset = at === 0 ? 0 : geo.margin
  const flowStyle: React.CSSProperties | undefined = paged
    ? {
        transform: `translateY(${offset - page.start}px)`,
        clipPath: `inset(${page.start}px 0 calc(100% - ${page.end}px) 0)`,
      }
    : undefined
  const turnable = paged && total > 1

  // 옆 화살표 — 마우스를 올리면 그 높이의 가장자리가 들리고, 누르면 넘긴다
  const onNavEnter = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.pointerType !== 'mouse' || e.currentTarget.disabled || drag.current || turning.current !== null || reducedMotion()) return
    const dir: Dir = e.currentTarget.dataset.dir === 'prev' ? -1 : 1
    hover.current = dir
    const b = e.currentTarget.getBoundingClientRect()
    const c = edgeAt(dir, b.top + b.height / 2)
    const g: Grip = (grip.current = { dir, c, m: { ...c } })
    tween(
      () => liftOf(g, Math.min(72, Math.max(40, size().w * 0.07))),
      260,
      easeOut,
      0,
      () => {},
    )
  }
  const navLabel = (dir: Dir) => (locale === 'en' ? (dir > 0 ? 'Next page' : 'Previous page') : dir > 0 ? '다음 장' : '앞 장')
  const nav = (dir: Dir) => {
    const off = dir > 0 ? at >= total - 1 : at <= 0
    return (
      <div className="paper-pages__nav" data-side={dir > 0 ? 'right' : 'left'}>
        <button
          type="button"
          className="paper-pages__arrow"
          data-dir={dir > 0 ? 'next' : 'prev'}
          aria-label={navLabel(dir)}
          title={navLabel(dir)}
          disabled={off}
          onPointerEnter={onNavEnter}
          onPointerLeave={onCornerLeave}
          onClick={() => goBy(dir)}
        >
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d={dir > 0 ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} />
          </svg>
          <span className="paper-pages__count">
            {at + 1} / {total}
          </span>
        </button>
      </div>
    )
  }

  return (
    <>
      <div
        ref={host}
        className="paper-pages"
        data-paged={paged ? '' : undefined}
        style={paged ? { height: geo.pageH } : undefined}
        onFocus={onFocusIn}
        onPointerDown={turnable ? onPointerDown : undefined}
        onPointerMove={turnable ? onPointerMove : undefined}
        onPointerUp={turnable ? onPointerUp : undefined}
        onPointerCancel={turnable ? onPointerUp : undefined}
      >
        {under !== null && (
          // 넘기는 동안만 — 들린 자리 아래로 보이는 다음(앞) 장
          <div className="paper-pages__under" inert aria-hidden>
            <div ref={underSlot} />
            {total > 1 && <p className="paper-pages__folio">— {under + 1} —</p>}
          </div>
        )}
        {turnable && <div className="paper-pages__shade" aria-hidden />}
        <div ref={sheet} className="paper-pages__sheet">
          <div ref={flow} className="paper-pages__flow" style={flowStyle} tabIndex={-1}>
            {children}
          </div>
          {turnable && (
            <p className="paper-pages__folio" aria-hidden>
              — {at + 1} —
            </p>
          )}
        </div>
        {turnable && (
          <>
            {/* 접혀 넘어가는 종이의 뒷면 */}
            <div className="paper-pages__fold" aria-hidden>
              <div ref={flapShadow} className="paper-pages__flap-shadow" />
              <div ref={flap} className="paper-pages__flap" />
            </div>
            {/* 잡는 자리 — 오른쪽은 다음 장, 왼쪽은 앞 장 */}
            {at < total - 1 && (
              <>
                <div className="paper-pages__edge" data-zone="next-edge" data-side="right" aria-hidden onPointerLeave={onCornerLeave} />
                <div
                  className="paper-pages__corner"
                  data-zone="next-corner"
                  data-side="right"
                  data-pos="top"
                  aria-hidden
                  onPointerEnter={onCornerEnter}
                  onPointerLeave={onCornerLeave}
                />
                <div className="paper-pages__corner" data-zone="next-corner" data-side="right" aria-hidden onPointerEnter={onCornerEnter} onPointerLeave={onCornerLeave} />
              </>
            )}
            {at > 0 && (
              <>
                <div className="paper-pages__edge" data-zone="prev-edge" data-side="left" aria-hidden onPointerLeave={onCornerLeave} />
                <div
                  className="paper-pages__corner"
                  data-zone="prev-corner"
                  data-side="left"
                  data-pos="top"
                  aria-hidden
                  onPointerEnter={onCornerEnter}
                  onPointerLeave={onCornerLeave}
                />
                <div className="paper-pages__corner" data-zone="prev-corner" data-side="left" aria-hidden onPointerEnter={onCornerEnter} onPointerLeave={onCornerLeave} />
              </>
            )}
          </>
        )}
      </div>
      {turnable && nav(-1)}
      {turnable && nav(1)}
    </>
  )
}
