// 디오라마 제작 도구. 같은 치수와 재질을 공유하고 광선과 글자는 카메라 공간에서 읽히게 한다.
import type { Object3D, Material, BufferGeometry } from 'three'
import type { ThreeContext } from '../_host/three/types'
import { mulberry32 } from '../_host/random'
import { ink, mint, steel, type Point } from './data'
import type { Phase } from './timeline'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export function studio(ctx: ThreeContext) {
  const { THREE: T, scene } = ctx
  const geos = new Map<string, BufferGeometry>(),
    mats = new Map<string, Material>()
  const ticks: ((f: Phase) => void)[] = []
  function shape(key: string, create: () => BufferGeometry) {
    let g = geos.get(key)
    if (!g) {
      g = create()
      geos.set(key, g)
    }
    return g
  }
  function material(color: number, glow = 0, alpha = 1) {
    const key = [color, glow, alpha].join()
    let m = mats.get(key)
    if (!m) {
      const opts = { transparent: alpha < 1, opacity: alpha, depthWrite: alpha === 1 }
      m = glow
        ? new T.MeshBasicMaterial({ color: new T.Color(color).multiplyScalar(glow * 0.76), ...opts })
        : new T.MeshStandardMaterial({ color, metalness: 0.52, roughness: 0.53, ...opts })
      mats.set(key, m)
    }
    return m
  }
  function put<P extends Object3D>(parent: Object3D, obj: P, pos: Point) {
    obj.position.set(...pos)
    parent.add(obj)
    return obj
  }
  function group(parent: Object3D = scene, pos: Point = [0, 0, 0]) {
    return put(parent, new T.Group(), pos)
  }
  function box(parent: Object3D, pos: Point, size: Point, color: number, glow = 0, r = 0.045, alpha = 1) {
    const g = shape('b' + size + ':' + r, () => (r ? new RoundedBoxGeometry(...size, 1, r) : new T.BoxGeometry(...size)))
    return put(parent, new T.Mesh(g, material(color, glow, alpha)), pos)
  }
  function cylinder(parent: Object3D, pos: Point, r: number, h: number, color: number, glow = 0, n = 40) {
    return put(
      parent,
      new T.Mesh(
        shape('c' + [r, h, n], () => new T.CylinderGeometry(r, r, h, n)),
        material(color, glow),
      ),
      pos,
    )
  }
  function ring(parent: Object3D, pos: Point, r: number, color = mint, thick = 0.014, glow = 2) {
    const mesh = put(
      parent,
      new T.Mesh(
        shape('o' + [r, thick], () => new T.TorusGeometry(r, thick, 8, 80)),
        material(color, glow),
      ),
      pos,
    )
    mesh.rotation.x = -Math.PI / 2
    return mesh
  }
  function orb(parent: Object3D, pos: Point, r: number, color = mint, glow = 3) {
    return put(
      parent,
      new T.Mesh(
        shape('s' + r, () => new T.SphereGeometry(r, 14, 10)),
        material(color, glow),
      ),
      pos,
    )
  }
  function line(parent: Object3D, points: Point[], color = mint, r = 0.012, glow = 1.5) {
    const curve = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    const mesh = new T.Mesh(new T.TubeGeometry(curve, Math.max(12, points.length * 3), r, 6, false), material(color, glow))
    parent.add(mesh)
    return { mesh, curve }
  }
  function cable(parent: Object3D, points: Point[], color = mint, offset = 0) {
    const { curve } = line(parent, points, color, 0.017, 0.94)
    const sparks = Array.from({ length: 8 }, (_, i) => orb(parent, points[0], 0.061 - i * 0.006, color, 6 - i * 0.52))
    ticks.push(({ t }) => sparks.forEach((spark, i) => curve.getPoint((t / 2 + offset + 1 - i * 0.016) % 1, spark.position)))
  }
  function texture(w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const c = canvas.getContext('2d')
    if (!c) throw new Error('Canvas 2D unavailable')
    paint(c)
    const tex = new T.CanvasTexture(canvas)
    tex.colorSpace = T.SRGBColorSpace
    tex.anisotropy = 4
    return tex
  }
  function panel(parent: Object3D, pos: Point, w: number, h: number, paint: (c: CanvasRenderingContext2D) => void) {
    const tex = texture(768, 480, paint)
    return put(
      parent,
      new T.Mesh(
        shape('p' + [w, h], () => new T.PlaneGeometry(w, h)),
        new T.MeshBasicMaterial({ map: tex, toneMapped: false }),
      ),
      pos,
    )
  }
  function tag(parent: Object3D, pos: Point, value: string, color = mint, height = 0.34) {
    const w = Math.max(140, Math.ceil([...value].reduce((n, ch) => n + (ch.charCodeAt(0) > 255 ? 37 : 23), 0)) + 40)
    const map = texture(w, 62, (c) => {
      c.fillStyle = '#030a10dc'
      c.fillRect(0, 0, w, 62)
      c.fillStyle = '#' + color.toString(16).padStart(6, '0')
      c.fillRect(0, 0, 4, 62)
      c.font = '600 36px "Pretendard Variable",monospace'
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(value, w / 2, 32, w - 24)
    })
    const obj = put(parent, new T.Sprite(new T.SpriteMaterial({ map, toneMapped: false, depthTest: false, depthWrite: false })), pos)
    obj.renderOrder = 20
    obj.scale.set((height * w) / 62, height, 1)
    return obj
  }
  function bolt(parent: Object3D, x: number, y: number, z: number) {
    cylinder(parent, [x, y, z], 0.105, 0.048, steel, 0, 18)
    cylinder(parent, [x, y + 0.025, z], 0.056, 0.008, 0x07131b, 0, 6)
  }
  const shadow = texture(128, 128, (c) => {
    const gradient = c.createRadialGradient(64, 64, 2, 64, 64, 64)
    gradient.addColorStop(0, '#000')
    gradient.addColorStop(0.57, 'rgba(0,0,0,.8)')
    gradient.addColorStop(1, 'transparent')
    c.fillStyle = gradient
    c.fillRect(0, 0, 128, 128)
  })
  function contact(parent: Object3D, x: number, z: number, w: number, d: number, y = 0.006) {
    const m = new T.MeshBasicMaterial({ map: shadow, transparent: true, depthWrite: false, opacity: 0.89 })
    const mesh = put(
      parent,
      new T.Mesh(
        shape('shadow', () => new T.PlaneGeometry(1, 1)),
        m,
      ),
      [x, y, z],
    )
    mesh.scale.set(w, d, 1)
    mesh.rotation.x = -Math.PI / 2
  }
  function plate(parent: Object3D, width: number, depth: number, color = mint) {
    contact(parent, 0, 0, width * 1.49, depth * 1.52, -0.55)
    box(parent, [0, -0.15, 0], [width, 0.29, depth], ink, 0, 0.1)
    box(parent, [0, -0.21, 0], [width + 0.014, 0.022, depth + 0.014], color, 1, 0.01)
    box(parent, [0, -0.36, 0], [width - 0.34, 0.16, depth - 0.34], 0x1e2b39)
    for (const side of [-1, 1]) for (const end of [-1, 1]) bolt(parent, side * (width / 2 - 0.24), 0, end * (depth / 2 - 0.24))
  }
  const grid = new T.GridHelper(48, 60, 0x245962, 0x112b34)
  grid.position.y = -0.57
  scene.add(grid)
  scene.fog = new T.FogExp2(0x02060b, 0.032)
  const random = mulberry32(317)
  const dust = new T.BufferGeometry()
  dust.setAttribute('position', new T.Float32BufferAttribute(Array.from({ length: 650 }, () => [(random() - 0.5) * 29, random() * 10 - 1, random() * 16 - 12]).flat(), 3))
  const cloud = new T.Points(dust, new T.PointsMaterial({ color: 0x6cbabf, size: 0.021, opacity: 0.48, transparent: true, depthWrite: false }))
  scene.add(cloud)
  ticks.push((f) => {
    cloud.rotation.y = f.turn * 0.035
    cloud.position.y = f.pulse * 0.12
  })
  const key = new T.DirectionalLight(0xfff1dc, 1.65)
  key.position.set(4, 9, 5)
  const rim = new T.DirectionalLight(0x6ebdff, 1.05)
  rim.position.set(-6, 2, -3)
  const bounce = new T.PointLight(mint, 5, 10)
  bounce.position.set(1, 2, -3)
  scene.add(key, rim, bounce, new T.HemisphereLight(0xabddff, 0x111627, 0.58))
  return { T, group, box, cylinder, ring, orb, line, cable, panel, tag, bolt, plate, contact, material, ticks, random }
}
export type Studio = ReturnType<typeof studio>
export type Director = (kit: Studio, labels: string[]) => (phase: Phase) => string
