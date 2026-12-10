'use client'

import { useCallback, useMemo, useRef, useState } from 'react'
import type React from 'react'
import { useSceneReady } from '../_host/useSceneReady'
import type { SceneProps } from '../_host/types'
import { useEscapeClose, usePidRuntime } from './runtime'
import type { PanelState, PidRuntimeRefs } from './types'
import { PidSchemeView } from './view'
import s from './scene.module.css'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'

const INITIAL_PANEL: PanelState = { open: false, data: null }

export default function Scene({ locale, running = true, onReady }: SceneProps) {
  // 언어가 바뀌면 LazyScene 이 새로 마운트한다 — 글자는 마운트 때 한 번 푼다
  const t = useCopy(COPY, locale)
  const [panel, setPanel] = useState<PanelState>(INITIAL_PANEL)

  // Terraform Apply Loop
  const smStateRef = useRef<SVGTextElement | null>(null)
  const smBackoffRef = useRef<SVGTextElement | null>(null)
  const smBarRef = useRef<SVGTextElement | null>(null)
  const applyFillRef = useRef<SVGRectElement | null>(null)

  // Ticker
  const tickerDotRef = useRef<SVGCircleElement | null>(null)
  const tickerHzRef = useRef<SVGTextElement | null>(null)

  // Interlock
  const ilBoxRef = useRef<SVGRectElement | null>(null)
  const ilGaugeRef = useRef<SVGCircleElement | null>(null)
  const ilPctRef = useRef<SVGTextElement | null>(null)
  const ilStatusRef = useRef<SVGTextElement | null>(null)
  const deployRORef = useRef<HTMLDivElement | null>(null)


  const runtimeRefs = useMemo<PidRuntimeRefs>(() => ({
    smStateRef,
    smBackoffRef,
    smBarRef,
    applyFillRef,
    tickerDotRef,
    tickerHzRef,
    ilBoxRef,
    ilGaugeRef,
    ilPctRef,
    ilStatusRef,
    deployRORef,
  }), [])

  const openPanel = useCallback((id: string) => {
    const d = t.panels[id]
    if (!d) return
    setPanel({ open: true, data: d })
  }, [t])

  const closePanel = useCallback(() => {
    setPanel((p) => ({ ...p, open: false }))
  }, [])

  useEscapeClose(closePanel)
  useSceneReady(onReady)
  usePidRuntime(running, runtimeRefs, s.good)

  const handleClick = useCallback(
    (e: React.MouseEvent<SVGElement | HTMLElement>) => {
      const id = (e.currentTarget as HTMLElement).dataset.id
      if (id) openPanel(id)
    },
    [openPanel],
  )

  return <PidSchemeView t={t} panel={panel} closePanel={closePanel} handleClick={handleClick} {...runtimeRefs} />
}
