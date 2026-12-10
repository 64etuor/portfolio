'use client'

import { useEffect, useRef, useState } from 'react'
import { useSceneCanvas } from '../_host/useSceneCanvas'
import { useSceneReady } from '../_host/useSceneReady'
import type { SceneProps } from '../_host/types'
import { createRuntime, type InstrumentRackRuntime } from './runtime'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { SceneView, type SceneViewRefs } from './view'

export default function Scene({ locale, running = true, onReady }: SceneProps) {
  // 언어가 바뀌면 LazyScene 이 새로 마운트한다 — 글자는 마운트 때 한 번 푼다
  const t = useCopy(COPY, locale)
  useSceneReady(onReady)
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([])
  const qRef = useRef<HTMLDivElement | null>(null)
  const aRef = useRef<HTMLDivElement | null>(null)
  const levRef = useRef<HTMLSpanElement | null>(null)
  const idxRef = useRef<HTMLSpanElement | null>(null)
  const ledTotalRef = useRef<HTMLDivElement | null>(null)
  const dmmWinRef = useRef<HTMLDivElement | null>(null)
  const surgeDotRef = useRef<HTMLSpanElement | null>(null)
  const finalStepRef = useRef<HTMLDivElement | null>(null)
  const digitRefs = useRef<Array<HTMLSpanElement | null>>([])
  const wfSvgRef = useRef<SVGSVGElement | null>(null)
  const scopeSvgRef = useRef<SVGSVGElement | null>(null)
  const gaugeSvgRef = useRef<SVGSVGElement | null>(null)

  // 런타임은 ref 를 렌더 밖(이펙트 · 프레임 · 클릭)에서만 읽는다 — 묶음은 함수로 넘긴다
  const [runtime] = useState<InstrumentRackRuntime>(() =>
    createRuntime(() => ({
      rowRefs,
      qRef,
      aRef,
      levRef,
      idxRef,
      ledTotalRef,
      dmmWinRef,
      surgeDotRef,
      finalStepRef,
      digitRefs,
      wfSvgRef,
      scopeSvgRef,
      gaugeSvgRef,
    }), t),
  )

  useEffect(() => runtime.setupReducedMotion(), [runtime])
  useEffect(() => {
    runtime.setupDom()
  }, [runtime])

  const canvasRef = useSceneCanvas((_g, f) => runtime.tick(f), { running })

  const refs: SceneViewRefs = {
    canvasRef,
    rowRefs,
    qRef,
    aRef,
    levRef,
    idxRef,
    ledTotalRef,
    dmmWinRef,
    surgeDotRef,
    finalStepRef,
    digitRefs,
    wfSvgRef,
    scopeSvgRef,
    gaugeSvgRef,
  }

  return <SceneView refs={refs} t={t} onSelectLedger={runtime.selectLedger} />
}
