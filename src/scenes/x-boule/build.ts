// x-boule 구성 — 권한 봉투 · 파이프라인 · 감사 기둥 · 하트비트 · 펄스 · 배경의 three.js 생성만(움직임 없음).
// 에이전트 · latch · 사람 노드 · kill 스위치는 actors.ts.

import type * as THREE from 'three'
import type { LineMaterial as LM } from 'three/examples/jsm/lines/LineMaterial.js'
import type { LineSegments2 as LS2 } from 'three/examples/jsm/lines/LineSegments2.js'
import type { LineSegmentsGeometry as LSG } from 'three/examples/jsm/lines/LineSegmentsGeometry.js'
import { mulberry32 } from '../_host/random'
import type { Three, ThreeContext } from '../_host/three/types'
import { ENV, LEDGER, PALETTE, PIPE, STAGE_X } from './data'
import { pipeY, pipeZ, ribbonPoints } from './model'

export interface Addons {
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

/** HDR 색: hex × k (k>1 이면 bloom). */
export const hdr = (T: Three, hex: string, k: number) => new T.Color(hex).multiplyScalar(k)

/** 가산 블렌딩 기본 재질(빛나는 선 · 면). */
export const glowBasic = (T: Three, hex: string, k: number, opacity = 1) =>
  new T.MeshBasicMaterial({ color: hdr(T, hex, k), transparent: true, opacity, blending: T.AdditiveBlending, depthWrite: false })

/** 팻 라인(픽셀 폭). */
export function fatLines(T: Three, A: Addons, pts: number[], hex: string, width: number, dashed = false) {
  const geo = new A.LineSegmentsGeometry()
  geo.setPositions(pts)
  const mat = new A.LineMaterial({ linewidth: width, transparent: true, opacity: 0, depthWrite: false, blending: T.AdditiveBlending, dashed })
  if (dashed) {
    mat.dashSize = 0.14
    mat.gapSize = 0.09
  }
  mat.color.copy(hdr(T, hex, 1))
  const line = new A.LineSegments2(geo, mat)
  line.computeLineDistances()
  line.frustumCulled = false
  return { line, mat }
}

export function dotTexture(T: Three) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  if (g) {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grd.addColorStop(0, 'rgba(255,255,255,1)')
    grd.addColorStop(0.25, 'rgba(255,255,255,0.5)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 64, 64)
  }
  const tex = new T.CanvasTexture(c)
  tex.colorSpace = T.SRGBColorSpace
  return tex
}

// ─────────────────────────── 권한 봉투 ───────────────────────────

export type EnvelopeMat = THREE.ShaderMaterial & {
  uniforms: {
    uCol: { value: THREE.Color }
    uOp: { value: number }
    uBeat: { value: number }
    uHit: { value: THREE.Vector3 }
    uHitCol: { value: THREE.Color }
    uSpot: { value: number }
    uRip: { value: number }
    uRipK: { value: number }
    uOpen: { value: number }
  }
}

/** 반투명 직육면체 — 면 격자 + 가장자리 프레넬 + 충돌점 섬광/물결 + (승인 시) 구멍. 모서리는 팻 라인. */
export function buildEnvelope(ctx: ThreeContext, A: Addons) {
  const T = ctx.THREE
  const group = new T.Group()
  group.position.set(0, ENV.y, 0)
  const mat = new T.ShaderMaterial({
    uniforms: {
      uCol: { value: new T.Color(PALETTE.teal) },
      uOp: { value: 0 },
      uBeat: { value: 0 },
      uHit: { value: new T.Vector3() },
      uHitCol: { value: new T.Color(PALETTE.rust) },
      uSpot: { value: 0 },
      uRip: { value: 0 },
      uRipK: { value: 0 },
      uOpen: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vW; varying vec3 vN; varying vec3 vV;
      void main() {
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        vV = normalize(cameraPosition - w.xyz);
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uCol; uniform float uOp; uniform float uBeat;
      uniform vec3 uHit; uniform vec3 uHitCol; uniform float uSpot; uniform float uRip; uniform float uRipK; uniform float uOpen;
      varying vec3 vW; varying vec3 vN; varying vec3 vV;
      void main() {
        vec3 an = abs(vN);
        vec2 g = an.x > 0.5 ? vW.yz : (an.y > 0.5 ? vW.xz : vW.xy);
        vec2 gg = g * 2.0;
        vec2 gl = abs(fract(gg - 0.5) - 0.5) / fwidth(gg);
        float grid = 1.0 - min(min(gl.x, gl.y), 1.0);
        float f = 1.0 - abs(dot(normalize(vN), normalize(vV)));
        float base = 0.006 + 0.045 * pow(f, 3.0) + grid * 0.05;
        float d = distance(vW, uHit);
        float hole = uOpen * (1.0 - smoothstep(0.5 * uOpen, 0.5 * uOpen + 0.06, d));
        float lip = uOpen * exp(-pow((d - 0.5 * uOpen) * 14.0, 2.0));
        float spot = exp(-d * d * 4.0) * uSpot;
        float ring = exp(-pow((d - uRip) * 6.0, 2.0)) * uRipK * (0.4 + grid);
        vec3 c = uCol * base * uOp * (1.0 + uBeat) * (1.0 - hole);
        c += uHitCol * (spot * 1.8 + ring * 1.4 + lip * 2.2);
        gl_FragColor = vec4(c, 1.0);
      }`,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
  }) as EnvelopeMat
  const box = new T.Mesh(new T.BoxGeometry(ENV.w, ENV.h, ENV.d), mat)
  box.renderOrder = 2

  const [x, y, z] = [ENV.w / 2, ENV.h / 2, ENV.d / 2]
  const c = [-1, 1]
  const pts: number[] = []
  for (const a of c) for (const b of c) pts.push(-x, a * y, b * z, x, a * y, b * z, a * x, -y, b * z, a * x, y, b * z, a * x, b * y, -z, a * x, b * y, z)
  const edges = fatLines(T, A, pts, PALETTE.teal, 1.4)
  group.add(box, edges.line)
  ctx.scene.add(group)
  return { group, mat, edgeMat: edges.mat }
}

// ─────────────────────────── 파이프라인 · 감사 리본 ───────────────────────────

export const PIPE_SEGS = 160
export const RADIAL = 8

export function buildPipe(ctx: ThreeContext) {
  const T = ctx.THREE
  const group = new T.Group()
  const pts: THREE.Vector3[] = []
  for (let i = 0; i <= 40; i++) {
    const x = PIPE.start + ((PIPE.end - PIPE.start) * i) / 40
    pts.push(new T.Vector3(x, pipeY(x), pipeZ(x)))
  }
  const curve = new T.CatmullRomCurve3(pts)
  const tubeMat = glowBasic(T, PALETTE.teal, 1.1, 0)
  const tube = new T.Mesh(new T.TubeGeometry(curve, PIPE_SEGS, 0.03, RADIAL), tubeMat)
  const sheathMat = glowBasic(T, PALETTE.cyan, 0.5, 0)
  const sheath = new T.Mesh(new T.TubeGeometry(curve, PIPE_SEGS, 0.1, RADIAL), sheathMat)

  const ringGeo = new T.TorusGeometry(0.3, 0.016, 8, 64)
  const rings = STAGE_X.map((x) => {
    const mat = glowBasic(T, PALETTE.teal, 1.6, 0)
    const m = new T.Mesh(ringGeo, mat)
    m.position.set(x, pipeY(x), pipeZ(x))
    m.rotation.y = Math.PI / 2
    group.add(m)
    return { mesh: m, mat }
  })
  // readiness 게이트 — 각진 문틀(두 겹)
  const gx = PIPE.gateX
  const gateMat = glowBasic(T, PALETTE.amber, 1.6, 0)
  const gate = new T.Group()
  gate.position.set(gx, pipeY(gx), pipeZ(gx))
  gate.rotation.y = Math.PI / 2
  const frame = new T.Mesh(new T.TorusGeometry(0.44, 0.022, 4, 4), gateMat)
  frame.rotation.z = Math.PI / 4
  const frame2 = new T.Mesh(new T.TorusGeometry(0.52, 0.008, 4, 4), gateMat)
  frame2.rotation.z = Math.PI / 4
  gate.add(frame, frame2)

  const ribbon = new T.CatmullRomCurve3(ribbonPoints().map((p) => new T.Vector3(...p)))
  const ribbonMat = glowBasic(T, PALETTE.teal, 0.8, 0)
  const ribbonMesh = new T.Mesh(new T.TubeGeometry(ribbon, 96, 0.018, 6), ribbonMat)

  group.add(tube, sheath, gate, ribbonMesh)
  ctx.scene.add(group)
  return { group, curve, tube, tubeMat, sheath, sheathMat, rings, gate, gateMat, ribbon, ribbonMesh, ribbonMat }
}

// ─────────────────────────── 감사 기둥 ───────────────────────────

export function buildLedger(ctx: ThreeContext, A: Addons) {
  const T = ctx.THREE
  const group = new T.Group()
  group.position.set(LEDGER.x, 0, LEDGER.z)
  const mat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, blending: T.AdditiveBlending, depthWrite: false })
  const slabs = new T.InstancedMesh(new T.BoxGeometry(LEDGER.w, 0.028, LEDGER.d), mat, LEDGER.slabs)
  slabs.instanceMatrix.setUsage(T.DynamicDrawUsage)
  slabs.setColorAt(0, new T.Color(0, 0, 0))
  slabs.frustumCulled = false
  const hw = LEDGER.w / 2 + 0.08
  const hd = LEDGER.d / 2 + 0.08
  const top = LEDGER.top + 0.2
  const pts: number[] = []
  for (const [a, b] of [
    [-hw, -hd],
    [hw, -hd],
    [hw, hd],
    [-hw, hd],
  ])
    pts.push(a, 0, b, a, top, b)
  const rails = fatLines(T, A, pts, PALETTE.cyan, 1)
  group.add(slabs, rails.line)
  ctx.scene.add(group)
  return { group, slabs, railMat: rails.mat }
}

// ─────────────────────────── 하트비트 ───────────────────────────

/** 봉투 바닥을 퍼져 나가는 ticker 물결 2겹(겹치는 주기용). */
export function buildHeartbeat(ctx: ThreeContext) {
  const T = ctx.THREE
  const geo = new T.RingGeometry(0.96, 1.0, 96)
  return [0, 1].map(() => {
    const mat = glowBasic(T, PALETTE.teal, 1.4, 0)
    const mesh = new T.Mesh(geo, mat)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.y = 0.02
    ctx.scene.add(mesh)
    return { mesh, mat }
  })
}

// ─────────────────────────── 펄스 · 배경 ───────────────────────────

export function buildPulses(ctx: ThreeContext, dot: THREE.Texture, n: number) {
  const T = ctx.THREE
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3))
  geo.setAttribute('color', new T.BufferAttribute(new Float32Array(n * 3), 3))
  const mat = new T.PointsMaterial({ map: dot, size: 0.42, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false })
  const pts = new T.Points(geo, mat)
  pts.frustumCulled = false
  pts.renderOrder = 20
  ctx.scene.add(pts)
  return { pts, pos: geo.attributes.position as THREE.BufferAttribute, col: geo.attributes.color as THREE.BufferAttribute }
}

export function buildBackdrop(ctx: ThreeContext, dot: THREE.Texture) {
  const T = ctx.THREE
  const r = mulberry32(5150)
  const N = 700
  const p = new Float32Array(N * 3)
  for (let i = 0; i < N; i++) {
    p[i * 3] = (r() * 2 - 1) * 22
    p[i * 3 + 1] = r() * 12 - 2
    p[i * 3 + 2] = 6 - r() * 36
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(p, 3))
  const dustMat = new T.PointsMaterial({ map: dot, size: 0.06, color: hdr(T, PALETTE.cyan, 0.5), transparent: true, blending: T.AdditiveBlending, depthWrite: false })
  const dust = new T.Points(geo, dustMat)
  const grid = new T.GridHelper(60, 60, new T.Color('#1b3238'), new T.Color('#0d181c'))
  grid.position.y = -0.01
  const gridMat = grid.material as THREE.LineBasicMaterial
  gridMat.transparent = true
  gridMat.opacity = 0
  gridMat.depthWrite = false
  ctx.scene.add(dust, grid)
  return { dust, dustMat, grid, gridMat }
}
