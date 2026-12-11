// 컴퓨터(포트폴리오 · 필름) — 옛 올인원 컴퓨터와 키보드 · 마우스 · 선.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { tex } from '../textures'
import { DESK_Y, SCREEN_R, SCREEN_W } from './constants'
import { blob, holeMesh, loftRing, mesh, previewPlane, rounded, std, type Kit } from './kit'
import type { Surface } from '.'

export function buildComputer(kit: Kit) {
  const { root, keep, blobTex, onDesk } = kit
  // ── 컴퓨터(포트폴리오 · 필름) ──────────────────────────────
  // 한 번에 찍어 낸 성형 몸통 하나. 앞면엔 화면 우물 · 플로피 틈 · 작은 표식뿐 — 조작은 화면 속(필름 화면의 조작 줄)이 맡는다.
  // 뒤로 갈수록 살짝 좁아지고 낮아져(테이퍼) 덩어리가 상자가 아니라 빚은 것으로 읽힌다.
  const beige = std('#ddd5c4', 0.6, 0, { clearcoat: 0.18, clearcoatRoughness: 0.45, sheen: 0.3, sheenRoughness: 0.8, sheenColor: new THREE.Color('#ffffff') })
  const beigeDark = std('#c9c0ad', 0.66)
  const computer = new THREE.Group()
  const CW = 33
  const CH = 35.5
  const CD = 31
  /** 몸통 밑의 받침 — 안쪽으로 깊이 물러나 그림자 틈으로만 보인다 */
  const footH = 1.1
  const SW = SCREEN_W
  const SH = 16.8
  const scrY = footH + CH - 5.2 - SH / 2
  const front = CD / 2
  const faceY = footH + CH / 2
  const HOLE_W = SW + 4.2
  const HOLE_H = SH + 4.2
  const BV = 2.6
  const CR = 3.6
  const faceShape = rounded(CW - BV * 2, CH - BV * 2, CR)
  faceShape.holes.push(rounded(HOLE_W, HOLE_H, 3, 0, scrY - faceY) as unknown as THREE.Path)
  const shellGeo = new THREE.ExtrudeGeometry(faceShape, { depth: CD - BV * 2, bevelEnabled: true, bevelThickness: BV, bevelSize: BV, bevelSegments: 12, curveSegments: 32 })
  shellGeo.deleteAttribute('normal')
  shellGeo.deleteAttribute('uv')
  // 테이퍼: 앞 45% 는 곧게, 그 뒤로 부드럽게 좁아진다(바닥은 그대로 책상에 붙는다)
  {
    const p = shellGeo.attributes.position as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const f = (p.getZ(i) + BV) / CD
      const u = Math.min(1, Math.max(0, (0.55 - f) / 0.55))
      const k = u * u
      p.setX(i, p.getX(i) * (1 - 0.09 * k))
      p.setY(i, (p.getY(i) + CH / 2) * (1 - 0.1 * k) - CH / 2)
    }
  }
  // 깎은 모서리의 줄마다 법선이 꺾이면 등고선처럼 줄이 진다 — 정점을 합쳐 매끈한 성형 곡면으로
  const shell = mergeVertices(shellGeo, 1e-3)
  shell.computeVertexNormals()
  shellGeo.dispose()
  const body = mesh(shell, beige)
  body.position.set(0, faceY, -CD / 2 + BV)
  computer.add(body)
  const foot = mesh(new RoundedBoxGeometry(CW - 7, footH + 0.4, CD - 9, 2, 0.4), std('#8d8473', 0.85), false, true)
  foot.position.set(0, footH / 2, -1)
  computer.add(foot)
  // 화면 우물: 앞면 구멍 가장자리에서 안쪽으로 비스듬히 내려가 화면에 닿는 벽 — 몸통과 같은 재질로 이어진다(덧댄 테가 아니다)
  const RECESS = 2
  const wellOuter = rounded(HOLE_W, HOLE_H, 3)
  const wellInner = rounded(SW + 1.2, SH + 1.2, SCREEN_R + 0.6)
  const wellMat = beige.clone()
  wellMat.side = THREE.DoubleSide
  wellMat.color.offsetHSL(0, 0, -0.025)
  const bezel = mesh(loftRing(wellOuter, wellInner, 0, -RECESS), wellMat, false, true)
  bezel.position.set(0, scrY, front + 0.02)
  computer.add(bezel)
  // 화면 둘레의 가는 어두운 테(유리를 쥔 고무)
  const lipShape = rounded(SW + 1.2, SH + 1.2, SCREEN_R + 0.6)
  lipShape.holes.push(rounded(SW, SH, SCREEN_R) as unknown as THREE.Path)
  const lip = mesh(new THREE.ShapeGeometry(lipShape, 12), std('#1b1a18', 0.7), false, false)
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
  // 턱 — 오른쪽에 플로피 틈, 왼쪽에 작은 표식. 둘 다 같은 가로선에 앉는다
  const flat = (shape: THREE.Shape, mat: THREE.Material, x: number, y: number, z = 0.03) => {
    const m = mesh(new THREE.ShapeGeometry(shape, 12), mat, false, false)
    m.position.set(x, y, front + z)
    computer.add(m)
    return m
  }
  const chinTop = scrY - HOLE_H / 2
  const lineY = footH + (chinTop - footH) * 0.44
  const slotX = CW * 0.17
  // 플로피 틈: 살짝 눌린 자리(한 톤 어두운 판) · 검은 틈 · 그 아래 밝은 입술 · 꺼내는 단추 자리
  flat(rounded(11.4, 2.2, 1.1), std('#d2c9b6', 0.68), slotX, lineY, 0.012)
  flat(rounded(9.4, 0.5, 0.25), std('#151311', 0.9), slotX, lineY + 0.2)
  flat(rounded(9.2, 0.1, 0.05), std('#f2ecdf', 0.55), slotX, lineY - 0.16)
  flat(rounded(1.2, 0.36, 0.18), std('#bfb5a1', 0.7), slotX + 4.1, lineY - 0.68)
  // 표식: 작은 호박색 사각 하나(새긴 것처럼 살짝 광택)
  const badge = flat(rounded(1.15, 1.15, 0.28), std('#b4532f', 0.38, 0, { clearcoat: 0.9, clearcoatRoughness: 0.2 }), -CW / 2 + 6.4, lineY)
  badge.renderOrder = 1
  // 옆면 통풍 — 면에 파인 가는 홈(내밀지 않는다). 앞쪽 곧은 구간에만, 양옆에
  const ventMat = std('#a39a88', 0.95)
  for (const side of [-1, 1])
    for (let i = 0; i < 6; i++) {
      const v = mesh(new THREE.ShapeGeometry(rounded(6, 0.24, 0.12), 6), ventMat, false, false)
      v.rotation.y = (side * Math.PI) / 2
      v.position.set(side * (CW / 2 + 0.006), footH + CH - 9.5 - i * 1.05, front - 10)
      computer.add(v)
    }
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
  // 키보드 선은 몸통 오른쪽 옆구리로 든다(앞면엔 아무것도 꽂지 않는다)
  cable([
    [-27, DESK_Y + 1.2, 55.6],
    [-25.5, DESK_Y + 0.35, 51.5],
    [-21, DESK_Y + 0.35, 46],
    [-17, DESK_Y + 0.35, 38],
    [-17.6, DESK_Y + 0.35, 32],
    [-18.4, DESK_Y + 0.6, 28.5],
    [-19.2, DESK_Y + 1.3, 27],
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
    pickables: [body, bezel, screenPreview, keyboard, mouse],
    frameBelow: scrY - SH / 2 - footH,
    // 살짝 오른쪽 위에서 — 옆면 · 베젤의 두께가 읽히게
    view: { yaw: 0.3, pitch: 0.12 },
    extras: [],
    tilt: 0,
  }
  return { beige, beigeDark, surface }
}
