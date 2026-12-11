// 창고물류 이관 — three.js 구성만: 바닥 · 랙 · 컨베이어 · 상자(인스턴스) · 부족 표지 · 면책 구역 · ERP 아크.
// 애니메이션 · 시간 · DOM 없음. 런타임이 돌려받은 핸들의 값만 바꾼다.

import type * as THREE_NS from 'three'
import type { RoundedBoxGeometry as RoundedBoxGeometryT } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Three } from '../_host/three/types'
import { BELT_Y, BOX, COLS, CONV_X0, CONV_X1, CONV_Z, LEVELS, MFG_X, PITCH_X, PITCH_Y, RACK_D, RACK_W, SALES_X, SHELF_Y0, ZONE } from './data'

export const PAL = {
  frame: 0x1a2126,
  shelf: 0x12171b,
  crate: 0x1d262c,
  floor: 0x0b0f12,
  grid: 0x4ab3cc,
  teal: 0x4fe0c4,
  blue: 0x4ab3cc,
  amber: 0xd98a3d,
  red: 0xe0503a,
}

/** 동적 import 한 addon(런타임이 주입). */
export type Kit = {
  THREE: Three
  RoundedBox: typeof RoundedBoxGeometryT
  merge: (g: THREE_NS.BufferGeometry[]) => THREE_NS.BufferGeometry | null
}

const box = (k: Kit, w: number, h: number, d: number, x: number, y: number, z: number) => new k.THREE.BoxGeometry(w, h, d).translate(x, y, z)

export function radialTexture(THREE: Three) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  if (g) {
    const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grd.addColorStop(0, 'rgba(255,255,255,1)')
    grd.addColorStop(0.4, 'rgba(255,255,255,0.45)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 128, 128)
  }
  return new THREE.CanvasTexture(c)
}

// ───────── floor ─────────

const floorFrag = /* glsl */ `
uniform vec3 uBg;
uniform vec3 uBase;
uniform vec3 uGrid;
varying vec3 vW;
float grid(vec2 p, float s) {
  vec2 q = p / s;
  vec2 fw = fwidth(q);
  vec2 g = abs(fract(q - 0.5) - 0.5) / max(fw, vec2(1e-4));
  float l = 1.0 - min(min(g.x, g.y), 1.0);
  return l * (1.0 - smoothstep(0.08, 0.3, max(fw.x, fw.y)));
}
void main() {
  vec2 p = vW.xz;
  float r = length((p - vec2(0.0, 1.0)) * vec2(0.38, 0.9));
  float near = 1.0 - smoothstep(1.8, 8.5, r);
  vec3 col = mix(uBg, uBase, near);
  col += uGrid * (grid(p, 0.34) * 0.02 + grid(p - vec2(0.17, 0.0), 1.36) * 0.05) * near;
  gl_FragColor = vec4(col, 1.0);
}
`

export function buildFloor(k: Kit, bg: string) {
  const { THREE } = k
  const mat = new THREE.ShaderMaterial({
    uniforms: { uBg: { value: new THREE.Color(bg) }, uBase: { value: new THREE.Color(PAL.floor) }, uGrid: { value: new THREE.Color(PAL.grid) } },
    vertexShader: /* glsl */ `varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: floorFrag,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(90, 90), mat)
  mesh.rotation.x = -Math.PI / 2
  return mesh
}

/** 바닥 빛 웅덩이(가산) — 색은 런타임이 상태에 따라 바꾼다. */
export function buildPool(k: Kit, tex: THREE_NS.Texture, x: number, z: number, w: number, d: number) {
  const { THREE } = k
  const mat = new THREE.MeshBasicMaterial({ map: tex, color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mat)
  mesh.position.set(x, 0.005, z)
  return { mesh, mat }
}

// ───────── rack ─────────

const RACK_H = SHELF_Y0 + LEVELS * PITCH_Y + 0.05

export function buildRack(k: Kit, cx: number) {
  const { THREE } = k
  const group = new THREE.Group()
  group.position.x = cx
  const half = RACK_W / 2
  const zf = RACK_D / 2
  const frame: THREE_NS.BufferGeometry[] = []
  for (let c = 0; c <= COLS; c++) {
    const x = -half + c * PITCH_X
    for (const z of [-zf, zf]) frame.push(box(k, 0.05, RACK_H, 0.05, x, RACK_H / 2, z))
    frame.push(box(k, 0.03, 0.03, RACK_D, x, RACK_H - 0.02, 0))
  }
  const shelves: THREE_NS.BufferGeometry[] = []
  for (let l = 0; l < LEVELS; l++) shelves.push(box(k, RACK_W, 0.025, RACK_D, 0, SHELF_Y0 + l * PITCH_Y, 0))
  const frameGeo = k.merge(frame)
  const shelfGeo = k.merge(shelves)
  for (const g of [...frame, ...shelves]) g.dispose()
  const frameMat = new THREE.MeshStandardMaterial({ color: PAL.frame, metalness: 0.75, roughness: 0.42 })
  const shelfMat = new THREE.MeshStandardMaterial({ color: PAL.shelf, metalness: 0.4, roughness: 0.7, transparent: true, opacity: 0.88 })
  if (frameGeo) group.add(new THREE.Mesh(frameGeo, frameMat))
  if (shelfGeo) group.add(new THREE.Mesh(shelfGeo, shelfMat))

  // 앞 빔 발광선 — 단마다 한 줄 + 기둥 앞 모서리.
  const pts: number[] = []
  for (let l = 0; l <= LEVELS; l++) {
    const y = l === LEVELS ? RACK_H : SHELF_Y0 + l * PITCH_Y + 0.015
    pts.push(-half, y, zf + 0.03, half, y, zf + 0.03)
  }
  for (const x of [-half, half]) pts.push(x, 0, zf + 0.03, x, RACK_H, zf + 0.03)
  const lineGeo = new THREE.BufferGeometry()
  lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  const beamMat = new THREE.LineBasicMaterial({ color: PAL.teal, transparent: true, opacity: 0.9 })
  group.add(new THREE.LineSegments(lineGeo, beamMat))
  return { group, beamMat, top: RACK_H }
}

// ───────── conveyor ─────────

function beltTexture(THREE: Three) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 32
  const g = c.getContext('2d')
  if (g) {
    g.fillStyle = '#000'
    g.fillRect(0, 0, 128, 32)
    g.strokeStyle = '#fff'
    g.lineWidth = 5
    g.beginPath()
    for (const x0 of [20, 84]) {
      g.moveTo(x0, 4)
      g.lineTo(x0 + 18, 16)
      g.lineTo(x0, 28)
    }
    g.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = THREE.RepeatWrapping
  tex.repeat.set((CONV_X1 - CONV_X0) / 1.1, 1)
  return tex
}

export function buildConveyor(k: Kit) {
  const { THREE } = k
  const group = new THREE.Group()
  const len = CONV_X1 - CONV_X0
  const cx = (CONV_X0 + CONV_X1) / 2
  const frameMat = new THREE.MeshStandardMaterial({ color: PAL.frame, metalness: 0.7, roughness: 0.45 })
  const parts: THREE_NS.BufferGeometry[] = [box(k, len, 0.08, 0.7, cx, BELT_Y - 0.06, CONV_Z)]
  for (let i = 0; i <= 4; i++) {
    const x = CONV_X0 + 0.2 + (i * (len - 0.4)) / 4
    for (const dz of [-0.3, 0.3]) parts.push(box(k, 0.05, BELT_Y - 0.1, 0.05, x, (BELT_Y - 0.1) / 2, CONV_Z + dz))
  }
  const frameGeo = k.merge(parts)
  for (const g of parts) g.dispose()
  if (frameGeo) group.add(new THREE.Mesh(frameGeo, frameMat))

  const beltTex = beltTexture(THREE)
  const beltMat = new THREE.MeshBasicMaterial({ color: 0x000000, map: beltTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  const belt = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.56).rotateX(-Math.PI / 2), beltMat)
  belt.position.set(cx, BELT_Y + 0.002, CONV_Z)
  group.add(belt)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(len, 0.02, 0.6), new THREE.MeshStandardMaterial({ color: 0x0d1114, roughness: 0.9 }))
  deck.position.set(cx, BELT_Y - 0.01, CONV_Z)
  group.add(deck)

  const railGeo = new THREE.BufferGeometry()
  railGeo.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [CONV_X0, BELT_Y + 0.03, CONV_Z - 0.33, CONV_X1, BELT_Y + 0.03, CONV_Z - 0.33, CONV_X0, BELT_Y + 0.03, CONV_Z + 0.33, CONV_X1, BELT_Y + 0.03, CONV_Z + 0.33],
      3,
    ),
  )
  const railMat = new THREE.LineBasicMaterial({ color: 0x3a4248, transparent: true })
  group.add(new THREE.LineSegments(railGeo, railMat))
  return { group, beltTex, beltMat, railMat }
}

// ───────── crates ─────────

/** 상자 = 팔레트 + 박스 본체(무광) / 위 띠(발광, 인스턴스 색). 두 인스턴스 메시는 같은 행렬을 쓴다. */
export function buildCrateMeshes(k: Kit, count: number) {
  const { THREE } = k
  const bodyH = BOX.h - 0.07
  const body = new k.RoundedBox(BOX.w, bodyH, BOX.d, 2, 0.035).translate(0, BOX.h / 2 - bodyH / 2, 0)
  const pallet = box(k, BOX.w + 0.02, 0.05, BOX.d + 0.02, 0, -BOX.h / 2 + 0.025, 0)
  // RoundedBoxGeometry 는 비인덱스일 수 있다 — 인덱스 유무를 맞춰 병합.
  const parts = body.index ? [body, pallet] : [body, pallet.toNonIndexed()]
  const geo = k.merge(parts) ?? body
  if (geo !== body) for (const g of parts) g.dispose()
  pallet.dispose()
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.62, metalness: 0.12 })
  const mesh = new THREE.InstancedMesh(geo, bodyMat, count)
  const bandGeo = new THREE.BoxGeometry(BOX.w + 0.012, 0.035, BOX.d + 0.012).translate(0, BOX.h / 2 - 0.09, 0)
  const bandMat = new THREE.MeshBasicMaterial({ color: 0xffffff })
  const band = new THREE.InstancedMesh(bandGeo, bandMat, count)
  const tint = new THREE.Color(PAL.crate)
  const zero = new THREE.Color(0, 0, 0)
  for (let i = 0; i < count; i++) {
    mesh.setColorAt(i, tint)
    band.setColorAt(i, zero)
  }
  for (const m of [mesh, band]) {
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    m.frustumCulled = false
  }
  return { mesh, band }
}

/** 부족 표지 — 영업창고 빈 칸 앞 빔의 붉은 짧은 선(가산, 인스턴스 색으로 세기). */
export function buildShortMarks(k: Kit, at: readonly { x: number; y: number; z: number }[]) {
  const { THREE } = k
  const mat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(BOX.w - 0.06, 0.035), mat, Math.max(1, at.length))
  mesh.count = at.length
  const m4 = new THREE.Matrix4()
  const zero = new THREE.Color(0, 0, 0)
  at.forEach((p, i) => {
    mesh.setMatrixAt(i, m4.makeTranslation(p.x, p.y, p.z))
    mesh.setColorAt(i, zero)
  })
  mesh.frustumCulled = false
  return { mesh }
}

// ───────── exemption zone ─────────

export function buildZone(k: Kit, tex: THREE_NS.Texture) {
  const { THREE } = k
  const group = new THREE.Group()
  const { x0, x1, z0, z1 } = ZONE
  const outline = new THREE.BufferGeometry().setFromPoints([
    new THREE.Vector3(x0, 0, z0),
    new THREE.Vector3(x1, 0, z0),
    new THREE.Vector3(x1, 0, z1),
    new THREE.Vector3(x0, 0, z1),
    new THREE.Vector3(x0, 0, z0),
  ])
  const lineMat = new THREE.LineDashedMaterial({ color: PAL.teal, dashSize: 0.16, gapSize: 0.09, transparent: true, opacity: 0 })
  const line = new THREE.Line(outline, lineMat)
  line.computeLineDistances()
  line.position.y = 0.012
  group.add(line)
  const fillMat = new THREE.MeshBasicMaterial({ map: tex, color: 0x000000, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  const fill = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2), fillMat)
  fill.position.set((x0 + x1) / 2, 0.008, (z0 + z1) / 2)
  group.add(fill)
  return { group, lineMat, fillMat }
}

// ───────── ERP arc ─────────

/** 제조창고 → 영업창고 위를 잇는 이관 기록선. 개선 전엔 끊긴 점선(수기), 후엔 실선 + 펄스. */
export function buildErpArc(k: Kit, y: number, pulses: number) {
  const { THREE } = k
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(MFG_X + 0.6, y, 0), new THREE.Vector3(0, y + 1.45, 0.25), new THREE.Vector3(SALES_X - 0.6, y, 0))
  const geo = new THREE.BufferGeometry().setFromPoints(curve.getSpacedPoints(80))
  const solidMat = new THREE.LineBasicMaterial({ color: PAL.teal, transparent: true, opacity: 0 })
  const dashMat = new THREE.LineDashedMaterial({ color: PAL.amber, dashSize: 0.22, gapSize: 0.32, transparent: true, opacity: 0 })
  const solid = new THREE.Line(geo, solidMat)
  const dash = new THREE.Line(geo.clone(), dashMat)
  dash.computeLineDistances()
  const pulseMat = new THREE.MeshBasicMaterial({ color: PAL.teal })
  const dots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.045, 1), pulseMat, pulses)
  dots.frustumCulled = false
  const group = new THREE.Group()
  group.add(solid, dash, dots)
  return { group, curve, solidMat, dashMat, pulseMat, dots }
}
