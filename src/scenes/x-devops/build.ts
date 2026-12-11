// x-devops 빌더 — 플랫폼 디오라마의 three.js 구성만(애니메이션 · 시간 · DOM 없음): 받침 · VPC 유리 · 서브넷 계단 · ALB · NAT · VPC 엔드포인트 · 알람 · RDS 두 노드 · 옛 EC2.
// terraform 이 세우는 자원은 Reveal(클리핑 면 + 스캔 테)로 감싼다. 배치(LAYOUT)와 팔레트는 맨 위 — runtime · fleet · delivery 가 같은 값으로 위치를 잡는다.

import type * as THREE_NS from 'three'
import type { Three, ThreeContext } from '../_host/three/types'
import { SERVICE, TF_IDX, type TfOp } from './data'

export const TEAL = 0x4fe0c4
export const STEEL = 0x8aa4bb
export const AMBER = 0xe8a35c
export const RED = 0xff6a5c
export const LINE = 0x3a4850
export const DIM = 0x262e33

/** 월드 배치 — 앞(+z) = 사용자 · ALB, 가운데 = 앱 계층, 뒤 = 데이터 계층, 받침 맨 뒤 = CI 정거장 · 레지스트리 */
export const LAYOUT = {
  plinth: { x0: -7.7, x1: 7.7, z0: -6.5, z1: 4.4, h: 0.42 },
  vpc: { x0: -5.95, x1: 5.95, z0: -3.6, z1: 3.05, h: 1.05 },
  bay: { cx: [-2.95, 2.95] as const, w: 5.4 },
  /** public · app · data — 뒤로 갈수록 한 칸씩 높다 */
  tier: [
    { z0: 1.6, z1: 2.85, y: 0.06 },
    { z0: -1.05, z1: 1.38, y: 0.14 },
    { z0: -3.42, z1: -1.3, y: 0.22 },
  ] as const,
  slot: { dx: [-1.8, -0.6, 0.6, 1.8] as const, z: 0.16 },
  box: { w: 0.78, h: 0.5, d: 1.25 },
  alb: { x0: -4.3, x1: 4.3, z: 2.22, h: 0.24, d: 0.34, node: 0.86 },
  nat: { x: -5.2, z: 2.22, s: 0.44 },
  /** VPC 엔드포인트(ecr · s3 · logs) — AZ 마다 뒷벽의 ENI. 이미지는 NAT 가 아니라 여기로 들어온다 */
  vpce: { x: [-1.2, 4.7] as const, y: 0.5, w: 0.42, h: 0.26, d: 0.14 },
  /** CloudWatch 알람 — 리전 서비스라 VPC 바깥 받침 위 */
  alarms: { x: 6.75, z: [-1.1, -2.1] as const, h: 0.5 },
  db: { z: -2.36, r: 0.5, h: 0.62 },
  /** 옛 EC2 — 이미 있던 public 서브넷 위 */
  legacy: { x: 5.0, z: 2.22, w: 1.05, h: 0.8, d: 1.05 },
  /** CI 정거장(lint · test · build · push · migrate) — push 와 migrate 사이에 레지스트리 선반 */
  pipe: { z: -5.15, x: [-6.25, -4.95, -3.65, -2.35, 4.3] as const, entry: -7.35, gate: 0.95 },
  reg: { x0: -0.55, dx: 0.85, z: -5.15, w: 3.3, cube: 0.36 },
  ingress: [0, 0.55, 6.8] as const,
} as const

export const slotX = (az: number, s: number) => LAYOUT.bay.cx[az] + LAYOUT.slot.dx[s]
export const tierTop = (i: number) => LAYOUT.tier[i].y
export const regX = (pos: number) => LAYOUT.reg.x0 + pos * LAYOUT.reg.dx

export async function loadRoundedBox() {
  return (await import('three/examples/jsm/geometries/RoundedBoxGeometry.js')).RoundedBoxGeometry
}
export type RoundedBoxCtor = Awaited<ReturnType<typeof loadRoundedBox>>

export function haloTexture(THREE: Three) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  if (g) {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grd.addColorStop(0, 'rgba(255,255,255,1)')
    grd.addColorStop(0.25, 'rgba(255,255,255,0.45)')
    grd.addColorStop(0.6, 'rgba(255,255,255,0.08)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 64, 64)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const std = (THREE: Three, color: number, roughness = 0.6, metalness = 0.35) => new THREE.MeshStandardMaterial({ color, roughness, metalness })
const lineMat = (THREE: Three, color: number, opacity = 0) => new THREE.LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false })

// ── Reveal — terraform 한 줄이 세우는 자원. 축을 따라 클리핑 면이 지나가며 모습이 드러난다(- 는 거꾸로 사라진다) ──
export interface Reveal {
  op: TfOp
  root: THREE_NS.Group
  plane: THREE_NS.Plane
  axis: 0 | 1 | 2
  from: number
  to: number
  edges: THREE_NS.LineBasicMaterial
  scan: THREE_NS.LineLoop
  scanMat: THREE_NS.LineBasicMaterial
  solids: THREE_NS.Material[]
  /** 태그를 붙일 자리 */
  anchor: THREE_NS.Vector3
}
function makeReveal(THREE: Three, op: TfOp, root: THREE_NS.Group, axis: 0 | 1 | 2, anchor?: THREE_NS.Vector3): Reveal {
  root.updateMatrixWorld(true)
  const box = new THREE.Box3().setFromObject(root)
  const n = new THREE.Vector3()
  n.setComponent(axis, -1)
  const plane = new THREE.Plane(n, box.max.getComponent(axis))
  const edges = lineMat(THREE, LINE)
  edges.clippingPlanes = op === '-' ? [plane] : []
  const meshes: THREE_NS.Mesh[] = []
  root.traverse((o) => {
    if ((o as THREE_NS.Mesh).isMesh && !o.userData.noEdge) meshes.push(o as THREE_NS.Mesh)
  })
  const solids: THREE_NS.Material[] = []
  for (const m of meshes) {
    const mat = m.material as THREE_NS.Material
    mat.clippingPlanes = [plane]
    solids.push(mat)
    m.add(new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), edges))
  }
  // 스캔 테 — 면이 지나가는 단면(축 성분은 runtime 이 position 으로 옮긴다)
  const p = 0.04
  const lo = box.min.clone().subScalar(p)
  const hi = box.max.clone().addScalar(p)
  const [u, v] = ([0, 1, 2] as const).filter((a) => a !== axis)
  const corner = (a: number, b: number) => {
    const c = new THREE.Vector3()
    c.setComponent(u, a ? hi.getComponent(u) : lo.getComponent(u))
    c.setComponent(v, b ? hi.getComponent(v) : lo.getComponent(v))
    return c
  }
  const scanMat = new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  const scan = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints([corner(0, 0), corner(1, 0), corner(1, 1), corner(0, 1)]), scanMat)
  root.parent?.add(scan)
  const center = box.getCenter(new THREE.Vector3())
  return { op, root, plane, axis, from: box.min.getComponent(axis), to: box.max.getComponent(axis), edges, scan, scanMat, solids, anchor: anchor ?? center.setY(box.max.y) }
}

// ── 바닥 격자 — 받침 바깥 어둠 ──
const FLOOR_VERT = /* glsl */ `
varying vec3 vW;
void main(){ vec4 w = modelMatrix*vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`
const FLOOR_FRAG = /* glsl */ `
uniform float uO;
varying vec3 vW;
void main(){
  vec2 g = vW.xz*0.5;
  vec2 f = abs(fract(g - 0.5) - 0.5)/fwidth(g);
  float line = 1.0 - min(min(f.x, f.y), 1.0);
  float r = length(vW.xz*vec2(0.06, 0.085));
  float fade = 1.0 - smoothstep(0.35, 1.0, r);
  gl_FragColor = vec4(vec3(0.31, 0.88, 0.77)*line*0.06*fade*uO, 1.0);
}
`

export interface Bay {
  /** 계층 판 재질(public · app · data) — 장애 때 붉은 기운 */
  slabs: THREE_NS.MeshStandardMaterial[]
  /** AZ 전체 테두리(장애 표시) */
  outline: THREE_NS.LineBasicMaterial
}
export interface DbNode {
  group: THREE_NS.Group
  body: THREE_NS.MeshStandardMaterial
  ring: THREE_NS.MeshBasicMaterial
}
export interface Site {
  group: THREE_NS.Group
  floor: { uO: { value: number } }
  plinth: THREE_NS.MeshStandardMaterial
  plinthEdge: THREE_NS.LineBasicMaterial
  glass: THREE_NS.MeshStandardMaterial
  glassEdge: THREE_NS.LineBasicMaterial
  bays: Bay[]
  reveals: Reveal[]
  /** 이미 있던 자원의 재질 — 받침과 함께 어둠에서 */
  pre: THREE_NS.Material[]
  albNodes: THREE_NS.MeshStandardMaterial[]
  nat: THREE_NS.MeshStandardMaterial
  /** VPC 엔드포인트 ENI — 이미지가 지날 때 빛난다 */
  vpce: THREE_NS.MeshStandardMaterial[]
  lamps: THREE_NS.MeshBasicMaterial[]
  db: DbNode[]
  crown: THREE_NS.Mesh
  crownMat: THREE_NS.MeshBasicMaterial
  repl: THREE_NS.LineBasicMaterial
}

export function buildSite({ THREE }: ThreeContext, RoundedBox: RoundedBoxCtor): Site {
  const L = LAYOUT
  const group = new THREE.Group()

  // 바닥 · 받침(region)
  const floorU = { uO: { value: 0 } }
  const fgeo = new THREE.PlaneGeometry(90, 60)
  fgeo.rotateX(-Math.PI / 2)
  const floor = new THREE.Mesh(
    fgeo,
    new THREE.ShaderMaterial({ uniforms: floorU, vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  floor.position.y = -L.plinth.h - 0.002
  const P = L.plinth
  const plinth = std(THREE, 0x0b1013, 0.8, 0.2)
  const pgeo = new RoundedBox(P.x1 - P.x0, P.h, P.z1 - P.z0, 2, 0.05)
  const pm = new THREE.Mesh(pgeo, plinth)
  pm.position.set((P.x0 + P.x1) / 2, -P.h / 2, (P.z0 + P.z1) / 2)
  const plinthEdge = lineMat(THREE, 0x3c4a52)
  const pedge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(P.x1 - P.x0, P.h, P.z1 - P.z0)), plinthEdge)
  pedge.position.copy(pm.position)
  group.add(floor, pm, pedge)

  // VPC 유리 — 벽 넷(지붕 없음) + 모서리
  const V = L.vpc
  const glass = new THREE.MeshStandardMaterial({ color: 0x9cc6d4, roughness: 0.1, metalness: 0.2, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })
  const vw = V.x1 - V.x0
  const vd = V.z1 - V.z0
  const walls: [number, number, number, number, number][] = [
    [vw, (V.x0 + V.x1) / 2, V.z0, 0, 0],
    [vw, (V.x0 + V.x1) / 2, V.z1, 0, 0],
    [vd, V.x0, (V.z0 + V.z1) / 2, Math.PI / 2, 0],
    [vd, V.x1, (V.z0 + V.z1) / 2, Math.PI / 2, 0],
  ]
  for (const [w, x, z, ry] of walls) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, V.h), glass)
    m.position.set(x, V.h / 2, z)
    m.rotation.y = ry
    m.renderOrder = 2
    group.add(m)
  }
  const glassEdge = lineMat(THREE, 0x7d9aa6)
  const vbox = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(vw, V.h, vd)), glassEdge)
  vbox.position.set((V.x0 + V.x1) / 2, V.h / 2, (V.z0 + V.z1) / 2)
  group.add(vbox)

  const reveals: Reveal[] = []
  const at = (i: number, r: Reveal) => (reveals[i] = r)
  const pre: THREE_NS.Material[] = []

  // 옛 EC2 한 대(public 서브넷) — 대상이 정상이 되어 DNS 를 옮긴 뒤 다음 apply 가 지운다(-)
  const lg = new THREE.Group()
  group.add(lg)
  const legMat = std(THREE, 0x2a2f33, 0.5, 0.4)
  const leg = new THREE.Mesh(new THREE.BoxGeometry(L.legacy.w, L.legacy.h, L.legacy.d), legMat)
  leg.position.set(L.legacy.x, tierTop(0) + L.legacy.h / 2, L.legacy.z)
  lg.add(leg)
  pre.push(legMat)
  at(TF_IDX.legacy, makeReveal(THREE, '-', lg, 1))

  // 서브넷 계단 — 계층마다 AZ 두 판. public · data(+ db subnet group)는 이미 있고, private app 만 이번 apply 가 세운다(+)
  const bays: Bay[] = [0, 1].map(() => ({ slabs: [], outline: lineMat(THREE, RED) }))
  const tierColor = [0x10161a, 0x121a1f, 0x141d22]
  L.tier.forEach((tr, i) => {
    const g = new THREE.Group()
    group.add(g)
    for (const az of [0, 1]) {
      const mat = new THREE.MeshStandardMaterial({ color: tierColor[i], roughness: 0.75, metalness: 0.25, emissive: RED, emissiveIntensity: 0 })
      const m = new THREE.Mesh(new THREE.BoxGeometry(L.bay.w, tr.y, tr.z1 - tr.z0), mat)
      m.position.set(L.bay.cx[az], tr.y / 2, (tr.z0 + tr.z1) / 2)
      g.add(m)
      bays[az].slabs.push(mat)
      if (i !== 1) pre.push(mat)
    }
    if (i === 1) at(TF_IDX.app, makeReveal(THREE, '+', g, 0, new THREE.Vector3(L.bay.cx[0] - 1.2, tr.y, (tr.z0 + tr.z1) / 2)))
  })
  // AZ 테두리 — 장애 때만 보인다
  for (const az of [0, 1]) {
    const x0 = L.bay.cx[az] - L.bay.w / 2 - 0.06
    const x1 = L.bay.cx[az] + L.bay.w / 2 + 0.06
    const z0 = L.tier[2].z0 - 0.06
    const z1 = L.tier[0].z1 + 0.06
    const y = 0.3
    const pts = [new THREE.Vector3(x0, y, z0), new THREE.Vector3(x1, y, z0), new THREE.Vector3(x1, y, z1), new THREE.Vector3(x0, y, z1)]
    const lp = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts), bays[az].outline)
    group.add(lp)
  }

  // RDS — 처음 primary 는 이미 있고(기존 자원), standby 가 multi_az 수정(~)으로 선다
  const dbNode = (az: number): DbNode => {
    const g = new THREE.Group()
    g.position.set(L.bay.cx[az], tierTop(2), L.db.z)
    const body = new THREE.MeshStandardMaterial({ color: 0x1d262c, roughness: 0.35, metalness: 0.55, emissive: TEAL, emissiveIntensity: 0 })
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(L.db.r, L.db.r, L.db.h, 40, 1), body)
    cyl.position.y = L.db.h / 2
    g.add(cyl)
    // 디스크 띠 — DB 아이콘 모양
    const bandGeo = new THREE.TorusGeometry(L.db.r + 0.004, 0.012, 6, 48)
    bandGeo.rotateX(Math.PI / 2)
    for (const k of [1 / 3, 2 / 3]) {
      const b = new THREE.Mesh(bandGeo, body)
      b.position.y = L.db.h * k
      b.userData.noEdge = true
      g.add(b)
    }
    const ring = new THREE.MeshBasicMaterial({ color: STEEL, transparent: true, opacity: 0, toneMapped: false })
    const rg = new THREE.Mesh(new THREE.RingGeometry(L.db.r * 0.55, L.db.r * 0.68, 48), ring)
    rg.rotation.x = -Math.PI / 2
    rg.position.y = L.db.h + 0.003
    rg.userData.noEdge = true
    g.add(rg)
    return { group: g, body, ring }
  }
  const db = [dbNode(0), dbNode(1)]
  const primary0 = SERVICE.dbPrimary
  group.add(db[primary0].group)
  const sg = new THREE.Group()
  group.add(sg)
  sg.add(db[1 - primary0].group)
  at(TF_IDX.db, makeReveal(THREE, '~', sg, 1))
  // primary 왕관 — 노드 위에 뜬 테
  const crownMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
  const cgeo = new THREE.TorusGeometry(L.db.r + 0.14, 0.016, 8, 64)
  cgeo.rotateX(Math.PI / 2)
  const crown = new THREE.Mesh(cgeo, crownMat)
  group.add(crown)
  // 동기 복제 링크
  const repl = lineMat(THREE, TEAL)
  const ry = tierTop(2) + L.db.h * 0.62
  const rl = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(L.bay.cx[0] + L.db.r, ry, L.db.z), new THREE.Vector3(L.bay.cx[1] - L.db.r, ry, L.db.z)]),
    repl,
  )
  group.add(rl)

  // ALB — 두 AZ 를 걸친 띠 + AZ 마다 노드(+ 타깃 그룹)
  const ag = new THREE.Group()
  group.add(ag)
  const A = L.alb
  const bar = new THREE.Mesh(new THREE.BoxGeometry(A.x1 - A.x0, A.h * 0.6, A.d * 0.6), std(THREE, 0x1a2328, 0.5, 0.5))
  bar.position.set(0, tierTop(0) + A.h * 0.3, A.z)
  ag.add(bar)
  const albNodes = [0, 1].map((az) => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x1e2a30, roughness: 0.4, metalness: 0.5, emissive: TEAL, emissiveIntensity: 0 })
    const m = new THREE.Mesh(new RoundedBox(A.node, A.h, A.d, 2, 0.04), mat)
    m.position.set(L.bay.cx[az], tierTop(0) + A.h / 2, A.z)
    ag.add(m)
    return mat
  })
  at(TF_IDX.alb, makeReveal(THREE, '+', ag, 0, new THREE.Vector3(0, tierTop(0) + A.h, A.z)))

  // NAT 하나 — 비용을 아는 선택(AZ 하나에만). 그 AZ 가 끊겨도 이미지 · 로그 경로는 VPC 엔드포인트라 대체 태스크가 뜬다
  const ng = new THREE.Group()
  group.add(ng)
  const natMat = new THREE.MeshStandardMaterial({ color: 0x1c252a, roughness: 0.5, metalness: 0.45, emissive: RED, emissiveIntensity: 0 })
  const nat = new THREE.Mesh(new RoundedBox(L.nat.s, L.nat.s * 0.75, L.nat.s, 2, 0.04), natMat)
  nat.position.set(L.nat.x, tierTop(0) + L.nat.s * 0.375, L.nat.z)
  ng.add(nat)
  at(TF_IDX.nat, makeReveal(THREE, '+', ng, 1))

  // VPC 엔드포인트 — AZ 마다 뒷벽 안쪽의 ENI(interface: ecr.api · ecr.dkr · logs, gateway: s3)
  const vg = new THREE.Group()
  group.add(vg)
  const E = L.vpce
  const vgeo = new RoundedBox(E.w, E.h, E.d, 2, 0.03)
  const vpce = E.x.map((x) => {
    const mat = new THREE.MeshStandardMaterial({ color: 0x1e2a30, roughness: 0.4, metalness: 0.5, emissive: TEAL, emissiveIntensity: 0 })
    const m = new THREE.Mesh(vgeo, mat)
    m.position.set(x, E.y, L.vpc.z0 + E.d / 2 + 0.02)
    vg.add(m)
    return mat
  })
  at(TF_IDX.vpce, makeReveal(THREE, '+', vg, 1, new THREE.Vector3(E.x[0], E.y + E.h / 2, L.vpc.z0)))

  // 태스크 자리(서비스 · 태스크 정의) — 앱 계층 위 자리 표시 여덟 칸(max 200%)
  const pg = new THREE.Group()
  group.add(pg)
  const padMat = new THREE.MeshBasicMaterial({ color: 0x182126, transparent: true, opacity: 1 })
  const padGeo = new THREE.PlaneGeometry(L.box.w + 0.16, L.box.d + 0.16)
  padGeo.rotateX(-Math.PI / 2)
  for (const az of [0, 1])
    for (let s = 0; s < 4; s++) {
      const m = new THREE.Mesh(padGeo, padMat)
      m.position.set(slotX(az, s), tierTop(1) + 0.004, L.slot.z)
      pg.add(m)
    }
  const ecs = makeReveal(THREE, '+', pg, 0, new THREE.Vector3(L.bay.cx[1] + 1.2, tierTop(1), L.slot.z))
  at(TF_IDX.ecs, ecs)

  // 알람 둘(5xx · p95) — VPC 바깥(리전 서비스) 받침 위 기둥 등. 라벨은 HUD
  const alg = new THREE.Group()
  group.add(alg)
  const lamps = L.alarms.z.map((z) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, L.alarms.h, 10), std(THREE, 0x2a3439, 0.5, 0.5))
    post.position.set(L.alarms.x, L.alarms.h / 2, z)
    const lm = new THREE.MeshBasicMaterial({ color: DIM, toneMapped: false })
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.085, 16, 12), lm)
    lamp.position.set(L.alarms.x, L.alarms.h + 0.06, z)
    alg.add(post, lamp)
    return lm
  })
  at(TF_IDX.alarms, makeReveal(THREE, '+', alg, 1))

  return {
    group,
    floor: floorU,
    plinth,
    plinthEdge,
    glass,
    glassEdge,
    bays,
    reveals,
    pre,
    albNodes,
    nat: natMat,
    vpce,
    lamps,
    db,
    crown,
    crownMat,
    repl,
  }
}

export function buildLights({ THREE, scene }: ThreeContext) {
  const hemi = new THREE.HemisphereLight(0xa9c8d4, 0x050607, 0.75)
  const key = new THREE.DirectionalLight(0xffffff, 1.5)
  key.position.set(5, 10, 7)
  const rim = new THREE.DirectionalLight(0x8fd8ff, 0.55)
  rim.position.set(-6, 4, -8)
  scene.add(hemi, key, rim)
}
