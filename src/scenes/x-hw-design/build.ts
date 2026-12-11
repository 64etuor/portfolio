// 키오스크 기구 지오메트리 — 부품 솔리드 + CAD 엣지(팻 라인) · 프로토 브래킷 · 일체형 판금 프레임 · 체결 나사.
// 애니메이션 없음: 런타임은 돌려받은 핸들의 위치 · 회전 · 불투명도 · 인스턴스 행렬만 만진다.

import type * as THREE_NS from 'three'
import type { RoundedBoxGeometry as RBG } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { LineSegments2 as LS2 } from 'three/examples/jsm/lines/LineSegments2.js'
import type { LineSegmentsGeometry as LSG } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import type { LineMaterial as LM } from 'three/examples/jsm/lines/LineMaterial.js'
import type { Three } from '../_host/three/types'
import { BRACKET, BRACKETS, FASTENERS, FRAME, HEAD, PARTS, type BracketKey, type FastenerKind, type OwnerKey, type PartKey, type Vec3 } from './data'

export const EDGE = 0x86b4b0
export const TEAL = 0x4fe0c4
export const AMBER = 0xd98a3d
export const SCREW = 0x8f9ba1

// ── three 애드온(코드스플릿 유지: 런타임에서 동적 import) ──
export type Addons = {
  RoundedBoxGeometry: typeof RBG
  LineSegments2: typeof LS2
  LineSegmentsGeometry: typeof LSG
  LineMaterial: typeof LM
}

export async function loadAddons(): Promise<Addons> {
  const [rb, ls2, lsg, lm] = await Promise.all([
    import('three/examples/jsm/geometries/RoundedBoxGeometry.js'),
    import('three/examples/jsm/lines/LineSegments2.js'),
    import('three/examples/jsm/lines/LineSegmentsGeometry.js'),
    import('three/examples/jsm/lines/LineMaterial.js'),
  ])
  return { RoundedBoxGeometry: rb.RoundedBoxGeometry, LineSegments2: ls2.LineSegments2, LineSegmentsGeometry: lsg.LineSegmentsGeometry, LineMaterial: lm.LineMaterial }
}

/** 픽셀 폭 팻 라인 세그먼트. pts: [ax,ay,az,bx,by,bz, ...] */
export function fatSegments(A: Addons, pts: number[], mat: LM) {
  const geo = new A.LineSegmentsGeometry()
  geo.setPositions(pts)
  const line = new A.LineSegments2(geo, mat)
  line.frustumCulled = false
  return line
}

export const lineMat = (THREE: Three, A: Addons, color: number, gain: number, linewidth: number) =>
  new A.LineMaterial({ color: new THREE.Color(color).multiplyScalar(gain), linewidth, transparent: true, opacity: 0, depthWrite: false })

/** 박스 외곽 모서리 12개(라운드 솔리드 위에 각진 CAD 엣지). */
function boxEdges(THREE: Three, size: Vec3, at: Vec3, out: number[]) {
  const box = new THREE.BoxGeometry(size[0], size[1], size[2])
  const eg = new THREE.EdgesGeometry(box)
  const a = eg.getAttribute('position').array
  for (let i = 0; i < a.length; i += 3) out.push(a[i] + at[0], a[i + 1] + at[1], a[i + 2] + at[2])
  box.dispose()
  eg.dispose()
  return out
}

/** xy 평면 사각 테두리. */
function rectEdges(w: number, h: number, z: number, out: number[]) {
  const x = w / 2
  const y = h / 2
  out.push(-x, -y, z, x, -y, z, x, -y, z, x, y, z, x, y, z, -x, y, z, -x, y, z, -x, -y, z)
  return out
}

export type Mats = {
  shell: THREE_NS.MeshStandardMaterial
  panel: THREE_NS.MeshStandardMaterial
  glass: THREE_NS.MeshStandardMaterial
  screen: THREE_NS.MeshBasicMaterial
  lens: THREE_NS.MeshBasicMaterial
  screw: THREE_NS.MeshBasicMaterial
  edge: LM
  edgeGlass: LM
}

/** 공유 머티리얼 — 인트로 페이드는 전역이라 부품끼리 같이 쓴다. */
export function buildMaterials(THREE: Three, A: Addons): Mats {
  const std = (color: number, metalness: number, roughness: number) => new THREE.MeshStandardMaterial({ color, metalness, roughness, transparent: true, opacity: 0 })
  return {
    shell: std(0x1b232a, 0.35, 0.48),
    panel: std(0x232d35, 0.2, 0.4),
    glass: new THREE.MeshStandardMaterial({ color: 0x0b1316, metalness: 0, roughness: 0.06, transparent: true, opacity: 0, depthWrite: false }),
    screen: new THREE.MeshBasicMaterial({ map: screenTexture(THREE), color: new THREE.Color(0xffffff).multiplyScalar(1.15), transparent: true, opacity: 0 }),
    lens: new THREE.MeshBasicMaterial({ color: new THREE.Color(TEAL).multiplyScalar(2.4), transparent: true, opacity: 0 }),
    screw: new THREE.MeshBasicMaterial({ color: 0xffffff }),
    edge: lineMat(THREE, A, EDGE, 0.85, 1.1),
    edgeGlass: lineMat(THREE, A, TEAL, 1.1, 1.3),
  }
}

/** 디스플레이 화면 — 글자 없는 UI 자리표시(얼굴 가이드 원 · 카드 · 바). */
function screenTexture(THREE: Three) {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 384
  const g = c.getContext('2d')
  if (g) {
    const bg = g.createLinearGradient(0, 0, 0, 384)
    bg.addColorStop(0, '#0b2a2a')
    bg.addColorStop(1, '#040d0e')
    g.fillStyle = bg
    g.fillRect(0, 0, 256, 384)
    g.strokeStyle = 'rgba(79,224,196,0.75)'
    g.lineWidth = 2
    g.beginPath()
    g.ellipse(128, 140, 58, 74, 0, 0, Math.PI * 2)
    g.stroke()
    g.strokeStyle = 'rgba(79,224,196,0.25)'
    g.setLineDash([4, 6])
    g.beginPath()
    g.ellipse(128, 140, 76, 94, 0, 0, Math.PI * 2)
    g.stroke()
    g.setLineDash([])
    g.fillStyle = 'rgba(160,220,214,0.16)'
    for (let i = 0; i < 3; i++) g.fillRect(36 + i * 64, 268, 56, 44)
    g.fillStyle = 'rgba(79,224,196,0.55)'
    g.fillRect(36, 334, 184, 18)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export type Placed = { obj: THREE_NS.Group; home: THREE_NS.Vector3; ex: THREE_NS.Vector3; delay: number }
export type BracketHandle = Placed & { key: BracketKey; solid: THREE_NS.MeshStandardMaterial; line: LM }
export type Pivot = { obj: THREE_NS.Group; axis: 'x' | 'y'; sign: number }
export type FrameHandle = Placed & { solid: THREE_NS.MeshStandardMaterial; line: LM; bend: LM; pivots: Pivot[] }
export type FastenerHandle = { mesh: THREE_NS.InstancedMesh; kinds: FastenerKind[]; pos: THREE_NS.Vector3[]; rot: THREE_NS.Quaternion; j0: number }
export type Kiosk = {
  root: THREE_NS.Group
  head: Placed
  parts: Record<PartKey, Placed>
  brackets: BracketHandle[]
  frame: FrameHandle
  owners: Record<OwnerKey, THREE_NS.Object3D>
  fasteners: FastenerHandle[]
}

const v3 = (THREE: Three, v: Vec3) => new THREE.Vector3(v[0], v[1], v[2])

export function buildKiosk(THREE: Three, A: Addons, M: Mats): Kiosk {
  const root = new THREE.Group()
  const head: Placed = { obj: new THREE.Group(), home: v3(THREE, HEAD.home), ex: v3(THREE, HEAD.ex), delay: HEAD.delay }
  head.obj.rotation.x = HEAD.tilt
  head.obj.position.copy(head.home)
  root.add(head.obj)

  const rounded = (size: Vec3, mat: THREE_NS.Material) => new THREE.Mesh(new A.RoundedBoxGeometry(size[0], size[1], size[2], 2, Math.min(0.008, Math.min(...size) * 0.45)), mat)
  const box = (size: Vec3, at: Vec3, mat: THREE_NS.Material) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(size[0], size[1], size[2]), mat)
    m.position.set(at[0], at[1], at[2])
    return m
  }

  const parts = {} as Record<PartKey, Placed>
  for (const key of Object.keys(PARTS) as PartKey[]) {
    const spec = PARTS[key]
    const [w, h, d] = spec.size
    const obj = new THREE.Group()
    const edges = boxEdges(THREE, spec.size, [0, 0, 0], [])
    let edgeMat = M.edge
    if (key === 'housing') {
      // 앞이 열린 셸: 뒤판 + 네 벽 — 조립 상태에서도 화면이 보이게
      const wt = 0.012
      obj.add(box([w, h, 0.006], [0, 0, -d / 2 + 0.003], M.shell))
      for (const s of [-1, 1]) {
        obj.add(box([wt, h, d], [s * (w / 2 - wt / 2), 0, 0], M.shell))
        obj.add(box([w - 2 * wt, wt, d], [0, s * (h / 2 - wt / 2), 0], M.shell))
      }
      rectEdges(w - 2 * wt, h - 2 * wt, d / 2, edges)
    } else if (key === 'glass') {
      obj.add(box(spec.size, [0, 0, 0], M.glass))
      edgeMat = M.edgeGlass
    } else {
      obj.add(rounded(spec.size, key === 'cover' || key === 'rear' ? M.panel : M.shell))
    }
    if (key === 'display') {
      const scr = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.02, h - 0.04), M.screen)
      scr.position.z = d / 2 + 0.0008
      obj.add(scr)
    }
    if (key === 'camera') {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 24), M.shell)
      lens.rotation.x = Math.PI / 2
      lens.position.z = d / 2 + 0.005
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.0135, 0.0018, 8, 32), M.lens)
      ring.position.z = d / 2 + 0.0105
      obj.add(lens, ring)
    }
    obj.add(fatSegments(A, edges, edgeMat))
    obj.position.set(...spec.home)
    ;(spec.inHead ? head.obj : root).add(obj)
    parts[key] = { obj, home: v3(THREE, spec.home), ex: v3(THREE, spec.ex), delay: spec.delay }
  }

  const brackets = BRACKETS.map((b): BracketHandle => {
    const solid = new THREE.MeshStandardMaterial({ color: 0x2b343b, metalness: 0.7, roughness: 0.38, transparent: true, opacity: 0 })
    const line = lineMat(THREE, A, EDGE, 0.85, 1.1)
    const obj = new THREE.Group()
    const [pw, ph] = BRACKET.plate
    const legAt: Vec3 = [0, -ph / 2, -BRACKET.leg / 2]
    obj.add(box([pw, ph, BRACKET.t], [0, 0, 0], solid), box([pw, BRACKET.t, BRACKET.leg], legAt, solid))
    obj.add(fatSegments(A, boxEdges(THREE, [pw, BRACKET.t, BRACKET.leg], legAt, boxEdges(THREE, [pw, ph, BRACKET.t], [0, 0, 0], [])), line))
    obj.position.set(...b.home)
    head.obj.add(obj)
    return { key: b.key, obj, home: v3(THREE, b.home), ex: v3(THREE, b.ex), delay: BRACKET.delay, solid, line }
  })

  const frame = buildFrame(THREE, A, box)
  head.obj.add(frame.obj)

  const ownerObjs = {} as Record<OwnerKey, THREE_NS.Object3D>
  for (const key of Object.keys(parts) as PartKey[]) ownerObjs[key] = parts[key].obj
  for (const b of brackets) ownerObjs[b.key] = b.obj
  ownerObjs.frame = frame.obj

  // 체결 나사 — 소유 부품마다 인스턴스 메시 하나(부품과 함께 움직인다)
  const screwGeo = new THREE.CylinderGeometry(0.0075, 0.0075, 0.004, 10)
  const white = new THREE.Color(1, 1, 1)
  let j0 = 0
  const fasteners = FASTENERS.map((set): FastenerHandle => {
    const mesh = new THREE.InstancedMesh(screwGeo, M.screw, set.pts.length)
    mesh.frustumCulled = false
    set.pts.forEach((_, i) => mesh.setColorAt(i, white))
    ownerObjs[set.owner].add(mesh)
    const rot = new THREE.Quaternion()
    if (set.axis === 'z') rot.setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2)
    const h: FastenerHandle = { mesh, kinds: set.pts.map((f) => f.kind), pos: set.pts.map((f) => v3(THREE, f.p)), rot, j0 }
    j0 += set.pts.length
    return h
  })

  return { root, head, parts, brackets, frame, owners: ownerObjs, fasteners }
}

/** 판금 프레임 — 판 · 혀는 고정, 플랜지 셋과 받침은 힌지(피벗) 그룹에 달려 접힌다. */
function buildFrame(THREE: Three, A: Addons, box: (size: Vec3, at: Vec3, mat: THREE_NS.Material) => THREE_NS.Mesh): FrameHandle {
  const solid = new THREE.MeshStandardMaterial({ color: 0x2c3a42, metalness: 0.65, roughness: 0.34, transparent: true, opacity: 0 })
  const line = lineMat(THREE, A, TEAL, 0.95, 1.2)
  const bend = lineMat(THREE, A, TEAL, 2.6, 2.2)
  const obj = new THREE.Group()
  obj.position.set(...FRAME.home)
  const t = FRAME.t
  const plate = (w: number, h: number, at: Vec3, parent: THREE_NS.Object3D) => {
    parent.add(box([w, h, t], at, solid), fatSegments(A, boxEdges(THREE, [w, h, t], at, []), line))
  }
  const [pw, ph] = FRAME.plate
  const [tw, th] = FRAME.tongue
  plate(pw, ph, [0, 0, 0], obj)
  plate(tw, th, [0, -ph / 2 - th / 2, 0], obj)

  const pivots: Pivot[] = []
  const hinge = (at: Vec3, axis: 'x' | 'y', sign: number, w: number, h: number, childAt: Vec3) => {
    const g = new THREE.Group()
    g.position.set(...at)
    obj.add(g)
    plate(w, h, childAt, g)
    const half = axis === 'y' ? h / 2 : w / 2
    g.add(fatSegments(A, axis === 'y' ? [0, -half, 0, 0, half, 0] : [-half, 0, 0, half, 0, 0], bend))
    pivots.push({ obj: g, axis, sign })
  }
  hinge([-pw / 2, 0, 0], 'y', -1, FRAME.flange, ph, [-FRAME.flange / 2, 0, 0])
  hinge([pw / 2, 0, 0], 'y', 1, FRAME.flange, ph, [FRAME.flange / 2, 0, 0])
  hinge([0, ph / 2, 0], 'x', -1, pw, FRAME.top, [0, FRAME.top / 2, 0])
  hinge([0, -ph / 2 - th, 0], 'x', -1, tw, FRAME.foot, [0, -FRAME.foot / 2, 0])

  return { obj, home: v3(THREE, FRAME.home), ex: v3(THREE, FRAME.ex), delay: FRAME.delay, solid, line, bend, pivots }
}
