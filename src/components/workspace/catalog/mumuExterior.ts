import { createAssistantKey, type Assistant } from './mumuAssistant'
import { displayKeys, frontKeys, type MumuKey } from './mumuKeys'
import * as T from 'three'
import { rounded } from '../room/kit'

// 카탈로그 전용 외피. 제작 부품이나 내부 형상 없이 보이는 표면만 구성한다.
export function mumuExterior(redraw: () => void, cat: boolean) {
  const body = new T.Group()
  const ai = createAssistantKey(cat)
  let provider: Assistant = 'ChatGPT'
  const texture = new T.TextureLoader().load('/mumu/face.webp', (loaded) => {
    ai.paint(provider, loaded.image)
    redraw()
  })
  function setAssistant(name: Assistant) {
    provider = name
    ai.paint(name, texture.image)
  }
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 8
  const finish = (color: number, roughness: number, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness })
  const shell = finish(0x17181d, 0.56, 0.45)
  const trim = finish(0x0e0f13, 0.45, 0.4)
  const rubber = finish(0x08090b, 0.74)
  const lens = finish(0x090b10, 0.31, 0.36)
  const ceramic = finish(cat ? 0xf17730 : 0xe6e5e1, 0.31)
  const metal = cat ? ceramic : finish(0x38373a, 0.38, 0.65)
  const graphics = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false })
  function add(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = mat !== graphics
    parent.add(m)
    return m
  }
  // 각 부품의 앞면은 로컬 XY 평면이고 두께는 Z축 방향이다.
  function extrude(shape: T.Shape, depth: number, bevel: number) {
    return new T.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 12 })
  }
  function plate(parent: T.Object3D, shape: T.Shape, depth: number, mat: T.Material, x: number, y: number, z: number, bevel = 0.04) {
    return add(parent, extrude(shape, depth, bevel), mat, x, y, z + bevel)
  }
  function print(parent: T.Object3D, x: number, y: number, z: number, w: number, h: number, u: number, v: number, sw: number, sh: number) {
    const geo = new T.PlaneGeometry(w, h)
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (u + uv.getX(i) * sw) / 512, 1 - (v + (1 - uv.getY(i)) * sh) / 736)
    return add(parent, geo, graphics, x, y, z)
  }
  const deck = new T.Group()
  deck.rotation.x = -Math.PI / 2 + T.MathUtils.degToRad(6)
  deck.position.y = 2.64
  body.add(deck)
  const w = cat ? 9.2 : 8.6,
    length = cat ? 14.6 : 14,
    r = cat ? 0.28 : 0.64
  const base = plate(deck, rounded(w - 0.12, length - 0.12, r), 3.55, shell, 0, 0, -3.8, 0.06)
  // 상판의 경사는 유지하고 바닥은 책상에 맞춘다.
  const pos = base.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    if (pos.getZ(i) < 0.2) pos.setZ(i, pos.getZ(i) + 1.23 - pos.getY(i) * Math.tan(Math.PI / 30))
  }
  base.geometry.computeVertexNormals()
  plate(deck, rounded(w - 0.18, length - 0.18, r - 0.03), 0.05, rubber, 0, 0, -0.25, 0.01)
  plate(deck, rounded(w - 0.1, length - 0.1, r + 0.01), 0.2, shell, 0, 0, -0.2)
  const top = rounded(w - 0.12, length - 2.82, r - 0.01)
  top.holes.push(cat ? rounded(8.05, 5.49, 0.26, 0, 2.9) : rounded(7.23, 4.76, 0.46, 0, 2.92))
  const upper = plate(deck, top, 1.15, shell, 0, 1.36, 0, 0.055)
  plate(deck, rounded(7.35, 4.86, 0.46), 0.08, cat ? shell : rubber, 0, 4.28, 0.01)
  const panel = new T.Group()
  panel.position.set(0, cat ? 1.69 : 2.04, 1.14)
  deck.add(panel)
  const lid = () => (cat ? rounded(7.69, 5.11, 0.21) : rounded(6.88, 4.4, 0.36))
  const mid = cat ? 2.605 : 2.25
  plate(panel, lid(), cat ? 1.04 : 0.88, cat ? shell : trim, 0, mid, cat ? -1.18 : -1.02, 0.05)
  plate(panel, lid(), 0.145, cat ? finish(0xfffaeb, 0.52) : lens, 0, mid, -0.14, 0.035)
  if (cat) {
    // 뒤쪽 테두리를 낮춰 화면이 접힐 때 귀가 걸리지 않게 한다.
    const edge = upper.geometry.attributes.position
    for (let i = 0; i < edge.count; i++) {
      if (edge.getY(i) > 5.56 && edge.getZ(i) > 0.5) edge.setZ(i, edge.getZ(i) - 0.46)
    }
    upper.geometry.computeVertexNormals()
    const pink = finish(0xf78e9d, 0.6),
      cream = finish(0xe4cfab, 0.61),
      gold = finish(0xffc53c, 0.5)
    for (const side of [-1, 1]) {
      // 귀는 화면과 같은 피벗을 따라간다.
      const ear = (width: number, height: number) => {
        const s = new T.Shape()
        s.moveTo(-width, 0)
        s.lineTo(side * 0.35 * width, height)
        s.lineTo(width, 0)
        s.closePath()
        return s
      }
      plate(panel, ear(0.94, 1.34), 0.3, shell, side * 2.87, 5, -0.51, 0.06)
      plate(panel, ear(0.59, 0.83), 0.04, pink, side * 2.87, 5.17, -0.215, 0.015)
      for (const z of [-6, 6]) plate(body, rounded(1.34, 1.14, 0.49), 0.5, cream, side * 3.45, -0.32, z, 0.08).rotation.x = -Math.PI / 2
    }
    const groove = finish(0x796b59, 0.9)
    for (let i = 0; i < 5; i++) {
      plate(deck, rounded(0.09, 3.3, 0.044), 0.04, groove, 4.59, 3.95, -1.73 + i * 0.28, 0.012).rotation.y = Math.PI / 2
    }
    plate(deck, rounded(2.12, 1.22, 0.1), 0.6, gold, 2.15, 7.25, -0.76).rotation.x = -Math.PI / 2
    plate(deck, rounded(1.55, 0.65, 0.05), 0.04, finish(0xfff4df, 0.6), 2.15, 7.83, -0.73, 0.01).rotation.x = -Math.PI / 2
  }
  const displays: T.Mesh[] = []
  const tilt = (degrees: number) => {
    panel.rotation.x = T.MathUtils.degToRad(degrees - 6)
  }
  tilt(60)
  const keys: { id: MumuKey; cap: T.Group; travel: number }[] = []
  function keycap(id: MumuKey, travel: number) {
    const group = new T.Group()
    deck.add(group)
    keys.push({ id, cap: group, travel })
    return group
  }
  // 여섯 키의 형상은 공유하고 눌림과 아이콘은 키마다 독립적으로 유지한다.
  const layers = [
    { geo: extrude(rounded(1.84, 1.84, 0.32), 0.06, 0.025), mat: rubber, z: 1.175 },
    { geo: extrude(rounded(1.55, 1.55, 0.23), 0.32, 0.105), mat: trim, z: 1.295 },
    { geo: extrude(rounded(1.47, 1.47, 0.22), 0.05, 0.02), mat: lens, z: 1.53 },
  ]
  const face = new T.PlaneGeometry(1.36, 1.36)
  for (const [i, id] of displayKeys.entries()) {
    const x = ((i % 3) - 1) * 1.98,
      y = i < 3 ? 0.49 : -1.49
    const cap = keycap(id, 0.19)
    for (const { geo, mat, z } of layers) add(mat === rubber ? deck : cap, geo, mat, x, y, z)
    displays.push(add(cap, face, graphics, x, y, 1.568))
  }
  for (const [i, id] of frontKeys.entries()) {
    const x = (i - 1) * 2.4,
      y = -5.54
    plate(deck, rounded(1.83, 1.83, 0.18), 0.09, trim, x, y, 0)
    plate(deck, rounded(1.48, 1.48, 0.74), 0.45, rubber, x, y, 0.09)
    const cap = keycap(id, 0.26)
    if (id !== 'volume') {
      plate(cap, rounded(1.53, 1.53, 0.765), 0.56, id === 'assistant' ? ai.cap : ceramic, x, y, 0.48, 0.09)
      if (id === 'assistant') {
        const icon = add(cap, new T.PlaneGeometry(1.34, 1.34), ai.material, x, y, 1.05)
        icon.castShadow = icon.receiveShadow = false
      } else print(cap, x, y, 1.05, 1.34, 1.34, 57 + i * 256, 548, 142, 142)
    } else {
      cap.position.set(x, y, 0)
      if (cat) {
        // 패드를 노브의 직접 자식으로 두어 회전·눌림과 클릭 판정을 공유한다.
        const jelly = finish(0xf05e85, 0.42)
        const pad = new T.Shape()
        pad.moveTo(0, 0.09)
        pad.bezierCurveTo(0.2, 0.09, 0.44, -0.21, 0.39, -0.36)
        pad.bezierCurveTo(0.33, -0.56, 0.14, -0.41, 0, -0.41)
        pad.bezierCurveTo(-0.14, -0.41, -0.33, -0.56, -0.39, -0.36)
        pad.bezierCurveTo(-0.44, -0.21, -0.2, 0.09, 0, 0.09)
        plate(cap, pad, 0.07, jelly, 0, 0, 1.405, 0.02)
        const toe = new T.SphereGeometry(1, 20, 12)
        for (const sign of [-1, 1]) {
          for (const outer of [false, true]) {
            const bean = add(cap, toe, jelly, sign * (outer ? 0.49 : 0.18), outer ? 0.1 : 0.39, 1.41)
            bean.scale.set(0.14, 0.19, 0.079)
            bean.rotation.z = -sign * (outer ? 0.47 : 0.16)
          }
        }
      } else {
        const marker = add(cap, new T.BoxGeometry(0.068, 0.28, 0.018), new T.MeshBasicMaterial({ color: 0xffdf98 }), 0, 0.46, 1.41)
        marker.castShadow = false
      }
      plate(cap, rounded(1.58, 1.58, 0.79), 1.25, metal, 0, 0, 0.13, 0.07)
      plate(cap, rounded(1.38, 1.38, 0.69), 0.025, cat ? finish(0xffe5bd, 0.55) : trim, 0, 0, 1.38, 0.01)
      const ridges = new T.InstancedMesh(new T.CylinderGeometry(0.014, 0.014, 1.03, 5).rotateX(Math.PI / 2), metal, 72)
      const matrix = new T.Matrix4()
      for (let j = 0; j < ridges.count; j++) {
        const a = (j * 2 * Math.PI) / ridges.count
        ridges.setMatrixAt(j, matrix.makeTranslation(0.86 * Math.cos(a), 0.86 * Math.sin(a), 0.75))
      }
      ridges.castShadow = ridges.receiveShadow = true
      cap.add(ridges)
    }
  }
  return { cat, mid, body, shell, setAssistant, aiTexture: ai.texture, texture, tilt, keys, panel, displays }
}
