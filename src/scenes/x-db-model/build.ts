// DB 모델링 씬의 three 구성 — 테이블 슬랫 스택 · 히트 박스 · 시트 열 띠 · FK 곡선(까마귀발) · 도메인 바닥 브래킷 · 헤이즈.
// 애니메이션 · 시간 · DOM 없음(색/행렬은 runtime 이 쓴다).

import type * as THREE from 'three'
import { mulberry32, fractHash } from '../_host/random'
import type { Three } from '../_host/three/types'
import { BLOCK, STRIP } from './data'
import type { DbModel } from './model'

// ── 팔레트(선형 RGB) — HDR 배수 >1 은 블룸 임계 위로 올릴 것만 ──
export const COL = {
  teal: [0.31, 0.88, 0.77],
  cyan: [0.29, 0.7, 0.8],
  pale: [0.75, 1.0, 0.95],
  amber: [0.85, 0.54, 0.24],
  /** 도메인 바닥 색조(DOMAINS 순서) — 같은 청록 계열 안의 미세한 차이. */
  domain: [
    [0.29, 0.62, 0.8],
    [0.31, 0.8, 0.72],
    [0.55, 0.85, 0.82],
    [0.36, 0.86, 0.86],
  ],
} as const

type RoundedBoxCtor = typeof import('three/examples/jsm/geometries/RoundedBoxGeometry.js').RoundedBoxGeometry

export interface Addons {
  RoundedBox: RoundedBoxCtor
  LineSegments2: typeof import('three/examples/jsm/lines/LineSegments2.js').LineSegments2
  LineSegmentsGeometry: typeof import('three/examples/jsm/lines/LineSegmentsGeometry.js').LineSegmentsGeometry
  LineMaterial: typeof import('three/examples/jsm/lines/LineMaterial.js').LineMaterial
}

export async function loadAddons(): Promise<Addons> {
  const [rb, ls2, lsg, lm] = await Promise.all([
    import('three/examples/jsm/geometries/RoundedBoxGeometry.js'),
    import('three/examples/jsm/lines/LineSegments2.js'),
    import('three/examples/jsm/lines/LineSegmentsGeometry.js'),
    import('three/examples/jsm/lines/LineMaterial.js'),
  ])
  return { RoundedBox: rb.RoundedBoxGeometry, LineSegments2: ls2.LineSegments2, LineSegmentsGeometry: lsg.LineSegmentsGeometry, LineMaterial: lm.LineMaterial }
}

export type LineMat = InstanceType<Addons['LineMaterial']>

const fatMat = (A: Addons, width: number, vertexColors: boolean, color = 0xffffff): LineMat =>
  new A.LineMaterial({ color, linewidth: width, vertexColors, transparent: true, depthWrite: false, blending: 2 /* Additive */, worldUnits: false })

// ── 테이블 배치 ──

/** 테이블 바닥 높이 — 성좌처럼 살짝 엇갈리게. */
export const tableBaseY = (i: number) => (fractHash(i, 11) - 0.5) * 0.36

/** 테이블 스택 높이(펼침 전). */
export const stackHeight = (cols: number) => (cols - 1) * BLOCK.pitch + BLOCK.slat

/** FK 선이 붙는 테이블 상단 중심. */
export function tableAnchor(m: DbModel, i: number, out: { x: number; y: number; z: number }) {
  const t = m.tables[i]
  out.x = t.x
  out.y = tableBaseY(i) + stackHeight(t.cols.length) * BLOCK.spread + 0.05
  out.z = t.z
  return out
}

// ── 테이블: 컬럼 = 슬랫 ──

/** 슬랫 종류 코드(slatKind 값). */
export const SLAT = { plain: 0, pk: 1, fk: 2 } as const

export interface Tables {
  slats: THREE.InstancedMesh
  /** 슬랫별 테이블 · 아래부터 층 · 종류. */
  slatTable: Uint8Array
  slatLevel: Uint8Array
  slatKind: Uint8Array
  hit: THREE.InstancedMesh
}

/** 그래파이트 금속 + 인스턴스 색을 자체발광으로 더하는 재질(형태는 조명 · 환경맵이 만든다). */
function emissiveInstanceMat(T3: Three) {
  const mat = new T3.MeshStandardMaterial({ color: 0x5f676f, metalness: 0.62, roughness: 0.38, envMapIntensity: 1 })
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', '').replace(
      '#include <emissivemap_fragment>',
      /* glsl */ `#include <emissivemap_fragment>
#if defined( USE_COLOR )
  totalEmissiveRadiance += vColor.rgb;
#endif`,
    )
  }
  return mat
}

export function buildTables(T3: Three, A: Addons, m: DbModel): Tables {
  const total = m.tables.reduce((n, t) => n + t.cols.length, 0)
  const geo = new A.RoundedBox(BLOCK.w, BLOCK.slat, BLOCK.d, 2, 0.018)
  const slats = new T3.InstancedMesh(geo, emissiveInstanceMat(T3), total)
  const slatTable = new Uint8Array(total)
  const slatLevel = new Uint8Array(total)
  const slatKind = new Uint8Array(total)
  const black = new T3.Color(0, 0, 0)
  let k = 0
  for (const t of m.tables) {
    const n = t.cols.length
    // PK 가 맨 위 — DDL 순서를 위에서 아래로 쌓는다.
    t.cols.forEach((c, ci) => {
      slatTable[k] = t.index
      slatLevel[k] = n - 1 - ci
      slatKind[k] = c.pk ? SLAT.pk : c.fk >= 0 ? SLAT.fk : SLAT.plain
      slats.setColorAt(k, black)
      k++
    })
  }
  slats.instanceMatrix.setUsage(T3.DynamicDrawUsage)
  slats.instanceColor?.setUsage(T3.DynamicDrawUsage)
  slats.frustumCulled = false

  // 히트 박스 — 그리지 않고 레이캐스트만(Mesh.raycast 는 material.visible 을 보지 않는다).
  const hit = new T3.InstancedMesh(new T3.BoxGeometry(1, 1, 1), new T3.MeshBasicMaterial({ visible: false }), m.tables.length)
  const mtx = new T3.Matrix4()
  for (const t of m.tables) {
    const h = stackHeight(t.cols.length) * BLOCK.spread + 0.3
    mtx.makeScale(BLOCK.w + 0.2, h, BLOCK.d + 0.25).setPosition(t.x, tableBaseY(t.index) + h / 2 - 0.12, t.z)
    hit.setMatrixAt(t.index, mtx)
  }
  hit.computeBoundingSphere()
  return { slats, slatTable, slatLevel, slatKind, hit }
}

// ── 시트 열 띠 ──

/** 열 띠 텍스처 — 머리 칸 + 행 격자 + 값 막대(흰색 알베도, 색은 인스턴스 색이 곱한다). */
export function makeStripTexture(T3: Three) {
  const W = 64
  const H = 320
  const cv = document.createElement('canvas')
  cv.width = W
  cv.height = H
  const g = cv.getContext('2d')
  if (g) {
    const rnd = mulberry32(4207)
    g.fillStyle = 'rgba(255,255,255,0.07)'
    g.fillRect(2, 2, W - 4, H - 4)
    g.fillStyle = 'rgba(255,255,255,0.62)'
    g.fillRect(2, 2, W - 4, 30)
    g.fillStyle = 'rgba(0,0,0,0.55)'
    g.fillRect(9, 14, 30, 6)
    g.fillStyle = 'rgba(255,255,255,0.3)'
    for (let y = 32; y < H - 4; y += 24) g.fillRect(2, y, W - 4, 1)
    for (let y = 32; y + 24 < H - 4; y += 24) {
      const w = 12 + rnd() * 36
      g.fillStyle = `rgba(255,255,255,${(0.35 + rnd() * 0.3).toFixed(2)})`
      g.fillRect(W - 8 - w, y + 9, w, 6)
    }
    g.strokeStyle = 'rgba(255,255,255,0.55)'
    g.lineWidth = 2
    g.strokeRect(2, 2, W - 4, H - 4)
  }
  const tex = new T3.CanvasTexture(cv)
  tex.colorSpace = T3.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

export function buildStrips(T3: Three, m: DbModel, tex: THREE.Texture) {
  const mat = new T3.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: T3.AdditiveBlending, side: T3.DoubleSide })
  const mesh = new T3.InstancedMesh(new T3.PlaneGeometry(STRIP.w, STRIP.h), mat, m.strips.length)
  const black = new T3.Color(0, 0, 0)
  for (let i = 0; i < m.strips.length; i++) mesh.setColorAt(i, black)
  mesh.instanceMatrix.setUsage(T3.DynamicDrawUsage)
  mesh.instanceColor?.setUsage(T3.DynamicDrawUsage)
  mesh.frustumCulled = false
  return mesh
}

// ── FK 관계 곡선 ──

export interface Relations {
  lines: InstanceType<Addons['LineSegments2']>
  mat: LineMat
  /** 세그먼트당 6 floats(시작 rgb, 끝 rgb) — runtime 이 매 프레임 쓴다. */
  colors: Float32Array
  buf: THREE.InterleavedBuffer
  /** 세그먼트별 관계 인덱스와 양 끝 s(0 = 자식, 1 = 부모). */
  segRel: Uint16Array
  segS: Float32Array
}

const CURVE_SEGS = 18

type P = { x: number; y: number; z: number }
const cubic = (a: P, b: P, c: P, d: P, s: number, out: P) => {
  const u = 1 - s
  const k0 = u * u * u
  const k1 = 3 * u * u * s
  const k2 = 3 * u * s * s
  const k3 = s * s * s
  out.x = a.x * k0 + b.x * k1 + c.x * k2 + d.x * k3
  out.y = a.y * k0 + b.y * k1 + c.y * k2 + d.y * k3
  out.z = a.z * k0 + b.z * k1 + c.z * k2 + d.z * k3
  return out
}

export function buildRelations(A: Addons, m: DbModel): Relations {
  const pos: number[] = []
  const rel: number[] = []
  const ss: number[] = []
  const push = (r: number, a: P, sa: number, b: P, sb: number) => {
    pos.push(a.x, a.y, a.z, b.x, b.y, b.z)
    rel.push(r)
    ss.push(sa, sb)
  }
  const p0 = { x: 0, y: 0, z: 0 }
  const p3 = { x: 0, y: 0, z: 0 }
  const a = { x: 0, y: 0, z: 0 }
  const b = { x: 0, y: 0, z: 0 }
  m.relations.forEach((r, ri) => {
    tableAnchor(m, r.child, p0)
    tableAnchor(m, r.parent, p3)
    const self = r.child === r.parent
    let c1: P
    let c2: P
    if (self) {
      // 자기참조(bom_line.parent_id) — 테이블 위로 솟았다 돌아오는 고리.
      p0.x += 0.3
      p3.x -= 0.3
      c1 = { x: p0.x + 0.55, y: p0.y + 1.1, z: p0.z + 0.2 }
      c2 = { x: p3.x - 0.55, y: p3.y + 1.1, z: p3.z + 0.2 }
    } else {
      const dist = Math.hypot(p3.x - p0.x, p3.z - p0.z)
      const lift = 0.35 + 0.14 * dist
      c1 = { x: p0.x, y: p0.y + lift, z: p0.z }
      c2 = { x: p3.x, y: p3.y + lift, z: p3.z }
    }
    for (let j = 0; j < CURVE_SEGS; j++) {
      const s0 = j / CURVE_SEGS
      const s1 = (j + 1) / CURVE_SEGS
      push(ri, { ...cubic(p0, c1, c2, p3, s0, a) }, s0, { ...cubic(p0, c1, c2, p3, s1, b) }, s1)
    }
    // 까마귀발(N, 자식 쪽) — 곡선이 수직으로 내려오므로 수평 방향으로 세 갈래.
    const foot = { x: p0.x, y: p0.y + 0.16, z: p0.z }
    const fx = 0.11
    push(ri, foot, 0, { x: p0.x - fx, y: p0.y, z: p0.z }, 0)
    push(ri, foot, 0, { x: p0.x, y: p0.y, z: p0.z }, 0)
    push(ri, foot, 0, { x: p0.x + fx, y: p0.y, z: p0.z }, 0)
    // 1(부모 쪽) — 짧은 가로 막대.
    const bar = p3.y + 0.12
    push(ri, { x: p3.x - 0.08, y: bar, z: p3.z }, 1, { x: p3.x + 0.08, y: bar, z: p3.z }, 1)
  })
  const geo = new A.LineSegmentsGeometry()
  geo.setPositions(pos)
  geo.setColors(new Float32Array(pos.length))
  const attr = geo.getAttribute('instanceColorStart') as unknown as THREE.InterleavedBufferAttribute
  const buf = attr.data
  buf.setUsage(35048) // DynamicDrawUsage
  const mat = fatMat(A, 1.6, true)
  const lines = new A.LineSegments2(geo, mat)
  lines.frustumCulled = false
  return { lines, mat, colors: buf.array as Float32Array, buf, segRel: Uint16Array.from(rel), segS: Float32Array.from(ss) }
}

// ── 도메인 바닥 브래킷 ──

export interface Floor {
  lines: InstanceType<Addons['LineSegments2']>
  mat: LineMat
  /** 도메인 라벨 앵커(앞-왼 모서리, 바닥). */
  labelAt: P[]
}

export function buildFloor(A: Addons, m: DbModel): Floor {
  const pos: number[] = []
  const col: number[] = []
  const labelAt: P[] = []
  const y = -0.32
  m.domainTables.forEach((list, d) => {
    let x0 = Infinity
    let x1 = -Infinity
    let z0 = Infinity
    let z1 = -Infinity
    for (const i of list) {
      const t = m.tables[i]
      x0 = Math.min(x0, t.x - BLOCK.w / 2)
      x1 = Math.max(x1, t.x + BLOCK.w / 2)
      z0 = Math.min(z0, t.z - BLOCK.d / 2)
      z1 = Math.max(z1, t.z + BLOCK.d / 2)
    }
    const pad = 0.38
    x0 -= pad
    x1 += pad
    z0 -= pad
    z1 += pad
    const c = COL.domain[d]
    const seg = (ax: number, az: number, bx: number, bz: number, k: number) => {
      pos.push(ax, y, az, bx, y, bz)
      col.push(c[0] * k, c[1] * k, c[2] * k, c[0] * k, c[1] * k, c[2] * k)
    }
    // 모서리 브래킷(또렷) + 전체 외곽(아주 옅게) — 도면의 영역 표시.
    const L = 0.42
    for (const [cx, cz, sx, sz] of [
      [x0, z0, 1, 1],
      [x1, z0, -1, 1],
      [x0, z1, 1, -1],
      [x1, z1, -1, -1],
    ] as const) {
      seg(cx, cz, cx + sx * L, cz, 1)
      seg(cx, cz, cx, cz + sz * L, 1)
    }
    seg(x0 + L, z0, x1 - L, z0, 0.22)
    seg(x0 + L, z1, x1 - L, z1, 0.22)
    seg(x0, z0 + L, x0, z1 - L, 0.22)
    seg(x1, z0 + L, x1, z1 - L, 0.22)
    labelAt.push({ x: x0, y, z: z1 })
  })
  const geo = new A.LineSegmentsGeometry()
  geo.setPositions(pos)
  geo.setColors(col)
  const mat = fatMat(A, 1.1, true)
  mat.opacity = 0
  const lines = new A.LineSegments2(geo, mat)
  lines.frustumCulled = false
  return { lines, mat, labelAt }
}

// ── 공간 헤이즈 ──

export function makeDotTexture(T3: Three) {
  const cv = document.createElement('canvas')
  cv.width = cv.height = 64
  const g = cv.getContext('2d')
  if (g) {
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    gr.addColorStop(0, 'rgba(255,255,255,1)')
    gr.addColorStop(0.2, 'rgba(255,255,255,0.8)')
    gr.addColorStop(0.5, 'rgba(255,255,255,0.18)')
    gr.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = gr
    g.fillRect(0, 0, 64, 64)
  }
  const tex = new T3.CanvasTexture(cv)
  tex.colorSpace = T3.SRGBColorSpace
  return tex
}

export function buildHaze(T3: Three, tex: THREE.Texture, count = 520) {
  const rng = mulberry32(2611)
  const p = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    p[i * 3] = (rng() - 0.5) * 22
    p[i * 3 + 1] = (rng() - 0.3) * 9
    p[i * 3 + 2] = (rng() - 0.5) * 14
  }
  const geo = new T3.BufferGeometry()
  geo.setAttribute('position', new T3.BufferAttribute(p, 3))
  const mat = new T3.PointsMaterial({ size: 0.08, map: tex, color: 0x2a3034, transparent: true, blending: T3.AdditiveBlending, depthWrite: false, sizeAttenuation: true })
  return new T3.Points(geo, mat)
}

