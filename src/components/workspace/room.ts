// 작업실 세트 — 단위는 cm. y 위, 뒷벽은 z = 0 평면(앞 = +z), 책상 윗면은 y = 74.
//
// 책상 위: 왼쪽 벽에 기댄 클립보드(스킬), 옛 올인원 컴퓨터(포트폴리오 필름), 키보드 · 마우스, 책 더미,
// 가운데 이력서 종이 더미(이력서), 오른쪽 스탠드 · 머그 · 화분. 벽: 간트 포스터(프로젝트) · 코르크 보드(장면).
// 왼쪽 화면 밖의 창(그림자만 드리우는 가림막)으로 햇빛이 들어와 창살 그림자가 벽과 책상에 진다.
// 뒷벽 오른쪽엔 진짜 창이 있다 — 누르면 밖이 노을을 지나 밤으로(또는 아침으로) 바뀌고, 방의 빛이 따라간다.
//
// 「면(surface)」은 실제 페이지가 켜질 자리다: 자기 좌표 XY 평면, +z 가 앞(보는 쪽), 가운데가 원점.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { drawBlob, drawCityView, drawPlanks, drawPlaster, drawWood, FONT_MONO, FONT_SERIF, rng } from './textures'

import type { ZoneId } from '@/lib/desk/zones'
import { buildFlagpole, type Flagpole } from './flag'
import { buildSteam, type Steam } from './steam'
import { buildKnobs, type Knobs } from './knobs'
import { buildCorkBoard } from './board'

export type { ZoneId }

export interface Surface {
  id: ZoneId
  /** 내용 평면의 자리(자기 좌표 XY, +z 앞) */
  anchor: THREE.Object3D
  /** 내용 평면의 크기(cm) */
  w: number
  h: number
  /** 미리보기 인쇄물(실제 페이지가 켜지면 사라진다) */
  preview: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial>
  previewCanvas: HTMLCanvasElement
  previewTex: THREE.CanvasTexture
  /** 실제 페이지 자리 — 투명으로 뚫어 뒤의 CSS 층(iframe)을 보이게 하는 구멍 */
  hole: THREE.Mesh
  /** 누르면 이 자리로 다가가는 물건들 */
  pickables: THREE.Object3D[]
  /** 다가갔을 때 내용 아래로 더 담을 높이(cm) — 컴퓨터는 턱의 다이얼까지 */
  frameBelow?: number
  /** 면 오른쪽에 함께 담을 폭(이력서 옆의 전체 이력서 더미) */
  frameRight?: number
  /** 실제 페이지가 켜지면 숨길 것(핀 · 폴라로이드) */
  extras: THREE.Object3D[]
  /** 다가갔을 때 카메라가 비껴 서는 정도(0 = 정면) */
  tilt: number
  /** 다가갔을 때 비껴 보는 각(라디안) — 가로(yaw, 세상 위축) · 내려다봄(pitch) */
  view?: { yaw: number; pitch: number }
}

export interface Room {
  root: THREE.Group
  surfaces: Record<ZoneId, Surface>
  /** 스탠드 전구 위치 · 갓 안 전구(밝기 조절) */
  lampHead: THREE.Object3D
  /** 관절 스탠드 — 엔진이 겨냥점에 맞춰 팔 전체를 움직인다 */
  lampRig: { root: THREE.Group; head: THREE.Group; shoulderY: number; reach: number; pose(yaw: number, r: number, h: number): void }
  lampTarget: THREE.Object3D
  bulb: THREE.MeshStandardMaterial
  /** 모니터 화면(빛 · 스크린 밝기) */
  screenGlowAt: THREE.Vector3
  /** 그림자만 드리우는 창 가림막 */
  windowCaster: THREE.Object3D
  /** 창 밖 하늘(uT: 0 낮 · 1 밤) · 블라인드(0..1 내려온 정도) · 누르면 낮/밤이 바뀌는 것들 */
  sky: THREE.ShaderMaterial
  setBlind(k: number): void
  windowPick: THREE.Object3D[]
  /** 책장(블로그) — 누를 것들 · 뽑히는 책 · 이름표 자리(세계 좌표) */
  shelf: { pick: THREE.Object3D[]; book: THREE.Object3D; tagAt: THREE.Vector3 }
  /** 프린터 옆에 이미 뽑혀 있는 전체 이력서 더미 — 윗장 인쇄면 캔버스 · 이름표 자리 */
  stack: { pick: THREE.Object3D[]; top: THREE.Object3D; canvas: HTMLCanvasElement; tex: THREE.Texture; tagAt: THREE.Vector3 }
  /** 벽걸이 국기 꽂이(언어) — 창 오른쪽 벽 */
  flag: Flagpole
  /** 머그 위 김 */
  steam: Steam
  /** 밤이면 종이 더미 밑장도 밤 페이지(어두운 종이) 색으로 — 맨 위 장(사진)과 어긋나지 않게 */
  setPaperNight(k: number): void
  /** 이력서 프린터 — set(0..1) 로 종이를 뽑아 낸다 */
  printer: { pick: THREE.Object3D[]; readonly k: number; set(k: number): void; rest<T>(fn: () => T): T }
  /** 컴퓨터 턱의 필름 다이얼(되감기 · 재생 · 소리) */
  knobs: Knobs
  /** 처음 둘러볼 때 카메라가 맞출 상자(세계 좌표) */
  overview: THREE.Box3
  /** 실사 재질이 다 들어왔다(실패한 것은 캔버스 결로 남는다) */
  ready: Promise<void>
  dispose(): void
}

const DESK_Y = 74
/** 머그 자리 — 프린터 옆의 전체 이력서 더미를 피해 앞쪽으로 */
/** 전체 이력서 더미 — 한 장 이력서(종이 자리)에서 오른쪽으로 떨어진 거리 */
const STACK_DX = 24.5
const MUG = { x: 72, z: 37 }
/** 뒷벽의 창(구멍) — 가운데 · 크기(cm) */
const WIN = { x: 148, y: 160, w: 54, h: 82 }

function tex(c: HTMLCanvasElement, srgb = true, repeat?: [number, number]) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.anisotropy = 16
  if (repeat) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(...repeat)
  }
  return t
}

function std(color: string | number, roughness = 0.6, metalness = 0, extra: THREE.MeshPhysicalMaterialParameters = {}) {
  return new THREE.MeshPhysicalMaterial({ color, roughness, metalness, ...extra })
}

function mesh(geo: THREE.BufferGeometry, mat: THREE.Material | THREE.Material[], cast = true, receive = true) {
  const m = new THREE.Mesh(geo, mat)
  m.castShadow = cast
  m.receiveShadow = receive
  return m
}

/** 화면 모서리 반지름 — 유리 테(lip)의 구멍 · 페이지가 켜질 구멍 · iframe 모서리가 모두 이 값을 쓴다(어긋나면 모서리로 뒤가 비친다). */
export const SCREEN_R = 1.2
const SCREEN_W = 22.4
export const SCREEN_R_FRAC = SCREEN_R / SCREEN_W

/** 둥근 사각형 꼴(가운데 원점). */
function rounded(w: number, h: number, r: number, cx = 0, cy = 0) {
  const s = new THREE.Shape()
  const x = cx - w / 2
  const y = cy - h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false)
  s.lineTo(x + w, y + h - r)
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false)
  s.lineTo(x + r, y + h)
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false)
  s.lineTo(x, y + r)
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false)
  return s
}

/** 두 둥근 사각형 테두리를 잇는 띠(경사진 우물 벽) — a 는 za, b 는 zb 깊이 */
function loftRing(a: THREE.Shape, b: THREE.Shape, za: number, zb: number, n = 160) {
  const pa = a.getSpacedPoints(n)
  const pb = b.getSpacedPoints(n)
  const pos: number[] = []
  const uv: number[] = []
  for (let i = 0; i <= n; i++) {
    pos.push(pa[i % n].x, pa[i % n].y, za, pb[i % n].x, pb[i % n].y, zb)
    uv.push(i / n, 0, i / n, 1)
  }
  const idx: number[] = []
  for (let i = 0; i < n; i++) {
    const o = i * 2
    idx.push(o, o + 2, o + 1, o + 1, o + 2, o + 3)
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

/** 실제 페이지가 켜질 구멍 — 색 0 · 알파 0 을 그대로 쓴다(앞의 물건은 깊이로 정상적으로 가린다). */
function holeMesh(w: number, h: number, r = 0) {
  const m = new THREE.Mesh(
    r > 0 ? new THREE.ShapeGeometry(rounded(w, h, r), 6) : new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color: 0x000000, transparent: false, opacity: 0, blending: THREE.NoBlending }),
  )
  m.visible = false
  m.renderOrder = 1
  return m
}

/** 미리보기 평면 — 실제 페이지가 켜지면 투명도로 사라진다. */
function previewPlane(w: number, h: number, mat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial, geo?: THREE.BufferGeometry) {
  const m = new THREE.Mesh(geo ?? new THREE.PlaneGeometry(w, h), mat)
  m.receiveShadow = true
  m.renderOrder = 2
  return m
}

/** 접지 그늘(바닥면에 눕힌 알파 얼룩). */
function blob(blobTex: THREE.Texture, w: number, d: number, opacity = 0.55) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, opacity, depthWrite: false, color: 0x000000 }))
  m.rotation.x = -Math.PI / 2
  m.renderOrder = 1
  return m
}

export function buildRoom(): Room {
  const root = new THREE.Group()
  const disposables: { dispose(): void }[] = []
  const keep = <T extends { dispose(): void }>(x: T) => {
    disposables.push(x)
    return x
  }
  const blobTex = keep(tex(drawBlob(), false))
  // 실사 재질(Poly Haven, CC0 — public/textures). 그리는 동안은 캔버스로 만든 결이 먼저 깔리고,
  // 사진이 오면 그 자리에 바꿔 끼운다(room.ready 가 끝나면 엔진이 한 번 다시 그린다).
  const loader = new THREE.TextureLoader()
  const pending: Promise<void>[] = []
  const photo = (url: string, srgb: boolean, set: (t: THREE.Texture) => void, opts: { repeat?: [number, number]; rotation?: number } = {}) => {
    pending.push(
      loader
        .loadAsync(url)
        .then((t) => {
          keep(t)
          t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
          t.anisotropy = 16
          if (opts.repeat || opts.rotation) {
            t.wrapS = t.wrapT = THREE.RepeatWrapping
            if (opts.repeat) t.repeat.set(...opts.repeat)
            if (opts.rotation) {
              t.center.set(0.5, 0.5)
              t.rotation = opts.rotation
            }
          }
          set(t)
        })
        .catch(() => {
          /* 사진을 못 받으면 캔버스 결 그대로 */
        }),
    )
  }

  // ── 방 ────────────────────────────────────────────────────
  const plaster = drawPlaster(512)
  const wallMap = keep(tex(plaster, true, [6, 3]))
  const wallRough = keep(tex(plaster, false, [6, 3]))
  // 벽은 창 자리가 뚫린 판(창 밖 하늘이 그 구멍으로 보인다). UV 는 예전 평면(900 × 360)과 같게 맞춘다
  const wallShape = new THREE.Shape()
  wallShape.moveTo(-450, 0)
  wallShape.lineTo(450, 0)
  wallShape.lineTo(450, 360)
  wallShape.lineTo(-450, 360)
  wallShape.lineTo(-450, 0)
  const opening = new THREE.Path()
  opening.moveTo(WIN.x - WIN.w / 2, WIN.y - WIN.h / 2)
  opening.lineTo(WIN.x - WIN.w / 2, WIN.y + WIN.h / 2)
  opening.lineTo(WIN.x + WIN.w / 2, WIN.y + WIN.h / 2)
  opening.lineTo(WIN.x + WIN.w / 2, WIN.y - WIN.h / 2)
  opening.lineTo(WIN.x - WIN.w / 2, WIN.y - WIN.h / 2)
  wallShape.holes.push(opening)
  const wallGeo = new THREE.ShapeGeometry(wallShape)
  {
    const pos = wallGeo.attributes.position
    const uv = wallGeo.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 450) / 900, pos.getY(i) / 360)
  }
  const wallMat = std('#ece6da', 0.92, 0, { map: wallMap, roughnessMap: wallRough, bumpMap: wallRough, bumpScale: 0.25 })
  // 실사: 칠한 미장벽의 요철(노멀) — 창으로 드는 햇빛이 비스듬히 긁을 때 벽이 진짜 벽처럼 보인다
  photo(
    '/textures/plaster_nor.webp',
    false,
    (t) => {
      wallMat.normalMap = t
      wallMat.normalScale.set(0.45, 0.45)
      wallMat.bumpMap = null
      wallMat.needsUpdate = true
    },
    { repeat: [5, 2] },
  )
  const wall = mesh(wallGeo, wallMat, false, true)
  root.add(wall)
  const floorMap = keep(tex(drawPlanks(1024, 1024), true, [3, 3]))
  const floorMat = std('#ffffff', 0.55, 0, { map: floorMap, clearcoat: 0.25, clearcoatRoughness: 0.4 })
  photo(
    '/textures/floor_diff.webp',
    true,
    (t) => {
      floorMat.map = t
      floorMat.needsUpdate = true
    },
    { repeat: [4.5, 3] },
  )
  photo(
    '/textures/floor_rough.webp',
    false,
    (t) => {
      floorMat.roughnessMap = t
      floorMat.roughness = 1
      floorMat.needsUpdate = true
    },
    { repeat: [4.5, 3] },
  )
  const floor = mesh(new THREE.PlaneGeometry(900, 600), floorMat, false, true)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, 300)
  root.add(floor)
  const base = mesh(new THREE.BoxGeometry(900, 9, 1.6), std('#f1ede4', 0.5), false, true)
  base.position.set(0, 4.5, 0.8)
  root.add(base)
  // 콘센트
  const plate = mesh(new RoundedBoxGeometry(7, 11, 0.8, 2, 0.6), std('#f4f1ea', 0.45))
  plate.position.set(-118, 32, 0.4)
  root.add(plate)

  // ── 책상 ──────────────────────────────────────────────────
  const oak = keep(tex(drawWood(2048, 512, '#c79a6a', '#6e4626', 3), true))
  const deskMat = std('#ffffff', 0.48, 0, { map: oak, clearcoat: 0.35, clearcoatRoughness: 0.32 })
  // 실사 오크 무늬목 — 결이 상판의 긴 쪽으로 흐르게 돌린다
  photo(
    '/textures/oak_diff.webp',
    true,
    (t) => {
      deskMat.map = t
      deskMat.needsUpdate = true
    },
    { repeat: [1.4, 0.55], rotation: Math.PI / 2 },
  )
  photo(
    '/textures/oak_rough.webp',
    false,
    (t) => {
      deskMat.roughnessMap = t
      deskMat.roughness = 0.9
      deskMat.needsUpdate = true
    },
    { repeat: [1.4, 0.55], rotation: Math.PI / 2 },
  )
  const top = mesh(new RoundedBoxGeometry(196, 3.6, 72, 3, 0.8), deskMat)
  top.position.set(0, DESK_Y - 1.8, 38)
  root.add(top)
  const steel = std('#1e1e20', 0.42, 0.65)
  for (const sx of [-1, 1]) {
    for (const z of [8, 68]) {
      const leg = mesh(new THREE.BoxGeometry(3.2, DESK_Y - 3.6, 3.2), steel)
      leg.position.set(sx * 92, (DESK_Y - 3.6) / 2, z)
      root.add(leg)
    }
    const rail = mesh(new THREE.BoxGeometry(3.2, 3.2, 60), steel)
    rail.position.set(sx * 92, 12, 38)
    root.add(rail)
  }
  const apron = mesh(new THREE.BoxGeometry(184, 7, 2), steel)
  apron.position.set(0, DESK_Y - 7, 9)
  root.add(apron)
  // 책상 밑 그늘
  const deskBlob = blob(blobTex, 230, 110, 0.5)
  deskBlob.position.set(0, 0.05, 40)
  root.add(deskBlob)

  const onDesk = (o: THREE.Object3D, x: number, z: number, rotY = 0) => {
    o.position.set(x, DESK_Y, z)
    o.rotation.y = rotY
    root.add(o)
    return o
  }

  // ── 컴퓨터(포트폴리오 · 필름) ──────────────────────────────
  const beige = std('#dcd4c3', 0.62, 0, { clearcoat: 0.15, clearcoatRoughness: 0.5, sheen: 0.3, sheenRoughness: 0.8, sheenColor: new THREE.Color('#ffffff') })
  const beigeDark = std('#c9c0ad', 0.66)
  const computer = new THREE.Group()
  const CW = 33
  const CH = 37
  const CD = 31
  const footH = 1.4
  // 앞 껍데기(얕고 각진 얼굴) + 뒤 케이스(살짝 작고 둥근) — 둘 사이에 가는 이음매 홈이 생긴다
  const FD = 9
  // 화면 자리(앞판 구멍 · 우물)는 아래에서 잰다 — 앞판은 그 구멍이 뚫린 한 장의 판
  const SW = SCREEN_W
  const SH = 16.8
  const scrY = footH + CH - 5 - SH / 2
  const front = CD / 2
  const faceY = footH + CH / 2
  const HOLE_W = SW + 3.8
  const HOLE_H = SH + 3.8
  const BV = 0.9
  const faceShape = rounded(CW - BV * 2, CH - BV * 2, 1.8)
  faceShape.holes.push(rounded(HOLE_W, HOLE_H, 2.6, 0, scrY - faceY) as unknown as THREE.Path)
  const body = mesh(new THREE.ExtrudeGeometry(faceShape, { depth: FD - BV * 2, bevelEnabled: true, bevelThickness: BV, bevelSize: BV, bevelSegments: 4, curveSegments: 20 }), beige)
  body.position.set(0, faceY, front - FD + BV)
  computer.add(body)
  const rear = mesh(new RoundedBoxGeometry(CW - 1.1, CH - 1.3, CD - FD + 1, 6, 2.6), beige)
  rear.position.set(0, footH + (CH - 1.3) / 2 + 0.15, -FD / 2 + 0.5)
  computer.add(rear)
  const seam = mesh(new RoundedBoxGeometry(CW - 1.6, CH - 1.8, 0.8, 3, 0.6), std('#4a4339', 0.9), false, false)
  seam.position.set(0, footH + CH / 2 - 0.2, CD / 2 - FD - 0.1)
  computer.add(seam)
  const foot = mesh(new RoundedBoxGeometry(CW - 5, footH + 0.4, CD - 7, 2, 0.5), beigeDark)
  foot.position.y = footH / 2
  computer.add(foot)
  // 화면 우물: 앞판 구멍 가장자리에서 안쪽으로 비스듬히 내려가 화면에 닿는 벽 — 브라운관이 케이스 속에 앉아 보인다
  const RECESS = 1.8
  const wellOuter = rounded(HOLE_W, HOLE_H, 2.6)
  const wellInner = rounded(SW + 1.4, SH + 1.4, SCREEN_R + 0.7)
  const bezel = mesh(loftRing(wellOuter, wellInner, 0, -RECESS), std('#d3cab7', 0.7, 0, { side: THREE.DoubleSide }), false, true)
  bezel.position.set(0, scrY, front + 0.02)
  computer.add(bezel)
  // 화면 둘레의 어두운 입술(유리를 쥔 고무 테)
  const lipShape = rounded(SW + 1.4, SH + 1.4, SCREEN_R + 0.7)
  lipShape.holes.push(rounded(SW, SH, SCREEN_R) as unknown as THREE.Path)
  const lip = mesh(new THREE.ShapeGeometry(lipShape, 12), std('#141312', 0.75), false, false)
  lip.position.set(0, scrY, front - RECESS + 0.03)
  computer.add(lip)
  // 화면 유리 — 살짝 볼록한 브라운관
  const glassGeo = new THREE.PlaneGeometry(SW, SH, 24, 18)
  {
    const p = glassGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / (SW / 2)
      const y = p.getY(i) / (SH / 2)
      p.setZ(i, 0.55 * (1 - 0.55 * x * x) * (1 - 0.55 * y * y))
    }
    glassGeo.computeVertexNormals()
  }
  const screenCanvas = document.createElement('canvas')
  const screenTex = keep(tex(screenCanvas))
  const screenMat = new THREE.MeshPhysicalMaterial({
    color: '#0b0c0c',
    roughness: 0.12,
    metalness: 0,
    clearcoat: 1,
    clearcoatRoughness: 0.06,
    emissive: '#ffffff',
    emissiveMap: screenTex,
    emissiveIntensity: 0.9,
    transparent: true,
  })
  const screenAnchor = new THREE.Object3D()
  screenAnchor.position.set(0, scrY, front - RECESS + 0.1)
  computer.add(screenAnchor)
  const screenPreview = previewPlane(SW, SH, screenMat, glassGeo)
  screenAnchor.add(screenPreview)
  const screenHole = holeMesh(SW, SH, SCREEN_R)
  screenAnchor.add(screenHole)
  // 턱: 디스크 드라이브(테 · 틈 · 배출 구멍) · 필름 다이얼 · 표식
  const driveY = footH + 7.6
  const driveX = CW * 0.22
  const driveRim = mesh(new RoundedBoxGeometry(11.2, 2.2, 0.5, 3, 0.5), beigeDark, false, true)
  driveRim.position.set(driveX, driveY, front + 0.05)
  computer.add(driveRim)
  const slot = mesh(new RoundedBoxGeometry(9.6, 0.7, 0.8, 2, 0.3), std('#0d0d0d', 0.85), false, false)
  slot.position.set(driveX, driveY + 0.2, front + 0.12)
  computer.add(slot)
  const pin = mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.4, 12), std('#1a1a1a', 0.8), false, false)
  pin.rotation.x = Math.PI / 2
  pin.position.set(driveX + 4.3, driveY - 0.55, front + 0.2)
  computer.add(pin)
  // 아래 턱의 가로 홈(통풍) — 오른쪽 아래
  for (let i = 0; i < 4; i++) {
    const g = mesh(new RoundedBoxGeometry(8.5, 0.32, 0.4, 1, 0.14), std('#3a342c', 0.9), false, false)
    g.position.set(driveX, footH + 2.4 + i * 0.85, front + 0.02)
    computer.add(g)
  }
  const knobs = buildKnobs(4.6)
  knobs.root.position.set(-CW / 2 + 8.2, footH + 8.2, front + 0.02)
  computer.add(knobs.root)
  const badge = mesh(new RoundedBoxGeometry(1.3, 1.3, 0.3, 2, 0.28), std('#b4532f', 0.35, 0, { clearcoat: 0.8 }), false, false)
  badge.position.set(driveX + 4.7, driveY + 2.9, front + 0.12)
  computer.add(badge)
  // 옆면 통풍 홈 · 윗면 손잡이 홈
  for (let i = 0; i < 7; i++) {
    // 옆면에 파인 홈 — 판 밖으로 내밀지 않고 얕게 박힌다
    const v = mesh(new RoundedBoxGeometry(0.4, 0.45, 9, 1, 0.18), std('#9d9482', 0.85), false, false)
    v.position.set((CW - 1.1) / 2 - 0.14, footH + CH - 11 - i * 1.6, -3.5)
    computer.add(v)
  }
  const handle = mesh(new RoundedBoxGeometry(14, 0.6, 2.6, 2, 0.28), std('#2a2824', 0.8), false, false)
  handle.position.set(0, footH + CH - 1.15 + 0.02, -CD / 2 + 5)
  computer.add(handle)
  onDesk(computer, -36, 33, 0.2)
  const compBlob = blob(blobTex, 50, 46, 0.6)
  compBlob.position.set(-36, DESK_Y + 0.06, 34)
  root.add(compBlob)

  // ── 키보드 · 마우스 · 선 ────────────────────────────────────
  const keyboard = new THREE.Group()
  const kb = mesh(new RoundedBoxGeometry(36, 2.2, 13, 3, 0.8), beige)
  kb.position.y = 1.1
  kb.rotation.x = 0.04
  keyboard.add(kb)
  const capGeo = new RoundedBoxGeometry(1.7, 1.1, 1.7, 2, 0.3)
  const capMat = std('#e6dfd0', 0.55)
  const caps: THREE.Matrix4[] = []
  const capColors: THREE.Color[] = []
  const m4 = new THREE.Matrix4()
  for (let row = 0; row < 4; row++) {
    for (let col = 0; col < 14; col++) {
      const x = -15.4 + col * 2.36 + row * 0.5
      if (x > 16) continue
      caps.push(m4.clone().makeTranslation(x, 2.6 + row * 0.08, -4.4 + row * 2.3))
      capColors.push(new THREE.Color(col === 0 || col === 13 || (row === 3 && col > 11) ? '#b8af9c' : '#e6dfd0'))
    }
  }
  const space = m4.clone().compose(new THREE.Vector3(0, 2.92, 4.9), new THREE.Quaternion(), new THREE.Vector3(8, 1, 1))
  caps.push(space)
  capColors.push(new THREE.Color('#e6dfd0'))
  const capMesh = new THREE.InstancedMesh(capGeo, capMat, caps.length)
  caps.forEach((mx, i) => {
    capMesh.setMatrixAt(i, mx)
    capMesh.setColorAt(i, capColors[i])
  })
  capMesh.castShadow = true
  capMesh.receiveShadow = true
  keyboard.add(capMesh)
  onDesk(keyboard, -30, 62, 0.1)
  const kbBlob = blob(blobTex, 44, 20, 0.5)
  kbBlob.position.set(-30, DESK_Y + 0.06, 62)
  root.add(kbBlob)

  const mouse = new THREE.Group()
  const mb = mesh(new RoundedBoxGeometry(5.6, 2.6, 9, 4, 1.25), beige)
  mb.position.y = 1.3
  mouse.add(mb)
  const btn = mesh(new THREE.BoxGeometry(5.2, 0.12, 0.12), std('#9c9384', 0.7), false, false)
  btn.position.set(0, 2.62, -1.4)
  mouse.add(btn)
  onDesk(mouse, -2, 63, -0.12)
  const mBlob = blob(blobTex, 10, 14, 0.5)
  mBlob.position.set(-2, DESK_Y + 0.06, 63)
  root.add(mBlob)
  const cableMat = std('#cfc7b6', 0.7)
  const cable = (pts: [number, number, number][]) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)))
    root.add(mesh(new THREE.TubeGeometry(curve, 64, 0.32, 8), cableMat))
  }
  cable([
    [-30, DESK_Y + 1.2, 55.5],
    [-31, DESK_Y + 0.4, 51],
    [-34, DESK_Y + 0.35, 49],
    [-38, DESK_Y + 0.4, 48],
    [-40, DESK_Y + 1.5, 47],
  ])
  cable([
    [-2.4, DESK_Y + 1, 58.5],
    [-3, DESK_Y + 0.35, 54],
    [-8, DESK_Y + 0.35, 51],
    [-14, DESK_Y + 0.35, 52],
    [-18, DESK_Y + 0.35, 56.5],
    [-22, DESK_Y + 1.6, 57],
  ])

  // ── 책 더미 ──────────────────────────────────────────────
  const books = new THREE.Group()
  const bookSpecs: [number, number, number, string, number][] = [
    [24, 3.2, 17, '#3c4a5c', 0],
    [22, 2.6, 15.5, '#b4532f', 0.08],
    [20, 3.4, 14, '#e2d9c6', -0.06],
  ]
  let by = 0
  for (const [w, h, d, color, ry] of bookSpecs) {
    const b = new THREE.Group()
    const cover = mesh(new RoundedBoxGeometry(w, h, d, 2, 0.3), std(color, 0.7))
    b.add(cover)
    const pages = mesh(new THREE.BoxGeometry(w - 0.6, h - 0.8, d - 0.6), std('#f3eee2', 0.85))
    pages.position.x = 0.4
    b.add(pages)
    b.position.y = by + h / 2
    b.rotation.y = ry
    by += h
    books.add(b)
  }
  onDesk(books, 2, 16, 0.12)
  const bBlob = blob(blobTex, 34, 26, 0.5)
  bBlob.position.set(2, DESK_Y + 0.06, 16)
  root.add(bBlob)

  // ── 이력서(종이 더미) ──────────────────────────────────────
  const PW = 21
  const PH = 29.7
  const paperMat = std('#f7f5ef', 0.88, 0, { sheen: 0.3, sheenRoughness: 0.9 })
  const PAPER_DAY = new THREE.Color('#f7f5ef')
  const PAPER_NIGHT = new THREE.Color('#2b2722')
  const paperStack = new THREE.Group()
  // 종이는 처음엔 프린터 속에 있다 — feed 가 프린터 출구에서 책상 자리까지 움직인다(printer.set)
  const feed = new THREE.Group()
  paperStack.add(feed)
  // 한 장 이력서 — 종이 한 장(그 위에 인쇄면)
  {
    const sheet = mesh(new THREE.PlaneGeometry(PW, PH), paperMat, false, true)
    sheet.rotation.x = -Math.PI / 2
    sheet.position.y = 0.05
    feed.add(sheet)
  }
  const paperAnchor = new THREE.Object3D()
  paperAnchor.rotation.x = -Math.PI / 2
  paperAnchor.position.y = 0.16
  feed.add(paperAnchor)
  const paperCanvas = document.createElement('canvas')
  const paperTex = keep(tex(paperCanvas))
  const paperGeo = new THREE.PlaneGeometry(PW, PH, 10, 14)
  {
    // 오른쪽 아래 모서리가 살짝 들린 종이
    const p = paperGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const u = (p.getX(i) / PW + 0.5) * 1
      const v = 1 - (p.getY(i) / PH + 0.5)
      p.setZ(i, Math.pow(Math.max(0, u + v - 1.35), 2) * 2.4)
    }
    paperGeo.computeVertexNormals()
  }
  // 프린터 출구보다 뒤(속)에 있는 종이는 그리지 않는다 — 나오는 만큼만 보인다
  const PRINTER = { x: 34, z: 13, w: 32, d: 20, h: 9.5 }
  const slotZ = PRINTER.z + PRINTER.d / 2
  const slotClip = new THREE.Plane(new THREE.Vector3(0, 0, 1), -(slotZ - 0.2))
  paperMat.clippingPlanes = [slotClip]
  paperMat.clipShadows = true
  const paperPreview = previewPlane(PW, PH, std('#ffffff', 0.86, 0, { map: paperTex, transparent: true, clippingPlanes: [slotClip], clipShadows: true }), paperGeo)
  paperPreview.castShadow = true
  paperAnchor.add(paperPreview)
  const paperHole = holeMesh(PW, PH)
  paperHole.position.z = 0.02
  paperAnchor.add(paperHole)
  // 종이 옆 책상 위의 펜(종이 가장자리에 걸치지 않게 — 실제 페이지가 켜져도 가리지 않는다)
  const pen = new THREE.Group()
  const barrel = mesh(new THREE.CylinderGeometry(0.45, 0.45, 13.5, 16), std('#1c1d22', 0.35, 0.2))
  barrel.rotation.z = Math.PI / 2
  pen.add(barrel)
  const tip = mesh(new THREE.ConeGeometry(0.45, 1.6, 16), std('#c8c8c8', 0.25, 1))
  tip.rotation.z = -Math.PI / 2
  tip.position.x = 7.5
  pen.add(tip)
  const clip = mesh(new THREE.BoxGeometry(4, 0.12, 0.3), std('#c8c8c8', 0.25, 1))
  clip.position.set(-4, 0.5, 0)
  pen.add(clip)
  pen.position.set(-15.5, 0.62, 8)
  pen.rotation.y = 1.25
  paperStack.add(pen)
  onDesk(paperStack, 30, 50, -0.16)
  // 펜은 처음부터 책상에 — 종이와 따로 둔다(자리는 그대로)
  paperStack.updateMatrixWorld(true)
  root.attach(pen)
  const pBlob = blob(blobTex, 30, 38, 0.22)
  pBlob.position.set(30, DESK_Y + 0.04, 50)
  root.add(pBlob)
  const pBlobMat = pBlob.material as THREE.MeshBasicMaterial

  // ── 프린터(이력서) — 컴퓨터와 같은 베이지. 뒤에 종이 받침, 앞 출구로 이력서가 밀려 나온다 ─────
  const printer = new THREE.Group()
  const prBody = mesh(new RoundedBoxGeometry(PRINTER.w, PRINTER.h - 1.2, PRINTER.d, 4, 1.4), beige)
  prBody.position.y = (PRINTER.h - 1.2) / 2 + 0.6
  printer.add(prBody)
  const prFoot = mesh(new RoundedBoxGeometry(PRINTER.w - 3, 1.2, PRINTER.d - 3, 2, 0.4), beigeDark)
  prFoot.position.y = 0.6
  printer.add(prFoot)
  // 위 뚜껑의 이음매 · 오른쪽 조작부(버튼 둘 · 상태 등)
  const prSeam = mesh(new THREE.BoxGeometry(PRINTER.w - 2.4, 0.18, 0.25), std('#8f8676', 0.7), false, false)
  prSeam.position.set(0, PRINTER.h - 2.2, PRINTER.d / 2 - 4)
  printer.add(prSeam)
  const prPanel = mesh(new RoundedBoxGeometry(8, 0.5, 5, 2, 0.2), beigeDark, false, true)
  prPanel.position.set(PRINTER.w / 2 - 6, PRINTER.h - 0.55, PRINTER.d / 2 - 4.2)
  printer.add(prPanel)
  for (const dx of [-1.8, 0.6]) {
    const b = mesh(new THREE.CylinderGeometry(0.75, 0.75, 0.5, 20), std('#e9e3d6', 0.5), false, true)
    b.position.set(PRINTER.w / 2 - 6 + dx, PRINTER.h - 0.2, PRINTER.d / 2 - 4.2)
    printer.add(b)
  }
  const prLedMat = new THREE.MeshBasicMaterial({ color: '#3a3a32', toneMapped: false })
  const prLed = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.3, 12), prLedMat)
  prLed.position.set(PRINTER.w / 2 - 3, PRINTER.h - 0.2, PRINTER.d / 2 - 4.2)
  printer.add(prLed)
  // 앞 출구: 어두운 틈 + 아래로 내민 받침
  const prSlot = mesh(new THREE.BoxGeometry(PW + 2, 1.1, 0.4), std('#1f1d1a', 0.8), false, false)
  prSlot.position.set(0, 4.2, PRINTER.d / 2 + 0.02)
  printer.add(prSlot)
  const prTray = mesh(new RoundedBoxGeometry(PW + 3, 0.5, 7, 2, 0.2), beigeDark)
  prTray.position.set(0, 2.2, PRINTER.d / 2 + 3)
  prTray.rotation.x = 0.12
  printer.add(prTray)
  // 뒤의 종이 받침(비스듬히 선 판)과 거기 꽂힌 빈 종이
  const prRest = mesh(new RoundedBoxGeometry(PW + 3, 13, 0.6, 2, 0.25), beigeDark)
  prRest.position.set(0, PRINTER.h + 3.5, -PRINTER.d / 2 + 2)
  prRest.rotation.x = -0.42
  printer.add(prRest)
  const prBlank = mesh(new THREE.PlaneGeometry(PW, 12), paperMat.clone(), false, true)
  ;(prBlank.material as THREE.MeshPhysicalMaterial).clippingPlanes = null
  prBlank.position.set(0, PRINTER.h + 4.2, -PRINTER.d / 2 + 2.45)
  prBlank.rotation.x = -0.42
  printer.add(prBlank)
  onDesk(printer, PRINTER.x, PRINTER.z, 0)
  const prBlob = blob(blobTex, PRINTER.w + 8, PRINTER.d + 8, 0.45)
  prBlob.position.set(PRINTER.x, DESK_Y + 0.04, PRINTER.z)
  root.add(prBlob)

  // 출력 경로: 프린터 속(출구 뒤) → 출구에서 거의 다 나옴 → 책상의 제자리로 미끄러져 앉음
  const restInv = paperStack.matrixWorld.clone().invert()
  const SLOT_Y = DESK_Y + 4.3
  const pIn = new THREE.Vector3(PRINTER.x, SLOT_Y, slotZ - PH / 2 - 1)
  const pOut = new THREE.Vector3(PRINTER.x, SLOT_Y - 1.4, slotZ + PH / 2 - 4)
  const pRest = new THREE.Vector3().setFromMatrixPosition(paperStack.matrixWorld)
  const qRest = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(paperStack.matrixWorld))
  const qFlat = new THREE.Quaternion()
  const qDroop = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.06, 0, 0))
  const wPos = new THREE.Vector3()
  const wQuat = new THREE.Quaternion()
  const wMat = new THREE.Matrix4()
  const one = new THREE.Vector3(1, 1, 1)
  const ease = (t: number) => t * t * (3 - 2 * t)
  let printK = 1
  const printerApi = {
    pick: [prBody, prRest, prBlank, prTray] as THREE.Object3D[],
    get k() {
      return printK
    },
    /** 0 = 프린터 속(안 보임), 1 = 책상 제자리. 그 사이는 출력 중 */
    set(k: number) {
      printK = Math.min(1, Math.max(0, k))
      const a = Math.min(1, printK / 0.7)
      const b = Math.max(0, (printK - 0.7) / 0.3)
      if (printK < 0.7) {
        wPos.lerpVectors(pIn, pOut, a)
        wQuat.slerpQuaternions(qFlat, qDroop, a)
      } else {
        const e = ease(b)
        wPos.lerpVectors(pOut, pRest, e)
        wPos.y += Math.sin(Math.PI * e) * 0.8
        wQuat.slerpQuaternions(qDroop, qRest, e)
      }
      wMat.compose(wPos, wQuat, one).premultiply(restInv)
      wMat.decompose(feed.position, feed.quaternion, feed.scale)
      feed.visible = printK > 0.001
      pBlobMat.opacity = 0.22 * ease(b)
      // 출력 중엔 프린터가 잘게 떨고, 상태 등이 깜빡인다
      const busy = printK > 0 && printK < 0.72
      printer.position.y = DESK_Y + (busy ? Math.sin(printK * 260) * 0.05 : 0)
      prLedMat.color.set(busy ? (Math.sin(printK * 90) > 0 ? '#7dff9e' : '#2f6b3c') : printK >= 1 ? '#5fd17f' : '#3a3a32')
    },
    /** 제자리에 놓였다고 치고 fn 을 잰다(카메라가 다가갈 자리는 종이가 앉을 자리) */
    rest<T>(fn: () => T): T {
      const k = printK
      this.set(1)
      feed.updateMatrixWorld(true)
      const out = fn()
      this.set(k)
      feed.updateMatrixWorld(true)
      return out
    },
  }

  // ── 전체 이력서 — 이미 뽑혀 프린터 옆에 쌓여 있다(누르면 /resume). 집게로 묶은 몇 장 ─────
  const stackMat = std('#f7f5ef', 0.88, 0, { sheen: 0.3, sheenRoughness: 0.9 })
  const stackCanvas = document.createElement('canvas')
  const stackTex = keep(tex(stackCanvas))
  const stackTopMat = std('#f4f1ea', 0.86, 0, { map: stackTex })
  const fullStack = new THREE.Group()
  const stackPick: THREE.Object3D[] = []
  for (let i = 0; i < 5; i++) {
    const top = i === 4
    const sh = mesh(new THREE.PlaneGeometry(PW, PH), top ? stackTopMat : stackMat, false, true)
    sh.rotation.x = -Math.PI / 2
    sh.rotation.z = top ? 0 : (((i * 37) % 7) - 3) * 0.012
    sh.position.set((((i * 13) % 5) - 2) * 0.12, 0.05 + i * 0.06, (((i * 7) % 5) - 2) * 0.1)
    fullStack.add(sh)
    stackPick.push(sh)
  }
  // 왼쪽 위 집게(바인더 클립)
  const clipMat = std('#1c1d22', 0.35, 0.6)
  const clipBody = mesh(new THREE.BoxGeometry(3.4, 0.5, 1.6), clipMat)
  clipBody.position.set(-PW / 2 + 4, 0.55, -PH / 2 + 0.5)
  fullStack.add(clipBody)
  const wireMat = std('#c8c8c8', 0.25, 1)
  for (const dx of [-1.1, 1.1]) {
    const w = mesh(new THREE.TorusGeometry(0.9, 0.09, 6, 16, Math.PI), wireMat, false, false)
    w.rotation.set(-0.5, 0, 0)
    w.position.set(-PW / 2 + 4 + dx, 0.85, -PH / 2 + 0.1)
    w.scale.set(0.5, 1, 1)
    fullStack.add(w)
  }
  stackPick.push(clipBody)
  // 뽑혀 나올 한 장 이력서의 바로 오른쪽 — 다가가면 두 장이 나란히 보인다
  const STACK = { x: 30 + STACK_DX * Math.cos(-0.16), z: 50 - STACK_DX * Math.sin(-0.16) - 1, ry: -0.08 }
  onDesk(fullStack, STACK.x, STACK.z, STACK.ry)
  for (const o of stackPick) o.userData.action = 'stack'
  const sBlob = blob(blobTex, PW + 8, PH + 8, 0.28)
  sBlob.position.set(STACK.x, DESK_Y + 0.04, STACK.z)
  sBlob.rotation.z = STACK.ry
  root.add(sBlob)

  // ── 클립보드(스킬) — 벽에 기대 세웠다 ───────────────────────
  const clipboard = new THREE.Group()
  const BW = 23
  const BH = 32
  const board = mesh(new RoundedBoxGeometry(BW, BH, 0.5, 2, 0.8), std('#8a6440', 0.6, 0, { map: keep(tex(drawWood(512, 512, '#9a7048', '#5a3a1e', 19))) }))
  board.position.y = BH / 2
  clipboard.add(board)
  const CPW = 21
  const CPH = 27.5
  const clipAnchor = new THREE.Object3D()
  clipAnchor.position.set(0, BH / 2 - 1.6, 0.3)
  clipboard.add(clipAnchor)
  const clipCanvas = document.createElement('canvas')
  const clipTex = keep(tex(clipCanvas))
  const clipPreview = previewPlane(CPW, CPH, std('#ffffff', 0.86, 0, { map: clipTex, transparent: true }))
  clipAnchor.add(clipPreview)
  const clipHole = holeMesh(CPW, CPH)
  clipHole.position.z = 0.02
  clipAnchor.add(clipHole)
  const chrome = std('#d9d9d9', 0.22, 1)
  const clamp = mesh(new RoundedBoxGeometry(10, 3.4, 1.4, 2, 0.5), chrome)
  clamp.position.set(0, BH - 2.6, 0.7)
  clipboard.add(clamp)
  const spring = mesh(new THREE.CylinderGeometry(0.7, 0.7, 7, 16), chrome)
  spring.rotation.z = Math.PI / 2
  spring.position.set(0, BH - 1.2, 1.3)
  clipboard.add(spring)
  onDesk(clipboard, -78, 9.5, 0.12)
  clipboard.rotation.order = 'YXZ'
  clipboard.rotation.x = -0.24
  const cbBlob = blob(blobTex, 30, 10, 0.5)
  cbBlob.position.set(-78, DESK_Y + 0.05, 9)
  root.add(cbBlob)

  // ── 스탠드 ───────────────────────────────────────────────
  // 진짜 관절 스탠드처럼 움직인다: 받침 위 회전판(yaw) → 아래팔(어깨 경첩) → 위팔(팔꿈치 경첩) → 갓(손목).
  // 팔은 두 가닥 막대 + 스프링, 경첩은 굵은 축. 자세는 lampRig.pose(yaw, r, h) 가 두 마디 IK 로 잡는다
  // (r · h = 어깨에서 손목까지의 수평 · 수직 거리). 갓이 어디를 비출지는 엔진이 손목에서 따로 돌린다.
  const lampMat = std('#22262a', 0.4, 0.55)
  const lampSteel = std('#9aa0a6', 0.32, 0.9)
  const lamp = new THREE.Group()
  const lbase = mesh(new THREE.CylinderGeometry(7, 7.6, 2.4, 40), lampMat)
  lbase.position.y = 1.2
  lamp.add(lbase)
  const L1 = 39
  const L2 = 32
  const yawJ = new THREE.Group()
  yawJ.position.y = 2.4
  lamp.add(yawJ)
  const turn = mesh(new THREE.CylinderGeometry(2.4, 2.9, 2.2, 28), lampMat)
  turn.position.y = 1.1
  yawJ.add(turn)
  const SHOULDER_Y = 2.4 + 3.4
  const hingeAxis = (parent: THREE.Object3D, r = 1.45) => {
    const h = mesh(new THREE.CylinderGeometry(r, r, 3.4, 22), lampMat)
    h.rotation.x = Math.PI / 2
    parent.add(h)
    for (const z of [-1.85, 1.85]) {
      const cap = mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.4, 16), lampSteel)
      cap.rotation.x = Math.PI / 2
      cap.position.z = z
      parent.add(cap)
    }
  }
  const twinRod = (parent: THREE.Object3D, len: number) => {
    for (const z of [-1.1, 1.1]) {
      const rod = mesh(new THREE.CylinderGeometry(0.42, 0.42, len, 10), lampMat)
      rod.position.set(0, len / 2, z)
      parent.add(rod)
    }
  }
  // 팔 뒤쪽의 인장 스프링(실제 스탠드가 자세를 버티는 장치)
  const lampSpring = (parent: THREE.Object3D, from: number, to: number) => {
    const turns = 22
    const pts: THREE.Vector3[] = []
    for (let i = 0; i <= turns * 12; i++) {
      const t = i / (turns * 12)
      const ang = t * turns * Math.PI * 2
      pts.push(new THREE.Vector3(-2.1 + Math.cos(ang) * 0.48, from + (to - from) * t, Math.sin(ang) * 0.48))
    }
    const coil = mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 12, 0.12, 5), lampSteel, true, false)
    parent.add(coil)
  }
  const shoulder = new THREE.Group()
  shoulder.position.y = SHOULDER_Y - 2.4
  yawJ.add(shoulder)
  hingeAxis(shoulder, 1.7)
  twinRod(shoulder, L1)
  lampSpring(shoulder, L1 * 0.12, L1 * 0.62)
  const elbow = new THREE.Group()
  elbow.position.y = L1
  shoulder.add(elbow)
  hingeAxis(elbow)
  twinRod(elbow, L2)
  lampSpring(elbow, L2 * 0.1, L2 * 0.55)
  const wrist = new THREE.Group()
  wrist.position.y = L2
  elbow.add(wrist)
  hingeAxis(wrist, 1.2)
  // 갓: 아래 · 앞을 향한 원뿔(열린 갓, 안쪽은 밝은 흰 칠)
  const head = new THREE.Group()
  const shadePts = [new THREE.Vector2(1.2, 4.5), new THREE.Vector2(2.6, 3.6), new THREE.Vector2(4.6, 1), new THREE.Vector2(7.6, -3.8), new THREE.Vector2(7.8, -4.2)]
  const shade = mesh(new THREE.LatheGeometry(shadePts, 48), std('#22262a', 0.4, 0.55, { side: THREE.DoubleSide }))
  head.add(shade)
  const inner = mesh(
    new THREE.LatheGeometry(
      shadePts.map((p) => new THREE.Vector2(p.x - 0.3, p.y - 0.15)),
      48,
    ),
    std('#f3efe6', 0.5, 0, { side: THREE.DoubleSide }),
    false,
    false,
  )
  head.add(inner)
  const bulbMat = new THREE.MeshStandardMaterial({ color: '#fff6e5', emissive: '#ffd9a0', emissiveIntensity: 0.15, roughness: 0.3 })
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(2.1, 20, 16), bulbMat)
  bulb.position.y = -1.2
  head.add(bulb)
  wrist.add(head)
  const lampHead = new THREE.Object3D()
  lampHead.position.set(0, -2, 0)
  head.add(lampHead)
  const lampRig = {
    root: lamp,
    head,
    shoulderY: SHOULDER_Y,
    reach: L1 + L2,
    /** yaw(라디안) · 어깨→손목 수평 r · 수직 h(cm) — 팔꿈치는 위로 접힌다 */
    pose(yaw: number, r: number, h: number) {
      yawJ.rotation.y = yaw
      const D = Math.min(L1 + L2 - 0.8, Math.max(Math.abs(L1 - L2) + 3, Math.hypot(r, h)))
      const a = Math.atan2(r, h)
      const b = Math.acos(THREE.MathUtils.clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D), -1, 1))
      const g = Math.acos(THREE.MathUtils.clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2), -1, 1))
      shoulder.rotation.z = -(a - b)
      elbow.rotation.z = -(Math.PI - g)
    },
  }
  onDesk(lamp, 82, 20, 0)
  const lampTarget = new THREE.Object3D()
  lampTarget.position.set(30, DESK_Y, 48)
  root.add(lampTarget)
  const lBlob = blob(blobTex, 22, 22, 0.55)
  lBlob.position.set(82, DESK_Y + 0.06, 20)
  root.add(lBlob)

  // ── 머그 ─────────────────────────────────────────────────
  const mug = new THREE.Group()
  const mugPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(3.6, 0),
    new THREE.Vector2(3.9, 0.4),
    new THREE.Vector2(4, 9),
    new THREE.Vector2(3.6, 9),
    new THREE.Vector2(3.5, 1),
    new THREE.Vector2(0, 1),
  ]
  const ceramic = std('#f1ece2', 0.28, 0, { clearcoat: 0.6, clearcoatRoughness: 0.15 })
  mug.add(mesh(new THREE.LatheGeometry(mugPts, 40), ceramic))
  const coffee = mesh(new THREE.CircleGeometry(3.5, 32), std('#2b1a10', 0.15, 0, { clearcoat: 1 }), false, false)
  coffee.rotation.x = -Math.PI / 2
  coffee.position.y = 7.6
  mug.add(coffee)
  const handleM = mesh(new THREE.TorusGeometry(2.3, 0.55, 12, 24, Math.PI), ceramic)
  handleM.rotation.z = -Math.PI / 2
  handleM.position.set(4, 4.6, 0)
  mug.add(handleM)
  onDesk(mug, MUG.x, MUG.z, -0.6)
  const steam = buildSteam(new THREE.Vector3(MUG.x, DESK_Y + 7.7, MUG.z))
  root.add(steam.mesh)
  const mgBlob = blob(blobTex, 13, 13, 0.6)
  mgBlob.position.set(MUG.x, DESK_Y + 0.06, MUG.z)
  root.add(mgBlob)

  // ── 화분(산세베리아) ───────────────────────────────────────
  const plant = new THREE.Group()
  const potPts = [new THREE.Vector2(0, 0), new THREE.Vector2(5, 0), new THREE.Vector2(6.2, 11), new THREE.Vector2(5.8, 11), new THREE.Vector2(5.6, 10), new THREE.Vector2(0, 10)]
  plant.add(mesh(new THREE.LatheGeometry(potPts, 36), std('#c46f4a', 0.75)))
  const soil = mesh(new THREE.CircleGeometry(5.7, 24), std('#3a2a1e', 0.95), false, true)
  soil.rotation.x = -Math.PI / 2
  soil.position.y = 10.2
  plant.add(soil)
  const leafMat = std('#4f7a45', 0.55, 0, { side: THREE.DoubleSide })
  let seed = 3
  const pr = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 9; i++) {
    const hgt = 18 + ((i * 37) % 13)
    const s = new THREE.Shape()
    s.moveTo(-1.4, 0)
    s.quadraticCurveTo(-2.2, hgt * 0.5, 0, hgt)
    s.quadraticCurveTo(2.2, hgt * 0.5, 1.4, 0)
    s.lineTo(-1.4, 0)
    const leaf = mesh(new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelEnabled: false, curveSegments: 10 }), leafMat)
    const a = (i / 9) * Math.PI * 2 + pr() * 0.3
    leaf.position.set(Math.cos(a) * 2.2, 10, Math.sin(a) * 2.2)
    leaf.rotation.set(Math.sin(a) * 0.18, -a, Math.cos(a) * 0.18)
    plant.add(leaf)
  }
  onDesk(plant, 86, 55, 0)
  const plBlob = blob(blobTex, 18, 18, 0.6)
  plBlob.position.set(86, DESK_Y + 0.06, 55)
  root.add(plBlob)

  // ── 벽: 간트 포스터(프로젝트) ───────────────────────────────
  const GW = 112
  const GH = 63
  const poster = new THREE.Group()
  const frameDepth = 2.4
  const fw = GW + 2 * 6 + 2 * 2.2
  const fh = GH + 2 * 6 + 2 * 2.2
  const frameShape = rounded(fw, fh, 0.6)
  frameShape.holes.push(rounded(fw - 4.4, fh - 4.4, 0.2) as unknown as THREE.Path)
  const frame = mesh(
    new THREE.ExtrudeGeometry(frameShape, { depth: frameDepth, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 2 }),
    std('#1b1b1d', 0.35, 0.6),
  )
  poster.add(frame)
  const mat = mesh(new THREE.PlaneGeometry(fw - 4.4, fh - 4.4), std('#f4f2ec', 0.9), false, true)
  mat.position.z = 0.6
  poster.add(mat)
  const posterAnchor = new THREE.Object3D()
  posterAnchor.position.z = 0.7
  poster.add(posterAnchor)
  const posterCanvas = document.createElement('canvas')
  const posterTex = keep(tex(posterCanvas))
  const posterPreview = previewPlane(GW, GH, std('#ffffff', 0.8, 0, { map: posterTex, transparent: true }))
  posterAnchor.add(posterPreview)
  const posterHole = holeMesh(GW, GH)
  posterHole.position.z = 0.02
  posterAnchor.add(posterHole)
  // 유리(아주 옅은 반사)
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(fw - 4.4, fh - 4.4),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transmission: 0, transparent: true, opacity: 0.06, metalness: 0, envMapIntensity: 2.5 }),
  )
  glass.position.z = frameDepth + 0.1
  glass.renderOrder = 3
  poster.add(glass)
  poster.position.set(-40, 166, 0.4)
  root.add(poster)

  // ── 벽: 코르크 보드(장면) ──────────────────────────────────
  const KW = 64
  const KH = 46
  // 틀 · 코르크 · 꽂힌 것들은 board.ts — 여기선 실제 페이지 자리(미리보기 사진 · 구멍)만 얹는다
  const corkBoard = buildCorkBoard(KW, KH, { keep, photo })
  pending.push(corkBoard.ready)
  const cork = corkBoard.group
  const boardAnchor = corkBoard.anchor
  const boardCanvas = document.createElement('canvas')
  boardCanvas.width = boardCanvas.height = 2
  const boardTex = keep(tex(boardCanvas))
  // 둘러볼 땐 비워 둔다(3D 로 꽂힌 물건이 보인다) — 다가가는 동안 엔진이 실제 페이지 사진을 그 위로 스미게 한다
  const boardPreview = previewPlane(KW, KH, std('#ffffff', 0.95, 0, { map: corkBoard.corkMat.map, transparent: true, opacity: 0 }))
  boardPreview.visible = false
  boardAnchor.add(boardPreview)
  const boardHole = holeMesh(KW, KH)
  boardHole.position.z = 0.02
  boardAnchor.add(boardHole)
  const extras = corkBoard.extras
  cork.position.set(70, 158, 0)
  root.add(cork)

  // ── 책장(블로그) — 창 아래 바닥에 놓인 낮은 원목 책장 ──────────────
  // 가운데 칸의 주황 책 한 권이 블로그다: 포인터가 오면 조금 빠져나오고, 누르면 쑥 뽑히며 블로그가 열린다.
  const shelf = new THREE.Group()
  const shelfPick: THREE.Object3D[] = []
  const SHW = 66
  const SHH = 86
  const SHD = 30
  const T = 2
  const walnut = std('#ffffff', 0.55, 0, { map: keep(tex(drawWood(512, 256, '#8a6142', '#4e3321', 41))), clearcoat: 0.2, clearcoatRoughness: 0.5 })
  photo('/textures/walnut_diff.webp', true, (t) => {
    walnut.map = t
    walnut.color.set('#a88466')
    walnut.needsUpdate = true
  })
  const plank = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = mesh(new THREE.BoxGeometry(w, h, d), walnut)
    m.position.set(x, y, z)
    shelf.add(m)
    shelfPick.push(m)
    return m
  }
  plank(T, SHH, SHD, -SHW / 2 + T / 2, SHH / 2, 0)
  plank(T, SHH, SHD, SHW / 2 - T / 2, SHH / 2, 0)
  plank(SHW, T, SHD, 0, SHH - T / 2, 0)
  plank(SHW - T * 2, T, SHD, 0, 6, 0)
  plank(SHW - T * 2, T, SHD - 1, 0, 6 + (SHH - 6) / 2, 0)
  plank(SHW - T * 2, SHH - T, 0.8, 0, SHH / 2, -SHD / 2 + 0.4)
  plank(SHW - T * 2, 5, 1.2, 0, 2.5, SHD / 2 - 1.6) // 걸레받이 앞판
  // 책들
  const bookColors = ['#2f3e46', '#8c2f39', '#d9c9a3', '#3a5a40', '#6b4f3a', '#1d3557', '#c9ada7', '#264653', '#a26769', '#e9d8a6']
  const bookMats = bookColors.map((c) => std(c, 0.7))
  const bandMat = std('#c8a45a', 0.35, 0.6)
  const bookGeo = new THREE.BoxGeometry(1, 1, 1)
  const rb = rng(77)
  let blogBook: THREE.Object3D = shelf
  const fillRow = (y0: number, maxH: number, blogAt: number) => {
    let x = -SHW / 2 + T + 0.6
    const end = SHW / 2 - T - 0.6
    let i = 0
    while (x < end - 4) {
      const isBlog = i === blogAt
      const w = isBlog ? 4.6 : 1.8 + rb() * 2.6
      const h = isBlog ? maxH - 4 : maxH - 10 + rb() * 8
      const d = isBlog ? 21 : 17 + rb() * 5
      if (x + w > end) break
      // 줄 끝에 한 권쯤은 비스듬히 기대 둔다
      const lean = !isBlog && x + w > end - 9 && rb() > 0.4
      if (isBlog) {
        const c = document.createElement('canvas')
        c.width = 64
        c.height = 512
        const g = c.getContext('2d')!
        g.fillStyle = '#c4572f'
        g.fillRect(0, 0, 64, 512)
        g.fillStyle = '#e9c27a'
        g.fillRect(0, 40, 64, 6)
        g.fillRect(0, 466, 64, 6)
        g.save()
        g.translate(32, 256)
        g.rotate(-Math.PI / 2)
        g.textAlign = 'center'
        g.textBaseline = 'middle'
        g.fillStyle = '#fbf3e6'
        g.font = `600 34px ${FONT_SERIF}`
        g.fillText('BLOG', -60, 0)
        g.font = `500 15px ${FONT_MONO}`
        g.fillText('yanghapark', 90, 1)
        g.restore()
        const spine = keep(tex(c))
        const cover = std('#c4572f', 0.6)
        const m = mesh(new THREE.BoxGeometry(w, h, d), [cover, cover, cover, cover, std('#ffffff', 0.55, 0, { map: spine }), cover])
        // 축은 책의 앞 · 아래 모서리 — 손가락으로 윗머리를 걸어 당기면 이 모서리를 축으로 기울며 나온다
        const holder = new THREE.Group()
        holder.position.set(x + w / 2, y0, SHD / 2 - 1.5)
        m.position.set(0, h / 2, -d / 2)
        holder.add(m)
        shelf.add(holder)
        shelfPick.push(m)
        blogBook = holder
      } else {
        const m = mesh(bookGeo, bookMats[Math.floor(rb() * bookMats.length)])
        m.scale.set(w, h, d)
        if (lean) {
          // 윗모서리가 오른쪽 옆판에 닿게 기댄다(아랫모서리는 왼쪽으로 물러난다)
          const a = 0.3
          const cx = end - (w / 2) * Math.cos(a) - (h / 2) * Math.sin(a)
          m.rotation.z = -a
          m.position.set(Math.max(x + w / 2, cx), y0 + (h / 2) * Math.cos(a) + (w / 2) * Math.sin(a), SHD / 2 - d / 2 - 2)
          x = end
        } else m.position.set(x + w / 2, y0 + h / 2, SHD / 2 - d / 2 - 2)
        shelf.add(m)
        shelfPick.push(m)
        if (rb() > 0.6) {
          const band = mesh(bookGeo, bandMat, false, false)
          band.scale.set(w + 0.05, 0.6, 0.2)
          band.position.set(0, 0.32, 0.5)
          band.scale.divide(m.scale)
          m.add(band)
        }
      }
      x += w + 0.15
      i++
    }
  }
  fillRow(7, 38, -1)
  fillRow(6 + (SHH - 6) / 2 + 1, 37, 5)
  // 위: 누운 책 몇 권과 작은 꽃병
  {
    let y = SHH
    for (let i = 0; i < 3; i++) {
      const h = 2.2 + rb() * 1.4
      const m = mesh(bookGeo, bookMats[(i * 3 + 2) % bookMats.length])
      m.scale.set(20 - i * 2.5, h, 14 - i)
      m.position.set(-14 + i * 0.6, y + h / 2, 2)
      m.rotation.y = (rb() - 0.5) * 0.2
      shelf.add(m)
      shelfPick.push(m)
      y += h
    }
    const vase = mesh(
      new THREE.LatheGeometry(
        [new THREE.Vector2(0, 0), new THREE.Vector2(3.4, 0.2), new THREE.Vector2(4.2, 5), new THREE.Vector2(2.2, 11), new THREE.Vector2(1.6, 14), new THREE.Vector2(2, 15)],
        28,
      ),
      std('#d8d2c4', 0.35, 0, { clearcoat: 0.6 }),
    )
    vase.position.set(16, SHH, 0)
    shelf.add(vase)
    shelfPick.push(vase)
    for (let i = 0; i < 3; i++) {
      const stem = mesh(new THREE.CylinderGeometry(0.15, 0.15, 16 + i * 3, 5), std('#6f7a4c', 0.8), false, false)
      stem.position.set(16 + (i - 1) * 0.8, SHH + 14 + (16 + i * 3) / 2 - 2, (i - 1) * 0.6)
      stem.rotation.z = (i - 1) * 0.18
      shelf.add(stem)
    }
  }
  const shelfBlob = blob(blobTex, SHW + 10, SHD + 12, 0.5)
  shelfBlob.position.set(0, 0.06, 2)
  shelf.add(shelfBlob)
  shelf.position.set(150, 0, SHD / 2 + 0.5)
  root.add(shelf)
  for (const o of shelfPick) o.traverse((x) => (x.userData.action = 'shelf'))

  // ── 벽걸이 국기 꽂이(언어) — 창 오른쪽 벽, 깃대가 방 쪽 오른쪽 위로 뻗는다 ─────────────
  const flag = buildFlagpole('ko', 16)
  flag.root.position.set(190, 138, 0)
  root.add(flag.root)
  flag.tagAt.add(flag.root.position)

  // ── 창(낮 · 밤 스위치) ─────────────────────────────────────
  // 벽 두께만큼 들어간 창틀 안에 십자 창살 · 유리, 그 너머 멀리 하늘과 지붕들. 밤이 되면 하늘이 노을을 지나
  // 남색으로 가라앉고 건너편 창들에 불이 켜지며, 롤 블라인드가 조금 내려온다.
  const win = new THREE.Group()
  const winPick: THREE.Object3D[] = []
  const DEPTH = 16
  const paint = std('#f4f1ea', 0.42, 0, { clearcoat: 0.3, clearcoatRoughness: 0.35 })
  const reveal = std('#e6e0d4', 0.9, 0, { map: wallMap })
  // 벽 두께(안쪽 면 넷)
  {
    const top = mesh(new THREE.BoxGeometry(WIN.w, 0.6, DEPTH), reveal, false, true)
    top.position.set(0, WIN.h / 2 + 0.3, -DEPTH / 2)
    const bot = mesh(new THREE.BoxGeometry(WIN.w, 0.6, DEPTH), reveal, false, true)
    bot.position.set(0, -WIN.h / 2 - 0.3, -DEPTH / 2)
    const l = mesh(new THREE.BoxGeometry(0.6, WIN.h, DEPTH), reveal, false, true)
    l.position.set(-WIN.w / 2 - 0.3, 0, -DEPTH / 2)
    const r = mesh(new THREE.BoxGeometry(0.6, WIN.h, DEPTH), reveal, false, true)
    r.position.set(WIN.w / 2 + 0.3, 0, -DEPTH / 2)
    win.add(top, bot, l, r)
  }
  // 벽면의 몰딩(창 둘레) · 창턱
  {
    const C = 4.2
    const casing = new THREE.Shape()
    const ow = WIN.w + C * 2
    const oh = WIN.h + C * 2
    casing.moveTo(-ow / 2, -oh / 2)
    casing.lineTo(ow / 2, -oh / 2)
    casing.lineTo(ow / 2, oh / 2)
    casing.lineTo(-ow / 2, oh / 2)
    casing.lineTo(-ow / 2, -oh / 2)
    const hole = new THREE.Path()
    hole.moveTo(-WIN.w / 2, -WIN.h / 2)
    hole.lineTo(-WIN.w / 2, WIN.h / 2)
    hole.lineTo(WIN.w / 2, WIN.h / 2)
    hole.lineTo(WIN.w / 2, -WIN.h / 2)
    hole.lineTo(-WIN.w / 2, -WIN.h / 2)
    casing.holes.push(hole)
    const cm = mesh(new THREE.ExtrudeGeometry(casing, { depth: 1.2, bevelEnabled: true, bevelThickness: 0.35, bevelSize: 0.35, bevelSegments: 2 }), paint)
    win.add(cm)
    const sill = mesh(new RoundedBoxGeometry(WIN.w + 12, 2.4, DEPTH + 7, 2, 0.6), paint)
    sill.position.set(0, -WIN.h / 2 - 1.2, -DEPTH / 2 + 3.5)
    win.add(sill)
    winPick.push(cm, sill)
  }
  // 창짝: 테두리 + 십자 창살, 벽 안쪽 중간쯤
  const SASH_Z = -DEPTH + 4
  {
    const bar = (w: number, h: number, x: number, y: number) => {
      const m = mesh(new THREE.BoxGeometry(w, h, 2.4), paint)
      m.position.set(x, y, SASH_Z)
      win.add(m)
      winPick.push(m)
    }
    const F = 2.6
    bar(WIN.w, F, 0, WIN.h / 2 - F / 2)
    bar(WIN.w, F, 0, -WIN.h / 2 + F / 2)
    bar(F, WIN.h, -WIN.w / 2 + F / 2, 0)
    bar(F, WIN.h, WIN.w / 2 - F / 2, 0)
    bar(1.6, WIN.h - F * 2, 0, 0)
    bar(WIN.w - F * 2, 1.6, 0, WIN.h * 0.12)
    // 손잡이
    const knob = mesh(new THREE.CylinderGeometry(0.5, 0.5, 3.2, 10), std('#b9b4aa', 0.3, 0.9))
    knob.position.set(1.8, WIN.h * 0.12 - 3.4, SASH_Z + 1.6)
    win.add(knob)
  }
  // 유리 — 비침만 조금(방 환경이 비친다)
  const glassWin = new THREE.Mesh(
    new THREE.PlaneGeometry(WIN.w - 2, WIN.h - 2),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.08, envMapIntensity: 1.6, depthWrite: false }),
  )
  glassWin.position.z = SASH_Z - 0.2
  glassWin.renderOrder = 4
  win.add(glassWin)
  winPick.push(glassWin)
  // 창 밖(멀리 떨어진 평면, 빛을 받지 않는다) — uT: 0 낮 · 0.5 노을 · 1 밤
  // 모양은 textures.drawCityView 가 층으로 구워 두고(먼 스카이라인 · 가까운 건물과 창 · 앞 나무, 층마다 초점 흐림),
  // 여기서 시간대에 맞춰 색 · 공기 원근 · 불빛을 입힌다.
  const view = drawCityView(5)
  const viewTex = keep(new THREE.DataTexture(view.layers, view.width, view.height, THREE.RGBAFormat))
  const nearTex = keep(new THREE.DataTexture(view.near, view.width, view.height, THREE.RGBAFormat))
  for (const t of [viewTex, nearTex]) {
    t.magFilter = THREE.LinearFilter
    t.minFilter = THREE.LinearMipmapLinearFilter
    t.generateMipmaps = true
    t.anisotropy = 8
    t.needsUpdate = true
  }
  const sky = new THREE.ShaderMaterial({
    uniforms: { uT: { value: 0 }, uView: { value: viewTex }, uNear: { value: nearTex } },
    vertexShader: /* glsl */ `varying vec2 vP; varying vec2 vUv; void main(){ vP = position.xy; vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec2 vP;
      varying vec2 vUv;
      uniform float uT;
      uniform sampler2D uView;
      uniform sampler2D uNear;
      float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(h2(i), h2(i+vec2(1,0)), f.x), mix(h2(i+vec2(0,1)), h2(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float v = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ v += a * noise(p); p *= 2.03; a *= 0.5; } return v; }
      vec3 tri(vec3 a, vec3 b, vec3 c, float t){ return t < 0.5 ? mix(a, b, t * 2.0) : mix(b, c, t * 2.0 - 1.0); }
      void main(){
        float t = clamp(uT, 0.0, 1.0);
        float night = smoothstep(0.55, 0.95, t);
        float y = clamp((vP.y + 40.0) / 130.0, 0.0, 1.0);
        // 하늘 — 지평선 쪽이 밝고 탁하다
        vec3 top = tri(vec3(0.36, 0.58, 0.86), vec3(0.28, 0.30, 0.52), vec3(0.018, 0.03, 0.08), t);
        vec3 hor = tri(vec3(0.84, 0.90, 0.95), vec3(0.99, 0.64, 0.40), vec3(0.10, 0.12, 0.22), t);
        vec3 c = mix(hor, top, pow(y, 0.7));
        // 구름 — 여러 겹 잡음(가장자리가 부드럽게 풀린다)
        float cl = smoothstep(0.5, 0.78, fbm(vP * vec2(0.022, 0.05) + vec2(3.0, 1.0)));
        vec3 cloudC = tri(vec3(1.0, 0.99, 0.97), vec3(1.0, 0.76, 0.62), vec3(0.10, 0.12, 0.20), t);
        c = mix(c, cloudC, cl * 0.6 * smoothstep(0.05, 0.45, y));
        // 해(노을로 내려앉는다) · 달 · 별
        vec2 sunP = vec2(-34.0, mix(70.0, -12.0, smoothstep(0.0, 0.6, t)));
        float sd = length(vP - sunP);
        c += vec3(1.0, 0.86, 0.62) * (smoothstep(6.5, 5.0, sd) * 0.9 + exp(-sd / 26.0) * 0.4) * (1.0 - smoothstep(0.45, 0.7, t));
        float md = length(vP - vec2(18.0, 58.0));
        float moon = smoothstep(4.6, 4.0, md) * (1.0 - 0.5 * smoothstep(3.6, 1.0, length(vP - vec2(19.6, 59.4))));
        c += vec3(0.92, 0.94, 1.0) * (moon * 0.9 + exp(-md / 14.0) * 0.12) * night;
        vec2 sg = floor(vP * 0.7);
        c += vec3(step(0.986, h2(sg)) * smoothstep(0.35, 0.0, length(fract(vP * 0.7) - 0.5)) * smoothstep(0.7, 1.0, t) * smoothstep(0.15, 0.5, y));

        vec4 L = texture2D(uView, vUv);
        vec4 N = texture2D(uNear, vUv);
        // 먼 스카이라인 — 공기에 묻혀 하늘색에 가깝다, 밤엔 점 같은 불빛
        vec3 farC = mix(hor, tri(vec3(0.58, 0.64, 0.72), vec3(0.42, 0.33, 0.42), vec3(0.03, 0.04, 0.075), t), 0.55);
        farC += vec3(1.0, 0.8, 0.5) * N.g * night * 0.55;
        c = mix(c, farC, L.r);
        // 가까운 건물 — 면 음영(해 쪽이 밝다) · 꺼진 유리는 하늘을 비추고 · 밤엔 켜진 방
        vec3 wallDay = vec3(0.70, 0.68, 0.64);
        vec3 wallC = tri(wallDay, vec3(0.42, 0.32, 0.34), vec3(0.03, 0.035, 0.05), t) * mix(0.55, 1.12, L.b);
        wallC = mix(wallC, hor, 0.18 * (1.0 - night)); // 공기 원근
        float glass = smoothstep(0.25, 0.45, L.a);
        float lit = smoothstep(0.75, 0.95, L.a);
        vec3 glassC = mix(top * 0.85, hor, 0.3) * mix(0.75, 0.35, t) + vec3(0.02);
        vec3 roomC = mix(vec3(1.0, 0.74, 0.42), vec3(0.95, 0.9, 0.82), h2(floor(vUv * vec2(240.0, 300.0)))) * 1.25;
        vec3 midC = mix(wallC, glassC, glass * 0.85);
        midC = mix(midC, roomC, lit * night);
        c = mix(c, midC, L.g);
        // 바로 앞 나무 — 초점 밖, 역광이라 어둡다
        vec3 leafC = tri(vec3(0.22, 0.32, 0.18), vec3(0.14, 0.11, 0.10), vec3(0.008, 0.012, 0.016), t) * mix(0.6, 1.35, N.b);
        c = mix(c, leafC, N.r * 0.96);
        // 낮엔 밖이 안보다 밝다(살짝 넘친 노출)
        c *= mix(1.12, 1.0, smoothstep(0.3, 0.6, t));
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  })
  sky.toneMapped = false
  const skyMesh = new THREE.Mesh(new THREE.PlaneGeometry(320, 220), sky)
  skyMesh.position.set(0, 20, -90)
  win.add(skyMesh)
  // 롤 블라인드 — 위에 말린 통과, 밤이면 조금 내려오는 천
  const blindRoll = mesh(new THREE.CylinderGeometry(1.6, 1.6, WIN.w - 1, 16), std('#e9e2d4', 0.8))
  blindRoll.rotation.z = Math.PI / 2
  blindRoll.position.set(0, WIN.h / 2 - 2.2, -2.4)
  win.add(blindRoll)
  const blind = new THREE.Group()
  blind.position.set(0, WIN.h / 2 - 2.4, -2.6)
  const cloth = mesh(
    new THREE.PlaneGeometry(WIN.w - 2, 1).translate(0, -0.5, 0),
    std('#efe7d8', 0.92, 0, { side: THREE.DoubleSide, transmission: 0.35, thickness: 0.2, sheen: 0.6, sheenRoughness: 0.8, sheenColor: new THREE.Color('#fff6e6') }),
    true,
    true,
  )
  blind.add(cloth)
  const rail = mesh(new THREE.BoxGeometry(WIN.w - 1.6, 1.2, 0.8), std('#d9d2c4', 0.5))
  blind.add(rail)
  const pull = mesh(new THREE.TorusGeometry(0.8, 0.18, 6, 14), std('#cfc8ba', 0.5))
  blind.add(pull)
  win.add(blind)
  winPick.push(blindRoll, cloth, rail)
  const setBlind = (k: number) => {
    const len = Math.max(0.5, WIN.h * k)
    cloth.scale.y = len
    rail.position.y = -len
    pull.position.y = -len - 1.6
  }
  setBlind(0.06)
  win.position.set(WIN.x, WIN.y, 0)
  root.add(win)
  for (const o of winPick) o.traverse((x) => (x.userData.action = 'daynight'))

  // ── 창 가림막(화면 밖 왼쪽) — 그림자만 드리운다 ─────────────
  const windowCaster = new THREE.Group()
  const casterMat = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })
  const piece = (w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), casterMat)
    m.position.set(x, y, z)
    m.castShadow = true
    windowCaster.add(m)
  }
  // 창 구멍: y 70..250, z 40..230 (왼쪽 벽 x = -230 평면)
  piece(4, 120, 600, 0, 310, 140) // 구멍 위
  piece(4, 80, 600, 0, 30, 140) // 구멍 아래
  piece(4, 180, 200, 0, 160, -60) // 구멍 뒤
  piece(4, 180, 200, 0, 160, 330) // 구멍 앞
  piece(5, 180, 5, 0, 160, 135) // 세로 창살
  piece(5, 5, 190, 0, 160, 135) // 가로 창살
  windowCaster.position.set(-230, 0, 0)
  root.add(windowCaster)

  const surfaces: Record<ZoneId, Surface> = {
    computer: {
      id: 'computer',
      anchor: screenAnchor,
      w: SW,
      h: SH,
      preview: screenPreview,
      previewCanvas: screenCanvas,
      previewTex: screenTex,
      hole: screenHole,
      pickables: [body, rear, bezel, screenPreview, keyboard, mouse, ...knobs.pick],
      frameBelow: scrY - SH / 2 - (footH + 3.4),
      // 살짝 오른쪽 위에서 — 옆면 · 베젤의 두께가 읽히게
      view: { yaw: 0.3, pitch: 0.12 },
      extras: [],
      tilt: 0,
    },
    poster: {
      id: 'poster',
      anchor: posterAnchor,
      w: GW,
      h: GH,
      preview: posterPreview,
      previewCanvas: posterCanvas,
      previewTex: posterTex,
      hole: posterHole,
      pickables: [frame, mat, posterPreview],
      extras: [],
      tilt: 0,
    },
    board: {
      id: 'board',
      anchor: boardAnchor,
      w: KW,
      h: KH,
      preview: boardPreview,
      previewCanvas: boardCanvas,
      previewTex: boardTex,
      hole: boardHole,
      pickables: [...corkBoard.pick, boardPreview],
      extras,
      tilt: 0,
    },
    clipboard: {
      id: 'clipboard',
      anchor: clipAnchor,
      w: CPW,
      h: CPH,
      preview: clipPreview,
      previewCanvas: clipCanvas,
      previewTex: clipTex,
      hole: clipHole,
      pickables: [board, clipPreview, clamp],
      extras: [],
      tilt: 0,
    },
    paper: {
      id: 'paper',
      anchor: paperAnchor,
      w: PW,
      h: PH,
      frameRight: STACK_DX + 1,
      preview: paperPreview,
      previewCanvas: paperCanvas,
      previewTex: paperTex,
      hole: paperHole,
      pickables: [paperPreview, ...feed.children, pen, ...printerApi.pick],
      // 펜은 종이 옆 책상에 놓여 있다 — 다가가도 그대로 보인다
      extras: [],
      tilt: 0.18,
    },
  }
  for (const s of Object.values(surfaces)) for (const p of s.pickables) p.traverse((o) => (o.userData.zone = s.id))

  const screenGlowAt = new THREE.Vector3()
  root.updateMatrixWorld(true)
  screenAnchor.localToWorld(screenGlowAt.set(0, 0, 18))

  return {
    root,
    surfaces,
    lampHead,
    lampRig,
    ready: Promise.all(pending).then(() => undefined),
    lampTarget,
    bulb: bulbMat,
    screenGlowAt,
    windowCaster,
    sky,
    setBlind,
    windowPick: winPick,
    stack: {
      pick: stackPick,
      top: stackPick[4],
      canvas: stackCanvas,
      tex: stackTex,
      tagAt: new THREE.Vector3(30 + STACK_DX * Math.cos(-0.16), DESK_Y + 6, 50 - STACK_DX * Math.sin(-0.16)),
    },
    shelf: { pick: shelfPick, book: blogBook, tagAt: new THREE.Vector3(150, SHH + 32, SHD / 2) },
    flag,
    steam,
    printer: printerApi,
    setPaperNight(k: number) {
      paperMat.color.copy(PAPER_DAY).lerp(PAPER_NIGHT, k)
      ;(prBlank.material as THREE.MeshPhysicalMaterial).color.copy(paperMat.color)
      stackMat.color.copy(paperMat.color)
      stackTopMat.color.set('#f4f1ea').lerp(PAPER_NIGHT, k * 0.85)
    },
    knobs,
    // 오른쪽 끝 = 벽걸이 깃대에 걸린 성조기(더 긴 기)의 끝
    overview: new THREE.Box3(new THREE.Vector3(-100, 16, 0), new THREE.Vector3(250, 186, 72)),
    dispose() {
      root.traverse((o) => {
        const m = o as THREE.Mesh
        m.geometry?.dispose()
        const mat = m.material as THREE.Material | THREE.Material[] | undefined
        ;(Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose())
      })
      disposables.forEach((d) => d.dispose())
      flag.dispose()
      knobs.dispose()
    },
  }
}
