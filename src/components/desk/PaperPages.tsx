'use client'

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { flushSync } from 'react-dom'
import { useLocale } from '@/components/LocaleProvider'
import { cancelDust, dustMotion, pixelDust } from '@/lib/pixelDust'
import { isInTv, TV_CMD, TV_PAGES, type TvCommand } from '@/lib/tv-embed'

/**
 * 종이 묶음 — 책상 위 문서(이력서)를 A4 비율의 낱장으로 나눠 한 장씩 넘겨 본다.
 *
 * 본문은 DOM 에 한 줄기(flow)로 그대로 있다(검색 · 스크린리더 · 인쇄 · 테스트가 보는 글은 그대로).
 * 화면에는 그 줄기의 한 구간만 「한 장」 크기의 창으로 비춘다:
 *  - 나눌 자리: 블록 경계만. 문단 · 목록 줄 · 카드 · 표 줄은 자르지 않고, 제목은 다음 블록과 함께 넘어간다.
 *  - 넘기기: 지금 장이 가루로 흩어지고 다음 장이 가루가 모여 선다(lib/pixelDust). 옆 화살표 · ← → · PageUp/PageDown(장 끝에
 *    닿았을 때) · 손가락으로 옆으로 밀기. 움직임 줄이기 설정이면 바로 바뀐다.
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
    const next = el.nextElementSibling
    if (!next) return
    const r = el.getBoundingClientRect()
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

export function PaperPages({ children }: { children: ReactNode }) {
  const { locale } = useLocale()
  const host = useRef<HTMLDivElement>(null)
  const flow = useRef<HTMLDivElement>(null)
  const [paged, setPaged] = useState(false)
  const [pages, setPages] = useState<Page[]>([{ start: 0, end: 0 }])
  const [geo, setGeo] = useState({ pageH: 0, margin: 0 })
  const [at, setAt] = useState(0)
  const live = useRef({ at: 0, pages })
  useLayoutEffect(() => {
    live.current = { at, pages }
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

  /** 그 장을 편다 — 넘긴 장은 맨 위부터(종이 윗변이 막대 아래로) */
  const show = (to: number) => {
    flushSync(() => setAt(to))
    const top = host.current?.closest('#main')?.getBoundingClientRect().top ?? 0
    const bar = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--desk-bar-h')) || 0
    if (top < bar) window.scrollBy({ top: top - bar - 12 })
  }
  /** 키 · 화살표 · 밀기 · 다른 장으로 간 포커스 — 가루로 흩어졌다 모여 다음 장이 선다 */
  const go = (to: number) => {
    // 넘기던 중이면 그 장을 마저 펴고 거기서부터 센다
    cancelDust()
    const from = live.current.at
    const n = Math.max(0, Math.min(live.current.pages.length - 1, to))
    if (n === from) return
    if (!dustMotion()) return show(n)
    void pixelDust({ dir: n > from ? 1 : -1, swap: () => show(n) })
  }
  const goBy = (step: number) => {
    cancelDust()
    go(live.current.at + step)
  }
  const goRef = useRef(goBy)
  useLayoutEffect(() => {
    goRef.current = goBy
  })
  useEffect(() => cancelDust, [])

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

  // 손가락으로 옆으로 밀면 넘긴다(세로는 스크롤)
  const swipe = useRef<{ id: number; x: number; y: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse') swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const s = swipe.current
    swipe.current = null
    if (!s || s.id !== e.pointerId || e.type !== 'pointerup') return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.3) goBy(dx < 0 ? 1 : -1)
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

  const navLabel = (dir: Dir) => {
    if (locale === 'en') return dir > 0 ? 'Next page' : 'Previous page'
    return dir > 0 ? '다음 장' : '앞 장'
  }
  const nav = (dir: Dir) => {
    const off = dir > 0 ? at >= total - 1 : at <= 0
    return (
      <div className="paper-pages__nav" data-side={dir > 0 ? 'right' : 'left'}>
        <button
          type="button"
          className="paper-pages__arrow"
          data-dir={dir > 0 ? 'next' : 'prev'}
          // 접근 이름은 보이는 글(쪽수)을 품는다
          aria-label={`${navLabel(dir)} · ${at + 1} / ${total}`}
          title={navLabel(dir)}
          disabled={off}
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
        onPointerUp={turnable ? onPointerUp : undefined}
        onPointerCancel={turnable ? onPointerUp : undefined}
      >
        <div className="paper-pages__sheet">
          <div ref={flow} className="paper-pages__flow" style={flowStyle} tabIndex={-1} data-dust={turnable ? '' : undefined}>
            {children}
          </div>
          {turnable && (
            <p className="paper-pages__folio" aria-hidden>
              — {at + 1} —
            </p>
          )}
        </div>
      </div>
      {turnable && nav(-1)}
      {turnable && nav(1)}
    </>
  )
}
