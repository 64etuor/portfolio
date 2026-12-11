// x-robot-teach — 6축 로봇 팔 + C형 서보 용접건(three 프리미티브, 관절 계층).
// 회전 규약은 model.fk 와 같다: j1 rot.y=q1 · j2 rot.z=-q2 · j3 rot.z=-q3 · j4 rot.x=q4 · j5 rot.z=-q5 · j6 rot.x=q6.

import type * as THREE_NS from 'three'
import type { RoundedBoxGeometry as RBG } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Three } from '../../_host/three/types'
import { ARM, GUN, type Six } from '../data'

export interface ArmHandle {
  group: THREE_NS.Group
  /** j1..j6 */
  joints: THREE_NS.Group[]
  /** 관절 링 재질(속도에 따라 밝기) j1..j6 */
  rings: THREE_NS.MeshBasicMaterial[]
  /** 위 전극(가압 시 공구축 +X 로 전진) */
  ram: THREE_NS.Group
  /** 전극 캡 접촉 빛(통전 시) */
  capGlow: THREE_NS.MeshBasicMaterial
}

const RING = 0x4fe0c4

export function buildArm(THREE: Three, RoundedBoxGeometry: typeof RBG): ArmHandle {
  // 재질 — 밝은 그라파이트 커버 · 어두운 주물 · 구리 전극
  const shell = new THREE.MeshStandardMaterial({ color: 0x8e959c, metalness: 0.55, roughness: 0.36 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x1b2025, metalness: 0.7, roughness: 0.44 })
  const steel = new THREE.MeshStandardMaterial({ color: 0x5b636b, metalness: 0.9, roughness: 0.3 })
  // 베이스는 무광 — 윗면이 환경맵을 받아 하얀 원판으로 타지 않게
  const matte = new THREE.MeshStandardMaterial({ color: 0x1e2327, metalness: 0.3, roughness: 0.8 })
  const copper = new THREE.MeshStandardMaterial({ color: 0xb8794a, metalness: 1, roughness: 0.32 })
  const rings: THREE_NS.MeshBasicMaterial[] = []

  const mesh = (geo: THREE_NS.BufferGeometry, mat: THREE_NS.Material, x = 0, y = 0, z = 0) => {
    const m = new THREE.Mesh(geo, mat)
    m.position.set(x, y, z)
    return m
  }
  const rbox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r)
  /** 축이 Z 인 원통 */
  const cylZ = (r: number, len: number, seg = 32) => new THREE.CylinderGeometry(r, r, len, seg).rotateX(Math.PI / 2)
  /** 축이 X 인 원통(r0 = -X 쪽, r1 = +X 쪽) */
  const cylX = (r0: number, r1: number, len: number, seg = 32) => new THREE.CylinderGeometry(r1, r0, len, seg).rotateZ(-Math.PI / 2)
  /** 관절 링(얇은 토러스) — axis: 링이 감싸는 축 */
  const ring = (r: number, axis: 'x' | 'y' | 'z') => {
    const mat = new THREE.MeshBasicMaterial({ color: RING, transparent: true, opacity: 0.3, depthWrite: false })
    rings.push(mat)
    const g = new THREE.TorusGeometry(r, 0.006, 8, 64)
    if (axis === 'x') g.rotateY(Math.PI / 2)
    if (axis === 'y') g.rotateX(Math.PI / 2)
    return new THREE.Mesh(g, mat)
  }

  const group = new THREE.Group()
  // 베이스(고정)
  group.add(mesh(new THREE.CylinderGeometry(0.3, 0.32, 0.05, 48), matte, 0, 0.025, 0))
  group.add(mesh(new THREE.CylinderGeometry(0.24, 0.27, 0.08, 48), matte, 0, 0.09, 0))

  // J1 선회
  const j1 = new THREE.Group()
  j1.add(mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.2, 48), dark, 0, 0.23, 0))
  j1.add(mesh(rbox(0.34, 0.24, 0.36, 0.05), shell, 0.07, 0.43, 0))
  j1.add(mesh(cylZ(0.1, 0.1), dark, ARM.a1, ARM.h0, -0.21))
  const r1 = ring(0.205, 'y')
  r1.position.y = 0.335
  j1.add(r1)
  group.add(j1)

  // J2 어깨 → 상완
  const j2 = new THREE.Group()
  j2.position.set(ARM.a1, ARM.h0, 0)
  j2.add(mesh(cylZ(0.13, 0.26), shell))
  j2.add(mesh(rbox(0.17, ARM.l2, 0.15, 0.05), shell, 0, ARM.l2 / 2, 0))
  j2.add(mesh(rbox(0.1, ARM.l2 * 0.7, 0.155, 0.02), dark, -0.04, ARM.l2 / 2, 0))
  j2.add(mesh(cylZ(0.1, 0.22), shell, 0, ARM.l2, 0))
  const r2 = ring(0.135, 'z')
  r2.position.z = 0.132
  j2.add(r2)
  j1.add(j2)

  // J3 팔꿈치 → 전완(뒤쪽 모터 하우징)
  const j3 = new THREE.Group()
  j3.position.set(0, ARM.l2, 0)
  j3.add(mesh(rbox(0.6, 0.15, 0.15, 0.05), shell, 0.13, 0, 0))
  j3.add(mesh(cylX(0.075, 0.075, 0.14), dark, -0.22, 0, 0))
  const r3 = ring(0.105, 'z')
  r3.position.z = 0.112
  j3.add(r3)
  j2.add(j3)

  // J4 전완 롤
  const j4 = new THREE.Group()
  j4.position.set(ARM.l3a, 0, 0)
  j4.add(mesh(cylX(0.068, 0.058, ARM.l3b - 0.04), shell, (ARM.l3b - 0.04) / 2, 0, 0))
  const r4 = ring(0.072, 'x')
  r4.position.x = 0.012
  j4.add(r4)
  j3.add(j4)

  // J5 손목 굽힘
  const j5 = new THREE.Group()
  j5.position.set(ARM.l3b, 0, 0)
  j5.add(mesh(cylZ(0.06, 0.13), dark))
  for (const s of [-1, 1]) j5.add(mesh(rbox(0.12, 0.1, 0.02, 0.008), shell, -0.03, 0, s * 0.075))
  j5.add(mesh(cylX(0.045, 0.045, ARM.d6), steel, ARM.d6 / 2, 0, 0))
  const r5 = ring(0.064, 'z')
  r5.position.z = 0.068
  j5.add(r5)
  j4.add(j5)

  // J6 플랜지 + 서보 건
  const j6 = new THREE.Group()
  j6.position.set(ARM.d6, 0, 0)
  j6.add(mesh(cylX(0.06, 0.06, 0.03), steel, 0.015, 0, 0))
  const r6 = ring(0.064, 'x')
  r6.position.x = 0.032
  j6.add(r6)
  j6.add(mesh(rbox(0.25, 0.15, 0.14, 0.025), dark, 0.16, 0, 0))
  j6.add(mesh(cylX(0.048, 0.048, 0.2), shell, 0.13, -0.115, 0))
  j6.add(mesh(cylX(0.03, 0.03, 0.03), steel, 0.015, -0.115, 0))
  // 요크(C형): 본체 → 바깥(+Y) → 공구축 따라 아래 → 아래 전극
  const yY = GUN.yokeY
  const yX = GUN.yokeX
  j6.add(mesh(rbox(0.07, yY - 0.04, 0.05, 0.012), steel, 0.22, 0.04 + (yY - 0.04) / 2, 0))
  j6.add(mesh(rbox(yX - 0.19, 0.05, 0.05, 0.015), steel, (yX + 0.19) / 2, yY, 0))
  j6.add(mesh(rbox(0.05, yY + 0.025, 0.05, 0.015), steel, yX, yY / 2, 0))
  const lowLen = yX - 0.025 - (GUN.lowerTip + 0.012)
  j6.add(mesh(cylX(0.018, 0.018, lowLen), copper, GUN.lowerTip + 0.012 + lowLen / 2, 0, 0))
  j6.add(mesh(new THREE.ConeGeometry(0.018, 0.012, 24).rotateZ(Math.PI / 2), copper, GUN.lowerTip + 0.006, 0, 0))
  // 위 전극(램) — 닫히면 캡 끝이 TCP
  const ram = new THREE.Group()
  const shank = ARM.gun - 0.03 - 0.27
  ram.add(mesh(cylX(0.02, 0.02, shank), steel, 0.27 + shank / 2, 0, 0))
  ram.add(mesh(new THREE.ConeGeometry(0.02, 0.03, 24).rotateZ(-Math.PI / 2), copper, ARM.gun - 0.015, 0, 0))
  const capGlow = new THREE.MeshBasicMaterial({ color: 0xffb070, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  ram.add(mesh(new THREE.SphereGeometry(0.024, 16, 12), capGlow, ARM.gun - 0.004, 0, 0))
  j6.add(ram)
  j5.add(j6)

  return { group, joints: [j1, j2, j3, j4, j5, j6], rings, ram, capGlow }
}

/** 관절각을 계층에 적용 */
export function poseArm(arm: ArmHandle, q: Six) {
  const [j1, j2, j3, j4, j5, j6] = arm.joints
  j1.rotation.y = q[0]
  j2.rotation.z = -q[1]
  j3.rotation.z = -q[2]
  j4.rotation.x = q[3]
  j5.rotation.z = -q[4]
  j6.rotation.x = q[5]
}
