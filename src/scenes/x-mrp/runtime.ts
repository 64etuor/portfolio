// 런타임 — 고정 설계 캔버스(STAGE_W×STAGE_H)를 컨테이너에 맞춰 축소 · 인트로 종료 타이머.
// 모든 옵저버 · 타이머는 cleanup 에서 정리한다.

import type { RefObject } from 'react'

export const STAGE_W = 1440
export const STAGE_H = 810
/** 인트로(전개 애니메이션)가 끝나는 시점(ms) — 이후 셀 재마운트가 인트로를 다시 틀지 않게 끈다 */
export const INTRO_MS = 3700

export interface RuntimeRefs {
  rootRef: RefObject<HTMLDivElement | null>
  stageRef: RefObject<HTMLDivElement | null>
}

export interface Runtime {
  mount(onIntroEnd: () => void): () => void
}

// 런타임은 ref 를 렌더 밖(이펙트)에서만 읽는다 — 묶음은 함수로 받는다
export function createRuntime(getRefs: () => RuntimeRefs): Runtime {
  return {
    mount(onIntroEnd) {
      const refs = getRefs()
      const root = refs.rootRef.current
      const stage = refs.stageRef.current
      if (!root || !stage) return () => {}
      const fit = () => {
        const k = Math.min(root.clientWidth / STAGE_W, root.clientHeight / STAGE_H)
        if (k > 0) stage.style.setProperty('--k', String(k))
      }
      fit()
      const ro = new ResizeObserver(fit)
      ro.observe(root)
      const timer = window.setTimeout(onIntroEnd, INTRO_MS)
      return () => {
        ro.disconnect()
        window.clearTimeout(timer)
      }
    },
  }
}
