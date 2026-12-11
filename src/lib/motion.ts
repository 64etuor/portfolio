// 사이트 전체의 움직임 토큰 — 곡선 · 길이 · 등장/퇴장. CSS 는 globals.css 의 같은 이름 변수(--ease-*, --dur-*)를 쓰고,
// JS(el.animate · 직접 돌리는 tween)는 여기를 쓴다. 두 쪽 값은 늘 같아야 한다 — 바꿀 땐 둘 다.
// 3D 작업실의 감쇠 · 스프링(프레임 단위 물리)은 components/workspace/anim.ts 에 따로 있다.
'use client'

import { useEffect, useState, useSyncExternalStore } from 'react'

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

export const easeOutCubic = (t: number) => 1 - (1 - t) ** 3

export const reducedMotion = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

const REDUCED_QUERY = '(prefers-reduced-motion: reduce)'
const subscribeReduced = (cb: () => void) => {
  const m = matchMedia(REDUCED_QUERY)
  m.addEventListener('change', cb)
  return () => m.removeEventListener('change', cb)
}
/** 움직임 줄이기 설정 — 바뀌면 따라간다(서버 · 하이드레이션 첫 렌더는 false) */
export const useReducedMotion = () => useSyncExternalStore(subscribeReduced, reducedMotion, () => false)

const subscribeNothing = () => () => {}
/** 클라이언트에서 그려졌나 — 서버 · 하이드레이션 첫 렌더는 false, 그 뒤 true(이펙트에서 setState 하지 않고) */
export const useHydrated = () =>
  useSyncExternalStore(
    subscribeNothing,
    () => true,
    () => false,
  )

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

/**
 * 제자리에서 바뀌는 글 · 내용의 겹쳐 바꾸기 — key 가 바뀌면 바로 앞 내용(prev)을 exitMs 동안 함께 돌려준다.
 * 둘을 같은 칸에 겹쳐 그린다: prev 는 사라지는 쪽, cur 는 n 을 React key 로 새로 서는 쪽.
 * swapped = 이번 cur 가 앞 내용을 이어받아 섰다 — cur 의 등장 애니메이션은 이것으로 건다(prev 가 걷힌 뒤에도 그대로 둬야
 * 애니메이션이 끝나기 전에 떼여 튀지 않는다). 처음 서거나(앞 key 가 null) 움직임 줄이기면 prev 없이 그냥 바뀐다.
 * key 는 보이는 내용을 가려야 한다(언어가 바뀌면 글이 바뀌므로 언어도 넣는다) — prev 는 key 가 바뀐 그때의 값이다.
 */
export function useSwap<T>(value: T, key: string | number | null, exitMs: number = DUR.fast): { cur: T; prev: T | null; n: number; swapped: boolean } {
  const [s, setS] = useState<{ key: string | number | null; last: T; prev: T | null; n: number; swapped: boolean }>({ key, last: value, prev: null, n: 0, swapped: false })
  if (key !== s.key) {
    const prev = s.key == null || reducedMotion() ? null : s.last
    setS({ key, last: value, prev, n: s.n + 1, swapped: prev != null })
  }
  useEffect(() => {
    if (s.prev == null) return
    const t = window.setTimeout(() => setS((v) => (v.n === s.n ? { ...v, prev: null } : v)), exitMs)
    return () => window.clearTimeout(t)
  }, [s.n, s.prev, exitMs])
  return { cur: value, prev: s.prev, n: s.n, swapped: s.swapped }
}
