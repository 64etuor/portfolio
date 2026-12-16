'use client'

import { useEffect, useRef, useState } from 'react'
import { useSceneReady } from '../_host/useSceneReady'
import type { SceneProps } from '../_host/types'
import { projectBySlug } from '@content/projects'
import { ProjectDrawer } from '@/components/projects/ProjectDrawer'
import { GanttView } from './view'

/* ════════════════════════════════════════════════════════════════
   SCENE · 프로젝트 타임라인 — 벽에 걸린 인쇄물 한 장.
   회사 칸 · 프로젝트 이름 · 연도 축 위 막대 · 오늘 선. gantt = career CANON(data.ts).
   줄에 마우스를 올리면(줄이나 뜬 카드를 누르면 고정) 조용한 상세 카드 하나(역할 · 기간 · 지표 1–2 · 문서/장면 링크).
   ════════════════════════════════════════════════════════════════ */

export default function Scene({ onReady, locale = 'ko' }: SceneProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const plotRef = useRef<HTMLDivElement | null>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [selected, setSelected] = useState<string | null>(null)
  const [viaKeyboard, setViaKeyboard] = useState(false)
  const [drawerSlug, setDrawerSlug] = useState<string | null>(null)
  // 고정된 줄이 없을 때만 호버로 미리 본다. 잠깐 스치는 것엔 열지 않고(의도 지연), 카드로 옮겨 가는 동안엔 닫지 않는다(유예)
  const [hovered, setHovered] = useState<string | null>(null)
  const hoverTimer = useRef(0)
  const HOVER_OPEN_MS = 90
  const HOVER_CLOSE_MS = 180
  const hoverRow = (id: string | null) => {
    window.clearTimeout(hoverTimer.current)
    if (selected) return
    if (id) hoverTimer.current = window.setTimeout(() => setHovered(id), hovered ? 0 : HOVER_OPEN_MS)
    else hoverTimer.current = window.setTimeout(() => setHovered(null), HOVER_CLOSE_MS)
  }
  const hoverCard = (on: boolean) => {
    window.clearTimeout(hoverTimer.current)
    if (!selected && !on) hoverTimer.current = window.setTimeout(() => setHovered(null), HOVER_CLOSE_MS)
  }
  useEffect(() => () => window.clearTimeout(hoverTimer.current), [])
  useSceneReady(onReady)

  // 차트 폭 · 남은 높이 — 호스트(스테이지) 높이에서 머리글을 뺀 만큼. 1280×720 포스터 화면에 스크롤 없이 들어가게.
  useEffect(() => {
    const root = rootRef.current
    const plot = plotRef.current
    const host = root?.parentElement
    if (!root || !plot || !host) return
    const measure = () => {
      const w = plot.clientWidth
      const h = host.clientHeight - plot.offsetTop - parseFloat(getComputedStyle(root).paddingBottom)
      setBox((prev) => (prev.w === w && prev.h === h ? prev : { w, h }))
    }
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(host)
    ro.observe(plot)
    return () => ro.disconnect()
  }, [])

  const focusRow = (id: string) => rootRef.current?.querySelector<SVGGElement>(`[data-row="${id}"]`)?.focus()

  const clearPreview = () => {
    window.clearTimeout(hoverTimer.current)
    setHovered(null)
  }
  const pin = (id: string, keyboard: boolean) => {
    clearPreview()
    setViaKeyboard(keyboard)
    setSelected(id)
  }
  const close = () => {
    clearPreview()
    const id = selected
    const inCard = !!document.activeElement?.closest('[data-card]')
    setSelected(null)
    if (id && inCard) focusRow(id)
  }

  // 키보드로 열었으면 카드로 초점을 옮긴다(닫으면 막대로 돌아온다).
  useEffect(() => {
    if (selected && viaKeyboard) rootRef.current?.querySelector<HTMLButtonElement>('[data-close]')?.focus()
  }, [selected, viaKeyboard])

  // 열린 동안: Esc · 바깥 누르기로 닫는다.
  useEffect(() => {
    if (!selected) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      setSelected(null)
      focusRow(selected)
    }
    const onDown = (e: PointerEvent) => {
      if (!(e.target as Element | null)?.closest('[data-row],[data-card]')) setSelected(null)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown)
    }
  }, [selected])

  return (
    <>
      <GanttView
        locale={locale}
        rootRef={rootRef}
        plotRef={plotRef}
        width={box.w}
        availH={box.h}
        selected={selected ?? hovered}
        onHoverRow={hoverRow}
        onHoverCard={hoverCard}
        onPinCard={() => hovered && pin(hovered, false)}
        onSelect={pin}
        onClose={close}
        onOpenDoc={(slug) => {
          setSelected(null)
          clearPreview()
          setDrawerSlug(slug)
        }}
      />
      <ProjectDrawer project={drawerSlug ? (projectBySlug(drawerSlug) ?? null) : null} onClose={() => setDrawerSlug(null)} />
    </>
  )
}
