// 작업실(Workspace)의 바깥 연결 — 페이지(iframe)와 주고받는 말 · 키보드, 이력서 종이가 화면에서 차지하는 자리.
import { useEffect, useState, type RefObject } from 'react'
import { FILM_AFTER_BOOT, TV_BOOTED, TV_CMD, TV_MESSAGE, TV_PAGES, TV_STATE, type TvCommand, type TvExitReason, type TvPages, type TvState } from '@/lib/tv-embed'
import type { WorkspaceEngine, ZoneId } from './engine'

interface FrameBridge {
  engineRef: RefObject<WorkspaceEngine | null>
  /** 마지막 렌더의 값 — 다가가 있는 물건 · 소리 · 크게 열기 */
  latest: RefObject<{ zone: ZoneId | null; sound: boolean; openFull: (override?: string) => void }>
  setPages: (p: { at: number; total: number }) => void
  setTransport: (t: { on: boolean; paused: boolean }) => void
  sendFilm: (msg: TvCommand) => void
  turnPage: (step: 1 | -1) => void
}

/** 페이지(iframe)와 주고받기 — 끝났다 · 홈으로(필름) / 재생 상태 / 이력서의 장, 그리고 Esc(물러나기) · ← →(장 넘기기) */
export function useFrameBridge({ engineRef, latest, setPages, setTransport, sendFilm, turnPage }: FrameBridge) {
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin) return
      const data = e.data as { type?: string; reason?: TvExitReason } | TvState | null
      if (data?.type === TV_MESSAGE) engineRef.current?.overview()
      // 필름의 부팅이 화면 속에서 끝났다 — 그대로 크게 보기로 파고들어 다음 장면부터 이어 튼다
      else if (data?.type === TV_BOOTED) {
        if (latest.current.zone === 'computer') latest.current.openFull(`/film?from=${FILM_AFTER_BOOT}`)
      } else if (data?.type === TV_PAGES) {
        const p = data as TvPages
        setPages({ at: p.at, total: p.total })
      } else if (data?.type === TV_STATE) {
        const st = data as TvState
        setTransport({ on: st.transport, paused: !!st.paused })
        if (st.transport)
          sendFilm({
            type: TV_CMD,
            cmd: 'volume',
            v: latest.current.sound ? 0.85 : 0,
          })
      }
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

/** 종이가 화면에서 차지하는 자리 — 화살표를 그 양옆에 둔다(CSS3D iframe 의 변환된 상자). 종이 앞에 섰을 때만 잰다 */
export function usePaperBox(atPaper: boolean, engineRef: RefObject<WorkspaceEngine | null>) {
  const [paperBox, setPaperBox] = useState<{ left: number; right: number; mid: number } | null>(null)
  useEffect(() => {
    if (!atPaper) return
    const measure = () => {
      const el = engineRef.current?.frameWindow('paper')?.frameElement as HTMLElement | null | undefined
      const r = el?.getBoundingClientRect()
      if (r && r.width > 0) setPaperBox({ left: r.left, right: r.right, mid: (r.top + r.bottom) / 2 })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [atPaper, engineRef])
  return paperBox
}
