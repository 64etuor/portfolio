// 사이트 전체의 움직임 토큰 — 곡선 · 길이 · 등장/퇴장. CSS 는 globals.css 의 같은 이름 변수(--ease-*, --dur-*)를 쓰고,
// JS(el.animate · 직접 돌리는 tween)는 여기를 쓴다. 두 쪽 값은 늘 같아야 한다 — 바꿀 땐 둘 다.
// 3D 작업실의 감쇠 · 스프링(프레임 단위 물리)은 components/workspace/anim.ts 에 따로 있다.
'use client'

import { useEffect, useState } from 'react'

/** CSS cubic-bezier 문자열 — el.animate 의 easing · style.transition 에 그대로 */
export const EASE = {
  /** 기본: 빠르게 나와 길게 내려앉는다(등장 · 이동) */
  out: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
  /** 대칭에 가까운 표준 곡선(겹쳐 바뀌는 페이드 · 덮개 걷기) */
  standard: 'cubic-bezier(0.4, 0, 0.2, 1)',
  /** 천천히 떠나 빨라진다(사라짐 · 덮기) */
  in: 'cubic-bezier(0.5, 0, 0.75, 0)',
  /** 아주 길게 감속(큰 면이 자리 잡을 때) */
  expo: 'cubic-bezier(0.16, 1, 0.3, 1)',
  /** 살짝 넘쳤다 돌아온다(누름 · 튀어 오름) */
  spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
} as const

/** ms */
export const DUR = { fast: 160, base: 240, slow: 420, page: 560 } as const

/** CSS cubic-bezier 와 같은 곡선을 JS 함수로(x 로 t 를 풀어 y) — 직접 돌리는 tween 용 */
export function bezier(x1: number, y1: number, x2: number, y2: number) {
  const f = (a: number, b: number, t: number) => 3 * a * t * (1 - t) ** 2 + 3 * b * t * t * (1 - t) + t ** 3
  return (x: number) => {
    if (x <= 0) return 0
    if (x >= 1) return 1
    let lo = 0
    let hi = 1
    for (let i = 0; i < 22; i++) {
      const m = (lo + hi) / 2
      if (f(x1, x2, m) < x) lo = m
      else hi = m
    }
    return f(y1, y2, (lo + hi) / 2)
  }
}
export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3
export const easeInOutCubic = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2)

export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

export type PresenceState = 'in' | 'out'
/**
 * 붙였다 떼는 것의 등장 · 퇴장 — 값이 사라져도 퇴장 애니메이션 동안은 마지막 값을 들고 있다.
 * 돌려준 state 를 data-state 로 달고, CSS 에서 [data-state='in'|'out'] 에 등장 · 퇴장 애니메이션을 건다(퇴장 길이 = exitMs).
 * 값이 다른 것으로 바로 바뀌면(행 → 다른 행) 같은 요소에서 내용만 바뀐다(다시 등장하지 않는다).
 */
export function usePresence<T>(value: T | null, exitMs: number = DUR.base): { shown: T | null; state: PresenceState } {
  const [kept, setKept] = useState<T | null>(value)
  // 새 값은 렌더 중에 바로 잡는다(파생 상태) — 효과에서 동기로 바꾸면 한 번 더 그린다
  if (value != null && value !== kept) setKept(value)
  useEffect(() => {
    if (value != null || kept == null) return
    const t = window.setTimeout(() => setKept(null), reducedMotion() ? 0 : exitMs)
    return () => window.clearTimeout(t)
  }, [value, kept, exitMs])
  return { shown: value ?? kept, state: value != null ? 'in' : 'out' }
}
