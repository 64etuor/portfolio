// x-mrp — 바닥 격자(주 레인 × 품목 행) · MPS 기둥 · 재고 탱크 · 계획오더 블록 · BOM 트리 선의 three.js 생성만.
// 배치 좌표와 팔레트는 여기서 정한다. 움직임 · 시간 · DOM 없음.

import type * as THREE_NS from 'three'
import type { Three } from '../_host/three/types'
import { ITEMS, WEEKS } from './data'

export const COL = {
  teal: 0x4fe0c4,
  blue: 0x4ab3cc,
  pale: 0xc4f8ee,
  make: 0x9fd2e2,
  red: 0xff5a4e,
  dim: 0x8d8d8d,
  floor: 0x0a0f12,
}

// ── 배치: x = 주(W1..W8), z = 품목 행(BOM 레벨 순) ──
const DX = 0.95
const X0 = -2.3
const DZ = 0.78
const Z0 = -2.9
export const ROWS = ITEMS.length
export const xOf = (w: number) => X0 + w * DX
export const zOf = (i: number) => Z0 + i * DZ
/** 행 머리(부품이 내려앉는 곳) */
export const HEAD = { x: -4.3, y: 0.34 }
/** 행 라벨 앵커 x */
export const LABEL_X = -3.72
/** MPS 기둥 줄 */
export const MPS_Z = Z0 - 1.05
/** 행 안 배치: 탱크는 뒤, 오더 블록은 앞 */
export const CELL = { tankZ: -0.17, blockZ: 0.15, tankW: 0.62, tankD: 0.14, tankH: 0.72, blockW: 0.46, blockD: 0.24, blockMin: 0.1, blockMax: 0.62 }
export const PILLAR = { w: 0.5, d: 0.3, h: 1.7 }
/** BOM 트리 줄기 x — 레벨 1 · 레벨 2 */
const TRUNK = [-5.1, -4.86]
const LANE_Z0 = Z0 - 0.42
const LANE_Z1 = zOf(ROWS - 1) + 0.42
export const LANE_SPAN = { x0: X0 - DX / 2, dx: DX, dz: DZ }

const additive = (THREE: Three, color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })

/** 바닥 — 무광 다크 + 격자 밑 은은한 발광 */
export function buildFloor(THREE: Three) {
  const group = new THREE.Group()
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshStandardMaterial({ color: COL.floor, roughness: 0.92, metalness: 0 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.002
  group.add(floor)
  return { group }
}

/** 주 레인 8줄 + 선택 레인 하이라이트 + 품목 행 선 */
export function buildLanes(THREE: Three) {
  const group = new THREE.Group()
  const len = LANE_Z1 - LANE_Z0
  const laneGeo = new THREE.PlaneGeometry(DX * 0.9, len)
  const lanes: THREE_NS.Mesh<THREE_NS.PlaneGeometry, THREE_NS.MeshBasicMaterial>[] = []
  for (let w = 0; w < WEEKS; w++) {
    const m = new THREE.Mesh(laneGeo, additive(THREE, COL.blue, 0))
    m.rotation.x = -Math.PI / 2
    m.position.set(xOf(w), 0.001, (LANE_Z0 + LANE_Z1) / 2)
    group.add(m)
    lanes.push(m)
  }
  const select = new THREE.Mesh(new THREE.PlaneGeometry(DX * 0.9, len + 1.1), additive(THREE, COL.teal, 0))
  select.rotation.x = -Math.PI / 2
  select.position.set(0, 0.002, (LANE_Z0 + LANE_Z1) / 2 - 0.55)
  group.add(select)

  const pts: number[] = []
  const xa = xOf(0) - DX / 2
  const xb = xOf(WEEKS - 1) + DX / 2
  for (let i = 0; i <= ROWS; i++) {
    const z = zOf(i) - DZ / 2
    pts.push(xa, 0.003, z, xb, 0.003, z)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  const rowLines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: COL.blue, transparent: true, opacity: 0, depthWrite: false }))
  group.add(rowLines)
  return { group, lanes, select, rowLines }
}

export type Lanes = ReturnType<typeof buildLanes>

/** MPS 기둥 8개(유리 몸통 + 빛 캡) + 보이지 않는 집기 상자 */
export function buildPillars(THREE: Three) {
  const group = new THREE.Group()
  const bodyGeo = new THREE.BoxGeometry(1, 1, 1)
  bodyGeo.translate(0, 0.5, 0)
  const capGeo = new THREE.BoxGeometry(PILLAR.w, 0.02, PILLAR.d)
  const hitGeo = new THREE.BoxGeometry(DX * 0.9, PILLAR.h + 0.6, 0.9)
  hitGeo.translate(0, (PILLAR.h + 0.6) / 2, 0)
  const hitMat = new THREE.MeshBasicMaterial()
  const bodies: THREE_NS.Mesh<THREE_NS.BoxGeometry, THREE_NS.MeshStandardMaterial>[] = []
  const caps: THREE_NS.Mesh<THREE_NS.BoxGeometry, THREE_NS.MeshBasicMaterial>[] = []
  const hits: THREE_NS.Mesh[] = []
  for (let w = 0; w < WEEKS; w++) {
    const body = new THREE.Mesh(
      bodyGeo,
      new THREE.MeshStandardMaterial({ color: COL.blue, emissive: COL.blue, emissiveIntensity: 0.25, roughness: 0.2, metalness: 0.1, transparent: true, opacity: 0, depthWrite: false }),
    )
    body.position.set(xOf(w), 0, MPS_Z)
    const cap = new THREE.Mesh(capGeo, additive(THREE, COL.pale, 0))
    cap.position.set(xOf(w), 0, MPS_Z)
    const hit = new THREE.Mesh(hitGeo, hitMat)
    hit.position.set(xOf(w), 0, MPS_Z)
    hit.visible = false
    hit.userData.week = w
    group.add(body, cap, hit)
    bodies.push(body)
    caps.push(cap)
    hits.push(hit)
  }
  return { group, bodies, caps, hits }
}

export type Pillars = ReturnType<typeof buildPillars>

/** 궤적 그라데이션(머리 u=0 이 밝다) — 1차원 데이터 텍스처 */
function trailTexture(THREE: Three) {
  const n = 64
  const data = new Uint8Array(n * 4)
  for (let i = 0; i < n; i++) {
    const a = 0.16 + 0.84 * Math.pow(1 - i / (n - 1), 1.6)
    data.set([255 * a, 255 * a, 255 * a, 255], i * 4)
  }
  const tex = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat)
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

/** 품목 × 주 격자 — 인스턴스 메시: 탱크 몸통 · 수위선 · 오더 블록 · 리드타임 궤적, 행별 안전재고선 · L/T 펜스 */
export function buildGrid(THREE: Three) {
  const group = new THREE.Group()
  const n = ROWS * WEEKS
  const unit = new THREE.BoxGeometry(1, 1, 1)
  const mk = (geo: THREE_NS.BufferGeometry, m: THREE_NS.Material, count: number) => {
    const im = new THREE.InstancedMesh(geo, m, count)
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    im.frustumCulled = false
    const c = new THREE.Color(0)
    for (let i = 0; i < count; i++) im.setColorAt(i, c)
    group.add(im)
    return im
  }
  const white = () => additive(THREE, 0xffffff)
  const tanks = mk(unit, white(), n)
  const tops = mk(unit, white(), n)
  const blocks = mk(unit, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.1 }), n)
  const trailMat = additive(THREE, 0xffffff)
  trailMat.map = trailTexture(THREE)
  const flat = new THREE.PlaneGeometry(1, 1)
  flat.rotateX(-Math.PI / 2)
  const trails = mk(flat, trailMat, n)
  const ssLines = mk(unit, white(), ROWS)
  const fences = mk(flat, white(), ROWS)
  return { group, tanks, tops, blocks, trails, ssLines, fences }
}

export type Grid = ReturnType<typeof buildGrid>

/** BOM 트리 — 부모 행 머리에서 줄기로 내려와 자식 행 머리로. 머리 밑 빛 고리. */
export function buildTree(THREE: Three) {
  const group = new THREE.Group()
  const lines: { line: THREE_NS.Line; mat: THREE_NS.LineBasicMaterial; level: number }[] = []
  ITEMS.forEach((it, i) => {
    if (it.parent < 0) return
    const xt = TRUNK[it.level - 1]
    const zp = zOf(it.parent)
    const zc = zOf(i)
    const xe = HEAD.x - 0.4
    const y = 0.004
    const geo = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(xe, y, zp), new THREE.Vector3(xt, y, zp), new THREE.Vector3(xt, y, zc), new THREE.Vector3(xe, y, zc)])
    const mat = new THREE.LineBasicMaterial({ color: COL.teal, transparent: true, opacity: 0, depthWrite: false })
    const line = new THREE.Line(geo, mat)
    group.add(line)
    lines.push({ line, mat, level: it.level })
  })
  const ringGeo = new THREE.RingGeometry(0.3, 0.33, 48)
  ringGeo.rotateX(-Math.PI / 2)
  const rings = ITEMS.map((_, i) => {
    const m = new THREE.Mesh(ringGeo, additive(THREE, COL.teal, 0))
    m.position.set(HEAD.x, 0.004, zOf(i))
    group.add(m)
    return m
  })
  return { group, lines, rings }
}

export type Tree = ReturnType<typeof buildTree>
