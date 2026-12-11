// x-robot-teach — three 생성만: 애드온 로드 · 바닥 그리드 · 교시점 마커 · 교시 경로 · 너깃 · 불꽃 · 먼지 · 조명.
// 로봇 팔은 geometry/robotArm.ts, 작업 셀은 geometry/workcell.ts. 애니메이션·시간·DOM 은 runtime.

import type * as THREE_NS from 'three'
import type { RoundedBoxGeometry as RBG } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { LineSegments2 as LS2 } from 'three/examples/jsm/lines/LineSegments2.js'
import type { LineSegmentsGeometry as LSG } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import type { LineMaterial as LM } from 'three/examples/jsm/lines/LineMaterial.js'
import { fractHash } from '../_host/random'
import type { Three } from '../_host/three/types'
import { POINTS, PART } from './data'
import type { Vec3 } from './model'

export const TEAL = 0x4fe0c4
export const TEAL_HI = 0xc4f8ee
export const WARM = 0xd98a3d
export const SPARK = 0xffb070

/** 용접 섬광 세기 — 접점의 작은 핀포인트(블룸이 플랜지·건을 덮지 않게) */
export const FX = { flash: 0.045, flashPulse: 0.03, flashA: 0.85, light: 0.35, lightDist: 0.35, spark: 1.25, ring: 0.08, ringMove: 0.7 }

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

/** 부드러운 원형 헤일로 */
export function haloTexture(THREE: Three) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  if (g) {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grd.addColorStop(0, 'rgba(255,255,255,1)')
    grd.addColorStop(0.18, 'rgba(255,255,255,0.55)')
    grd.addColorStop(0.5, 'rgba(255,255,255,0.12)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 64, 64)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// ── 바닥: 가산 그리드 + 도달 범위 점선 원 + 옅은 조명 웅덩이 ──
const FLOOR_VERT = /* glsl */ `
varying vec2 vP;
void main() {
  vP = position.xz;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`
const FLOOR_FRAG = /* glsl */ `
uniform float uA;
uniform float uReach;
varying vec2 vP;
void main() {
  float r = length(vP - vec2(0.55, 0.0));
  float r0 = length(vP);
  vec2 q = vP / 0.25;
  vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
  float line = 1.0 - min(min(g.x, g.y), 1.0);
  float fade = smoothstep(4.0, 0.4, r);
  float ring = 1.0 - min(abs(r0 - uReach) / (fwidth(r0) * 1.4), 1.0);
  float dash = step(0.5, fract(atan(vP.y, vP.x) * 72.0 / 6.2832));
  float pool = smoothstep(2.8, 0.0, r);
  vec3 teal = vec3(0.31, 0.88, 0.77);
  vec3 col = teal * (line * 0.07 + ring * dash * 0.28) * fade + vec3(0.55, 0.6, 0.62) * pool * 0.035;
  gl_FragColor = vec4(col * uA, 1.0);
}`

export function buildFloor(THREE: Three, reach: number) {
  const uniforms = { uA: { value: 0 }, uReach: { value: reach } }
  const geo = new THREE.PlaneGeometry(10, 10, 1, 1).rotateX(-Math.PI / 2)
  const mat = new THREE.ShaderMaterial({ uniforms, vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })
  const mesh = new THREE.Mesh(geo, mat)
  mesh.renderOrder = -1
  return { mesh, uniforms }
}

// ── 교시점 마커 ──
export interface MarkerHandle {
  group: THREE_NS.Group
  core: THREE_NS.Mesh<THREE_NS.SphereGeometry, THREE_NS.MeshBasicMaterial>
  halo: THREE_NS.Sprite
  ring: THREE_NS.Mesh<THREE_NS.TorusGeometry, THREE_NS.MeshBasicMaterial>
  stem: THREE_NS.Line<THREE_NS.BufferGeometry, THREE_NS.LineBasicMaterial>
}

export function buildMarkers(THREE: Three, pos: readonly Vec3[], halo: THREE_NS.Texture): MarkerHandle[] {
  return pos.map((p, i) => {
    const spot = POINTS[i].kind === 'spot'
    const group = new THREE.Group()
    group.position.set(p[0], p[1], p[2])
    const core = new THREE.Mesh(new THREE.SphereGeometry(spot ? 0.016 : 0.013, 16, 12), new THREE.MeshBasicMaterial({ color: TEAL_HI, transparent: true }))
    const sm = new THREE.SpriteMaterial({ map: halo, color: TEAL, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
    const h = new THREE.Sprite(sm)
    h.scale.setScalar(spot ? 0.16 : 0.12)
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.045, 0.0025, 6, 48).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, depthWrite: false }),
    )
    const sg = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -p[1], 0)])
    const stem = new THREE.Line(sg, new THREE.LineBasicMaterial({ color: TEAL, transparent: true, depthWrite: false }))
    group.add(stem, ring, h, core)
    return { group, core, halo: h, ring, stem }
  })
}

// ── 교시 경로: 옅은 전체 + 밝은 실행분(instanceCount 로 그리기 범위) ──
/** taught: P[1]→P[5] 교시 경로(옅은 전체 + 밝은 실행분) · approach: HOME 왕복 구간들(옅은 점선) */
export function buildPath(THREE: Three, A: Addons, taught: readonly Vec3[], approach: readonly (readonly Vec3[])[]) {
  const segs = (runs: readonly (readonly Vec3[])[]) => {
    const out: number[] = []
    for (const pts of runs) for (let i = 1; i < pts.length; i++) out.push(...pts[i - 1], ...pts[i])
    return out
  }
  const mk = (seg: number[], color: number, width: number, opacity: number, dashed = false) => {
    const geo = new A.LineSegmentsGeometry()
    geo.setPositions(seg)
    const mat = new A.LineMaterial({ color, linewidth: width, transparent: true, opacity, depthWrite: false, dashed, dashSize: 0.03, gapSize: 0.03 })
    const line = new A.LineSegments2(geo, mat)
    if (dashed) line.computeLineDistances()
    line.frustumCulled = false
    return { line, geo, mat }
  }
  const ghost = mk(segs([taught]), TEAL, 1, 0.22)
  const lit = mk(segs([taught]), TEAL_HI, 2.2, 0.9)
  const dash = mk(segs(approach), TEAL, 1, 0.14, true)
  return { ghost, lit, dash, count: taught.length - 1 }
}

// ── 스팟 너깃(윗판 위 작은 원) ──
export function buildNuggets(THREE: Three, pos: readonly Vec3[]) {
  return pos.map((p) => {
    const m = new THREE.Mesh(
      new THREE.CircleGeometry(0.017, 24).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: WARM, transparent: true, opacity: 0, depthWrite: false }),
    )
    m.position.set(p[0], PART.top + 0.0015, p[2])
    return m
  })
}

// ── 불꽃: 결정적 입자(탄생·수명·속도는 해시) + 섬광 스프라이트 + 점광원 ──
export const SPARKS = 64

export function buildSparks(THREE: Three, halo: THREE_NS.Texture) {
  const birth = new Float32Array(SPARKS)
  const life = new Float32Array(SPARKS)
  const vel = new Float32Array(SPARKS * 3)
  for (let i = 0; i < SPARKS; i++) {
    birth[i] = fractHash(i, 1)
    life[i] = fractHash(i, 2)
    const az = fractHash(i, 3) * Math.PI * 2
    const up = 0.15 + fractHash(i, 4) * 0.9
    const sp = 0.35 + fractHash(i, 5) * 0.7
    vel[i * 3] = Math.cos(az) * sp
    vel[i * 3 + 1] = up * sp
    vel[i * 3 + 2] = Math.sin(az) * sp
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3))
  geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(SPARKS * 3), 3))
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size: 0.016, map: halo, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
  )
  points.frustumCulled = false
  const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: SPARK, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }))
  const light = new THREE.PointLight(SPARK, 0, FX.lightDist, 2)
  return { points, flash, light, birth, life, vel }
}

// ── 부유 먼지 ──
export function buildDust(THREE: Three, halo: THREE_NS.Texture, n = 140) {
  const base = new Float32Array(n * 3)
  const vel = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) {
    base[i * 3] = (fractHash(i, 11) * 2 - 1) * 4 + 0.6
    base[i * 3 + 1] = fractHash(i, 12) * 2.6
    base[i * 3 + 2] = (fractHash(i, 13) * 2 - 1) * 4
    vel[i * 3] = (fractHash(i, 14) - 0.5) * 0.05
    vel[i * 3 + 1] = 0.02 + fractHash(i, 15) * 0.04
    vel[i * 3 + 2] = (fractHash(i, 16) - 0.5) * 0.05
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3))
  const mat = new THREE.PointsMaterial({
    size: 0.04,
    map: halo,
    color: new THREE.Color(0x9fd8e0).multiplyScalar(0.55),
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const pts = new THREE.Points(geo, mat)
  pts.frustumCulled = false
  return { pts, base, vel, n }
}

export function buildLights(THREE: Three) {
  const hemi = new THREE.HemisphereLight(0x9fc4d0, 0x0a0806, 0.55)
  const key = new THREE.DirectionalLight(0xffffff, 1.7)
  key.position.set(3, 6, 4)
  const rim = new THREE.DirectionalLight(0x8fd8ff, 0.7)
  rim.position.set(-4, 3, -5)
  return [hemi, key, rim]
}
