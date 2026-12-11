// three.js 구성만 — 문서 조각 · 코어 페이지 스택 · 모듈 · 궤도 링 · 링크 · 파티클. 애니메이션 · 타이밍 · DOM 없음.
// 공유 지오메트리 · 텍스처는 한 번 만들고, 모듈별 재질만 따로 둔다(선택 · 감광용).

import type * as THREE from 'three'
import { mulberry32 } from '../_host/random'
import type { Three, ThreeContext } from '../_host/three/types'
import { CORE_LAYER_GAP, CORE_LAYERS, FRAGMENTS, HAZE, LINK, ORBIT, SUBSYSTEMS } from './data'
import type { Vec3 } from './model'

// ── 팔레트 ──
export const TEAL: readonly [number, number, number] = [0.31, 0.88, 0.77]
export const WHITE_TEAL: readonly [number, number, number] = [0.75, 1.0, 0.95]
export const AMBER: readonly [number, number, number] = [0.85, 0.54, 0.24]
const TEAL_HEX = 0x4fe0c4
const BLUE_HEX = 0x4ab3cc
const SLAB_BODY = 0x0b1214
const HAZE_HEX = 0x2a3034

type RoundedBoxCtor = typeof import('three/examples/jsm/geometries/RoundedBoxGeometry.js').RoundedBoxGeometry

export async function loadRoundedBox(): Promise<RoundedBoxCtor> {
  const m = await import('three/examples/jsm/geometries/RoundedBoxGeometry.js')
  return m.RoundedBoxGeometry
}

/** 공유 텍스처: 발광 점 · 문서 한 장. */
export interface Textures {
  dot: THREE.Texture
  page: THREE.Texture
}

export function buildTextures(ctx: ThreeContext): Textures {
  const T3 = ctx.THREE
  // 발광 점
  const dc = document.createElement('canvas')
  dc.width = dc.height = 64
  const d = dc.getContext('2d')
  if (d) {
    const gr = d.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, 'rgba(255,255,255,1)')
    gr.addColorStop(0.18, 'rgba(255,255,255,0.85)')
    gr.addColorStop(0.45, 'rgba(255,255,255,0.22)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    d.fillStyle = gr
    d.fillRect(0, 0, 64, 64)
  }
  const dot = new T3.CanvasTexture(dc)
  dot.colorSpace = T3.SRGBColorSpace
  // 문서 한 장 — 테두리 · 제목 막대 · 본문 줄. 가산 합성이라 흰색 = 발광, 투명 = 없음.
  const W = 128
  const H = 164
  const pc = document.createElement('canvas')
  pc.width = W
  pc.height = H
  const p = pc.getContext('2d')
  if (p) {
    p.fillStyle = 'rgba(255,255,255,0.07)'
    p.fillRect(2, 2, W - 4, H - 4)
    p.strokeStyle = 'rgba(255,255,255,0.85)'
    p.lineWidth = 2.5
    p.strokeRect(3, 3, W - 6, H - 6)
    p.fillStyle = 'rgba(255,255,255,0.75)'
    p.fillRect(14, 16, 62, 9)
    const rnd = mulberry32(17)
    p.fillStyle = 'rgba(255,255,255,0.4)'
    for (let i = 0; i < 8; i++) p.fillRect(14, 40 + i * 14, 40 + rnd() * 58, 4)
  }
  const page = new T3.CanvasTexture(pc)
  page.colorSpace = T3.SRGBColorSpace
  page.anisotropy = 4
  return { dot, page }
}

export interface Fragments {
  mesh: THREE.InstancedMesh
  start: Vec3[]
  swirl: Vec3[]
  target: Vec3[]
  /** 텀블 축(단위) · 각속도 */
  spin: { x: number; y: number; z: number; w: number }[]
  /** 출발 순서 0..1(가까운 조각일수록 작다) — timeline 이 시각으로 바꾼다. */
  order: Float32Array
  /** 떠오름 분산 0..1 */
  fade: Float32Array
  phase: Float32Array
}

/** 흩어진 문서 조각 — 화면 전체에 퍼지되 코어 주변 타원은 비운다. */
export function buildFragments(ctx: ThreeContext, tex: Textures): Fragments {
  const T3 = ctx.THREE
  const rnd = mulberry32(4211)
  const geo = new T3.PlaneGeometry(0.42, 0.54)
  const mat = new T3.MeshBasicMaterial({ map: tex.page, transparent: true, blending: T3.AdditiveBlending, depthWrite: false, side: T3.DoubleSide })
  const mesh = new T3.InstancedMesh(geo, mat, FRAGMENTS)
  mesh.frustumCulled = false
  const start: Vec3[] = []
  const swirl: Vec3[] = []
  const target: Vec3[] = []
  const spin: Fragments['spin'] = []
  const order = new Float32Array(FRAGMENTS)
  const fade = new Float32Array(FRAGMENTS)
  const phase = new Float32Array(FRAGMENTS)
  const black = new T3.Color(0, 0, 0)
  const v = new T3.Vector3()
  const up = new T3.Vector3(0, 1, 0)
  for (let i = 0; i < FRAGMENTS; i++) {
    let x = 0
    let y = 0
    let z = 0
    for (let k = 0; k < 20; k++) {
      x = (rnd() * 2 - 1) * 14
      y = (rnd() * 2 - 1) * 7.2
      z = (rnd() * 2 - 1) * 7 - 1
      const ex = x / 4.6
      const ey = y / 3.2
      if (ex * ex + ey * ey > 1) break
    }
    start.push({ x, y, z })
    v.set(x, 0, z).cross(up)
    if (v.lengthSq() < 1e-4) v.set(1, 0, 0)
    v.normalize()
    if (rnd() < 0.5) v.negate()
    swirl.push({ x: v.x, y: v.y, z: v.z })
    v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize()
    spin.push({ x: v.x, y: v.y, z: v.z, w: 0.25 + rnd() * 0.5 })
    const dist = Math.min(1, Math.hypot(x, y * 1.4, z) / 15)
    order[i] = Math.min(1, 0.55 * dist + 0.45 * rnd())
    fade[i] = rnd()
    target.push({ x: (rnd() * 2 - 1) * 0.5, y: (CORE_LAYERS / 2) * CORE_LAYER_GAP + rnd() * 0.3, z: (rnd() * 2 - 1) * 0.6 })
    phase[i] = rnd() * Math.PI * 2
    mesh.setColorAt(i, black)
  }
  return { mesh, start, swirl, target, spin, order, fade, phase }
}

export interface Slab {
  mesh: THREE.Mesh
  edgeMat: THREE.LineBasicMaterial
}

function slab(T3: Three, geo: THREE.BufferGeometry, edgeGeo: THREE.BufferGeometry, mat: THREE.Material): Slab {
  const mesh = new T3.Mesh(geo, mat)
  const edgeMat = new T3.LineBasicMaterial({ color: TEAL_HEX, transparent: true, blending: T3.AdditiveBlending, depthWrite: false })
  mesh.add(new T3.LineSegments(edgeGeo, edgeMat))
  return { mesh, edgeMat }
}

export interface Core {
  group: THREE.Group
  /** 회전하는 스택(글로우는 회전 밖) */
  stack: THREE.Group
  layers: Slab[]
  mat: THREE.MeshStandardMaterial
  glow: THREE.Sprite
  glowMat: THREE.SpriteMaterial
}

/** 단일 정본 코어 — 수평 페이지 슬랩이 층층이 쌓이는 스택 + 중심 광원. */
export function buildCore(ctx: ThreeContext, RB: RoundedBoxCtor, tex: Textures): Core {
  const T3 = ctx.THREE
  const group = new T3.Group()
  const stack = new T3.Group()
  group.add(stack)
  const geo = new RB(2.0, 0.07, 2.5, 2, 0.03)
  const box = new T3.BoxGeometry(2.0, 0.07, 2.5)
  const edgeGeo = new T3.EdgesGeometry(box)
  box.dispose()
  const mat = new T3.MeshStandardMaterial({ color: SLAB_BODY, metalness: 0.75, roughness: 0.32, emissive: TEAL_HEX, emissiveIntensity: 0.05 })
  const layers: Slab[] = []
  for (let k = 0; k < CORE_LAYERS; k++) {
    const s = slab(T3, geo, edgeGeo, mat)
    s.mesh.position.y = (k - (CORE_LAYERS - 1) / 2) * CORE_LAYER_GAP
    stack.add(s.mesh)
    layers.push(s)
  }
  const glowMat = new T3.SpriteMaterial({ map: tex.dot, color: TEAL_HEX, transparent: true, blending: T3.AdditiveBlending, depthWrite: false })
  const glow = new T3.Sprite(glowMat)
  glow.scale.setScalar(5.5)
  group.add(glow)
  return { group, stack, layers, mat, glow, glowMat }
}

export interface Module {
  group: THREE.Group
  /** 자전하는 문서 스택 */
  stack: THREE.Group
  slabs: Slab[]
  mat: THREE.MeshStandardMaterial
  glowMat: THREE.SpriteMaterial
}

/** 하위 시스템 모듈 — 작은 문서 스택 3장 + 후광. 지오메트리는 공유, 재질은 모듈별. */
export function buildModules(ctx: ThreeContext, RB: RoundedBoxCtor, tex: Textures): Module[] {
  const T3 = ctx.THREE
  const geo = new RB(1.0, 0.06, 1.25, 2, 0.025)
  const box = new T3.BoxGeometry(1.0, 0.06, 1.25)
  const edgeGeo = new T3.EdgesGeometry(box)
  box.dispose()
  const modules: Module[] = []
  for (let i = 0; i < SUBSYSTEMS; i++) {
    const group = new T3.Group()
    const stack = new T3.Group()
    group.add(stack)
    const mat = new T3.MeshStandardMaterial({ color: SLAB_BODY, metalness: 0.7, roughness: 0.34, emissive: TEAL_HEX, emissiveIntensity: 0.06 })
    const slabs: Slab[] = []
    for (let k = 0; k < 3; k++) {
      const s = slab(T3, geo, edgeGeo, mat)
      s.mesh.position.set((k - 1) * 0.05, (k - 1) * 0.16, (k - 1) * -0.06)
      s.mesh.rotation.y = (k - 1) * 0.07
      stack.add(s.mesh)
      slabs.push(s)
    }
    const glowMat = new T3.SpriteMaterial({ map: tex.dot, color: TEAL_HEX, transparent: true, blending: T3.AdditiveBlending, depthWrite: false })
    const glow = new T3.Sprite(glowMat)
    glow.scale.setScalar(2.4)
    group.add(glow)
    modules.push({ group, stack, slabs, mat, glowMat })
  }
  return modules
}

/** 궤도 가이드 — 기울어진 점선 원. */
export function buildOrbitRing(ctx: ThreeContext) {
  const T3 = ctx.THREE
  const N = 180
  const pos = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    const z0 = Math.sin(a) * ORBIT.r
    pos.set([Math.cos(a) * ORBIT.r, -Math.sin(ORBIT.tilt) * z0, Math.cos(ORBIT.tilt) * z0], i * 3)
  }
  const geo = new T3.BufferGeometry()
  geo.setAttribute('position', new T3.BufferAttribute(pos, 3))
  const mat = new T3.LineDashedMaterial({ color: BLUE_HEX, dashSize: 0.18, gapSize: 0.16, transparent: true, opacity: 0, blending: T3.AdditiveBlending, depthWrite: false })
  const line = new T3.LineLoop(geo, mat)
  line.computeLineDistances()
  return { line, mat }
}

export interface Link {
  line: THREE.Line
  pos: Float32Array
  col: Float32Array
  pa: THREE.BufferAttribute
  ca: THREE.BufferAttribute
}

/** 코어 ↔ 모듈 링크 — 정점 · 색은 runtime 이 매 프레임 쓴다. 재질은 공유. */
export function buildLinks(ctx: ThreeContext): Link[] {
  const T3 = ctx.THREE
  const mat = new T3.LineBasicMaterial({ vertexColors: true, transparent: true, blending: T3.AdditiveBlending, depthWrite: false })
  const links: Link[] = []
  for (let i = 0; i < SUBSYSTEMS; i++) {
    const n = LINK.segs + 1
    const pos = new Float32Array(n * 3)
    const col = new Float32Array(n * 3)
    const geo = new T3.BufferGeometry()
    const pa = new T3.BufferAttribute(pos, 3)
    const ca = new T3.BufferAttribute(col, 3)
    pa.setUsage(T3.DynamicDrawUsage)
    ca.setUsage(T3.DynamicDrawUsage)
    geo.setAttribute('position', pa)
    geo.setAttribute('color', ca)
    const line = new T3.Line(geo, mat)
    line.frustumCulled = false
    links.push({ line, pos, col, pa, ca })
  }
  return links
}

export interface Points {
  pts: THREE.Points
  positions: Float32Array
  colors: Float32Array
  pa: THREE.BufferAttribute
  ca: THREE.BufferAttribute
}

/** 동적 파티클 풀(작업 패킷 · 꼬리). 색이 0 이면 가산이라 안 보인다. */
export function buildPackets(ctx: ThreeContext, tex: Textures, count: number): Points {
  const T3 = ctx.THREE
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const geo = new T3.BufferGeometry()
  const pa = new T3.BufferAttribute(positions, 3)
  const ca = new T3.BufferAttribute(colors, 3)
  pa.setUsage(T3.DynamicDrawUsage)
  ca.setUsage(T3.DynamicDrawUsage)
  geo.setAttribute('position', pa)
  geo.setAttribute('color', ca)
  const mat = new T3.PointsMaterial({ size: 0.34, map: tex.dot, vertexColors: true, transparent: true, blending: T3.AdditiveBlending, depthWrite: false })
  const pts = new T3.Points(geo, mat)
  pts.frustumCulled = false
  return { pts, positions, colors, pa, ca }
}

/** 배경 먼지. */
export function buildHaze(ctx: ThreeContext, tex: Textures) {
  const T3 = ctx.THREE
  const rnd = mulberry32(99)
  const pos = new Float32Array(HAZE * 3)
  for (let i = 0; i < HAZE; i++) {
    const r = 9 + rnd() * 26
    const a = rnd() * Math.PI * 2
    pos.set([Math.cos(a) * r, (rnd() * 2 - 1) * 12, Math.sin(a) * r - 4], i * 3)
  }
  const geo = new T3.BufferGeometry()
  geo.setAttribute('position', new T3.BufferAttribute(pos, 3))
  const mat = new T3.PointsMaterial({ size: 0.09, map: tex.dot, color: HAZE_HEX, transparent: true, blending: T3.AdditiveBlending, depthWrite: false })
  return new T3.Points(geo, mat)
}
