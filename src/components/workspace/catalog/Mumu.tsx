import { DESK_COPY } from '@/lib/desk/copy'
import { mumuInput } from './mumuInput'
import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { mumuExterior } from './mumuExterior'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import css from './catalog.module.css'

function createMumuViewer(canvas: HTMLCanvasElement) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(2)
  const scene = new T.Scene()
  let disposed = false
  const model = mumuExterior(() => {
    if (!disposed) draw()
  })
  const { body, texture } = model
  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0.045)
  scene.environment = env.texture
  scene.environmentIntensity = 0.42
  room.dispose()
  pmrem.dispose()
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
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
  controls.target.set(0, 2.6, 0)
  const draw = () => renderer.render(scene, camera)
  function view(side: boolean) {
    if (side) camera.position.set(30, 6, 0)
    else camera.position.set(10, 23, 19)
    controls.update()
    draw()
  }
  const input = mumuInput(canvas, camera, model, (geometryChanged) => {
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
    angle: input.angle,
    dispose() {
      disposed = true
      input.dispose()
      env.dispose()
      key.shadow.dispose()
      observer.disconnect()
      controls.removeEventListener('change', draw)
      controls.dispose()
      const materials = new Set<T.Material>()
      body.traverse((o) => {
        if (o instanceof T.Mesh) {
          o.geometry.dispose()
          materials.add(o.material)
        }
      })
      materials.forEach((m) => m.dispose())
      texture.dispose()
      renderer.dispose()
    },
  }
}

export default function Mumu({ ko }: { ko: boolean }) {
  const name = DESK_COPY.mumu[ko ? 'ko' : 'en']
  const canvas = useRef<HTMLCanvasElement>(null)
  const viewer = useRef<ReturnType<typeof createMumuViewer> | null>(null)
  const [angle, setAngle] = useState(60)
  useEffect(() => {
    const model = createMumuViewer(canvas.current!)
    viewer.current = model
    return () => {
      model.dispose()
      viewer.current = null
    }
  }, [])
  useEffect(() => viewer.current?.angle(angle), [angle])
  return (
    <>
      <div className={css.viewport}>
        <canvas tabIndex={0} ref={canvas} aria-label={name + (ko ? ' 3D 모델' : ' 3D model')} />
      </div>
      <div className={css.title}>
        <small>OBJECT　02</small>
        <h2 className={css.mumuHeading} lang={ko ? 'ko' : 'en'}>
          {name}
        </h2>
        <p>
          {ko
            ? '버튼을 눌러 OLED를 바꿔보세요. 드래그로 돌리고 휠이나 두 손가락으로 확대할 수 있어요.'
            : 'Press a key to change the OLED. Drag to rotate. Scroll or pinch to zoom.'}
        </p>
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
      <div className={css.tools}>
        <button
          onClick={() => {
            viewer.current?.view(false)
            setAngle(60)
          }}
        >
          {ko ? '↺ 시점 초기화' : '↺ Reset view'}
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
