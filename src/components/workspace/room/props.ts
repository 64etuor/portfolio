// 책상 오른쪽의 소품 — 김이 오르는 머그 · 화분(산세베리아).
import * as THREE from 'three'
import { buildSteam } from '../steam'
import { DESK_Y, MUG } from './constants'
import { blob, mesh, std, type Kit } from './kit'

export function buildProps(kit: Kit) {
  const { root, blobTex, onDesk } = kit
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

  return { steam }
}
