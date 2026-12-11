// x-mrp — 주인공 팩의 움직임: 조립 → 레벨 1 · 2 분해(BOM 전개 그대로) → 부품이 품목 행 머리로 → 되돌아와 재조립.
// 시각 u 만으로 자세를 정한다. 콜아웃 앵커(월드 좌표)도 여기서 낸다.

import type * as THREE_NS from 'three'
import type { Three } from '../_host/three/types'
import { lerp } from '../_host/math'
import { HEAD, zOf } from './build'
import { PACK, type PackHandle, type Piece } from './pack'
import { TIMELINE, ease, explode1At, explode2At, implodeAt, travelAt } from './timeline'

/** 주인공 팩 자리 · 배율 · 자전(rad) */
const HERO = { x: 0.9, y: 1.62, z: -0.6, s: 0.6, yaw0: 0.62, yaw1: 0.18 }
/** 레벨 2 분해 때 셀 간격 배율 */
const SPREAD = 1.32
/** 행 머리로 날아갈 때 위로 부푸는 높이 */
const LIFT = 1.1

/** 콜아웃 — 품목 행 · 붙을 부품(pack.pieces 인덱스 또는 셀 번호) · 부품 좌표 안 앵커 · 글자 쪽 */
export const CALLOUTS: { row: number; on: 'piece' | 'cell'; ref: number; at: [number, number, number]; side: 'l' | 'r' | 'c' }[] = [
  { row: 0, on: 'piece', ref: 6, at: [0, 0.34, 0], side: 'c' },
  { row: 7, on: 'piece', ref: 6, at: [1.16, 0, -0.56], side: 'r' },
  { row: 6, on: 'piece', ref: 7, at: [1.24, 0, 0.2], side: 'r' },
  { row: 5, on: 'piece', ref: 8, at: [1.02, 0, -0.03], side: 'r' },
  { row: 4, on: 'piece', ref: 9, at: [0.03, 0.22, -0.49], side: 'r' },
  { row: 1, on: 'piece', ref: 3, at: [0.5, 0, 0.46], side: 'r' },
  { row: 3, on: 'piece', ref: 2, at: [-0.47, 0, -0.1], side: 'l' },
  { row: 2, on: 'cell', ref: 12, at: [-0.12, -0.1, 0], side: 'l' },
]

export function heroMotion(THREE: Three, pack: PackHandle) {
  const m4 = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const yAxis = new THREE.Vector3(0, 1, 0)
  const sv = new THREE.Vector3()
  const A = new THREE.Vector3()
  const B = new THREE.Vector3()
  const L = new THREE.Vector3()
  const anchors = CALLOUTS.map(() => new THREE.Vector3())
  const refPiece: (Piece | undefined)[] = CALLOUTS.map((c) => (c.on === 'piece' ? pack.pieces[c.ref] : undefined))
  // 부품별 현재 자세(콜아웃 앵커용)
  const pose = new Map<Piece, { pos: THREE_NS.Vector3; s: number; yaw: number }>()
  for (const p of pack.pieces) pose.set(p, { pos: new THREE.Vector3(), s: 1, yaw: 0 })
  const cellPos = pack.cells.map(() => new THREE.Vector3())
  const cellS = new Float32Array(pack.cells.length)
  const cellYaw = new Float32Array(pack.cells.length)

  /** 팩 좌표 → 월드(자전 포함) */
  const toWorld = (out: THREE_NS.Vector3, local: THREE_NS.Vector3, yaw: number) => {
    const x = (local.x * Math.cos(yaw) + local.z * Math.sin(yaw)) * HERO.s
    const z = (-local.x * Math.sin(yaw) + local.z * Math.cos(yaw)) * HERO.s
    return out.set(HERO.x + x, HERO.y + (local.y - PACK.cy) * HERO.s, HERO.z + z)
  }
  /** 위로 부푼 2차 베지어 */
  const arc = (out: THREE_NS.Vector3, a: THREE_NS.Vector3, b: THREE_NS.Vector3, k: number) => {
    const cx = (a.x + b.x) / 2
    const cy = Math.max(a.y, b.y) + LIFT
    const cz = (a.z + b.z) / 2
    const u = 1 - k
    return out.set(u * u * a.x + 2 * u * k * cx + k * k * b.x, u * u * a.y + 2 * u * k * cy + k * k * b.y, u * u * a.z + 2 * u * k * cz + k * k * b.z)
  }
  const headAt = (out: THREE_NS.Vector3, row: number, off: THREE_NS.Vector3) => out.set(HEAD.x + off.x * HEAD.s, HEAD.y + off.y * HEAD.s, zOf(row) + off.z * HEAD.s)

  function update(u: number, appear: number) {
    const yaw = lerp(HERO.yaw0, HERO.yaw1, ease(u, [0, TIMELINE.travel.start])) + (HERO.yaw0 - HERO.yaw1) * ease(u, [TIMELINE.back.start, TIMELINE.cycle])
    const imp = implodeAt(u)
    const e2 = explode2At(u) * imp
    for (const p of pack.pieces) {
      const e1 = explode1At(u, p.k) * imp
      L.copy(p.home).addScaledVector(p.ex1, e1).addScaledVector(p.ex2, e2)
      toWorld(A, L, yaw)
      headAt(B, p.row, p.head)
      const tr = travelAt(u, p.k)
      const ps = pose.get(p)!
      arc(ps.pos, A, B, tr)
      ps.s = lerp(HERO.s, HEAD.s, tr)
      ps.yaw = (yaw + p.spin * e1) * (1 - tr)
      p.group.position.copy(ps.pos)
      p.group.position.y += (1 - appear) * -0.25
      p.group.scale.setScalar(ps.s)
      p.group.rotation.y = ps.yaw
      // 세운 기판은 행 머리에 눕힌다(위에서 보이게)
      if (p.spin) p.group.rotation.z = (Math.PI / 2) * tr
    }
    pack.cells.forEach((c, i) => {
      const m = pack.modules[c.mod]
      const k = 4 + c.mod
      const e1 = explode1At(u, k) * imp
      // 모듈째 올라갔다가(레벨 1) 모듈 안에서 셀 간격이 벌어진다(레벨 2)
      L.copy(c.home).addScaledVector(m.ex1, e1)
      L.x += (c.home.x - m.center.x) * (SPREAD - 1) * e2
      L.z += (c.home.z - m.center.z) * (SPREAD - 1) * e2
      toWorld(A, L, yaw)
      headAt(B, 2, c.head)
      const tr = travelAt(u, k + (i % 16) * 0.12)
      arc(cellPos[i], A, B, tr)
      cellPos[i].y += (1 - appear) * -0.25
      cellS[i] = lerp(HERO.s, HEAD.s, tr)
      cellYaw[i] = yaw * (1 - tr)
      q.setFromAxisAngle(yAxis, cellYaw[i])
      m4.compose(cellPos[i], q, sv.setScalar(cellS[i]))
      pack.cellBody.setMatrixAt(i, m4)
      pack.cellCap.setMatrixAt(i, m4)
    })
    pack.cellBody.instanceMatrix.needsUpdate = true
    pack.cellCap.instanceMatrix.needsUpdate = true

    // 콜아웃 앵커
    CALLOUTS.forEach((c, i) => {
      if (c.on === 'cell') {
        const s = cellS[c.ref]
        anchors[i].set(c.at[0] * s, c.at[1] * s, c.at[2] * s).add(cellPos[c.ref])
        return
      }
      const ps = pose.get(refPiece[i]!)!
      const lx = c.at[0]
      const lz = c.at[2]
      anchors[i].set(
        ps.pos.x + (lx * Math.cos(ps.yaw) + lz * Math.sin(ps.yaw)) * ps.s,
        ps.pos.y + c.at[1] * ps.s,
        ps.pos.z + (-lx * Math.sin(ps.yaw) + lz * Math.cos(ps.yaw)) * ps.s,
      )
    })

    // BP-48V 행 머리 — 팩 외곽 유령: 부품이 떠나면 나타난다
    pack.ghost.position.set(HEAD.x, HEAD.y + (PACK.h / 2 - 0.05) * HEAD.s, zOf(0))
    pack.ghost.scale.setScalar(HEAD.s)
    return { anchors, ghost: travelAt(u, 0) }
  }

  return { update }
}
