// 관절 스탠드 — 엔진이 겨냥점에 맞춰 팔 전체를 움직인다.
import * as THREE from 'three'
import { DESK_Y } from './constants'
import { blob, mesh, std, type Kit } from './kit'

export function buildLamp(kit: Kit) {
  const { root, blobTex, onDesk } = kit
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

  return { lampHead, lampRig, lampTarget, bulbMat }
}
