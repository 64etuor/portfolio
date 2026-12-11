// x-mrp — 배터리팩 BP-48V 조립체(부품별 그룹)와 BOM 행 머리의 유령 외곽선 지오메트리.
// 부품은 자기 중심 기준으로 만들고, 팩 안 위치(home)와 도착할 품목 행을 함께 돌려준다. 움직임은 runtime 몫.

import type * as THREE_NS from 'three'
import type { RoundedBoxGeometry as RBG } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Three } from '../_host/three/types'
import { COL } from './build'

/** 분해 순서대로 — 나사 → 덮개 → 하네스 → BMS → 셀 · 니켈(모듈째) → 하부 케이스 */
export type PieceKey = 'screws' | 'lid' | 'harness' | 'bms' | 'cells' | 'strips' | 'tray'

export interface Piece {
  key: PieceKey
  group: THREE_NS.Group
  /** 팩 좌표계 안 중심 */
  home: THREE_NS.Vector3
  /** 레벨 1 분해 순번(셀 · 니켈은 같은 순번 — 모듈째 나간다) */
  order: number
  /** 레벨 1 도착 품목(셀 · 니켈은 모듈 CM-16S 로 먼저 간다) */
  item1: number
  /** 레벨 2 도착 품목(-1 = 레벨 2 이동 없음) */
  item2: number
  /** 행 머리에서의 위치 보정(행 머리 원점 기준, 축소 후 좌표) */
  headOffset: THREE_NS.Vector3
  headScale: number
}

export interface PackHandle {
  pieces: Piece[]
  /** 부품 머티리얼 전부 — 등장 페이드용 */
  materials: THREE_NS.Material[]
  /** BP-48V 행 머리 — 팩 외곽 유령 */
  ghostPack: THREE_NS.LineSegments
  /** CM-16S 행 머리 — 모듈 외곽 유령 */
  ghostModule: THREE_NS.LineSegments
}

/** 팩 외곽(팩 좌표) — 유령 외곽선 · 모듈 중심 계산에 쓴다 */
const PACK = { w: 1.0, h: 0.56, d: 0.66 }
export const MODULE_CENTER = { x: -0.14, y: 0.31, z: 0 }

export function buildPack(THREE: Three, RoundedBox: typeof RBG): PackHandle {
  const materials: THREE_NS.Material[] = []
  const mat = <M extends THREE_NS.Material>(m: M) => {
    m.transparent = true
    materials.push(m)
    return m
  }
  const glass = mat(new THREE.MeshStandardMaterial({ color: COL.blue, roughness: 0.15, metalness: 0.2, opacity: 0.2, depthWrite: false }))
  const edge = mat(new THREE.LineBasicMaterial({ color: COL.teal, opacity: 0.75 }))
  const cellMat = mat(new THREE.MeshStandardMaterial({ color: 0x1b262b, roughness: 0.32, metalness: 0.75 }))
  const capMat = mat(new THREE.MeshStandardMaterial({ color: 0x0b1614, emissive: COL.teal, emissiveIntensity: 0.8, roughness: 0.4 }))
  const nickel = mat(new THREE.MeshStandardMaterial({ color: 0xc9d2d6, roughness: 0.28, metalness: 1 }))
  const board = mat(new THREE.MeshStandardMaterial({ color: 0x0c2f2b, emissive: 0x0a3a33, emissiveIntensity: 0.6, roughness: 0.5 }))
  const chip = mat(new THREE.MeshStandardMaterial({ color: 0x101416, roughness: 0.4, metalness: 0.3 }))
  const led = mat(new THREE.MeshStandardMaterial({ color: 0x0b1614, emissive: COL.teal, emissiveIntensity: 2.2 }))
  const wire = mat(new THREE.MeshStandardMaterial({ color: 0xd7d7d7, roughness: 0.55, metalness: 0.05 }))
  const steel = mat(new THREE.MeshStandardMaterial({ color: 0xaab4b8, roughness: 0.3, metalness: 1 }))

  const box = (w: number, h: number, d: number, m: THREE_NS.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
    mesh.position.set(x, y, z)
    return mesh
  }
  const shell = (w: number, h: number, d: number) => {
    const g = new THREE.Group()
    const geo = new RoundedBox(w, h, d, 2, Math.min(0.03, h * 0.4))
    g.add(new THREE.Mesh(geo, glass))
    g.add(new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d)), edge))
    return g
  }

  // 하부 케이스 · 덮개
  const tray = shell(PACK.w, 0.16, PACK.d)
  const lid = shell(PACK.w, 0.05, PACK.d)

  // 셀 4×4(16S) — 몸통 + 빛나는 양극 캡
  const cells = new THREE.Group()
  const cellGeo = new THREE.CylinderGeometry(0.064, 0.064, 0.3, 20)
  const capGeo = new THREE.CylinderGeometry(0.03, 0.03, 0.012, 14)
  const body = new THREE.InstancedMesh(cellGeo, cellMat, 16)
  const caps = new THREE.InstancedMesh(capGeo, capMat, 16)
  const m4 = new THREE.Matrix4()
  for (let i = 0; i < 16; i++) {
    const x = ((i % 4) - 1.5) * 0.15
    const z = (Math.floor(i / 4) - 1.5) * 0.15
    body.setMatrixAt(i, m4.makeTranslation(x, 0, z))
    caps.setMatrixAt(i, m4.makeTranslation(x, 0.156, z))
  }
  cells.add(body, caps)

  // 니켈 스트립 — 셀 열마다 한 줄
  const strips = new THREE.Group()
  for (let r = 0; r < 4; r++) strips.add(box(0.6, 0.012, 0.05, nickel, 0, 0, (r - 1.5) * 0.15))

  // BMS 보드 — 기판 + 칩 + LED
  const bms = new THREE.Group()
  bms.add(box(0.24, 0.022, 0.5, board))
  bms.add(box(0.08, 0.02, 0.08, chip, -0.04, 0.02, -0.12), box(0.06, 0.018, 0.12, chip, 0.05, 0.02, 0.06), box(0.05, 0.03, 0.05, chip, -0.05, 0.025, 0.14))
  bms.add(box(0.02, 0.012, 0.02, led, 0.08, 0.018, -0.2))

  // 와이어링 하네스 — BMS → 셀 모듈, 양 끝 커넥터
  const harness = new THREE.Group()
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.24, -0.2, 0.18),
    new THREE.Vector3(0.14, 0.04, 0.1),
    new THREE.Vector3(-0.06, 0.08, -0.12),
    new THREE.Vector3(-0.3, 0.04, -0.24),
  ])
  harness.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 40, 0.014, 8, false), wire))
  harness.add(box(0.06, 0.04, 0.05, chip, 0.24, -0.2, 0.18), box(0.06, 0.04, 0.05, chip, -0.3, 0.04, -0.24))

  // 나사 M3 × 8 — 덮개 테두리
  const screws = new THREE.Group()
  const screwGeo = new THREE.CylinderGeometry(0.018, 0.018, 0.05, 10)
  for (const [x, z] of [
    [-0.46, -0.3],
    [0, -0.3],
    [0.46, -0.3],
    [-0.46, 0.3],
    [0, 0.3],
    [0.46, 0.3],
    [-0.46, 0],
    [0.46, 0],
  ]) {
    const s = new THREE.Mesh(screwGeo, steel)
    s.position.set(x, 0, z)
    screws.add(s)
  }

  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const pieces: Piece[] = [
    { key: 'screws', group: screws, home: v(0, 0.55, 0), order: 0, item1: 7, item2: -1, headOffset: v(0, 0, 0), headScale: 0.6 },
    { key: 'lid', group: lid, home: v(0, 0.5, 0), order: 1, item1: 6, item2: -1, headOffset: v(0, 0.16, 0), headScale: 0.6 },
    { key: 'harness', group: harness, home: v(0.1, 0.36, 0.05), order: 2, item1: 5, item2: -1, headOffset: v(0, 0.04, 0), headScale: 0.8 },
    { key: 'bms', group: bms, home: v(0.34, 0.12, 0), order: 3, item1: 4, item2: -1, headOffset: v(0, 0, 0), headScale: 0.85 },
    { key: 'cells', group: cells, home: v(MODULE_CENTER.x, 0.24, 0), order: 4, item1: 1, item2: 2, headOffset: v(0, 0, 0), headScale: 0.62 },
    { key: 'strips', group: strips, home: v(MODULE_CENTER.x, 0.4, 0), order: 4, item1: 1, item2: 3, headOffset: v(0, 0, 0), headScale: 0.62 },
    { key: 'tray', group: tray, home: v(0, 0.08, 0), order: 5, item1: 6, item2: -1, headOffset: v(0, -0.04, 0), headScale: 0.6 },
  ]

  const ghostMat = (o: number) => new THREE.LineBasicMaterial({ color: COL.teal, transparent: true, opacity: o, depthWrite: false })
  const ghostPack = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(PACK.w, PACK.h, PACK.d)), ghostMat(0))
  const ghostModule = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(0.62, 0.34, 0.62)), ghostMat(0))
  return { pieces, materials, ghostPack, ghostModule }
}
