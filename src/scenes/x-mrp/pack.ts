// x-mrp — 배터리팩 BP-48V 조립체(16S2P · 21700 셀 32개)의 three.js 생성만. 팩 좌표 1 = 100 mm, 트레이 바닥 y = 0.
// 부품마다 조립 위치(home) · 레벨 1/2 분해 오프셋 · 도착할 품목 행 · 행 머리 배치를 함께 돌려준다. 움직임은 hero.ts 몫.

import type * as THREE_NS from 'three'
import type { RoundedBoxGeometry as RBG } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Three } from '../_host/three/types'
import { COL } from './build'

export interface Piece {
  group: THREE_NS.Group
  /** 조립 위치(팩 좌표) */
  home: THREE_NS.Vector3
  /** 레벨 1 분해 오프셋 */
  ex1: THREE_NS.Vector3
  /** 레벨 2 분해 오프셋(모듈 안 부품만) */
  ex2: THREE_NS.Vector3
  /** 분해 · 이동 순번 */
  k: number
  /** 도착 품목 행 */
  row: number
  /** 행 머리 안 위치(팩 좌표 단위) */
  head: THREE_NS.Vector3
  /** 분해되며 도는 각(rad, y축) — 세운 기판이 앞을 보게 */
  spin: number
}

export interface PackHandle {
  pieces: Piece[]
  /** 셀 32개 — 몸통 · 양극 캡(같은 행렬) */
  cellBody: THREE_NS.InstancedMesh
  cellCap: THREE_NS.InstancedMesh
  /** 셀 i 의 조립 위치 · 소속 모듈(0|1) · 행 머리 위치 */
  cells: { home: THREE_NS.Vector3; mod: number; head: THREE_NS.Vector3 }[]
  /** 모듈 중심(팩 좌표) · 레벨 1 오프셋 */
  modules: { center: THREE_NS.Vector3; ex1: THREE_NS.Vector3 }[]
  /** BP-48V 행 머리 — 조립 팩 외곽 */
  ghost: THREE_NS.LineSegments
}

/** 팩 외곽 · 셀 피치 */
export const PACK = { w: 2.4, h: 0.96, d: 1.24, pitch: 0.225, cy: 0.5 }
const CELL_R = 0.104
const CELL_H = 0.68
const CELL_Y = 0.45

export function buildPack(THREE: Three, RoundedBox: typeof RBG): PackHandle {
  const anod = new THREE.MeshStandardMaterial({ color: 0x46525a, roughness: 0.34, metalness: 0.8 })
  const anodIn = new THREE.MeshStandardMaterial({ color: 0x20272b, roughness: 0.6, metalness: 0.6 })
  const accent = new THREE.MeshStandardMaterial({ color: 0x0b1614, emissive: COL.teal, emissiveIntensity: 1.1, roughness: 0.4 })
  const plastic = new THREE.MeshStandardMaterial({ color: 0x15191b, roughness: 0.72, metalness: 0.05 })
  const wrap = new THREE.MeshStandardMaterial({ color: 0x1f4a55, roughness: 0.36, metalness: 0.35 })
  const terminal = new THREE.MeshStandardMaterial({ color: 0xc9d2d6, roughness: 0.25, metalness: 1 })
  const nickel = new THREE.MeshStandardMaterial({ color: 0xb9c3c7, roughness: 0.3, metalness: 1 })
  const pcb = new THREE.MeshStandardMaterial({ color: 0x0c2a26, roughness: 0.55, metalness: 0.15 })
  const chip = new THREE.MeshStandardMaterial({ color: 0x0e1113, roughness: 0.4, metalness: 0.3 })
  const led = new THREE.MeshStandardMaterial({ color: 0x0b1614, emissive: COL.teal, emissiveIntensity: 2.4 })
  const wireR = new THREE.MeshStandardMaterial({ color: 0x9c3a33, roughness: 0.5, metalness: 0.05 })
  const wireK = new THREE.MeshStandardMaterial({ color: 0x1a1d1f, roughness: 0.5, metalness: 0.05 })
  const steel = new THREE.MeshStandardMaterial({ color: 0xaab4b8, roughness: 0.3, metalness: 1 })

  const box = (w: number, h: number, d: number, m: THREE_NS.Material, x = 0, y = 0, z = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m)
    mesh.position.set(x, y, z)
    return mesh
  }
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  const pieces: Piece[] = []
  const add = (group: THREE_NS.Group, home: THREE_NS.Vector3, ex1: THREE_NS.Vector3, ex2: THREE_NS.Vector3, k: number, row: number, head: THREE_NS.Vector3, spin = 0) =>
    pieces.push({ group, home, ex1, ex2, k, row, head, spin })

  // ── 케이스 CS-A2: 트레이(바닥 + 벽 4) · 덮개(청록 띠) ──
  const tray = new THREE.Group()
  const { w, d } = PACK
  const wallH = 0.86
  const t = 0.05
  tray.add(new THREE.Mesh(new RoundedBox(w, t, d, 2, 0.02), anod))
  tray.children[0].position.y = -wallH / 2 + t / 2
  tray.add(box(w, wallH, t, anod, 0, 0, d / 2 - t / 2), box(w, wallH, t, anod, 0, 0, -d / 2 + t / 2))
  tray.add(box(t, wallH, d - 2 * t, anod, w / 2 - t / 2, 0, 0), box(t, wallH, d - 2 * t, anod, -w / 2 + t / 2, 0, 0))
  tray.add(box(w - 2 * t - 0.01, 0.01, d - 2 * t - 0.01, anodIn, 0, -wallH / 2 + t + 0.006, 0))
  // 방전 커넥터 자리
  tray.add(box(0.02, 0.12, 0.26, accent, -w / 2 - 0.006, 0.18, 0.28))
  const lid = new THREE.Group()
  lid.add(new THREE.Mesh(new RoundedBox(w, 0.06, d, 3, 0.025), anod))
  lid.add(box(w * 0.82, 0.004, 0.018, accent, 0, 0.031, d * 0.36))

  // ── 나사 SC-M3 × 12 — 덮개 둘레(머리 · 몸통 인스턴스, 머리는 지오메트리를 올려 같은 행렬) ──
  const screws = new THREE.Group()
  const headGeo = new THREE.CylinderGeometry(0.04, 0.04, 0.022, 14)
  headGeo.translate(0, 0.09, 0)
  const shaftGeo = new THREE.CylinderGeometry(0.017, 0.017, 0.16, 8)
  const screwAt: [number, number][] = []
  for (const x of [-1.1, -0.55, 0, 0.55, 1.1]) screwAt.push([x, -0.56], [x, 0.56])
  screwAt.push([-1.1, 0], [1.1, 0])
  const m4 = new THREE.Matrix4()
  const heads = new THREE.InstancedMesh(headGeo, steel, screwAt.length)
  const shafts = new THREE.InstancedMesh(shaftGeo, steel, screwAt.length)
  screwAt.forEach(([x, z], i) => {
    m4.makeTranslation(x, -0.09, z)
    heads.setMatrixAt(i, m4)
    shafts.setMatrixAt(i, m4)
  })
  screws.add(heads, shafts)

  // ── 모듈 CM-16S × 2 — 홀더 위 · 아래, 니켈 스트립 4줄, 셀 4×4 ──
  const modules = [
    { center: v(-0.5, CELL_Y, 0), ex1: v(-0.38, 0.62, 0) },
    { center: v(0.5, CELL_Y, 0), ex1: v(0.38, 0.62, 0) },
  ]
  const holderGeo = new RoundedBox(0.96, 0.07, 0.96, 2, 0.02)
  const stripGeo = new THREE.BoxGeometry(0.92, 0.012, 0.085)
  modules.forEach((m, mi) => {
    const top = new THREE.Group()
    top.add(new THREE.Mesh(holderGeo, plastic))
    const bot = new THREE.Group()
    bot.add(new THREE.Mesh(holderGeo, plastic))
    const strips = new THREE.Group()
    const im = new THREE.InstancedMesh(stripGeo, nickel, 4)
    for (let r = 0; r < 4; r++) im.setMatrixAt(r, m4.makeTranslation(0, 0, (r - 1.5) * PACK.pitch))
    strips.add(im)
    const k = 4 + mi
    // 행 머리: 모듈 둘이 나란히(홀더 한 쌍 = 모듈 틀), 스트립 8줄은 두 묶음
    const hx = (mi - 0.5) * 1.15
    add(top, v(m.center.x, 0.81, 0), m.ex1, v(0, 0.34, 0), k, 1, v(hx, 0.3, 0))
    add(bot, v(m.center.x, 0.085, 0), m.ex1, v(0, -0.32, 0), k, 1, v(hx, -0.3, 0))
    add(strips, v(m.center.x, 0.853, 0), m.ex1, v(0, 0.4, 0), k, 3, v(hx, 0, 0))
  })

  // 셀 — 몸통(랩) · 양극 캡. 캡은 지오메트리를 위로 올려 같은 행렬을 쓴다.
  const bodyGeo = new THREE.CylinderGeometry(CELL_R, CELL_R, CELL_H, 22)
  const capGeo = new THREE.CylinderGeometry(CELL_R * 0.45, CELL_R * 0.45, 0.02, 14)
  capGeo.translate(0, CELL_H / 2 + 0.01, 0)
  const cellBody = new THREE.InstancedMesh(bodyGeo, wrap, 32)
  const cellCap = new THREE.InstancedMesh(capGeo, terminal, 32)
  for (const im of [cellBody, cellCap]) {
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    im.frustumCulled = false
  }
  const cells: PackHandle['cells'] = []
  for (let i = 0; i < 32; i++) {
    const mod = i < 16 ? 0 : 1
    const j = i % 16
    const home = v(modules[mod].center.x + ((j % 4) - 1.5) * PACK.pitch, CELL_Y, (Math.floor(j / 4) - 1.5) * PACK.pitch)
    // 행 머리: 8 × 4 격자
    const head = v((i % 8) - 3.5, 0, Math.floor(i / 8) - 1.5).multiply(v(0.27, 0, 0.27))
    cells.push({ home, mod, head })
  }

  // ── BMS-16S — 세운 기판 + 칩 · MOSFET 줄 · LED ──
  const bms = new THREE.Group()
  bms.add(box(0.035, 0.6, 0.98, pcb))
  bms.add(box(0.03, 0.14, 0.14, chip, 0.03, 0.08, -0.22), box(0.03, 0.09, 0.2, chip, 0.03, -0.12, 0.18))
  for (let i = 0; i < 5; i++) bms.add(box(0.035, 0.07, 0.06, chip, 0.034, 0.2, -0.36 + i * 0.09))
  bms.add(box(0.012, 0.03, 0.03, led, 0.024, -0.22, -0.4))

  // ── 와이어 하네스 WH-M12 — 적 · 흑 한 쌍, BMS → 모듈 위 → 방전 커넥터 ──
  const harness = new THREE.Group()
  const route = (dz: number) =>
    new THREE.CatmullRomCurve3([v(1.02, 0.78, 0.3 + dz), v(0.6, 0.9, 0.38 + dz), v(-0.2, 0.9, 0.4 + dz), v(-0.9, 0.84, 0.34 + dz), v(-1.12, 0.62, 0.28 + dz)])
  harness.add(new THREE.Mesh(new THREE.TubeGeometry(route(0), 48, 0.018, 8, false), wireR))
  harness.add(new THREE.Mesh(new THREE.TubeGeometry(route(0.05), 48, 0.018, 8, false), wireK))
  harness.add(box(0.09, 0.07, 0.14, chip, -1.12, 0.6, 0.3))
  // 하네스 그룹은 자기 중심 기준으로
  const hc = v(0, 0.78, 0.33)
  for (const c of harness.children) c.position.sub(hc)

  const ZERO = v(0, 0, 0)
  // 순번: 나사 → 덮개 → 하네스 → BMS → 모듈 → 트레이
  add(screws, v(0, 0.975, 0), v(0, 2.65, 0), ZERO, 0, 7, v(0, 0, 0))
  add(lid, v(0, 0.93, 0), v(0, 2.0, 0), ZERO, 1, 6, v(0, 0.42, 0))
  add(harness, hc, v(0, 1.55, 0.25), ZERO, 2, 5, v(0, 0, 0))
  add(bms, v(1.09, CELL_Y, 0), v(0.95, 0.55, 0), ZERO, 3, 4, v(0, 0, 0), -1.05)
  add(tray, v(0, wallH / 2, 0), v(0, -0.5, 0), ZERO, 6, 6, v(0, -0.06, 0))

  const ghost = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.BoxGeometry(PACK.w, PACK.h, PACK.d)),
    new THREE.LineBasicMaterial({ color: COL.pale, transparent: true, opacity: 0, depthWrite: false }),
  )
  return { pieces, cellBody, cellCap, cells, modules, ghost }
}
