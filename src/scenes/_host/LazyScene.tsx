import { Suspense, use, useCallback, useLayoutEffect, useRef, type ComponentType, type ReactNode } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { loaderFor } from '@/scenes/loaders'
import type { SceneProps } from './types'
import { useLocale } from '@/components/LocaleProvider'
import { holdSnapshot } from '@/lib/snapshotFade'

type Loader = () => Promise<{ default: ComponentType<SceneProps> }>

/** 글을 locale prop 으로 그때그때 그리는 장면 — 언어가 바뀌어도 다시 마운트하지 않는다(펼친 카드 · 막대 등장이 그대로) */
const LIVE_LOCALE = new Set(['gantt-cpm.html'])

// 장면 모듈을 한 번만 불러 오도록 출처마다 약속(Promise)을 둔다 — 파일 키가 있으면 그것으로, 없으면 로더 함수로.
// 렌더 중에 lazy() 로 컴포넌트를 만들지 않고, 고정된 SceneModule 이 use() 로 모듈을 기다린다(Suspense 는 그대로 걸린다).
const moduleCache = new Map<string | Loader, ReturnType<Loader>>()

function moduleFor(key: string | Loader, loader: Loader): ReturnType<Loader> {
  let p = moduleCache.get(key)
  if (!p) {
    // 불러오기는 렌더가 끝난 뒤에 시작한다 — 렌더 중에 import 하면 Next 가 그 모듈의 CSS 를 넣느라 다른 컴포넌트를 고친다
    p = Promise.resolve().then(loader)
    moduleCache.set(key, p)
    // 실패한 불러오기는 캐시에서 빼 다음에 다시 시도한다
    p.catch(() => moduleCache.delete(key))
  }
  return p
}

function SceneModule({ source, ...props }: SceneProps & { source: ReturnType<Loader> }) {
  const Scene = use(source).default
  return <Scene {...props} />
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
  const loader = file != null ? loaderFor(file) : load
  // no loader for this file → render nothing (don't crash)
  const source = loader ? moduleFor(file ?? loader, loader) : null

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

  if (!source) return null

  return (
    <ErrorBoundary fallback={errorFallback}>
      <Suspense fallback={loadingFallback}>
        {/* 언어가 바뀌면 새로 마운트 — 장면은 마운트 때의 locale 로 글자(copy.ts)를 한 번 푼다 */}
        <SceneModule key={live ? undefined : locale} source={source} locale={locale} running={running} onReady={ready} />
      </Suspense>
    </ErrorBoundary>
  )
}
