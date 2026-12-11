// x-cost three.js 구성 — 원가 판(남는 몫 · 낭비분 · 기준 윤곽), 바닥, 치수 레일, 소산 입자.
// 애니메이션 · 시간 · DOM 없음 — 핸들만 돌려준다.

import type * as THREE_NS from 'three'
import type { LineSegments2 as LS2 } from 'three/examples/jsm/lines/LineSegments2.js'
import type { LineSegmentsGeometry as LSG } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import type { LineMaterial as LM } from 'three/examples/jsm/lines/LineMaterial.js'
import type { ThreeContext } from '../_host/three/types'
import { mulberry32 } from '../_host/random'
import type { CostLine } from './data'
import { AFTER_H, GHOST_Y, H, U, W } from './model'

export const TEAL = 0x4fe0c4
export const AMBER = 0xe8925a
export const BODY = 0x0b1a1d
export const RAIL_GREY = 0x8d9aa0

/** 레일 · 라벨이 놓이는 카메라 기준 좌우 거리(단면 대각 바깥). */
export const RAIL_X = W * 0.71 + 0.42
export const LABEL_X = -(W * 0.71 + 0.2)

export type Addons = {
  LineSegments2: typeof LS2
  LineSegmentsGeometry: typeof LSG
  LineMaterial: typeof LM
}

export async function loadAddons(): Promise<Addons> {
  const [ls2, lsg, lm] = await Promise.all([
    import('three/examples/jsm/lines/LineSegments2.js'),
    import('three/examples/jsm/lines/LineSegmentsGeometry.js'),
    import('three/examples/jsm/lines/LineMaterial.js'),
  ])
  return { LineSegments2: ls2.LineSegments2, LineSegmentsGeometry: lsg.LineSegmentsGeometry, LineMaterial: lm.LineMaterial }
}

/** 원점 중심 단위 상자의 모서리 12개 — 스케일로 판 크기를 맞춘다. */
function unitBoxEdges(): number[] {
  const out: number[] = []
  const c = [-0.5, 0.5]
  for (const y of c) for (const z of c) out.push(-0.5, y, z, 0.5, y, z)
  for (const x of c) for (const z of c) out.push(x, -0.5, z, x, 0.5, z)
  for (const x of c) for (const y of c) out.push(x, y, -0.5, x, y, 0.5)
  return out
}

/** 방사형 글로 텍스처(입자 · 바닥 빛웅덩이). */
export function buildGlowTexture(ctx: ThreeContext, size = 128): THREE_NS.CanvasTexture {
  const { THREE } = ctx
  const cv = document.createElement('canvas')
  cv.width = cv.height = size
  const g = cv.getContext('2d')
  if (g) {
    const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
    grd.addColorStop(0, 'rgba(255,255,255,1)')
    grd.addColorStop(0.25, 'rgba(255,255,255,0.55)')
    grd.addColorStop(0.6, 'rgba(255,255,255,0.12)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, size, size)
  }
  const tex = new THREE.CanvasTexture(cv)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export type Part = {
  mesh: THREE_NS.Mesh
  mat: THREE_NS.MeshStandardMaterial
  edge: LS2
  edgeMat: LM
}

export type Slab = {
  kept: Part
  waste: Part
  ghostEdge: LS2
  ghostEdgeMat: LM
  ghostFill: THREE_NS.Mesh
  ghostFillMat: THREE_NS.MeshBasicMaterial
}

export type SlabsHandle = {
  group: THREE_NS.Group
  slabs: Slab[]
  /** 해상도 갱신이 필요한 팻 라인 재질 전부. */
  lineMats: LM[]
}

/** 원가 판 — 판마다 남는 몫 + 낭비분(같은 단위 상자를 스케일) + 기준 탑 윤곽. */
export function buildSlabs(ctx: ThreeContext, A: Addons, lines: readonly CostLine[]): SlabsHandle {
  const { THREE } = ctx
  const group = new THREE.Group()
  const box = new THREE.BoxGeometry(1, 1, 1)
  const edgeGeo = new A.LineSegmentsGeometry()
  edgeGeo.setPositions(unitBoxEdges())
  const lineMats: LM[] = []

  const edgeMat = (width: number, opacity: number) => {
    const m = new A.LineMaterial({ color: TEAL, linewidth: width, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending })
    lineMats.push(m)
    return m
  }
  const part = (): Part => {
    const mat = new THREE.MeshStandardMaterial({ color: BODY, emissive: TEAL, emissiveIntensity: 0.14, roughness: 0.32, metalness: 0.35, transparent: true, opacity: 0.92 })
    const mesh = new THREE.Mesh(box, mat)
    const em = edgeMat(1.4, 0.9)
    const edge = new A.LineSegments2(edgeGeo, em)
    edge.frustumCulled = false
    group.add(mesh, edge)
    return { mesh, mat, edge, edgeMat: em }
  }

  const slabs: Slab[] = lines.map((r, i) => {
    const h = r.base * U
    const ghostEdgeMat = edgeMat(1, 0)
    const ghostEdge = new A.LineSegments2(edgeGeo, ghostEdgeMat)
    ghostEdge.frustumCulled = false
    ghostEdge.position.set(0, GHOST_Y[i] + h / 2, 0)
    ghostEdge.scale.set(W + 0.004, h, W + 0.004)
    const ghostFillMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
    const ghostFill = new THREE.Mesh(box, ghostFillMat)
    ghostFill.position.copy(ghostEdge.position)
    ghostFill.scale.set(W, h, W)
    ghostFill.renderOrder = 2
    group.add(ghostEdge, ghostFill)
    return { kept: part(), waste: part(), ghostEdge, ghostEdgeMat, ghostFill, ghostFillMat }
  })

  return { group, slabs, lineMats }
}

/** 바닥 — 탑 아래 빛웅덩이 + 단면 테두리 링 두 겹. */
export function buildFloor(ctx: ThreeContext, glow: THREE_NS.Texture) {
  const { THREE } = ctx
  const group = new THREE.Group()
  const poolMat = new THREE.MeshBasicMaterial({ map: glow, color: TEAL, transparent: true, opacity: 0.16, depthWrite: false, blending: THREE.AdditiveBlending })
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), poolMat)
  pool.rotation.x = -Math.PI / 2
  pool.position.y = -0.004
  const ring = (radius: number, opacity: number) => {
    const pts: THREE_NS.Vector3[] = []
    for (let i = 0; i < 128; i++) {
      const a = (i / 128) * Math.PI * 2
      pts.push(new THREE.Vector3(Math.cos(a) * radius, 0, Math.sin(a) * radius))
    }
    const mat = new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity, depthWrite: false })
    return new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), mat)
  }
  group.add(pool, ring(1.55, 0.22), ring(2.5, 0.08))
  return { group, poolMat }
}

/** 치수 레일 — 로컬 +x 가 카메라 오른쪽이 되도록 runtime 이 그룹을 돌린다. */
export function buildRail(ctx: ThreeContext, A: Addons) {
  const { THREE } = ctx
  const group = new THREE.Group()
  const p: number[] = [RAIL_X, 0, 0, RAIL_X, H, 0]
  for (let k = 0; k <= 10; k++) {
    const y = (k / 10) * H
    const len = k % 5 === 0 ? 0.12 : 0.06
    p.push(RAIL_X - len, y, 0, RAIL_X, y, 0)
  }
  const geo = new A.LineSegmentsGeometry()
  geo.setPositions(p)
  const mat = new A.LineMaterial({ color: RAIL_GREY, linewidth: 1, transparent: true, opacity: 0, depthWrite: false })
  const main = new A.LineSegments2(geo, mat)
  main.frustumCulled = false
  // 기준 · 절감 후 높이 지시선
  const geo2 = new A.LineSegmentsGeometry()
  geo2.setPositions([RAIL_X + 0.06, AFTER_H, 0, RAIL_X - 0.34, AFTER_H, 0, RAIL_X - 0.08, H, 0, RAIL_X - 0.34, H, 0])
  const markMat = new A.LineMaterial({ color: TEAL, linewidth: 1.6, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  const mark = new A.LineSegments2(geo2, markMat)
  mark.frustumCulled = false
  group.add(main, mark)
  return { group, mat, markMat, lineMats: [mat, markMat] }
}

export type Spark = { slab: number; x: number; z: number; r: number; vx: number; vz: number; vy: number; life: number }

/** 소산 입자 — 판별 낭비분에 비례한 수, 시드 고정. 매 프레임 위치 · 색은 runtime 이 t 로 계산. */
export function buildSparks(ctx: ThreeContext, glow: THREE_NS.Texture, lines: readonly CostLine[]) {
  const { THREE } = ctx
  const rnd = mulberry32(91731)
  const seeds: Spark[] = []
  lines.forEach((r, i) => {
    const n = Math.round((r.base - r.after) * 3.2)
    for (let j = 0; j < n; j++) {
      let x = (rnd() - 0.5) * W
      let z = (rnd() - 0.5) * W
      // 절반 이상은 테두리에서 — 모서리부터 벗겨지는 느낌
      if (rnd() < 0.6) {
        if (rnd() < 0.5) x = Math.sign(x || 1) * W * 0.5
        else z = Math.sign(z || 1) * W * 0.5
      }
      const d = Math.hypot(x, z) || 1
      const out = 0.25 + rnd() * 0.55
      seeds.push({ slab: i, x, z, r: rnd(), vx: (x / d) * out, vz: (z / d) * out, vy: 0.35 + rnd() * 0.7, life: 0.9 + rnd() * 0.8 })
    }
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(seeds.length * 3), 3))
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(seeds.length * 3), 3))
  const mat = new THREE.PointsMaterial({
    size: 0.085,
    map: glow,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  })
  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  return { points, seeds }
}
