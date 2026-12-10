'use client'

import { useEffect, useRef } from 'react'
import { SceneHost } from '../_host/SceneHost'
import { useSceneReady } from '../_host/useSceneReady'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import s from './scene.module.css'
import { COPY } from './copy'
import { createRuntime } from './runtime'
import { DecisionOSView } from './view'

export default function Scene({ locale = 'ko', running = true, onReady }: SceneProps) {
  // 언어가 바뀌면 LazyScene 이 새로 마운트한다 — 글자는 마운트 때 한 번 푼다
  const t = useCopy(COPY, locale)
  const rootRef = useRef<HTMLDivElement | null>(null)
  useSceneReady(onReady)

  useEffect(() => {
    const root = rootRef.current
    if (!root || !running) return
    return createRuntime(root, t, locale)
  }, [running, t, locale])

  return (
    <SceneHost className={s.root} bg="#06080c" scroll>
      <DecisionOSView rootRef={rootRef} t={t} />
    </SceneHost>
  )
}
