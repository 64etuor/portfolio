'use client'

import { useEffect, useRef, useState } from 'react'
import { useSceneReady } from '../_host/useSceneReady'
import type { SceneProps } from '../_host/types'
import { projectBySlug } from '@content/projects'
import { ProjectDrawer } from '@/components/projects/ProjectDrawer'
import { GanttView } from './view'

/* ════════════════════════════════════════════════════════════════
   SCENE · 커리어 타임라인 — 벽에 걸린 인쇄물 한 장.
   회사 줄 아래 프로젝트 막대 · 연도 눈금 · 오늘 선 · 마일스톤. gantt = career CANON(data.ts).
   막대를 누르면 조용한 상세 카드 하나(역할 · 기간 · 지표 1–2 · 문서/장면 링크).
   ════════════════════════════════════════════════════════════════ */

export default function Scene({ onReady, locale = 'ko' }: SceneProps) {
  const rootRef = useRef<HTMLDivElement | null>(null)
  const plotRef = useRef<HTMLDivElement | null>(null)
  const [box, setBox] = useState({ w: 0, h: 0 })
  const [selected, setSelected] = useState<string | null>(null)
  const [viaKeyboard, setViaKeyboard] = useState(false)
  const [drawerSlug, setDrawerSlug] = useState<string | null>(null)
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

  const close = () => {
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
        selected={selected}
        onSelect={(id, kbd) => {
          setViaKeyboard(kbd)
          setSelected((cur) => (cur === id ? null : id))
        }}
        onClose={close}
        onOpenDoc={(slug) => {
          setSelected(null)
          setDrawerSlug(slug)
        }}
      />
      <ProjectDrawer project={drawerSlug ? projectBySlug(drawerSlug) ?? null : null} onClose={() => setDrawerSlug(null)} />
    </>
  )
}
