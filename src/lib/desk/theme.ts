'use client'

// 낮 · 밤 — 사이트 전체가 한 값을 쓴다(작업실의 창 · 페이지 위 막대의 단추 · 작업실 안에 띄운 페이지).
//
// 값은 html[data-theme] 와 localStorage 에 있다. 첫 페인트 전에 루트 레이아웃의 부트 스크립트가 맞추고,
// 바뀌면 같은 문서의 구독자(useDeskTheme)와 다른 문서(작업실 안 iframe · 다른 탭)가 함께 따라간다.
import { useSyncExternalStore } from 'react'
import { THEME_STORAGE_KEY, type ThemeId } from './theme-boot'

export { THEME_STORAGE_KEY, type ThemeId }

const EVENT = 'pf-theme-change'

export function readTheme(): ThemeId {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

/** 낮밤이 바뀌는 동안 잠깐 html 에 theme-fade 를 걸어 색이 스미듯 넘어가게(globals.css) — 작업실 방의 빛과 같은 길이 */
let fadeTimer = 0
function fadeTheme(theme: ThemeId) {
  const root = document.documentElement
  if (root.dataset.theme === theme) return
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    root.classList.add('theme-fade')
    window.clearTimeout(fadeTimer)
    fadeTimer = window.setTimeout(() => root.classList.remove('theme-fade'), 1300)
  }
  root.dataset.theme = theme
}

export function setTheme(theme: ThemeId) {
  fadeTheme(theme)
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme)
  } catch {
    /* storage blocked */
  }
  window.dispatchEvent(new Event(EVENT))
}

function subscribe(onChange: () => void) {
  // 다른 문서(작업실의 iframe ↔ 부모)가 바꾸면 storage 이벤트로 온다 — 이 문서의 html 도 맞춘다
  const onStorage = (e: StorageEvent) => {
    if (e.key !== THEME_STORAGE_KEY || (e.newValue !== 'light' && e.newValue !== 'dark')) return
    fadeTheme(e.newValue)
    onChange()
  }
  window.addEventListener(EVENT, onChange)
  window.addEventListener('storage', onStorage)
  return () => {
    window.removeEventListener(EVENT, onChange)
    window.removeEventListener('storage', onStorage)
  }
}

/** 지금 낮 · 밤(서버 · 하이드레이션 첫 렌더는 낮 — 부트 스크립트가 html 은 이미 맞춰 두었다). */
export function useDeskTheme(): ThemeId {
  return useSyncExternalStore(subscribe, readTheme, () => 'light')
}
