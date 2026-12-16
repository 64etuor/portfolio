import { createAssistantKey, type Assistant } from './mumuAssistant'
import { displayKeys, frontKeys, type MumuKey } from './mumuKeys'
import * as T from 'three'
import { rounded } from '../room/kit'

// 카탈로그 전용 외피. 제작 부품이나 내부 형상 없이 보이는 표면만 구성한다.
export function mumuExterior(redraw: () => void) {
  const body = new T.Group()
  const ai = createAssistantKey()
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
  const ceramic = finish(0xe6e5e1, 0.31)
  const metal = finish(0x38373a, 0.38, 0.65)
  const graphics = new T.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false, toneMapped: false })
  function add(parent: T.Object3D, geo: T.BufferGeometry, mat: T.Material, x: number, y: number, z: number) {
    const m = new T.Mesh(geo, mat)
    m.position.set(x, y, z)
    m.castShadow = m.receiveShadow = mat !== graphics
    parent.add(m)
    return m
  }
  // 각 부품의 앞면은 로컬 XY 평면이고 두께는 Z축 방향이다.
  function plate(parent: T.Object3D, shape: T.Shape, depth: number, mat: T.Material, x: number, y: number, z: number, bevel = 0.04) {
    return add(
      parent,
      new T.ExtrudeGeometry(shape, { depth: depth - 2 * bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 4, curveSegments: 12 }),
      mat,
      x,
      y,
      z + bevel,
    )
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
  const base = plate(deck, rounded(8.48, 13.88, 0.64), 3.55, shell, 0, 0, -3.8, 0.06)
  // 상판의 경사는 유지하고 바닥은 책상에 맞춘다.
  const pos = base.geometry.attributes.position
  for (let i = 0; i < pos.count; i++) {
    if (pos.getZ(i) < 0.2) pos.setZ(i, pos.getZ(i) + 1.23 - pos.getY(i) * Math.tan(Math.PI / 30))
  }
  base.geometry.computeVertexNormals()
  plate(deck, rounded(8.42, 13.82, 0.61), 0.05, rubber, 0, 0, -0.25, 0.01)
  plate(deck, rounded(8.5, 13.9, 0.65), 0.2, shell, 0, 0, -0.2)
  const top = rounded(8.48, 11.18, 0.63)
  top.holes.push(rounded(7.23, 4.76, 0.46, 0, 2.92))
  plate(deck, top, 1.15, shell, 0, 1.36, 0, 0.055)
  plate(deck, rounded(7.35, 4.86, 0.46), 0.08, rubber, 0, 4.28, 0.01)
  const panel = new T.Group()
  panel.position.set(0, 2.04, 1.14)
  deck.add(panel)
  plate(panel, rounded(6.88, 4.4, 0.36), 0.88, trim, 0, 2.25, -1.02, 0.05)
  plate(panel, rounded(6.88, 4.4, 0.36), 0.145, lens, 0, 2.25, -0.14, 0.035)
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
  for (const [i, id] of displayKeys.entries()) {
    const x = ((i % 3) - 1) * 1.98,
      y = i < 3 ? 0.49 : -1.49
    plate(deck, rounded(1.84, 1.84, 0.32), 0.06, rubber, x, y, 1.15, 0.025)
    const cap = keycap(id, 0.19)
    plate(cap, rounded(1.55, 1.55, 0.23), 0.32, trim, x, y, 1.19, 0.105)
    plate(cap, rounded(1.47, 1.47, 0.22), 0.05, lens, x, y, 1.51, 0.02)
    displays.push(add(cap, new T.PlaneGeometry(1.36, 1.36), graphics, x, y, 1.568))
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
      const marker = add(cap, new T.BoxGeometry(0.068, 0.28, 0.018), new T.MeshBasicMaterial({ color: 0xffdf98 }), 0, 0.46, 1.41)
      marker.castShadow = false
      plate(cap, rounded(1.58, 1.58, 0.79), 1.25, metal, 0, 0, 0.13, 0.07)
      plate(cap, rounded(1.38, 1.38, 0.69), 0.025, trim, 0, 0, 1.38, 0.01)
      for (let j = 0; j < 72; j++) {
        const a = (j * Math.PI) / 36
        add(cap, new T.CylinderGeometry(0.014, 0.014, 1.03, 5), metal, 0.86 * Math.cos(a), 0.86 * Math.sin(a), 0.75).rotation.x = Math.PI / 2
      }
    }
  }
  return { body, shell, setAssistant, aiTexture: ai.texture, texture, tilt, keys, panel, displays }
}
