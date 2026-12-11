'use client'

import { usePathname, useRouter } from 'next/navigation'
import { useCallback, useLayoutEffect, type MouseEvent } from 'react'
import { dustMotion, pixelDust } from '@/lib/pixelDust'

/** 옮겨 간 주소가 그려졌다 — 가루가 다시 모일 차례(pixelDust 의 swap 을 끝낸다) */
let landed: (() => void) | null = null

/** 탭 줄(두 장에 똑같이 있는 머리)은 그대로 두고 그 아래만 바꾼다 */
const keepTabs = (sheet: HTMLElement) => {
  const nav = sheet.querySelector('nav')
  return nav ? nav.getBoundingClientRect().bottom - sheet.getBoundingClientRect().top + 6 : 0
}

/**
 * 점검표 장끼리 옮겨 갈 때 — 지금 장이 가루로 흩어지고 다음 장이 가루가 모여 선다(lib/pixelDust).
 * `at` = 지금 장(-1 = 목록), 돌려주는 함수에 갈 장을 주면 그 링크의 onClick.
 */
export function useDustLinks(at: number) {
  const router = useRouter()
  const pathname = usePathname()
  useLayoutEffect(() => {
    landed?.()
    landed = null
  }, [pathname])

  return useCallback(
    (to: number) => (e: MouseEvent<HTMLAnchorElement>) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !dustMotion()) return
      const href = e.currentTarget.getAttribute('href')
      if (!href || href === window.location.pathname) return
      e.preventDefault()
      router.prefetch(href)
      void pixelDust({
        dir: to > at ? 1 : -1,
        keep: at >= 0 && to >= 0 ? keepTabs : undefined,
        swap: () =>
          new Promise<void>((resolve) => {
            landed = resolve
            router.push(href)
          }),
      })
    },
    [at, router],
  )
}
