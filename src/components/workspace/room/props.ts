// 책상 오른쪽의 소품 — 김이 오르는 머그 · 화분(산세베리아).
import * as THREE from 'three'
import { buildSteam } from '../steam'
import { DESK_Y, MUG } from './constants'
import { blob, mesh, std, type Kit } from './kit'
import { COFFEE_LEVEL } from '@/lib/desk/opening'

export function buildProps(kit: Kit) {
  const { root, blobTex, onDesk } = kit
  // ── 머그 ─────────────────────────────────────────────────
  const mug = new THREE.Group()
  // 입구 · 안쪽 바닥의 꺾인 모서리는 아주 작게 둥글린다 — 돌림 꼴은 꼭짓점마다 양쪽 면의 법선을 섞으니, 꺾인 채 두면 그 섞인 법선이
  // 벽 전체에 번져 안쪽 벽이 면마다 톱니처럼 반짝인다(첫 화면이 이 머그를 가까이 찍는다). 벽 중간 점은 그 번짐을 입구 둘레에 가둔다
  const mugPts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(3.6, 0),
    new THREE.Vector2(3.9, 0.4),
    new THREE.Vector2(3.99, 8),
    new THREE.Vector2(4, 8.94),
    new THREE.Vector2(3.97, 9),
    new THREE.Vector2(3.63, 9),
    new THREE.Vector2(3.6, 8.94),
    new THREE.Vector2(3.5875, 8),
    new THREE.Vector2(3.5, 1.06),
    new THREE.Vector2(3.44, 1),
    new THREE.Vector2(0, 1),
  ]
  const ceramic = std('#f1ece2', 0.28, 0, { clearcoat: 0.6, clearcoatRoughness: 0.15 })
  // 첫 화면이 이 머그를 가까이 찍는다 — 입구 · 커피 수면의 둘레가 각져 보이지 않게 잘게 나눈다(수면과 안쪽 벽의 각 수가 같아야 경계가 톱니처럼 엇갈리지 않는다)
  mug.add(mesh(new THREE.LatheGeometry(mugPts, 96), ceramic))
  // 반사는 옅게 — 실제 잔 속 수면은 머그 벽이 방을 가려 어둡다. 방 환경(고르게 밝다)을 그대로 비추면 비스듬히 볼 때(물러나는 첫 비행)
  // 프레넬로 반사가 커져 수면 전체가 우유처럼 희게 뜬다. 반사 세기(specularIntensity — 스치는 각의 반사 F90 도 함께 줄인다)와
  // 코트층을 낮춘다. 방 환경 반사는 따로 줄인다(engine/lighting.ts COFFEE_ENV) — 램프의 윤기만 작게 남는다
  const coffee = mesh(
    new THREE.CircleGeometry(3.5, 96),
    std('#2e1c10', 0.14, 0, { map: kit.blank.white, clearcoat: 0.3, clearcoatRoughness: 0.06, specularIntensity: 0.5 }),
    false,
    false,
  )
  kit.photo('/textures/coffee.webp', true, (map) => {
    const mat = coffee.material as THREE.MeshStandardMaterial
    mat.map = map
    mat.color.set(0xffffff)
  })
  coffee.rotation.x = -Math.PI / 2
  coffee.position.y = COFFEE_LEVEL.full
  mug.add(coffee)
  const handleM = mesh(new THREE.TorusGeometry(2.3, 0.55, 16, 40, Math.PI), ceramic)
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

  // 커피 수면 · 머그 입구(세계 좌표) — 첫 화면(커피가 차오르는 클로즈업)이 같은 머그를 찍고, 그 자리에서 카메라가 물러난다
  mug.updateMatrixWorld(true)
  const rim = mug.localToWorld(new THREE.Vector3(0, 9, 0))
  return { steam, coffee, mug, rim }
}
