// 컴퓨터(포트폴리오 · 필름) — 옛 올인원 컴퓨터와 키보드 · 마우스 · 선.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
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
  // 몸통은 한 번에 찍어 낸 한 덩어리 — 앞판 · 뒤 케이스를 겹쳐 쌓으면 테두리가 겹겹이 보여 장난감처럼 읽힌다
  // 화면 자리(앞판 구멍 · 우물)는 아래에서 잰다
  const SW = SCREEN_W
  const SH = 16.8
  const scrY = footH + CH - 5 - SH / 2
  const front = CD / 2
  const faceY = footH + CH / 2
  const HOLE_W = SW + 3.8
  const HOLE_H = SH + 3.8
  const BV = 2.2
  const faceShape = rounded(CW - BV * 2, CH - BV * 2, 3.2)
  faceShape.holes.push(rounded(HOLE_W, HOLE_H, 2.6, 0, scrY - faceY) as unknown as THREE.Path)
  // 깎은 모서리의 줄마다 법선이 꺾이면 등고선처럼 줄이 진다 — 정점을 합쳐 매끈한 성형 곡면으로
  const shellGeo = new THREE.ExtrudeGeometry(faceShape, { depth: CD - BV * 2, bevelEnabled: true, bevelThickness: BV, bevelSize: BV, bevelSegments: 10, curveSegments: 28 })
  shellGeo.deleteAttribute('normal')
  shellGeo.deleteAttribute('uv')
  const shell = mergeVertices(shellGeo, 1e-3)
  shell.computeVertexNormals()
  shellGeo.dispose()
  const body = mesh(shell, beige)
  body.position.set(0, faceY, -CD / 2 + BV)
  computer.add(body)
  // 앞에서 4cm 뒤로 둘러진 가는 이음매 하나 — 앞판 · 뒤판이 맞물린 자리(겹이 아니라 선으로만)
  const seamShape = rounded(CW + 0.04, CH + 0.04, 3.2 + BV)
  seamShape.holes.push(rounded(CW - 0.5, CH - 0.5, 3.2 + BV - 0.25) as unknown as THREE.Path)
  const seam = mesh(new THREE.ExtrudeGeometry(seamShape, { depth: 0.22, bevelEnabled: false, curveSegments: 24 }), std('#8f8676', 0.9), false, false)
  seam.position.set(0, faceY, front - 4.2)
  computer.add(seam)
  const foot = mesh(new RoundedBoxGeometry(CW - 5, footH + 0.4, CD - 7, 2, 0.5), beigeDark)
  foot.position.y = footH / 2
  computer.add(foot)
  // 화면 우물: 앞판 구멍 가장자리에서 안쪽으로 비스듬히 내려가 화면에 닿는 벽 — 브라운관이 케이스 속에 앉아 보인다
  const RECESS = 1.8
  const wellOuter = rounded(HOLE_W, HOLE_H, 2.6)
  const wellInner = rounded(SW + 1.4, SH + 1.4, SCREEN_R + 0.7)
  const bezel = mesh(loftRing(wellOuter, wellInner, 0, -RECESS), std('#d6cebd', 0.7, 0, { side: THREE.DoubleSide }), false, true)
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
  // 턱: 디스크 드라이브 · 통풍 홈 · 필름 조작부 · 표식 — 모두 면에 파묻혀(틈 · 인쇄) 겉에 덧붙인 것이 없다
  const flat = (shape: THREE.Shape, mat: THREE.Material, x: number, y: number, z = 0.03) => {
    const m = mesh(new THREE.ShapeGeometry(shape, 12), mat, false, false)
    m.position.set(x, y, front + z)
    computer.add(m)
    return m
  }
  const driveY = footH + 8.4
  const driveX = CW * 0.2
  // 드라이브: 살짝 어두운 턱 판 위로 검은 틈, 그 아래 밝은 입술 한 줄
  flat(rounded(11.6, 2.4, 0.7), std('#cfc6b3', 0.7), driveX, driveY, 0.015)
  flat(rounded(9.8, 0.62, 0.31), std('#141210', 0.9), driveX, driveY + 0.25)
  flat(rounded(9.6, 0.12, 0.06), std('#efe8da', 0.6), driveX, driveY - 0.15)
  flat(rounded(0.42, 0.42, 0.21), std('#2a2622', 0.8), driveX + 4.4, driveY - 0.7)
  // 통풍: 가는 홈 여섯 줄
  const ventMat = std('#5e564a', 0.95)
  for (let i = 0; i < 6; i++) flat(rounded(9.2, 0.26, 0.13), ventMat, driveX, footH + 2.6 + i * 0.72)
  const knobs = buildKnobs(4.2)
  knobs.root.position.set(-CW / 2 + 9, footH + 6.4, front)
  computer.add(knobs.root)
  // 표식: 턱 왼쪽 위에 인쇄된 작은 호박색 사각
  const badge = flat(rounded(1.1, 1.1, 0.24), std('#b4532f', 0.4, 0, { clearcoat: 0.8 }), -CW / 2 + 3.75, driveY + 3.2)
  badge.renderOrder = 1
  // 옆면 통풍 홈 · 윗면 손잡이 홈
  for (let i = 0; i < 7; i++) {
    // 옆면에 파인 홈 — 판 밖으로 내밀지 않고 얕게 박힌다
    const v = mesh(new RoundedBoxGeometry(0.4, 0.45, 9, 1, 0.18), std('#9d9482', 0.85), false, false)
    v.position.set(CW / 2 - 0.14, footH + CH - 11 - i * 1.6, -3.5)
    computer.add(v)
  }
  const handle = mesh(new RoundedBoxGeometry(14, 0.6, 2.6, 2, 0.28), std('#2a2824', 0.8), false, false)
  handle.position.set(0, footH + CH - 0.22, -CD / 2 + 7)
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
  onDesk(mouse, -9, 64, -0.12)
  const mBlob = blob(blobTex, 10, 14, 0.5)
  mBlob.position.set(-9, DESK_Y + 0.06, 64)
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
    [-9.4, DESK_Y + 1, 59.5],
    [-10, DESK_Y + 0.35, 55],
    [-12, DESK_Y + 0.35, 52],
    [-15, DESK_Y + 0.35, 53],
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
    pickables: [body, bezel, screenPreview, keyboard, mouse, ...knobs.pick],
    frameBelow: scrY - SH / 2 - (footH + 3.4),
    // 살짝 오른쪽 위에서 — 옆면 · 베젤의 두께가 읽히게
    view: { yaw: 0.3, pitch: 0.12 },
    extras: [],
    tilt: 0,
  }
  return { beige, beigeDark, knobs, surface }
}
