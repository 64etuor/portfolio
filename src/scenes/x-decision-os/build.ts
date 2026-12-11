// Decision OS — three.js 구성만(애니메이션 · 타이밍 · DOM 없음). 팔레트 · 배치 상수 · 오브젝트 팩토리.
// 흐름은 +x: 대기열 → 게이트 포털 → 스코어 필드(높이 = 점수) → 원장 체인(-z 로 깊어지고 새 블록은 앞쪽에 붙는다).

import type * as THREE from 'three'
import { canvasFont } from '../_host/fonts'
import { mulberry32 } from '../_host/random'
import type { ThreeContext } from '../_host/three/types'
import { BG, CAP_VALUE } from './data'
import type { Block, Row, Run } from './model'

export const PAL = {
  bg: BG,
  teal: '#4fe0c4',
  tealHi: '#c4f8ee',
  blue: '#4ab3cc',
  amber: '#d98a3d',
  red: '#d9573d',
  dim: '#5d6b70',
  body: '#0b1519',
} as const

/** 월드 배치 — runtime 도 같은 값으로 위치를 계산한다 */
export const LAYOUT = {
  laneY: 1.0,
  gateX: -5.6,
  gateHalfZ: 1.05,
  gateH: 2.1,
  queueX: (i: number) => -7.4 - i * 0.55,
  slotX: (k: number) => -3.3 + k * 0.8,
  rankX: (r: number) => 2.3 - (r - 1) * 0.8,
  cutX: 2.3 - 2.5 * 0.8,
  scoreY: (s: number) => 0.35 + (s - 40) * 0.075,
  /** 차단 토큰이 바닥에 눕는 높이 */
  restY: 0.13,
  ledgerX: 5.5,
  blockY: 0.42,
  blockSize: [0.95, 0.5, 0.78] as const,
  blockZ: (j: number, n: number) => 2.3 - (n - 1 - j) * 1.15,
  camA: { pos: [-3.4, 3.4, 10.8], look: [-3.6, 1.3, 0] },
  camB: { pos: [0.7, 5.3, 14.4], look: [-0.3, 1.45, -1.7] },
} as const

export const CAP_Y = LAYOUT.scoreY(CAP_VALUE)

/** HDR 색: hex × k (k>1 이면 bloom) */
export const hdr = (T: ThreeContext['THREE'], hex: string, k: number) => new T.Color(hex).multiplyScalar(k)

function canvasTex(T: ThreeContext['THREE'], c: HTMLCanvasElement) {
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function dotTexture(T: ThreeContext['THREE']) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d') as CanvasRenderingContext2D
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grd.addColorStop(0, 'rgba(255,255,255,1)')
  grd.addColorStop(0.22, 'rgba(255,255,255,0.5)')
  grd.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grd
  g.fillRect(0, 0, 64, 64)
  return canvasTex(T, c)
}

const additive = (T: ThreeContext['THREE'], color: THREE.ColorRepresentation, opacity = 1) =>
  new T.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: T.AdditiveBlending, fog: false })

// ─────────────────────────── 환경 ───────────────────────────

export function buildEnvironment(ctx: ThreeContext) {
  const { THREE: T, scene } = ctx
  scene.fog = new T.Fog(BG, 13, 36)
  scene.add(new T.HemisphereLight('#9fd8e0', '#05070a', 0.5))
  const key = new T.DirectionalLight('#d8f4f0', 1.1)
  key.position.set(-4, 9, 6)
  scene.add(key)

  const grid = new T.GridHelper(60, 60, new T.Color('#1b3439'), new T.Color('#0e1a1e'))
  const gm = grid.material as THREE.LineBasicMaterial
  gm.transparent = true
  gm.opacity = 0.5
  gm.depthWrite = false
  scene.add(grid)

  const dot = dotTexture(T)
  const r = mulberry32(41)
  const N = 320
  const p = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) {
    p[i * 3] = (r() * 2 - 1) * 16
    p[i * 3 + 1] = r() * 7
    p[i * 3 + 2] = 4 - r() * 18
  }
  const dg = new T.BufferGeometry()
  dg.setAttribute('position', new T.BufferAttribute(p, 3))
  const dust = new T.Points(dg, new T.PointsMaterial({ map: dot, size: 0.06, color: hdr(T, PAL.blue, 0.5), transparent: true, depthWrite: false, blending: T.AdditiveBlending }))
  scene.add(dust)
  return { dot, dust, grid }
}

// ─────────────────────────── 토큰 ───────────────────────────

export interface TokenHandle {
  row: Row
  mesh: THREE.Mesh
  mat: THREE.MeshStandardMaterial
  /** 대기열 → 게이트 → 슬롯 경로(통과 토큰) / 대기열 → 게이트(차단 토큰) */
  path: THREE.CatmullRomCurve3
  stem: THREE.Mesh
  stemMat: THREE.MeshBasicMaterial
}

export function buildTokens(ctx: ThreeContext, run: Run) {
  const { THREE: T, scene } = ctx
  const L = LAYOUT
  const geo1 = new T.OctahedronGeometry(0.19, 0)
  const geo2 = new T.IcosahedronGeometry(0.15, 1)
  const stemGeo = new T.BoxGeometry(0.022, 1, 0.022)
  stemGeo.translate(0, 0.5, 0)
  const tokens: TokenHandle[] = run.rows.map((row) => {
    const mat = new T.MeshStandardMaterial({
      color: '#0d2a2a',
      emissive: new T.Color(PAL.teal),
      emissiveIntensity: 1.6,
      roughness: 0.35,
      metalness: 0.2,
      flatShading: row.c.type === 'type1',
    })
    const mesh = new T.Mesh(row.c.type === 'type1' ? geo1 : geo2, mat)
    const q = new T.Vector3(L.queueX(row.index), L.laneY, 0)
    const g = new T.Vector3(L.gateX, L.laneY, 0)
    const pts = [q, g]
    if (row.pass) {
      const sx = L.slotX(row.slot)
      pts.push(new T.Vector3(L.gateX + 1.1, 0.62, 0.55), new T.Vector3(sx - 0.45, 0.4, 0.5), new T.Vector3(sx, 0.35, 0))
    }
    const path = new T.CatmullRomCurve3(pts, false, 'centripetal')
    const stemMat = additive(T, hdr(T, PAL.teal, 0.9), 0)
    const stem = new T.Mesh(stemGeo, stemMat)
    stem.visible = row.pass
    scene.add(mesh, stem)
    return { row, mesh, mat, path, stem, stemMat }
  })

  // 선택 링(선택된 토큰/블록에 붙는다)
  const ring = new T.Mesh(new T.TorusGeometry(0.32, 0.012, 8, 64), additive(T, hdr(T, PAL.tealHi, 1.6), 0))
  scene.add(ring)
  return { tokens, ring, ringMat: ring.material as THREE.MeshBasicMaterial }
}

/** 토큰 후광 · 스탬프 섬광 · 체인 펄스 — 한 Points 로 */
export function buildGlows(ctx: ThreeContext, dot: THREE.Texture, n: number) {
  const { THREE: T, scene } = ctx
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3))
  geo.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3))
  const mat = new T.PointsMaterial({ map: dot, size: 0.95, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })
  const pts = new T.Points(geo, mat)
  pts.frustumCulled = false
  pts.renderOrder = 20
  scene.add(pts)
  return { pts, pos: geo.attributes.position as THREE.BufferAttribute, col: geo.attributes.color as THREE.BufferAttribute }
}

// ─────────────────────────── 단계: 게이트 · 상한 · 컷 ───────────────────────────

export function buildGate(ctx: ThreeContext) {
  const { THREE: T, scene } = ctx
  const L = LAYOUT
  const group = new T.Group()
  group.position.set(L.gateX, 0, 0)
  const barMat = additive(T, hdr(T, PAL.teal, 1.4), 0)
  const post = new T.BoxGeometry(0.05, L.gateH, 0.05)
  const top = new T.BoxGeometry(0.05, 0.05, L.gateHalfZ * 2 + 0.05)
  for (const z of [-L.gateHalfZ, L.gateHalfZ]) {
    const m = new T.Mesh(post, barMat)
    m.position.set(0, L.gateH / 2, z)
    group.add(m)
  }
  const t = new T.Mesh(top, barMat)
  t.position.set(0, L.gateH, 0)
  group.add(t)
  const sill = new T.Mesh(top, barMat)
  sill.position.set(0, 0.02, 0)
  group.add(sill)
  // 판정 막(통과 = teal, 차단 = amber 섬광)
  const veilMat = additive(T, new T.Color(PAL.teal), 0)
  veilMat.side = T.DoubleSide
  const veil = new T.Mesh(new T.PlaneGeometry(L.gateHalfZ * 2, L.gateH), veilMat)
  veil.rotation.y = Math.PI / 2
  veil.position.y = L.gateH / 2
  group.add(veil)
  scene.add(group)
  return { group, barMat, veilMat }
}

export function buildCap(ctx: ThreeContext, run: Run) {
  const { THREE: T, scene } = ctx
  const L = LAYOUT
  const x0 = L.slotX(0) - 0.55
  const x1 = L.slotX(run.passed.length - 1) + 0.55
  const lineMat = additive(T, hdr(T, PAL.amber, 1.1), 0)
  const line = new T.Mesh(new T.BoxGeometry(x1 - x0, 0.014, 0.014), lineMat)
  line.position.set((x0 + x1) / 2, CAP_Y, 0)
  const sheetMat = additive(T, new T.Color(PAL.amber), 0)
  sheetMat.side = T.DoubleSide
  const sheet = new T.Mesh(new T.PlaneGeometry(x1 - x0, 1.3), sheetMat)
  sheet.rotation.x = -Math.PI / 2
  sheet.position.set((x0 + x1) / 2, CAP_Y, 0)
  scene.add(line, sheet)
  // 상한에 걸리는 토큰마다 누르는 판
  const plateGeo = new T.BoxGeometry(0.5, 0.04, 0.5)
  const plates = run.passed
    .filter((r) => r.capped)
    .map((row) => {
      const mat = new T.MeshStandardMaterial({ color: '#1a1006', emissive: new T.Color(PAL.amber), emissiveIntensity: 1.4, transparent: true, opacity: 0, roughness: 0.4 })
      const mesh = new T.Mesh(plateGeo, mat)
      scene.add(mesh)
      return { row, mesh, mat }
    })
  return { lineMat, sheetMat, plates, x0, x1 }
}

export function buildCut(ctx: ThreeContext) {
  const { THREE: T, scene } = ctx
  const L = LAYOUT
  const mat = additive(T, new T.Color(PAL.teal), 0)
  mat.side = T.DoubleSide
  const plane = new T.Mesh(new T.PlaneGeometry(1.4, 3.8), mat)
  plane.rotation.y = Math.PI / 2
  plane.position.set(L.cutX, 1.9, 0)
  const edgeMat = additive(T, hdr(T, PAL.teal, 1.3), 0)
  const edge = new T.Mesh(new T.BoxGeometry(0.018, 0.018, 1.4), edgeMat)
  edge.position.set(L.cutX, 0.01, 0)
  scene.add(plane, edge)
  return { mat, edgeMat }
}

// ─────────────────────────── 원장 체인 ───────────────────────────

function blockLabel(T: ThreeContext['THREE'], b: Block) {
  const W = 256
  const H = 208
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d') as CanvasRenderingContext2D
  g.fillStyle = '#081114'
  g.fillRect(0, 0, W, H)
  g.fillStyle = b.state === 'decided' ? PAL.teal : b.state === 'superseded' ? PAL.dim : PAL.blue
  g.fillRect(0, 0, 10, H)
  g.textBaseline = 'alphabetic'
  g.fillStyle = b.state === 'superseded' ? '#7c8a8e' : '#e8f6f3'
  g.font = canvasFont(600, 52, 'mono')
  g.fillText(b.id, 30, 74)
  g.fillStyle = '#7fa7a3'
  g.font = canvasFont(400, 26, 'mono')
  g.fillText(b.node, 30, 118)
  g.fillText(b.hash, 30, 170)
  return canvasTex(T, c)
}

export interface BlockHandle {
  block: Block
  group: THREE.Group
  bodyMat: THREE.MeshStandardMaterial
  edgeMat: THREE.LineBasicMaterial
  topMat: THREE.MeshBasicMaterial
  /** 이전 블록과 잇는 해시 링크(첫 블록은 null) */
  link: { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial } | null
  pos: THREE.Vector3
}

export function buildLedger(ctx: ThreeContext, run: Run) {
  const { THREE: T, scene } = ctx
  const L = LAYOUT
  const [bw, bh, bd] = L.blockSize
  const n = run.blocks.length
  const boxGeo = new T.BoxGeometry(bw, bh, bd)
  const edgeGeo = new T.EdgesGeometry(boxGeo)
  const topGeo = new T.PlaneGeometry(bw * 0.92, bd * 0.92)
  const gap = 1.15 - bd
  const linkGeo = new T.CylinderGeometry(0.03, 0.03, gap, 10)
  linkGeo.rotateX(Math.PI / 2)
  const blocks: BlockHandle[] = run.blocks.map((block, j) => {
    const pos = new T.Vector3(L.ledgerX, L.blockY, L.blockZ(j, n))
    const group = new T.Group()
    group.position.copy(pos)
    const bodyMat = new T.MeshStandardMaterial({ color: PAL.body, roughness: 0.42, metalness: 0.35, emissive: new T.Color(PAL.teal), emissiveIntensity: 0.04, transparent: true })
    const edgeMat = new T.LineBasicMaterial({ color: hdr(T, PAL.teal, 1.2), transparent: true, depthWrite: false, blending: T.AdditiveBlending })
    const topMat = new T.MeshBasicMaterial({ map: blockLabel(T, block), color: '#c4c4c4', transparent: true })
    const top = new T.Mesh(topGeo, topMat)
    top.rotation.x = -Math.PI / 2
    top.position.y = bh / 2 + 0.002
    group.add(new T.Mesh(boxGeo, bodyMat), new T.LineSegments(edgeGeo, edgeMat), top)
    scene.add(group)
    let link: BlockHandle['link'] = null
    if (j > 0) {
      const mat = additive(T, hdr(T, PAL.teal, 1.2), 0)
      const mesh = new T.Mesh(linkGeo, mat)
      mesh.position.set(L.ledgerX, L.blockY, pos.z - bd / 2 - gap / 2)
      scene.add(mesh)
      link = { mesh, mat }
    }
    return { block, group, bodyMat, edgeMat, topMat, link, pos }
  })
  return { blocks }
}
