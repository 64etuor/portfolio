import { useLayoutEffect, useRef } from 'react'
import * as T from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

// 다른 캔버스로 재진입해도 GPU를 추가로 할당하기 전에 막는다.
let owner: HTMLCanvasElement | null = null

// 작업실 한 곳당 카탈로그 전용 컨텍스트 하나. 제품은 장면과 입력만 소유한다.
export function createSurface(canvas: HTMLCanvasElement) {
  if (owner) throw new Error('Catalog renderer is already active')
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  let disposed = false
  let environment: T.WebGLRenderTarget
  try {
    const pmrem = new T.PMREMGenerator(renderer)
    try {
      const room = new RoomEnvironment()
      try {
        environment = pmrem.fromScene(room, 0.04)
      } finally {
        room.dispose()
      }
    } finally {
      pmrem.dispose()
    }
  } catch (error) {
    renderer.dispose()
    renderer.forceContextLoss()
    throw error
  }
  owner = canvas
  return {
    canvas,
    configure(product: 'mumu' | 'organizer', scene: T.Scene) {
      const organizer = product === 'organizer'
      renderer.setPixelRatio(organizer ? Math.min(devicePixelRatio, 2) : 2)
      renderer.toneMapping = organizer ? T.ACESFilmicToneMapping : T.NoToneMapping
      renderer.toneMappingExposure = organizer ? 0.86 : 1
      renderer.shadowMap.autoUpdate = organizer
      renderer.shadowMap.needsUpdate = true
      scene.environment = environment.texture
      return renderer
    },
    clear() {
      if (disposed || renderer.getContext().isContextLost()) return
      renderer.renderLists.dispose()
      renderer.setSize(1, 1, false)
      renderer.clear()
    },
    dispose(releaseContext = false) {
      if (disposed) return
      disposed = true
      owner = null
      environment.dispose()
      renderer.dispose()
      if (releaseContext) renderer.forceContextLoss()
    },
  }
}
export type Surface = ReturnType<typeof createSurface>

export function ProductCanvas({ surface, label, interactive = false }: { surface: Surface; label: string; interactive?: boolean }) {
  const host = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const canvas = surface.canvas
    host.current!.append(canvas)
    if (interactive) canvas.setAttribute('tabindex', '0')
    return () => {
      canvas.remove()
      canvas.removeAttribute('tabindex')
      canvas.style.removeProperty('cursor')
      canvas.removeAttribute('data-display')
      canvas.removeAttribute('data-page')
    }
  }, [surface, interactive])
  useLayoutEffect(() => {
    surface.canvas.setAttribute('aria-label', label)
  }, [surface, label])
  return <div ref={host} />
}
