// 무대 — CAD 바닥 그리드 · 접지 그림자 · 외형 치수선 · 분해 축(점선). 키오스크 밖의 도면 요소만.

import type * as THREE_NS from 'three'
import type { LineMaterial as LM } from 'three/examples/jsm/lines/LineMaterial.js'
import type { Three } from '../_host/three/types'
import { type Addons, EDGE, fatSegments, lineMat, TEAL } from './build'
import { DIMS } from './data'

const FLOOR_VERT = /* glsl */ `
varying vec2 vP;
void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }
`
const FLOOR_FRAG = /* glsl */ `
uniform float uA;
varying vec2 vP;
float gridL(vec2 p, float s){
  vec2 q = p/s;
  vec2 g = abs(fract(q - 0.5) - 0.5)/fwidth(q);
  return 1.0 - min(min(g.x, g.y), 1.0);
}
void main(){
  float fade = 1.0 - smoothstep(0.5, 2.8, length(vP));
  float m = gridL(vP, 0.1)*0.3 + gridL(vP, 0.5)*0.7;
  gl_FragColor = vec4(vec3(0.32, 0.6, 0.58)*m*0.2*fade*uA, 1.0);
}
`

export function buildFloor(THREE: Three) {
  const uniforms = { uA: { value: 0 } }
  const geo = new THREE.PlaneGeometry(7, 7)
  geo.rotateX(-Math.PI / 2)
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({ uniforms, vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  mesh.renderOrder = -2
  return { mesh, uniforms }
}

/** 베이스 아래 방사 감쇠 그림자. */
export function buildShadow(THREE: Three) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  if (g) {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grd.addColorStop(0, 'rgba(0,0,0,0.9)')
    grd.addColorStop(0.5, 'rgba(0,0,0,0.5)')
    grd.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 64, 64)
  }
  const mat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), color: 0x000000, transparent: true, depthWrite: false, opacity: 0 })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.95), mat)
  mesh.rotation.x = -Math.PI / 2
  mesh.position.y = 0.002
  mesh.renderOrder = -1
  return { mesh, mat }
}

export type Dims = { line: THREE_NS.Object3D; mat: LM; anchors: { h: THREE_NS.Vector3; w: THREE_NS.Vector3; d: THREE_NS.Vector3 } }

/** 외형 치수선(높이 · 폭 · 깊이) — 치수선 + 45° 틱 + 보조선. 단위 m, 라벨은 mm. */
export function buildDims(THREE: Three, A: Addons): Dims {
  const H = DIMS.h / 1000
  const W = DIMS.w / 2000
  const D = DIMS.d / 2000
  const k = 0.022
  const pts: number[] = []
  const seg = (a: number[], b: number[]) => pts.push(...a, ...b)
  const tick = (x: number, y: number, z: number, dx: number, dy: number, dz: number) => seg([x - dx * k, y - dy * k, z - dz * k], [x + dx * k, y + dy * k, z + dz * k])
  // 높이 — 왼쪽
  const hx = -0.46
  seg([hx, 0, 0], [hx, H, 0])
  seg([-0.34, 0, 0], [hx - 0.03, 0, 0])
  seg([-W - 0.02, H, 0], [hx - 0.03, H, 0])
  tick(hx, 0, 0, 1, 1, 0)
  tick(hx, H, 0, 1, 1, 0)
  // 폭 — 헤드 위
  const wy = H + 0.12
  seg([-W, wy, 0.02], [W, wy, 0.02])
  for (const s of [-1, 1]) {
    seg([s * W, H + 0.02, 0.02], [s * W, wy + 0.03, 0.02])
    tick(s * W, wy, 0.02, 1, 1, 0)
  }
  // 깊이 — 베이스 오른쪽
  const dx = 0.44
  seg([dx, 0, -D], [dx, 0, D])
  for (const s of [-1, 1]) {
    seg([0.34, 0, s * D], [dx + 0.03, 0, s * D])
    tick(dx, 0, s * D, 1, 0, 1)
  }
  const mat = lineMat(THREE, A, EDGE, 1.0, 1.0)
  return {
    line: fatSegments(A, pts, mat),
    mat,
    anchors: { h: new THREE.Vector3(hx - 0.07, H / 2, 0), w: new THREE.Vector3(0, wy + 0.06, 0.02), d: new THREE.Vector3(dx + 0.1, 0, 0) },
  }
}

/** 분해 축 — 조립 위치 → 현재 위치 점선. 런타임이 n 개 세그먼트를 매 프레임 채운다. */
export function buildAxes(THREE: Three, n: number) {
  const geo = new THREE.BufferGeometry()
  const pos = new Float32Array(n * 6)
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  const mat = new THREE.LineDashedMaterial({ color: new THREE.Color(TEAL).multiplyScalar(0.8), dashSize: 0.025, gapSize: 0.02, transparent: true, opacity: 0, depthWrite: false })
  const lines = new THREE.LineSegments(geo, mat)
  lines.frustumCulled = false
  return { lines, mat, pos }
}
