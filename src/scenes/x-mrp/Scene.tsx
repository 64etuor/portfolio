'use client'

import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useSceneReady } from '../_host/useSceneReady'
import type { SceneProps } from '../_host/types'
import { useCopy } from '../_host/copy'
import { COPY } from './copy'
import { MPS0, MPS_MAX, MPS_STEP, SELECTED0, WEEK0 } from './data'
import { explode } from './mrp'
import { createRuntime, type Runtime } from './runtime'
import { MrpView } from './view'

// MRP — MPS 한 칸을 바꾸면 BOM 레벨 순으로 전개가 다시 돌고, 바뀐 칸이 레벨 지연을 두고 번쩍인다.
export default function Scene({ locale, onReady }: SceneProps) {
  const t = useCopy(COPY, locale)
  useSceneReady(onReady)

  const rootRef = useRef<HTMLDivElement | null>(null)
  const stageRef = useRef<HTMLDivElement | null>(null)
  const [runtime] = useState<Runtime>(() => createRuntime(() => ({ rootRef, stageRef })))

  const [live, setLive] = useState(false)
  const [sel, setSel] = useState(SELECTED0)
  const [week, setWeek] = useState(WEEK0)
  // 직전 MPS 를 같이 들고 있어야 바뀐 칸을 렌더 중에 비교할 수 있다(ver = 깜빡임 재시작 키)
  const [mpsState, setMpsState] = useState({ mps: MPS0, prev: MPS0, ver: 0 })

  useLayoutEffect(() => runtime.mount(() => setLive(true)), [runtime])

  const plan = useMemo(() => explode(mpsState.mps), [mpsState.mps])
  const prevPlan = useMemo(() => explode(mpsState.prev), [mpsState.prev])

  const setMps = useCallback((next: number[]) => {
    setLive(true)
    setMpsState((s) => ({ mps: next, prev: s.mps, ver: s.ver + 1 }))
  }, [])

  const bump = useCallback(
    (w: number, d: number) => {
      const v = Math.max(0, Math.min(MPS_MAX, mpsState.mps[w] + d * MPS_STEP))
      if (v === mpsState.mps[w]) return
      setWeek(w)
      setMps(mpsState.mps.map((q, i) => (i === w ? v : q)))
    },
    [mpsState.mps, setMps],
  )

  return (
    <MrpView
      t={t}
      locale={locale}
      rootRef={rootRef}
      stageRef={stageRef}
      live={live}
      mps={mpsState.mps}
      ver={mpsState.ver}
      plan={plan}
      prevPlan={prevPlan}
      sel={sel}
      week={week}
      onSelect={setSel}
      onWeek={setWeek}
      onBump={bump}
      onReset={() => setMps(MPS0)}
    />
  )
}
