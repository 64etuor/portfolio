// x-devops 함대 빌더 — 태스크 컨테이너 여덟 자리(AZ 마다 4 = max 200%) · 이미지 비행 상자 · 요청/쿼리/복제 입자 · ALB→대상 · 앱→DB 연결선.
// three.js 구성만. 컨테이너는 클리핑 면 둘(채움 · 바닥)로 「이미지를 받아 채워짐」과 「바닥으로 가라앉음」을 그린다.

import type * as THREE_NS from 'three'
import type { Three, ThreeContext } from '../_host/three/types'
import { DIM, LAYOUT, TEAL, type RoundedBoxCtor } from './build'

/** 자리 수 · 입자 수 */
export const FLEET = { slots: 8, req: 22, query: 3, repl: 12 } as const
/** 선분 — ALB→대상 8 · 앱→DB 8 · 사용자→ALB 노드 2 · 사용자→옛 EC2 1 · migrate→DB primary 1 */
export const SEGS = FLEET.slots * 2 + 4
export const POINTS = FLEET.slots * (FLEET.req + FLEET.query) + FLEET.repl

export interface Box {
  group: THREE_NS.Group
  body: THREE_NS.MeshStandardMaterial
  edges: THREE_NS.LineBasicMaterial
  /** 문 위 상태등 두 칸 — 헬스체크 1 · 2, 정상이면 한 줄로 */
  leds: THREE_NS.MeshBasicMaterial[]
  /** y ≤ fill 만 보임 · y ≥ floor 만 보임 */
  fill: THREE_NS.Plane
  floor: THREE_NS.Plane
}
export interface Flight {
  mesh: THREE_NS.Mesh
  mat: THREE_NS.MeshStandardMaterial
}
export interface Fleet {
  group: THREE_NS.Group
  boxes: Box[]
  flights: Flight[]
  points: THREE_NS.Points
  pos: THREE_NS.BufferAttribute
  col: THREE_NS.BufferAttribute
  lines: THREE_NS.LineSegments
  lpos: THREE_NS.BufferAttribute
  lcol: THREE_NS.BufferAttribute
}

/** 골판 무늬 — 컨테이너 옆면 */
function corrugated(THREE: Three) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 8
  const g = c.getContext('2d')
  if (g) {
    for (let x = 0; x < 128; x++) {
      const v = 0.5 + 0.5 * Math.cos((x / 128) * Math.PI * 2 * 9)
      const k = Math.round(34 + 22 * v)
      g.fillStyle = `rgb(${k},${k + 6},${k + 9})`
      g.fillRect(x, 0, 1, 8)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

export function buildFleet({ THREE }: ThreeContext, RoundedBox: RoundedBoxCtor, halo: THREE_NS.Texture) {
  const { w, h, d } = LAYOUT.box
  const group = new THREE.Group()
  const tex = corrugated(THREE)
  const bodyGeo = new THREE.BoxGeometry(w, h, d)
  bodyGeo.translate(0, h / 2, 0)
  const edgeGeo = new THREE.EdgesGeometry(bodyGeo)
  const ledGeo = new THREE.PlaneGeometry(w * 0.3, 0.045)

  const boxes: Box[] = []
  for (let i = 0; i < FLEET.slots; i++) {
    const fill = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0)
    const floor = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)
    const g = new THREE.Group()
    g.visible = false
    const body = new THREE.MeshStandardMaterial({
      map: tex,
      color: 0xb9c4ca,
      roughness: 0.55,
      metalness: 0.45,
      emissive: TEAL,
      emissiveIntensity: 0,
      clippingPlanes: [fill, floor],
    })
    const edges = new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0, depthWrite: false, clippingPlanes: [floor] })
    const leds = [0, 1].map((j) => {
      const m = new THREE.MeshBasicMaterial({ color: DIM, toneMapped: false, clippingPlanes: [fill, floor] })
      const lm = new THREE.Mesh(ledGeo, m)
      lm.position.set((j - 0.5) * w * 0.32, h - 0.07, d / 2 + 0.004)
      g.add(lm)
      return m
    })
    g.add(new THREE.Mesh(bodyGeo, body), new THREE.LineSegments(edgeGeo, edges))
    group.add(g)
    boxes.push({ group: g, body, edges, leds, fill, floor })
  }

  // 이미지 비행 상자 — 레지스트리에서 새 태스크 자리로
  const fgeo = new RoundedBox(LAYOUT.reg.cube * 0.7, LAYOUT.reg.cube * 0.7, LAYOUT.reg.cube * 0.7, 2, 0.025)
  const flights = Array.from({ length: FLEET.slots }, () => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x24333a, roughness: 0.35, metalness: 0.55, emissive: TEAL, emissiveIntensity: 0.5, transparent: true, opacity: 0 })
    const mesh = new THREE.Mesh(fgeo, mat)
    mesh.visible = false
    group.add(mesh)
    return { mesh, mat }
  })

  // 입자 — 색 세기로 페이드(가산 혼합)
  const geo = new THREE.BufferGeometry()
  const pos = new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3)
  const col = new THREE.BufferAttribute(new Float32Array(POINTS * 3), 3)
  pos.setUsage(THREE.DynamicDrawUsage)
  col.setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('position', pos)
  geo.setAttribute('color', col)
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size: 0.26, map: halo, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }),
  )
  points.frustumCulled = false

  // 연결선 — ALB→대상 · 앱→DB · 사용자→ALB
  const lgeo = new THREE.BufferGeometry()
  const lpos = new THREE.BufferAttribute(new Float32Array(SEGS * 2 * 3), 3)
  const lcol = new THREE.BufferAttribute(new Float32Array(SEGS * 2 * 3), 3)
  lpos.setUsage(THREE.DynamicDrawUsage)
  lcol.setUsage(THREE.DynamicDrawUsage)
  lgeo.setAttribute('position', lpos)
  lgeo.setAttribute('color', lcol)
  const lines = new THREE.LineSegments(lgeo, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }))
  lines.frustumCulled = false

  group.add(points, lines)
  const fleet: Fleet = { group, boxes, flights, points, pos, col, lines, lpos, lcol }
  return { fleet, tex }
}
