// x-robot-teach — 작업 셀: 호(弧) 모양 2겹 플랜지 공작물 + 세로 벽 + 지그 판 · 다리 · 토글 클램프.
// 치수는 data.PART — 스팟 TCP 가 윗판 윗면(PART.top)에 놓인다.

import type * as THREE_NS from 'three'
import type { Three } from '../../_host/three/types'
import { PART } from '../data'

const RAD = Math.PI / 180

export interface WorkcellHandle {
  group: THREE_NS.Group
}

export function buildWorkcell(THREE: Three): WorkcellHandle {
  const group = new THREE.Group()
  const sheetA = new THREE.MeshStandardMaterial({ color: 0x8a939b, metalness: 0.8, roughness: 0.4, side: THREE.DoubleSide })
  const sheetB = new THREE.MeshStandardMaterial({ color: 0x5f676e, metalness: 0.8, roughness: 0.46 })
  const jig = new THREE.MeshStandardMaterial({ color: 0x23292f, metalness: 0.6, roughness: 0.5 })
  const clampM = new THREE.MeshStandardMaterial({ color: 0x3a4249, metalness: 0.6, roughness: 0.45 })

  /** 수평 링 섹터 판: 반경 [r0, r1] · 방위 ±half(도) · 두께 h, 아랫면 y0 */
  const sector = (r0: number, r1: number, half: number, h: number, y0: number, mat: THREE_NS.Material) => {
    const s = new THREE.Shape()
    const a = half * RAD
    s.absarc(0, 0, r1, -a, a, false)
    s.absarc(0, 0, r0, a, -a, true)
    const g = new THREE.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 48 })
    g.rotateX(-Math.PI / 2)
    const m = new THREE.Mesh(g, mat)
    m.position.y = y0
    return m
  }

  // 공작물: 세로 벽 + 아래판 + 윗판(윗면 = PART.top)
  const sh = PART.sheet
  const wallH = PART.top - 2 * sh - PART.wallBottom
  const wall = new THREE.Mesh(new THREE.CylinderGeometry(PART.rIn, PART.rIn, wallH, 64, 1, true, Math.PI / 2 - PART.half * RAD, 2 * PART.half * RAD), sheetA)
  wall.position.y = PART.wallBottom + wallH / 2
  group.add(wall)
  group.add(sector(PART.rIn - 0.004, PART.rOut - 0.008, PART.half, sh, PART.top - 2 * sh, sheetB))
  group.add(sector(PART.rIn - 0.004, PART.rOut, PART.half, sh, PART.top - sh, sheetA))

  // 지그 판(벽 안쪽) + 다리
  const plateY = PART.wallBottom - 0.04
  group.add(sector(0.94, PART.rIn + 0.04, PART.half + 6, 0.04, plateY, jig))
  for (const a of [-PART.half, PART.half]) {
    for (const r of [1.0, PART.rIn - 0.02]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.05, plateY, 0.05), jig)
      leg.position.set(r * Math.cos(a * RAD), plateY / 2, r * Math.sin(a * RAD))
      group.add(leg)
    }
  }

  // 토글 클램프 — 스팟 사이(경로 밖), 플랜지 안쪽 가장자리를 누른다. 로컬 +X = 반경 바깥.
  for (const a of [-27, -9, 9, 27]) {
    const c = new THREE.Group()
    c.rotation.y = -a * RAD
    const post = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.4, 0.04), clampM)
    post.position.set(1.02, plateY + 0.2, 0)
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.022, 0.03), clampM)
    arm.position.set(1.12, PART.top + 0.05, 0)
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.035), jig)
    pad.position.set(1.205, PART.top + 0.02, 0)
    c.add(post, arm, pad)
    group.add(c)
  }
  return { group }
}
