// 작업실(Workspace)의 바깥 연결 — 페이지(iframe)와 주고받는 말 · 키보드, 이력서 종이가 화면에서 차지하는 자리.
import { useEffect, useState, type RefObject } from 'react'
import { FILM_AFTER_BOOT, TV_BACK, TV_BOOTED, TV_HOLO, TV_MESSAGE, TV_PAGES, TV_SCENE, type TvBack, type TvExitReason, type TvHolo, type TvPages } from '@/lib/tv-embed'
import type { WorkspaceEngine, ZoneId } from './engine'

interface FrameBridge {
  engineRef: RefObject<WorkspaceEngine | null>
  /** 마지막 렌더의 값 — 다가가 있는 물건 · 크게 열기 */
  latest: RefObject<{ zone: ZoneId | null; openFull: (override?: string) => void }>
  setPages: (p: { at: number; total: number }) => void
  /** 목록으로 돌아갈 길이 있는 장을 띄운 창(TV_BACK on) — 꺼지면 null. 홈은 지금 클립보드 창과 같을 때만 단추를 단다(새로 열린 창의 묵은 값 무시) */
  setCanBack: (win: Window | null) => void
  turnPage: (step: 1 | -1) => void
}

/** 페이지(iframe)와 주고받기 — 끝났다 · 홈으로(필름) / 이력서의 장 / 스킬 홀로그램, 그리고 Esc(물러나기) · ← →(장 넘기기) */
export function useFrameBridge({ engineRef, latest, setPages, setCanBack, turnPage }: FrameBridge) {
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin) return
      const data = e.data as { type?: string; reason?: TvExitReason; path?: string } | null
      if (data?.type === TV_MESSAGE) engineRef.current?.overview()
      else if (data?.type === TV_SCENE && latest.current.zone === 'board' && e.source === engineRef.current?.frameWindow('board')) {
        if (typeof data.path === 'string' && /^\/s\/[a-z0-9-]+$/.test(data.path)) latest.current.openFull(data.path)
      }
      // 필름의 부팅이 화면 속에서 끝났다 — 그대로 크게 보기로 파고들어 다음 장면부터 이어 튼다
      else if (data?.type === TV_BOOTED) {
        if (latest.current.zone === 'computer') latest.current.openFull(`/film?from=${FILM_AFTER_BOOT}`)
      } else if (data?.type === TV_HOLO) {
        // 클립보드에서 고른 장면들 → 클립보드 앞 홀로그램
        const h = data as TvHolo
        engineRef.current?.setHolo(h.items, h.focus)
      } else if (data?.type === TV_PAGES) {
        const p = data as TvPages
        setPages({ at: p.at, total: p.total })
      } else if (data?.type === TV_BACK) setCanBack((data as TvBack).on ? (e.source as Window | null) : null)
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && latest.current.zone) engineRef.current?.overview()
      else if (latest.current.zone === 'paper' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault()
        turnPage(e.key === 'ArrowRight' ? 1 : -1)
      }
    }
    window.addEventListener('message', onMessage)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('message', onMessage)
      window.removeEventListener('keydown', onKey)
    }
    // 처음 한 번만 단다 — 바뀌는 값은 latest · engineRef 로 읽는다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
}

/**
 * 다가간 물건의 페이지(CSS3D iframe)가 화면에서 차지하는 상자 · 그 창 — 둘레에 단추(넘김 화살표 · 「← 이전」)를 단다. 그 앞에 섰을 때만 잰다.
 * 창 크기가 바뀌면 두 프레임 뒤에 다시 잰다 — 엔진이 카메라 자세를 다시 잡고(ResizeObserver) CSS3D 변환을 새로 그린 뒤여야 맞는 자리다
 */
export function useFrameBox(zone: ZoneId | null, engineRef: RefObject<WorkspaceEngine | null>) {
  const [box, setBox] = useState<{ left: number; right: number; top: number; bottom: number; win: Window } | null>(null)
  useEffect(() => {
    if (!zone) return
    let raf = 0
    const measure = () => {
      const win = engineRef.current?.frameWindow(zone)
      const r = (win?.frameElement as HTMLElement | null | undefined)?.getBoundingClientRect()
      if (win && r && r.width > 0) setBox({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, win })
    }
    const later = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => (raf = requestAnimationFrame(measure)))
    }
    measure()
    window.addEventListener('resize', later)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', later)
    }
  }, [zone, engineRef])
  return box
}
