// 컴퓨터(포트폴리오 · 필름) — 옛 올인원 컴퓨터와 키보드 · 마우스 · 선.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { tex } from '../textures'
import { buildKnobs } from '../knobs'
import { DESK_Y, SCREEN_R, SCREEN_W } from './constants'
import { blob, holeMesh, loftRing, mesh, previewPlane, rounded, std, type Kit } from './kit'
import type { Surface } from '.'

export function buildComputer(kit: Kit) {
  const { root, keep, blobTex, onDesk } = kit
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

  const surface: Surface = {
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
  }
  return { beige, beigeDark, knobs, surface }
}
