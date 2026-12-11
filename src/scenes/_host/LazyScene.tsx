import { Suspense, lazy, useCallback, useLayoutEffect, useMemo, useRef, type ComponentType, type ReactNode } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { loaderFor } from '@/scenes/loaders'
import type { SceneProps } from './types'
import { useLocale } from '@/components/LocaleProvider'
import { holdSnapshot } from '@/lib/snapshotFade'

type Loader = () => Promise<{ default: ComponentType<SceneProps> }>

// Per-source memoized lazy components, so a scene module is split & created once and
// re-used across re-renders (a fresh lazy() per render would remount/reload it).
// Keyed by the file string when given, else by the loader function identity (loaderFor
// returns a stable loader per file, so this stays one lazy() per scene module).
/** 글을 locale prop 으로 그때그때 그리는 장면 — 언어가 바뀌어도 다시 마운트하지 않는다(펼친 카드 · 막대 등장이 그대로) */
const LIVE_LOCALE = new Set(['gantt-cpm.html'])

const lazyCache = new Map<string | Loader, ComponentType<SceneProps>>()

function lazyFor(key: string | Loader, loader: Loader): ComponentType<SceneProps> {
  const cached = lazyCache.get(key)
  if (cached) return cached
  const Comp = lazy(loader)
  lazyCache.set(key, Comp)
  return Comp
}

/**
 * Shared lazy-scene boundary: owns the **lazy loading + ErrorBoundary + Suspense +
 * memoized-per-source lazy component** concern only. Resolves a scene from either a
 * `file` key (via loaderFor) or an explicit `load` loader, mounts it lazily, isolates
 * it behind an ErrorBoundary, and threads `running`/`onReady` through to the scene.
 *
 * Viewport/hoverPlay/keepMounted concerns live in the consumers (SceneFrame), not here.
 */
export function LazyScene({
  file,
  load,
  running,
  onReady,
  errorFallback = null,
  loadingFallback = null,
}: {
  /** Scene file key — resolved via loaderFor. Renders null if no loader exists. */
  file?: string | null
  /** Explicit loader — used when no file key is given. */
  load?: Loader
  running?: boolean
  onReady?: () => void
  /** Shown by the ErrorBoundary if the scene throws. */
  errorFallback?: ReactNode
  /** Shown by Suspense while the scene module loads. */
  loadingFallback?: ReactNode
}) {
  const { locale } = useLocale()
  const Comp = useMemo(() => {
    if (file != null) {
      const loader = loaderFor(file)
      if (!loader) return null // no loader for this file → render nothing (don't crash)
      return lazyFor(file, loader)
    }
    if (load) return lazyFor(load, load)
    return null
  }, [file, load])

  // 언어가 바뀌어 다시 마운트하면 — 새 장면이 준비될 때까지 화면 교차 페이드가 옛 사진을 붙들고 있게
  const live = file != null && LIVE_LOCALE.has(file)
  const release = useRef<(() => void) | null>(null)
  const seen = useRef(locale)
  useLayoutEffect(() => {
    if (seen.current === locale) return
    seen.current = locale
    if (live) return
    release.current?.()
    release.current = holdSnapshot()
  }, [locale, live])
  const ready = useCallback(() => {
    release.current?.()
    release.current = null
    onReady?.()
  }, [onReady])

  if (!Comp) return null

  return (
    <ErrorBoundary fallback={errorFallback}>
      <Suspense fallback={loadingFallback}>
        {/* 언어가 바뀌면 새로 마운트 — 장면은 마운트 때의 locale 로 글자(copy.ts)를 한 번 푼다 */}
        <Comp key={live ? undefined : locale} locale={locale} running={running} onReady={ready} />
      </Suspense>
    </ErrorBoundary>
  )
}
