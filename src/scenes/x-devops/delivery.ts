// x-devops 전달 경로 빌더 — 받침 뒤쪽 띠: CI 정거장 넷(lint · test · build · push) · 레지스트리 선반 · migrate 정거장(배포 전 일회성 태스크) · 레일 · 커밋 칩(빌드에서 이미지 상자로).
// three.js 구성만. 위치는 build.ts 의 LAYOUT 을 따른다.

import type * as THREE_NS from 'three'
import type { ThreeContext } from '../_host/three/types'
import { DIM, LAYOUT, TEAL, regX, type RoundedBoxCtor } from './build'

export interface Station {
  frame: THREE_NS.MeshStandardMaterial
  lamp: THREE_NS.MeshBasicMaterial
  bar: THREE_NS.Mesh
  barMat: THREE_NS.MeshBasicMaterial
}
export interface ImageCube {
  mesh: THREE_NS.Mesh
  mat: THREE_NS.MeshStandardMaterial
  edge: THREE_NS.LineBasicMaterial
}
export interface Delivery {
  group: THREE_NS.Group
  stations: Station[]
  rail: THREE_NS.MeshBasicMaterial
  shelf: THREE_NS.MeshStandardMaterial
  token: THREE_NS.Mesh
  tokenMat: THREE_NS.MeshStandardMaterial
  /** migrate 일회성 태스크 — 선반의 새 이미지에서 migrate 정거장으로 */
  mig: THREE_NS.Mesh
  migMat: THREE_NS.MeshStandardMaterial
  cubes: ImageCube[]
}

/** CI 칩 위치(-1 = 들어오는 자리, 0..3 = 정거장 lint · test · build · push, 4 = 레지스트리 맨 앞) → x */
export function pipeX(pos: number) {
  const xs = [LAYOUT.pipe.entry, ...LAYOUT.pipe.x.slice(0, 4), regX(0)]
  const p = Math.max(-1, Math.min(4, pos)) + 1
  const i = Math.min(Math.floor(p), xs.length - 2)
  return xs[i] + (xs[i + 1] - xs[i]) * (p - i)
}

export function buildDelivery({ THREE }: ThreeContext, RoundedBox: RoundedBoxCtor): Delivery {
  const P = LAYOUT.pipe
  const R = LAYOUT.reg
  const group = new THREE.Group()

  // 레일 — 들어오는 자리부터 레지스트리 끝까지
  const rail = new THREE.MeshBasicMaterial({ color: 0x1f292e, transparent: true, opacity: 0 })
  const x0 = P.entry - 0.3
  const x1 = LAYOUT.pipe.x[4] + 0.6
  const rm = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.02, 0.05), rail)
  rm.position.set((x0 + x1) / 2, 0.01, P.z)
  group.add(rm)

  // 정거장 — 문틀 하나 + 머리 등 + 진행 막대
  const g = P.gate
  const t = 0.07
  const postGeo = new THREE.BoxGeometry(t, g, t)
  const beamGeo = new THREE.BoxGeometry(g + t, t, t)
  const baseGeo = new THREE.BoxGeometry(g + 0.26, 0.04, 0.62)
  const barGeo = new THREE.PlaneGeometry(g, 0.05)
  barGeo.translate(g / 2, 0, 0)
  barGeo.rotateX(-Math.PI / 2)
  const stations = P.x.map((x) => {
    const frame = new THREE.MeshStandardMaterial({ color: 0x3a474e, roughness: 0.45, metalness: 0.6, emissive: TEAL, emissiveIntensity: 0 })
    const sg = new THREE.Group()
    sg.position.set(x, 0, P.z)
    const base = new THREE.Mesh(baseGeo, frame)
    base.position.y = 0.02
    const l = new THREE.Mesh(postGeo, frame)
    l.position.set(-g / 2, g / 2, 0)
    const r = new THREE.Mesh(postGeo, frame)
    r.position.set(g / 2, g / 2, 0)
    const top = new THREE.Mesh(beamGeo, frame)
    top.position.y = g
    const lamp = new THREE.MeshBasicMaterial({ color: DIM, toneMapped: false })
    const lm = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.1), lamp)
    lm.position.y = g + 0.08
    const barMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, toneMapped: false })
    const bar = new THREE.Mesh(barGeo, barMat)
    bar.position.set(-g / 2, 0.045, 0.36)
    sg.add(base, l, r, top, lm, bar)
    group.add(sg)
    return { frame, lamp, bar, barMat }
  })

  // 레지스트리 선반
  const shelf = new THREE.MeshStandardMaterial({ color: 0x151c20, roughness: 0.6, metalness: 0.4, transparent: true, opacity: 0 })
  const sm = new THREE.Mesh(new RoundedBox(R.w, 0.1, 0.8, 2, 0.03), shelf)
  sm.position.set(regX(1), 0.05, R.z)
  group.add(sm)

  // 커밋 칩 — 빌드 단계에서 이미지 상자로 부푼다
  const tokenMat = new THREE.MeshStandardMaterial({ color: 0x2b3a40, roughness: 0.3, metalness: 0.5, emissive: 0xffe2bd, emissiveIntensity: 0.6, transparent: true, opacity: 0 })
  const token = new THREE.Mesh(new RoundedBox(1, 1, 1, 2, 0.08), tokenMat)
  group.add(token)
  const migMat = new THREE.MeshStandardMaterial({ color: 0x24333a, roughness: 0.35, metalness: 0.55, emissive: TEAL, emissiveIntensity: 0.4, transparent: true, opacity: 0 })
  const mig = new THREE.Mesh(new RoundedBox(R.cube * 0.8, R.cube * 0.8, R.cube * 0.8, 2, 0.025), migMat)
  mig.visible = false
  group.add(mig)

  // 이미지 상자 넷(선반 위 셋 + 밀려나는 하나)
  const cubeGeo = new RoundedBox(R.cube, R.cube, R.cube, 2, 0.03)
  const edgeGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(R.cube * 1.01, R.cube * 1.01, R.cube * 1.01))
  const cubes = [0, 1, 2, 3].map(() => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x24333a, roughness: 0.35, metalness: 0.55, emissive: TEAL, emissiveIntensity: 0.12, transparent: true, opacity: 0 })
    const mesh = new THREE.Mesh(cubeGeo, mat)
    const edge = new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0 })
    mesh.add(new THREE.LineSegments(edgeGeo, edge))
    mesh.visible = false
    group.add(mesh)
    return { mesh, mat, edge }
  })

  return { group, stations, rail, shelf, token, tokenMat, mig, migMat, cubes }
}
