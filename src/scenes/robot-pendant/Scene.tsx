'use client'

import { useEffect, useRef } from 'react'
import { useCopy } from '../_host/copy'
import { useSceneCanvas } from '../_host/useSceneCanvas'
import { useSceneReady } from '../_host/useSceneReady'
import type { Frame, SceneProps } from '../_host/types'
import { createRuntime } from './dom'
import { drawRuntime } from './draw'
import { initRuntime, wireEvents } from './runtime'
import type { Runtime } from './types'
import { useFitDevice } from './useFitDevice'
import { COPY } from './copy'
import { DeviceView } from './view'

export default function Scene({ locale, running = true, onReady }: SceneProps) {
  // 언어가 바뀌면 LazyScene 이 새로 마운트한다 — 글자는 마운트 때 한 번 푼다
  const t = useCopy(COPY, locale)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const runtimeRef = useRef<Runtime | null>(null)

  useSceneReady(onReady)
  // 모바일에서 1320px 고정폭 본체를 호스트 폭에 맞춰 축소(--fit). 데스크톱은 1=무변화.
  useFitDevice(rootRef)

  useEffect(() => {
    const root = rootRef.current
    if (!root) return
    const rt = createRuntime(root, t)
    runtimeRef.current = rt
    const cleanups = wireEvents(rt)
    initRuntime(rt)
    return () => {
      cleanups.forEach((cleanup) => cleanup())
      rt.timers.forEach((t) => window.clearTimeout(t))
      rt.intervals.forEach((t) => window.clearInterval(t))
      if (rt.toastT !== null) window.clearTimeout(rt.toastT)
      runtimeRef.current = null
    }
  }, [t])

  const canvasRef = useSceneCanvas((g: CanvasRenderingContext2D, fr: Frame) => {
    const rt = runtimeRef.current
    if (!rt) {
      g.clearRect(0, 0, fr.w, fr.h)
      return
    }
    drawRuntime(g, fr, rt)
  }, { running })

  return <DeviceView rootRef={rootRef} canvasRef={canvasRef} t={t} />
}
