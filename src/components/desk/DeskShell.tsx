'use client'

import { usePathname } from 'next/navigation'
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react'
import { zoneForPath } from '@/lib/desk/zones'
import { DeskBar } from './DeskBar'
import { PaperPages } from './PaperPages'
import { releaseHandoff, syncBackdrop } from '@/lib/desk/page-handoff'
import { EASE, useSwap } from '@/lib/motion'
import { getBgm } from '@/components/workspace/bgm'
import { onRoute } from '@/components/workspace/parked'
import './desk.css'

/** 바탕이 바뀔 때 앞 바탕 위로 새 바탕이 스미는 시간(desk.css .desk-backdrop[data-fade]) */
const BACKDROP_FADE_MS = 450

/** 작업실 자체(/)와 컴퓨터 화면을 통째로 쓰는 필름(/film)은 틀 없이 그린다 */
const BARE = new Set(['/', '/film'])
/**
 * 장면 · 묶음은 모니터 한 대를 꽉 채운다 — 종이처럼 스크롤되는 문서가 아니다.
 * 단 물건 자체가 장면인 경우(벽의 간트 차트 = /s/gantt-cpm)는 그 물건(액자)으로 든다.
 */
const isImmersive = (p: string, home: string) => p.startsWith('/s/') && p !== home

/**
 * 사이트의 틀 — 모든 페이지는 작업실의 물건 하나를 가까이 든 모습이다.
 *
 * 루트 레이아웃이 한 번 그리고 계속 남는다. 길이 바뀌면 어느 물건인지(zones.ts)를 다시 찾아
 *  - 위 막대(DeskBar): 작업실로 · 지금 든 물건 · 다른 물건 · 낮/밤 · 언어
 *  - 바탕(.desk-backdrop): 물건이 놓인 자리 — 책상 나무 · 벽 · 코르크 · 꺼진 방
 *  - 물건(#main[data-surface]): 종이 · 클립보드 · 액자 · 핀 보드 · 모니터 베젤
 * 을 맞춘다. 재질의 생김새는 모두 desk.css 에 있고, 여기는 어느 재질인지만 정한다.
 *
 * #main 은 늘 같은 자리에 있다(건너뛰기 링크의 목적지 · 테스트의 기준). 막대는 #main 밖이라
 * 페이지 본문의 언어 검사에 섞이지 않는다.
 */
export function DeskShell({ children }: { children: ReactNode }) {
  const pathname = usePathname()
  const zone = BARE.has(pathname) ? null : zoneForPath(pathname)
  const immersive = zone ? isImmersive(pathname, zone.href) : false
  const main = useRef<HTMLDivElement>(null)
  const firstPaint = useRef(true)
  // 앞 길의 물건(영역 · 몰입 여부) — 같은 물건 안에서 옮겨 가면(/projects → /projects/x, 스킬 앞 · 뒤) 물건은 두고 내용만 바꾼다
  const prevObject = useRef<string | null>(null)
  // 바탕 — 다른 재질로 가면 앞 바탕을 깔아 둔 채 새 바탕이 그 위로 스민다
  const surface = zone ? (immersive ? 'room' : zone.surface) : null
  const backdrop = useSwap(surface, surface, BACKDROP_FADE_MS)

  // 턴테이블 음악은 사이트 어디서나 흐른다 — 필름(제 음악이 있다)에서만 소리를 내린다(돌아오면 다시 차오른다)
  useEffect(() => {
    getBgm().setLevel('route', pathname.startsWith('/film') ? 0 : 1)
    // 멈춰 둔 작업실 — 자기 WebGL 을 쓰는 페이지(필름 · 장면)로 가면 치운다
    onRoute(pathname)
  }, [pathname])

  // 들어올 때 물건이 손에 들려 올라온다. 첫 문서 로드에는 하지 않는다(첫 페인트를 늦출 이유가 없다).
  useLayoutEffect(() => {
    syncBackdrop(pathname)
    // 작업실에서 넘어왔다 — 얹어 둔 마지막 화면을 걷는다. 그 화면 속 물건이 이미 이 자리에 있었으면(종이) 떠오르지 않고 그대로 선다
    const handoff = pathname === '/' ? null : releaseHandoff()
    const object = zone ? `${zone.id}:${immersive ? 'screen' : zone.surface}` : null
    const sameObject = object != null && object === prevObject.current
    prevObject.current = object
    if (firstPaint.current) {
      firstPaint.current = false
      return
    }
    const el = main.current
    if (!el || !zone || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    if (document.documentElement.dataset.embed === 'tv' || handoff === 'shot') return
    // 가루 전환 중 — 흩어졌다 모이는 게 전환이다(물건을 다시 들어 올리지 않는다, lib/pixelDust)
    if (document.documentElement.dataset.dusting !== undefined) return
    if (sameObject) {
      // 같은 물건 — 재질은 그대로 두고 그 위의 내용만 살짝 올라오며 선다
      const anims = Array.from(el.children, (child) =>
        child.animate(
          [
            { opacity: 0, transform: 'translateY(8px)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 280, easing: EASE.out },
        ),
      )
      return () => anims.forEach((a) => a.cancel())
    }
    const anim = el.animate(
      immersive
        ? [
            { opacity: 0, transform: 'scale(0.985)' },
            { opacity: 1, transform: 'none' },
          ]
        : [
            { opacity: 0, transform: 'translateY(22px) scale(0.99)' },
            { opacity: 1, transform: 'none' },
          ],
      { duration: immersive ? 520 : 640, easing: EASE.out },
    )
    return () => anim.cancel()
  }, [pathname, zone, immersive])

  return (
    <>
      {backdrop.cur && backdrop.prev && <div key={backdrop.n - 1} className="desk-backdrop" data-surface={backdrop.prev} aria-hidden />}
      {backdrop.cur && <div key={backdrop.n} className="desk-backdrop" data-surface={backdrop.cur} data-fade={backdrop.swapped ? '' : undefined} aria-hidden />}
      {zone && <DeskBar zone={zone} pathname={pathname} />}
      {/* 페이지가 각자 <main> 을 가진다 — 여기는 건너뛰기 링크의 목적지인 <div> */}
      <div
        id="main"
        ref={main}
        className={zone ? 'desk-object' : undefined}
        data-surface={zone ? (immersive ? 'screen' : zone.surface) : undefined}
        data-immersive={immersive ? '' : undefined}
        data-screen={immersive ? '' : undefined}
      >
        {/* 책상 위 종이(이력서)는 낱장으로 넘겨 본다 — 한 장 이력서(/resume/summary)가 첫 장, 넘기면 전체 이력서 */}
        {zone?.surface === 'paper' && !immersive ? <PaperPages>{children}</PaperPages> : children}
      </div>
    </>
  )
}
