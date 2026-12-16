import * as T from 'three'
import { STLLoader } from 'three/addons/loaders/STLLoader.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { turntable } from './studio'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { drawBlob, tex } from '../textures'

import { placeOnTable } from './placement'
import { components, drawingRoot } from './product'
export type Mode = 'model' | 'drawing'
export type View = { exploded: boolean; part: number; mode: Mode; side: number; playing: boolean; reset: number }
const ASSEMBLY_SECONDS = 2.2

export async function loadModels(signal: AbortSignal) {
  return Promise.all(
    components.slice(1).map(async ({ file }) => {
      const res = await fetch(drawingRoot + file + '.stl', { signal })
      if (!res.ok) throw Error(file)
      return res.arrayBuffer()
    }),
  )
}

export function createViewer(canvas: HTMLCanvasElement, data: ArrayBuffer[], pins: HTMLElement, pause: () => void) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))

  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.86
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(30, 1, 1, 1800)
  scene.environmentIntensity = 0.9
  const pmrem = new T.PMREMGenerator(renderer)
  const room = new RoomEnvironment()
  const env = pmrem.fromScene(room, 0.04)
  scene.environment = env.texture
  room.dispose()
  pmrem.dispose()
  const stage = turntable()
  scene.add(stage)
  const controls = new OrbitControls(camera, canvas)
  controls.enablePan = false
  controls.minDistance = 160
  controls.maxPolarAngle = Math.PI * 0.495
  controls.maxDistance = 830
  controls.addEventListener('start', pause)
  const key = new T.DirectionalLight(0xfff6eb, 3.2)
  key.position.set(-160, 240, 110)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  Object.assign(key.shadow.camera, { left: -115, right: 115, top: 115, bottom: -115, far: 600 })
  key.shadow.camera.updateProjectionMatrix()
  key.shadow.normalBias = 0.17
  key.shadow.radius = 3
  const rim = new T.DirectionalLight(0xe0ecff, 5.3)
  rim.position.set(130, 80, -160)
  scene.add(key, rim, new T.HemisphereLight(0xf5faff, 0xf5decc, 0.37))
  const loader = new STLLoader()

  const parts = data.map((b, i) => {
    const geometry = loader.parse(b)
    const material = new T.MeshStandardMaterial({ color: components[i + 1].color, metalness: 0.23, roughness: 0.41 })
    const mesh = new T.Mesh(geometry, material)
    mesh.castShadow = mesh.receiveShadow = true
    placeOnTable(mesh, components[i + 1].file)
    scene.add(mesh)
    return mesh
  })
  const shadowMap = tex(drawBlob(), false)
  const shadow = new T.Mesh(new T.PlaneGeometry(1, 1), new T.MeshBasicMaterial({ color: 0x050609, map: shadowMap, transparent: true, opacity: 0.86, depthWrite: false }))
  shadow.rotation.x = -Math.PI / 2
  scene.add(shadow)
  const resources = new Set<{ dispose(): void }>([shadowMap, env, key.shadow])
  let view: View,
    frame = 0,
    last = 0,
    spread = 0
  let opening = false,
    elapsed = 0
  const pinPosition = new T.Vector3()
  const markers = Array.from(pins.querySelectorAll('button'))
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.fov = (2 * Math.atan(Math.max(1, 1.18 / camera.aspect) * 0.265) * 180) / Math.PI
    camera.updateProjectionMatrix()
    invalidate()
  }
  function setView(next: View) {
    const initial = !view
    const reset = initial || view.reset !== next.reset
    view = next
    const { part } = next
    if (next.mode === 'drawing') return
    if (reset) {
      opening = initial && !reduced && !part && !next.exploded
      elapsed = 0
      spread = opening ? 1 : 0
      const bounds = new T.Box3()
      parts.forEach((mesh, i) => {
        mesh.position.set(0, 0, 0)
        mesh.visible = !part || part === i + 1
        if (mesh.visible) bounds.expandByObject(mesh, true)
      })
      const center = bounds.getCenter(new T.Vector3()),
        s = bounds.getSize(new T.Vector3())
      stage.position.set(0, bounds.min.y, center.z)
      shadow.position.set(0, bounds.min.y + 0.02, center.z)
      shadow.scale.set(s.x * 1.45, s.z * 1.84, 1)
      controls.target.copy(center)
      camera.position.copy(center).add(new T.Vector3(233, 181, 321))
      controls.update()
      resize()
    }
    if (next.exploded) opening = false
    controls.autoRotate = view.playing
    controls.autoRotateSpeed = 1.24
    last = 0
    invalidate()
  }
  function tick(now: number) {
    frame = 0
    if (!view) return
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0
    last = now
    if (view.mode === 'drawing') return
    const target = view.exploded ? 1 : 0
    if (opening) {
      // 첫 프레임은 분해된 채 잠깐 유지한 뒤 속컵, 고정 핀 순으로 조립한다.
      if (view.playing) elapsed += dt
      spread = 1 - T.MathUtils.smoothstep(elapsed, 0.16, ASSEMBLY_SECONDS)
      opening = elapsed < ASSEMBLY_SECONDS
    } else {
      spread = reduced ? target : T.MathUtils.damp(spread, target, 3.6, dt)
      if (Math.abs(spread - target) < 0.001) spread = target
    }
    // 핀이 먼저 빠지고 속컵이 경사 축을 벗어나면 위로 띄워 세 부품을 보여 준다.
    const slide = T.MathUtils.smoothstep(spread, 0.08, 0.64)
    const separate = T.MathUtils.smoothstep(spread, 0.64, 1)
    parts[0].position.y = 68 * slide + 48 * separate
    parts[0].position.z = 68 * (slide - separate)
    parts[2].position.z = 42 * T.MathUtils.smoothstep(spread, 0, 0.45)
    const lift = stage.position.y + (view.part === 3 ? 14 : 32) + spread * 49
    const depth = stage.position.z + spread * 15
    camera.position.z += depth - controls.target.z
    controls.target.z = depth
    camera.position.y += lift - controls.target.y
    controls.target.y = lift
    camera.zoom = 1 / (1 + 0.41 * spread)
    camera.updateProjectionMatrix()
    controls.update(dt)
    if (view.exploded) {
      markers.forEach((marker, i) => {
        const side = i === 1 ? -1 : 1
        pinPosition
          .set((i === 2 ? 53 : 74) * side, i === 2 ? 53 : 69, i === 2 ? 21 : -18)
          .applyQuaternion(parts[i].quaternion)
          .add(parts[i].position)
          .project(camera)
        marker.style.left = 50 + 50 * pinPosition.x + '%'
        marker.style.top = 50 - 50 * pinPosition.y + '%'
      })
    }
    renderer.render(scene, camera)
    if (view.playing || (!opening && spread !== target)) invalidate()
  }

  function invalidate() {
    if (!frame) frame = requestAnimationFrame(tick)
  }
  controls.addEventListener('change', invalidate)
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  return {
    setView,
    dispose() {
      observer.disconnect()
      controls.dispose()
      cancelAnimationFrame(frame)
      scene.traverse((o) => {
        if (o instanceof T.Mesh) {
          if (o instanceof T.InstancedMesh) o.dispose()
          resources.add(o.geometry)
          for (const m of [o.material].flat()) resources.add(m)
        }
      })
      for (const r of resources) r.dispose()
      renderer.dispose()
    },
  }
}
