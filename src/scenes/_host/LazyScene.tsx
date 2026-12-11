import { Suspense, use, useCallback, useEffect, useState, type ComponentType, type ReactNode } from 'react'
import { ErrorBoundary } from 'react-error-boundary'
import { loaderFor } from '@/scenes/loaders'
import type { SceneProps } from './types'
import { useLocale } from '@/components/LocaleProvider'
import { reducedMotion } from '@/lib/motion'
import type { Locale } from '@/i18n/content'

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

  // 언어가 바뀌면 장면을 새 글로 다시 마운트한다(장면은 마운트 때의 locale 로 copy.ts 를 한 번 푼다).
  // 옛 장면은 멈춘 채(running=false) 마지막 그림으로 위에 남아 있다가, 새 장면이 첫 그림을 그리면(onReady) 스러진다 —
  // 3D 장면이 다시 데워지는 동안 빈 화면이 비치지 않게. 글을 prop 으로 바로 그리는 장면(LIVE_LOCALE)은 다시 마운트하지 않는다.
  const live = file != null && LIVE_LOCALE.has(file)
  const [layers, setLayers] = useState<Locale[]>([locale])
  const [fading, setFading] = useState(false)
  const current = layers[layers.length - 1]
  if (!live && current !== locale) {
    // 렌더 중에 맞춘다 — 지금 장면은 나가는 층으로, 새 언어 장면을 그 밑에 새로 연다(나가던 층이 또 있으면 버린다)
    setLayers([current, locale])
    setFading(false)
  }
  const outgoing = layers.length > 1 ? layers[0] : null
  const ready = useCallback(() => {
    onReady?.()
    if (!outgoing) return
    // 새 그림이 화면에 앉은 뒤 옛 층을 걷는다
    requestAnimationFrame(() => requestAnimationFrame(() => setFading(true)))
  }, [onReady, outgoing])
  useEffect(() => {
    // 새 장면이 준비를 못 알리면(오류 · 느린 기기) 옛 그림이 덮인 채 남지 않게 — 늦어도 이때는 걷는다
    if (!outgoing || fading) return
    const t = window.setTimeout(() => setFading(true), SWAP_MAX_WAIT_MS)
    return () => window.clearTimeout(t)
  }, [outgoing, fading])
  useEffect(() => {
    if (!fading) return
    const t = window.setTimeout(() => setLayers((l) => l.slice(-1)), reducedMotion() ? 0 : SWAP_MS)
    return () => window.clearTimeout(t)
  }, [fading])

  if (!source) return null

  return (
    <ErrorBoundary fallback={errorFallback}>
      <Suspense fallback={loadingFallback}>
        {(live ? [locale] : layers).map((l) => {
          const out = !live && l !== locale
          return (
            // 들어온 장면은 상자 없이(display: contents) 그대로 — 나가는 장면만 호스트를 덮는 층이 된다(호스트는 position: relative)
            <div key={live ? 'live' : l} style={out ? { ...OUT_LAYER, opacity: fading ? 0 : 1 } : IN_LAYER}>
              <SceneModule source={source} locale={live ? locale : l} running={out ? false : running} onReady={out ? undefined : ready} />
            </div>
          )
        })}
      </Suspense>
    </ErrorBoundary>
  )
}

/** 언어를 바꿀 때 옛 장면이 스러지는 시간(ms) */
const SWAP_MS = 420
/** 새 장면의 첫 그림을 기다리는 최대 시간(ms) */
const SWAP_MAX_WAIT_MS = 2500
const IN_LAYER = { display: 'contents' } as const
const OUT_LAYER = { position: 'absolute', inset: 0, zIndex: 1, pointerEvents: 'none', transition: `opacity ${SWAP_MS}ms ease` } as const
