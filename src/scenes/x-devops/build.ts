// x-devops 빌더 — three.js 구성만(애니메이션 · 시간 · DOM 없음). 바닥 격자 · AZ 플랫폼 · 파이프라인 게이트 · 태스크 블록 풀 ·
// 요청 입자 · 요청 리본. 배치(LAYOUT)와 팔레트는 맨 위 — runtime 이 같은 값으로 위치를 계산한다.

import type * as THREE_NS from 'three'
import type { RoundedBoxGeometry as RBG } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Three, ThreeContext } from '../_host/three/types'

export const TEAL = 0x4fe0c4
export const STEEL = 0x8aa4bb
export const AMBER = 0xe8a35c
export const RED = 0xff6a5c
export const DIM = 0x2c3236
export const BODY = 0x0c1115

/** 월드 배치 — 카메라는 정면 위에서 내려다본다(뒤 = 게이트 띠, 가운데 = AZ 플랫폼, 앞 = 요청 리본).
 *  16:10(1280×800 · 1440×900)에서 블록 라벨 · 리본이 바닥 HUD 위 띠 안에 들도록 맞춘 값 */
export const LAYOUT = {
  gate: { x0: -6, dx: 2, y: 2.55, z: -2.2, w: 0.9, h: 1.2 },
  rail: { x0: -7, x1: 7 },
  plat: { x: [-2.8, 2.8] as const, z: 0.4, w: 4.4, d: 2.6, h: 0.12 },
  block: { w: 0.95, h: 0.75, d: 1.1, gap: 1.25 },
  ribbon: { x0: -4.8, x1: 4.8, y: 0.05, z: 3.0, h: 0.22 },
  /** 블록 풀 · 블록당 요청 입자 · 배포 구슬 */
  pool: 12,
  packets: 10,
  drops: 4,
  camera: { target: [0, 0.75, 0.5] as const, r: [16.2, 13.6] as const, el: 0.38 },
} as const

export const gateX = (i: number) => LAYOUT.gate.x0 + i * LAYOUT.gate.dx

export async function loadRoundedBox(): Promise<typeof RBG> {
  return (await import('three/examples/jsm/geometries/RoundedBoxGeometry.js')).RoundedBoxGeometry
}

export function haloTexture(THREE: Three) {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')
  if (g) {
    const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32)
    grd.addColorStop(0, 'rgba(255,255,255,1)')
    grd.addColorStop(0.2, 'rgba(255,255,255,0.5)')
    grd.addColorStop(0.55, 'rgba(255,255,255,0.1)')
    grd.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grd
    g.fillRect(0, 0, 64, 64)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const additive = (THREE: Three, color: number, opacity = 0) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false })

// ── 바닥 격자 — 가운데만 희미하게, 가장자리는 어둠으로 ──
const FLOOR_VERT = /* glsl */ `
varying vec3 vW;
void main(){ vec4 w = modelMatrix*vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }
`
const FLOOR_FRAG = /* glsl */ `
uniform float uO;
varying vec3 vW;
void main(){
  vec2 g = vW.xz;
  vec2 f = abs(fract(g - 0.5) - 0.5)/fwidth(g);
  float line = 1.0 - min(min(f.x, f.y), 1.0);
  float r = length(vW.xz*vec2(0.085, 0.15));
  float fade = 1.0 - smoothstep(0.25, 1.0, r);
  gl_FragColor = vec4(vec3(0.31, 0.88, 0.77)*line*0.085*fade*uO, 1.0);
}
`
export function buildFloor({ THREE }: ThreeContext) {
  const uniforms = { uO: { value: 0 } }
  const geo = new THREE.PlaneGeometry(60, 40)
  geo.rotateX(-Math.PI / 2)
  const mesh = new THREE.Mesh(
    geo,
    new THREE.ShaderMaterial({ uniforms, vertexShader: FLOOR_VERT, fragmentShader: FLOOR_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  mesh.position.y = -0.13
  return { mesh, uniforms }
}

// ── AZ 플랫폼 ──
export interface PlatformHandle {
  group: THREE_NS.Group
  edge: THREE_NS.LineBasicMaterial
  slab: THREE_NS.MeshStandardMaterial
}
export function buildPlatform({ THREE }: ThreeContext, x: number): PlatformHandle {
  const { z, w, d, h } = LAYOUT.plat
  const group = new THREE.Group()
  group.position.set(x, 0, z)
  const box = new THREE.BoxGeometry(w, h, d)
  box.translate(0, -h / 2, 0)
  const slab = new THREE.MeshStandardMaterial({ color: 0x0a0e11, metalness: 0.6, roughness: 0.45, transparent: true, opacity: 0 })
  const edge = new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0 })
  group.add(new THREE.Mesh(box, slab), new THREE.LineSegments(new THREE.EdgesGeometry(box), edge))
  return { group, edge, slab }
}

// ── 파이프라인 게이트 · 레일 · 커밋 펄스 ──
export interface GateHandle {
  group: THREE_NS.Group
  frame: THREE_NS.LineBasicMaterial
  fill: THREE_NS.MeshBasicMaterial
  bar: THREE_NS.Mesh
  barMat: THREE_NS.MeshBasicMaterial
}
export interface PipelineHandle {
  group: THREE_NS.Group
  gates: GateHandle[]
  railBase: THREE_NS.MeshBasicMaterial
  railLit: THREE_NS.Mesh
  railLitMat: THREE_NS.MeshBasicMaterial
  pulse: THREE_NS.Mesh
  pulseMat: THREE_NS.MeshBasicMaterial
  halo: THREE_NS.Sprite
}
export function buildPipeline({ THREE }: ThreeContext, halo: THREE_NS.Texture, count: number): PipelineHandle {
  const { y, z, w, h } = LAYOUT.gate
  const group = new THREE.Group()
  // 게이트 테두리 — 사각 + 모서리 브래킷(조금 바깥)
  const pts: number[] = []
  const rect = (hw: number, hh: number) => pts.push(-hw, -hh, 0, hw, -hh, 0, hw, -hh, 0, hw, hh, 0, hw, hh, 0, -hw, hh, 0, -hw, hh, 0, -hw, -hh, 0)
  rect(w / 2, h / 2)
  const o = 0.09
  const k = 0.16
  for (const [sx, sy] of [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1],
  ]) {
    const cx = sx * (w / 2 + o)
    const cy = sy * (h / 2 + o)
    pts.push(cx, cy, 0, cx - sx * k, cy, 0, cx, cy, 0, cx, cy - sy * k, 0)
  }
  const frameGeo = new THREE.BufferGeometry()
  frameGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
  const fillGeo = new THREE.PlaneGeometry(w, h)
  const barGeo = new THREE.PlaneGeometry(w, 0.035)
  barGeo.translate(w / 2, 0, 0)
  const gates: GateHandle[] = []
  for (let i = 0; i < count; i++) {
    const g = new THREE.Group()
    g.position.set(gateX(i), y, z)
    const frame = new THREE.LineBasicMaterial({ color: DIM, transparent: true, opacity: 0 })
    const fill = additive(THREE, AMBER)
    const barMat = additive(THREE, AMBER)
    const bar = new THREE.Mesh(barGeo, barMat)
    bar.position.set(-w / 2, -h / 2 - 0.2, 0)
    g.add(new THREE.LineSegments(frameGeo, frame), new THREE.Mesh(fillGeo, fill), bar)
    group.add(g)
    gates.push({ group: g, frame, fill, bar, barMat })
  }
  const railGeo = new THREE.BoxGeometry(1, 0.012, 0.012)
  railGeo.translate(0.5, 0, 0)
  const { x0, x1 } = LAYOUT.rail
  const railBase = new THREE.MeshBasicMaterial({ color: 0x1b2226, transparent: true, opacity: 0 })
  const base = new THREE.Mesh(railGeo, railBase)
  base.position.set(x0, y, z)
  base.scale.x = x1 - x0
  const railLitMat = additive(THREE, TEAL)
  const railLit = new THREE.Mesh(railGeo, railLitMat)
  railLit.position.set(x0, y, z)
  const pulseMat = new THREE.MeshBasicMaterial({ color: 0xe8fffa, transparent: true, opacity: 0 })
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), pulseMat)
  const haloSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: TEAL, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
  haloSprite.scale.setScalar(0.9)
  group.add(base, railLit, pulse, haloSprite)
  return { group, gates, railBase, railLit, railLitMat, pulse, pulseMat, halo: haloSprite }
}

// ── 태스크 블록 풀 — 블록마다 재질을 따로(상태색 · 투명도가 블록마다 다르다) ──
export interface BlockHandle {
  group: THREE_NS.Group
  body: THREE_NS.MeshStandardMaterial
  edge: THREE_NS.LineBasicMaterial
  cap: THREE_NS.MeshBasicMaterial
  pips: THREE_NS.MeshBasicMaterial[]
}
export function buildBlocks({ THREE }: ThreeContext, RoundedBox: typeof RBG): { group: THREE_NS.Group; blocks: BlockHandle[] } {
  const { w, h, d } = LAYOUT.block
  const bodyGeo = new RoundedBox(w, h, d, 3, 0.05)
  bodyGeo.translate(0, h / 2, 0)
  const edgeBox = new THREE.BoxGeometry(w * 1.004, h * 1.004, d * 1.004)
  edgeBox.translate(0, h / 2, 0)
  const edgeGeo = new THREE.EdgesGeometry(edgeBox)
  const capGeo = new THREE.PlaneGeometry(w * 0.84, d * 0.84)
  capGeo.rotateX(-Math.PI / 2)
  const pipGeo = new THREE.SphereGeometry(0.035, 10, 8)
  const group = new THREE.Group()
  const blocks: BlockHandle[] = []
  for (let i = 0; i < LAYOUT.pool; i++) {
    const g = new THREE.Group()
    g.visible = false
    const body = new THREE.MeshStandardMaterial({ color: BODY, emissive: TEAL, emissiveIntensity: 0, metalness: 0.45, roughness: 0.35, transparent: true, opacity: 0 })
    const edge = new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0 })
    const cap = additive(THREE, TEAL)
    const capMesh = new THREE.Mesh(capGeo, cap)
    capMesh.position.y = h + 0.004
    const pips = [0, 1].map((j) => {
      const m = new THREE.MeshBasicMaterial({ color: DIM, transparent: true, opacity: 0 })
      const p = new THREE.Mesh(pipGeo, m)
      p.position.set((j - 0.5) * 0.14, h + 0.12, d / 2 - 0.08)
      g.add(p)
      return m
    })
    g.add(new THREE.Mesh(bodyGeo, body), new THREE.LineSegments(edgeGeo, edge), capMesh)
    group.add(g)
    blocks.push({ group: g, body, edge, cap, pips })
  }
  return { group, blocks }
}

// ── 점 입자(요청 · 배포 구슬) — 색 세기로 페이드(가산 혼합) ──
export interface PointsHandle {
  points: THREE_NS.Points
  pos: THREE_NS.BufferAttribute
  col: THREE_NS.BufferAttribute
  n: number
}
export function buildPoints({ THREE }: ThreeContext, halo: THREE_NS.Texture, n: number, size: number): PointsHandle {
  const geo = new THREE.BufferGeometry()
  const pos = new THREE.BufferAttribute(new Float32Array(n * 3), 3)
  const col = new THREE.BufferAttribute(new Float32Array(n * 3), 3)
  geo.setAttribute('position', pos)
  geo.setAttribute('color', col)
  const points = new THREE.Points(
    geo,
    new THREE.PointsMaterial({ size, map: halo, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }),
  )
  points.frustumCulled = false
  return { points, pos, col, n }
}

// ── 요청 리본 — 왼쪽 = 9초 전, 오른쪽 = 지금. 칸마다 가장 새 리비전의 몫으로 색이 섞인다 ──
const RIBBON_VERT = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.0); }
`
const RIBBON_FRAG = /* glsl */ `
uniform sampler2D uShare;
uniform float uX0, uN, uTime, uOn;
uniform vec3 uNew, uOld;
varying vec2 vUv;
void main(){
  float idx = clamp((vUv.x - uX0)*uN, 0.0, 63.0);
  float s = texture2D(uShare, vec2((idx + 0.5)/64.0, 0.5)).r;
  vec3 c = mix(uOld, uNew, s);
  float d = abs(vUv.y - 0.5)*2.0;
  float core = exp(-d*d*22.0) + 0.22*exp(-d*d*3.0);
  float dash = 0.72 + 0.28*smoothstep(0.55, 1.0, fract(vUv.x*34.0 - uTime*1.4));
  float age = 0.3 + 0.7*vUv.x;
  float edge = smoothstep(0.0, 0.05, vUv.x);
  float reveal = 1.0 - smoothstep(uOn - 0.04, uOn, vUv.x);
  gl_FragColor = vec4(c*core*dash*age*edge*reveal*1.5, 1.0);
}
`
export interface RibbonHandle {
  mesh: THREE_NS.Mesh
  tex: THREE_NS.DataTexture
  data: Uint8Array
  uniforms: { uShare: { value: THREE_NS.DataTexture }; uX0: { value: number }; uN: { value: number }; uTime: { value: number }; uOn: { value: number }; uNew: { value: THREE_NS.Color }; uOld: { value: THREE_NS.Color } }
  head: THREE_NS.Sprite
}
export function buildRibbon({ THREE }: ThreeContext, halo: THREE_NS.Texture): RibbonHandle {
  const { x0, x1, y, z, h } = LAYOUT.ribbon
  const data = new Uint8Array(64 * 4)
  const tex = new THREE.DataTexture(data, 64, 1, THREE.RGBAFormat)
  tex.magFilter = THREE.LinearFilter
  tex.minFilter = THREE.LinearFilter
  tex.needsUpdate = true
  const uniforms = {
    uShare: { value: tex },
    uX0: { value: 0 },
    uN: { value: 60 },
    uTime: { value: 0 },
    uOn: { value: 0 },
    uNew: { value: new THREE.Color(TEAL) },
    uOld: { value: new THREE.Color(STEEL) },
  }
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(x1 - x0, h),
    new THREE.ShaderMaterial({ uniforms, vertexShader: RIBBON_VERT, fragmentShader: RIBBON_FRAG, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
  )
  mesh.position.set((x0 + x1) / 2, y, z)
  mesh.rotation.x = -0.35
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo, color: TEAL, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }))
  head.position.set(x1, y, z)
  head.scale.setScalar(0.6)
  return { mesh, tex, data, uniforms, head }
}

export function buildLights({ THREE, scene }: ThreeContext) {
  const hemi = new THREE.HemisphereLight(0x9fc4d0, 0x050607, 0.5)
  const key = new THREE.DirectionalLight(0xffffff, 1.3)
  key.position.set(4, 8, 6)
  const rim = new THREE.DirectionalLight(0x8fd8ff, 0.5)
  rim.position.set(-5, 3, -6)
  scene.add(hemi, key, rim)
}
