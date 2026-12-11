// x-mrp — 시간 바닥(주 × 품목 행)의 three.js 생성만: 레인 · 오늘 선 · 지연(PD) 칸 · 예상재고 · 안전재고 선 · 로트 타일 · 리드타임 브래킷 · 발주 핀 · MPS 기둥 · 빔 · 페깅 관.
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
  amber: 0xd98a3d,
  /** 대체 리드타임으로 낸 오더 — 해결된 칸은 맑은 호박색 */
  exp: 0xffb54a,
  /** 안전재고 선 */
  ss: 0xe8cfa0,
  floor: 0x070a0c,
}

// ── 배치: x = 주(PD · W1..W10), z = 품목 행(MPS 가 맨 뒤) ──
export const ROWS = ITEMS.length
const DX = 0.68
const X0 = -2.0
/** 오늘 = W1 시작 */
export const TODAY_X = X0 - DX / 2
const PD_W = 0.64
/** w 주 중심 x — 음수(지연)는 PD 칸 하나로 모은다 */
export const xOf = (w: number) => (w < 0 ? TODAY_X - PD_W / 2 : X0 + w * DX)
/** 발주 주(실수) → x — PD 와 W1 사이도 매끈하게 */
export const xRel = (rw: number) => (rw >= 0 ? X0 + rw * DX : xOf(-1) + (xOf(0) - xOf(-1)) * (rw + 1))
const Z0 = -1.9
const DZ = 0.64
export const zOf = (i: number) => Z0 + i * DZ
export const MPS_Z = Z0 - 0.85
/** 행 머리(부품이 내려앉는 곳) · 행 라벨 앵커 */
export const HEAD = { x: -3.78, y: 0.14, s: 0.2 }
export const LABEL_X = -4.2
/** 행 안 배치: 재고는 뒤, 오더 타일은 앞, 브래킷 · 핀은 앞 가장자리 */
export const CELL = { stockZ: -0.15, stockD: 0.16, stockW: DX * 0.94, ordZ: 0.06, ordW: 0.32, ordD: 0.2, brZ: 0.235, brD: 0.075, h: 0.5, gap: 0.024, maxTiles: 6 }
export const PILLAR = { w: 0.28, d: 0.18, h: 0.75 }
/** 페깅 고리 — MPS 기둥 발치 */
export const RING = { r0: 0.33, r1: 0.37 }
/** 바닥 범위 */
export const XA = TODAY_X - PD_W
export const XB = X0 + (WEEKS - 0.5) * DX
const ZA = MPS_Z - 0.35
const ZB = zOf(ROWS - 1) + DZ / 2

const additive = (THREE: Three, color: number, opacity = 1) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })

function dataTex(THREE: Three, w: number, h: number, f: (x: number, y: number) => number) {
  const data = new Uint8Array(w * h * 4)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = Math.round(255 * f(x, y))
      data.set([a, a, a, 255], (y * w + x) * 4)
    }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat)
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  return tex
}

/** 바닥 · 레인 · 격자선 · 오늘 선(빛 막) · PD 칸(빗금) */
export function buildFloor(THREE: Three) {
  const group = new THREE.Group()
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.MeshStandardMaterial({ color: COL.floor, roughness: 0.94, metalness: 0 }))
  floor.rotation.x = -Math.PI / 2
  floor.position.y = -0.003
  group.add(floor)

  // 품목 레인 — 행마다 옅은 띠(줄무늬)
  const laneGeo = new THREE.PlaneGeometry(XB - XA, DZ * 0.9)
  laneGeo.rotateX(-Math.PI / 2)
  const lanes = ITEMS.map((_, i) => {
    const m = new THREE.Mesh(laneGeo, additive(THREE, COL.blue, 0))
    m.position.set((XA + XB) / 2, 0.001, zOf(i))
    group.add(m)
    return m
  })

  // 주 경계선 · 행 경계선
  const pts: number[] = []
  for (let w = 0; w <= WEEKS; w++) {
    const x = X0 + (w - 0.5) * DX
    pts.push(x, 0.002, ZA, x, 0.002, ZB)
  }
  for (let i = 0; i <= ROWS; i++) {
    const z = zOf(i) - DZ / 2
    pts.push(XA, 0.002, z, XB, 0.002, z)
  }
  const gridGeo = new THREE.BufferGeometry()
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  const grid = new THREE.LineSegments(gridGeo, new THREE.LineBasicMaterial({ color: COL.blue, transparent: true, opacity: 0, depthWrite: false }))
  group.add(grid)

  // 오늘 선 — 바닥 선 + 위로 옅어지는 빛 막
  const curtainGeo = new THREE.PlaneGeometry(ZB - ZA, 0.9)
  curtainGeo.rotateY(Math.PI / 2)
  const curtainMat = additive(THREE, COL.pale, 0)
  curtainMat.map = dataTex(THREE, 1, 64, (_, y) => Math.pow(1 - y / 63, 2.2))
  curtainMat.side = THREE.DoubleSide
  const curtain = new THREE.Mesh(curtainGeo, curtainMat)
  curtain.position.set(TODAY_X, 0.45, (ZA + ZB) / 2)
  const todayGeo = new THREE.PlaneGeometry(0.025, ZB - ZA)
  todayGeo.rotateX(-Math.PI / 2)
  const todayLine = new THREE.Mesh(todayGeo, additive(THREE, COL.pale, 0))
  todayLine.position.set(TODAY_X, 0.004, (ZA + ZB) / 2)
  group.add(curtain, todayLine)

  // PD 칸 — 붉은 빗금
  const pdGeo = new THREE.PlaneGeometry(PD_W, ZB - ZA)
  pdGeo.rotateX(-Math.PI / 2)
  const pdMat = additive(THREE, COL.red, 0)
  pdMat.map = dataTex(THREE, 16, 16, (x, y) => ((x + y) % 8 < 2 ? 1 : 0.18))
  pdMat.map.wrapS = pdMat.map.wrapT = THREE.RepeatWrapping
  pdMat.map.repeat.set(PD_W * 6, (ZB - ZA) * 6)
  const pd = new THREE.Mesh(pdGeo, pdMat)
  pd.position.set(TODAY_X - PD_W / 2, 0.0015, (ZA + ZB) / 2)
  group.add(pd)

  return { group, lanes, grid, curtain, todayLine, pd }
}

export type Floor = ReturnType<typeof buildFloor>

/** 품목 × 주 인스턴스 — 재고 몸통 · 수위선 · 로트 타일 · 순소요선 · 브래킷 · 핀, 행마다 안전재고 선 하나 */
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
  const flat = new THREE.PlaneGeometry(1, 1)
  flat.rotateX(-Math.PI / 2)
  const stock = mk(unit, white(), n)
  const level = mk(unit, white(), n)
  const ss = mk(unit, white(), ROWS)
  const tiles = mk(unit, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.15 }), n * CELL.maxTiles)
  const netLine = mk(unit, white(), n)
  const bracket = mk(flat, white(), n)
  const pinGeo = new THREE.OctahedronGeometry(0.085, 0)
  const pins = mk(pinGeo, white(), n)
  const stems = mk(unit, white(), n)
  return { group, stock, level, ss, tiles, netLine, bracket, pins, stems }
}

export type Grid = ReturnType<typeof buildGrid>

/** MPS 기둥 8개(유리 몸통 + 빛 캡) + 보이지 않는 집기 상자 */
export function buildPillars(THREE: Three) {
  const group = new THREE.Group()
  const bodyGeo = new THREE.BoxGeometry(1, 1, 1)
  bodyGeo.translate(0, 0.5, 0)
  const capGeo = new THREE.BoxGeometry(PILLAR.w, 0.018, PILLAR.d)
  const hitGeo = new THREE.BoxGeometry(DX * 0.9, PILLAR.h + 0.6, 0.9)
  hitGeo.translate(0, (PILLAR.h + 0.6) / 2, 0)
  const hitMat = new THREE.MeshBasicMaterial()
  const bodies: THREE_NS.Mesh<THREE_NS.BoxGeometry, THREE_NS.MeshStandardMaterial>[] = []
  const caps: THREE_NS.Mesh<THREE_NS.BoxGeometry, THREE_NS.MeshBasicMaterial>[] = []
  const hits: THREE_NS.Mesh[] = []
  for (let w = 0; w < WEEKS; w++) {
    const body = new THREE.Mesh(
      bodyGeo,
      new THREE.MeshStandardMaterial({
        color: COL.blue,
        emissive: COL.blue,
        emissiveIntensity: 0.2,
        roughness: 0.25,
        metalness: 0.1,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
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

/** 빔 한 줄 — 부모 발주(또는 MPS) → 자식 행, 같은 주 */
export interface Beam {
  /** 부모 행(-1 = MPS) · 자식 행 · 주 */
  from: number
  to: number
  w: number
}

const BEAM_SEG = 18

/** 빔 전부를 한 LineSegments 로 — 꼭짓점 색(가산)으로 밝기를 칠한다. 이웃 행(팩 → 모듈 → 셀 사슬)만 잇는다 — 먼 행을 가로지르는 줄은 긁힌 자국으로만 읽힌다. */
export function buildBeams(THREE: Three) {
  const beams: Beam[] = []
  for (let w = 0; w < WEEKS; w++) beams.push({ from: -1, to: 0, w })
  ITEMS.forEach((it, i) => {
    for (const u of it.parents) if (u.i === i - 1) for (let w = 0; w < WEEKS; w++) beams.push({ from: u.i, to: i, w })
  })
  const pos = new Float32Array(beams.length * BEAM_SEG * 2 * 3)
  const col = new Float32Array(pos.length)
  const p = new THREE.Vector3()
  const at = (b: Beam, s: number) => {
    const x = xOf(b.w)
    const za = b.from < 0 ? MPS_Z : zOf(b.from) + CELL.brZ
    const ya = b.from < 0 ? 0.05 : 0.14
    const zb = zOf(b.to) + CELL.stockZ
    const lift = 0.28 + 0.12 * Math.abs(zb - za)
    return p.set(x, ya + (0.02 - ya) * s + 4 * lift * s * (1 - s), za + (zb - za) * s)
  }
  let o = 0
  for (const b of beams)
    for (let s = 0; s < BEAM_SEG; s++) {
      at(b, s / BEAM_SEG).toArray(pos, o)
      at(b, (s + 1) / BEAM_SEG).toArray(pos, o + 3)
      o += 6
    }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const colAttr = new THREE.BufferAttribute(col, 3)
  colAttr.setUsage(THREE.DynamicDrawUsage)
  geo.setAttribute('color', colAttr)
  const lines = new THREE.LineSegments(
    geo,
    new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }),
  )
  lines.frustumCulled = false
  return { lines, beams, colors: colAttr }
}

export type Beams = ReturnType<typeof buildBeams>

/** 페깅 관 — 경로가 바뀔 때만 runtime 이 지오메트리를 다시 만든다. 머리 구슬 · MPS 고리 포함. */
export function buildPeg(THREE: Three) {
  const tube = new THREE.Mesh(new THREE.BufferGeometry(), additive(THREE, COL.red, 0))
  tube.frustumCulled = false
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.065, 16, 12), additive(THREE, 0xffffff, 0))
  const ringGeo = new THREE.RingGeometry(RING.r0, RING.r1, 64)
  ringGeo.rotateX(-Math.PI / 2)
  const ring = new THREE.Mesh(ringGeo, additive(THREE, COL.red, 0))
  return { tube, head, ring }
}

export type Peg = ReturnType<typeof buildPeg>

/** 페깅 경로 점 — 오더 꼭대기 → 바닥 → (자식 소요 → 부모 발주 핀 → 부모 입고 주)… → MPS 고리 테두리(기둥 안으로 말려 들지 않는다) */
export function pegPath(THREE: Three, steps: readonly { item: number; rel: number; rcpt: number }[], top0: number, mpsWeek: number) {
  const pts: THREE_NS.Vector3[] = []
  const seg = (a: THREE_NS.Vector3, b: THREE_NS.Vector3, lift: number, n: number) => {
    for (let s = 1; s <= n; s++) {
      const k = s / n
      pts.push(new THREE.Vector3(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k + 4 * lift * k * (1 - k), a.z + (b.z - a.z) * k))
    }
  }
  const y = 0.03
  const s0 = steps[0]
  const start = new THREE.Vector3(xOf(s0.rcpt), top0 + 0.05, zOf(s0.item) + CELL.ordZ)
  pts.push(start)
  let cur = new THREE.Vector3(xOf(s0.rcpt), y, zOf(s0.item) + CELL.ordZ)
  seg(start, cur, 0, 4)
  for (let i = 1; i < steps.length; i++) {
    const s = steps[i]
    const zp = zOf(s.item) + CELL.brZ
    const pin = new THREE.Vector3(xRel(Math.max(-1, s.rel)), y, zp)
    seg(cur, pin, 0.32, 14)
    const rc = new THREE.Vector3(xOf(s.rcpt), y, zp)
    seg(pin, rc, 0, 8)
    cur = rc
  }
  // 고리 바깥 테두리 — 들어오는 쪽에서 닿는다
  const cx = xOf(mpsWeek)
  const dx = cur.x - cx
  const dz = cur.z - MPS_Z
  const d = Math.max(1e-3, Math.hypot(dx, dz))
  const rim = new THREE.Vector3(cx + (dx / d) * RING.r1, y, MPS_Z + (dz / d) * RING.r1)
  seg(cur, rim, 0.4, 18)
  return pts
}
