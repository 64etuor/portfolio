// @vitest-environment happy-dom
import { createElement } from 'react'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { snapshotFade } from '@/lib/snapshotFade'
import { setTheme, themeBySnapshot, useDeskTheme } from './theme'
import { THEME_BOOT_SCRIPT, THEME_PERIOD_KEY, THEME_STORAGE_KEY } from './theme-boot'

// 사진 교차 페이드(View Transitions)는 기본으로 못 쓰는 곳처럼 — 필요한 테스트만 켠다
vi.mock('@/lib/snapshotFade', () => ({ snapshotFade: vi.fn(() => false) }))

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const root = document.documentElement
// 2026-12-14 12:00 KST — 서울은 낮(d20261214)
const NOON_KST = new Date(Date.UTC(2026, 11, 14, 3))

function stubReducedMotion(reduce: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation((q: string) => ({ matches: reduce && q.includes('reduce'), media: q }) as MediaQueryList)
}

function bootTheme() {
  // 새로 고침 — 부트 스크립트가 이 문서의 localStorage 로 html 을 맞춘다
  delete root.dataset.theme
  new Function(THEME_BOOT_SCRIPT)()
  return root.dataset.theme
}

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(NOON_KST)
  localStorage.clear()
  root.dataset.theme = 'light'
  root.classList.remove('theme-fade')
  delete root.dataset.vt
  vi.mocked(snapshotFade).mockImplementation(() => false)
  stubReducedMotion(false)
})

afterEach(() => {
  vi.runOnlyPendingTimers()
  vi.useRealTimers()
})

describe('setTheme', () => {
  it('applies the theme to html and remembers it for the current Seoul period', () => {
    setTheme('dark')
    expect(root.dataset.theme).toBe('dark')
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
    expect(localStorage.getItem(THEME_PERIOD_KEY)).toBe('d20261214')
  })

  it('survives a reload during the same period (boot script keeps the choice)', () => {
    setTheme('dark')
    expect(bootTheme()).toBe('dark')
  })

  it('is forgotten after the next sunset / sunrise — the boot script goes back to automatic', () => {
    setTheme('light')
    // 같은 날 밤 — 해가 졌다
    vi.setSystemTime(new Date(Date.UTC(2026, 11, 14, 14)))
    expect(bootTheme()).toBe('dark')
  })

  it('still switches the page when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('denied', 'SecurityError')
    })
    const onChange = vi.fn()
    window.addEventListener('pf-theme-change', onChange)
    expect(() => setTheme('dark')).not.toThrow()
    window.removeEventListener('pf-theme-change', onChange)
    expect(root.dataset.theme).toBe('dark')
    expect(onChange).toHaveBeenCalledTimes(1)
  })

  it('cross-fades colours briefly via html.theme-fade', () => {
    setTheme('dark')
    expect(root.classList.contains('theme-fade')).toBe(true)
    vi.advanceTimersByTime(1299)
    expect(root.classList.contains('theme-fade')).toBe(true)
    vi.advanceTimersByTime(1)
    expect(root.classList.contains('theme-fade')).toBe(false)
  })

  it('restarts the fade window when toggled again mid-fade', () => {
    setTheme('dark')
    vi.advanceTimersByTime(1000)
    setTheme('light')
    vi.advanceTimersByTime(1000)
    // 첫 타이머가 남아 있었다면 이미 지워졌을 것
    expect(root.classList.contains('theme-fade')).toBe(true)
    vi.advanceTimersByTime(300)
    expect(root.classList.contains('theme-fade')).toBe(false)
  })

  it('does not animate for prefers-reduced-motion, but still switches', () => {
    stubReducedMotion(true)
    setTheme('dark')
    expect(root.dataset.theme).toBe('dark')
    expect(root.classList.contains('theme-fade')).toBe(false)
  })

  it('does not fade when the theme is already the chosen one', () => {
    root.dataset.theme = 'dark'
    setTheme('dark')
    expect(root.classList.contains('theme-fade')).toBe(false)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
  })

  it('uses the snapshot cross-fade when available, and then skips the CSS fade', () => {
    vi.mocked(snapshotFade).mockImplementation((_kind, update) => {
      root.dataset.vt = 'theme'
      update()
      return true
    })
    setTheme('dark')
    expect(vi.mocked(snapshotFade)).toHaveBeenCalledWith('theme', expect.any(Function))
    expect(root.dataset.theme).toBe('dark')
    expect(root.classList.contains('theme-fade')).toBe(false)
    expect(themeBySnapshot()).toBe(true)
  })
})

describe('useDeskTheme', () => {
  let host: HTMLDivElement
  let reactRoot: Root

  function Probe() {
    return createElement('span', null, useDeskTheme())
  }

  beforeEach(() => {
    host = document.createElement('div')
    document.body.appendChild(host)
    reactRoot = createRoot(host)
  })

  afterEach(() => {
    act(() => reactRoot.unmount())
    host.remove()
  })

  const render = () => act(() => reactRoot.render(createElement(Probe)))
  const text = () => host.textContent

  it('reads the theme the boot script put on html', () => {
    root.dataset.theme = 'dark'
    render()
    expect(text()).toBe('dark')
  })

  it('treats a missing or unknown html theme as light', () => {
    delete root.dataset.theme
    render()
    expect(text()).toBe('light')
    root.dataset.theme = 'sepia'
    act(() => window.dispatchEvent(new Event('pf-theme-change')))
    expect(text()).toBe('light')
  })

  it('re-renders subscribers when this document calls setTheme', () => {
    render()
    act(() => setTheme('dark'))
    expect(text()).toBe('dark')
    act(() => setTheme('light'))
    expect(text()).toBe('light')
  })

  it('follows a change made in another document (storage event) and updates html too', () => {
    render()
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: 'dark' })))
    expect(root.dataset.theme).toBe('dark')
    expect(text()).toBe('dark')
  })

  it('ignores storage events for other keys or with invalid values', () => {
    render()
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: 'other', newValue: 'dark' })))
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: 'blue' })))
    act(() => window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: null })))
    expect(root.dataset.theme).toBe('light')
    expect(text()).toBe('light')
  })

  it('stops listening after unmount', () => {
    render()
    act(() => reactRoot.unmount())
    window.dispatchEvent(new StorageEvent('storage', { key: THEME_STORAGE_KEY, newValue: 'dark' }))
    // 구독이 남아 있었다면 html 이 dark 로 바뀌었을 것
    expect(root.dataset.theme).toBe('light')
    reactRoot = createRoot(host)
  })
})
