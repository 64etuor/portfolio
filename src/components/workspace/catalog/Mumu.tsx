import { pages, type DeckPage } from './mumuKeys'
import type { SwitchId } from './mumuSwitch'
import type { Assistant } from './mumuAssistant'
import MumuOptions from './MumuOptions'
import { DESK_COPY } from '@/lib/desk/copy'
import { mumuInput } from './mumuInput'
import { useCallback, useLayoutEffect, useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { mumuExterior } from './mumuExterior'
import { ProductCanvas, type Surface } from './surface'
import css from './catalog.module.css'

function createMumuViewer(surface: Surface, ko: boolean, cat: boolean, onPage: (page: DeckPage) => void) {
  const { canvas } = surface
  const scene = new T.Scene()
  const renderer = surface.configure('mumu', scene)
  let disposed = false
  const model = mumuExterior(() => {
    if (!disposed) input.refresh()
  }, cat)
  const { body, texture } = model
  scene.environmentIntensity = 0.42
  const key = new T.DirectionalLight(0xfff3dd, 1.55)
  key.position.set(-8, 18, 8)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11, far: 48 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.012
  key.shadow.bias = -0.00012
  const rim = new T.DirectionalLight(0xd6ebff, 2.6)
  rim.position.set(-6, 4, -6)
  scene.add(body, key, rim, new T.HemisphereLight(0xffffff, 0xb9ac9a, 0.42))
  const camera = new T.PerspectiveCamera(34, 1, 0.1, 100)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.minDistance = 12
  controls.maxDistance = 54
  controls.target.set(0, cat ? 3.65 : 2.6, 0)
  const draw = () => renderer.render(scene, camera)
  function view(side: boolean) {
    if (side) camera.position.set(30, 6, 0)
    else if (cat) camera.position.set(12, 20, 24)
    else camera.position.set(10, 23, 19)
    controls.update()
    draw()
  }
  const input = mumuInput(canvas, camera, model, ko, onPage, (geometryChanged) => {
    if (geometryChanged) renderer.shadowMap.needsUpdate = true
    draw()
  })
  view(false)
  controls.addEventListener('change', draw)
  const observer = new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    renderer.setSize(w, h, false)
    draw()
  })
  observer.observe(canvas)
  return {
    view,
    turn: input.turn,
    angle: input.angle,
    choose: input.choose,
    setAssistant: input.setAssistant,
    paint(hex: string) {
      model.shell.color.set(hex)
      draw()
    },
    dispose() {
      disposed = true
      input.dispose()
      key.shadow.dispose()
      observer.disconnect()
      controls.removeEventListener('change', draw)
      controls.dispose()
      const resources = new Set<T.Material | T.BufferGeometry>()
      body.traverse((o) => {
        if (o instanceof T.Mesh) {
          if (o instanceof T.InstancedMesh) o.dispose()
          resources.add(o.geometry)
          resources.add(o.material)
        }
      })
      resources.forEach((r) => r.dispose())
      model.aiTexture.dispose()
      texture.dispose()
      surface.clear()
    },
  }
}

export default function Mumu({ ko, surface, cat }: { ko: boolean; surface: Surface; cat: boolean }) {
  const name = (cat ? DESK_COPY.mumuCat : DESK_COPY.mumu)[ko ? 'ko' : 'en']
  const viewer = useRef<ReturnType<typeof createMumuViewer> | null>(null)
  const setAssistant = useCallback((name: Assistant) => viewer.current?.setAssistant(name), [])
  const choose = useCallback((id: SwitchId, preview?: boolean) => viewer.current?.choose(id, preview), [])
  const paint = useCallback((hex: string) => viewer.current?.paint(hex), [])
  const [page, setPage] = useState<DeckPage>('APPS')
  const pageName = ko ? { APPS: '앱', WRITE: '글쓰기', MEDIA: '미디어' }[page] : { APPS: 'Apps', WRITE: 'Writing', MEDIA: 'Media' }[page]
  const [angle, setAngle] = useState(60)
  useLayoutEffect(() => {
    const model = createMumuViewer(surface, ko, cat, setPage)
    viewer.current = model
    return () => {
      model.dispose()
      viewer.current = null
    }
  }, [surface, ko, cat])
  useEffect(() => viewer.current?.angle(angle), [angle])
  return (
    <>
      <div className={css.viewport} data-mumu>
        <ProductCanvas interactive surface={surface} label={name + (ko ? ' 3D 모델' : ' 3D model')} />
      </div>
      <div className={css.title}>
        <small>OBJECT　{cat ? '03' : '02'}</small>
        <h2 className={css.mumuHeading} lang={ko ? 'ko' : 'en'}>
          {name}
        </h2>
        <p>{ko ? '앱 실행, 자원 사용률, 음성 입력은 시연용입니다.' : 'App launches, PC stats and voice input are simulated.'}</p>
      </div>
      <div className={`${css.spec} ${css.development}`}>
        <strong>{ko ? '개발 중' : 'In development'}</strong>
        <span>{ko ? '도면과 파일은 아직 공개하지 않았습니다.' : 'Drawings and files are not yet public.'}</span>
      </div>
      <div className={css.list}>
        {[60, 33, 6].map((value, i) => (
          <button key={value} aria-pressed={angle === value} onClick={() => setAngle(value)}>
            {(ko ? ['세움', '중간', '매립'] : ['Raised', 'Tilted', 'Flush'])[i]}
          </button>
        ))}
        <button onClick={() => viewer.current?.view(true)}>{ko ? '측면' : 'Side'}</button>
      </div>
      <div className={css.dialNav}>
        <button data-tip="start" aria-label={ko ? '이전 키 페이지' : 'Previous key page'} onClick={() => viewer.current?.turn(-1)}>
          ‹
        </button>
        <div>
          <strong aria-live="polite">
            {pageName}　{pages.indexOf(page) + 1} / {pages.length}
          </strong>
          <span>{ko ? '노브를 누른 채 좌우로 드래그하세요' : 'Hold the dial and drag left or right'}</span>
        </div>
        <button data-tip="top" aria-label={ko ? '다음 키 페이지' : 'Next key page'} onClick={() => viewer.current?.turn(1)}>
          ›
        </button>
      </div>
      <div className={css.tools}>
        <MumuOptions cat={cat} setAssistant={setAssistant} paint={paint} ko={ko} choose={choose} />
        <button
          data-tip="top"
          aria-label={ko ? '시점 초기화' : 'Reset view'}
          onClick={() => {
            viewer.current?.view(false)
            setAngle(60)
          }}
        >
          <span aria-hidden>↺</span>
        </button>
      </div>
      <footer>
        <label className={css.angle}>
          {ko ? '접기' : 'Fold'}
          <input type="range" min="6" max="60" value={angle} onChange={(e) => setAngle(+e.target.value)} />
          {ko ? '세우기' : 'Raise'}
        </label>
      </footer>
    </>
  )
}
