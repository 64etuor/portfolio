// 시화(여행 · 이병률) — 책상 위 탁상시계 뒤에 세운 호두나무 액자. 인쇄면은 클릭 판정도 맡는다.
// 누르면 카메라가 인쇄면 정면에 서고 같은 크기 · 자리에 HTML 판독면(Workspace .poemReader)이 겹친다 — 액자 테는 인쇄 폭의 1/26.
import * as THREE from 'three'
import { DESK_Y } from './constants'
import { mesh, rounded, std, type Kit } from './kit'

/** 시계(x 2, z 18) 바로 뒤 — 컴퓨터와 프린터 사이 */
const AT = { x: 2, z: 7.5, ry: -0.06 }
/** 인쇄면 · 테 바깥(cm) — 테 = 바깥 폭 / 26(판독면의 padding 과 같은 비) */
const PW = 18
const PH = 24
const FW = 19.5
const FH = 25.5
const DEPTH = 1
/** 뒤로 기댄 각 — 받침 다리가 뒤에서 버틴다 */
const LEAN = 0.14

export function buildPoem(kit: Kit) {
  const { root } = kit
  const stand = new THREE.Group()
  const frame = new THREE.Group()
  const walnut = std('#61402b', 0.5)
  const border = rounded(FW, FH, 0.3)
  border.holes.push(rounded(PW, PH, 0.06))
  const moulding = mesh(new THREE.ExtrudeGeometry(border, { depth: DEPTH, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 2 }), walnut)
  const backing = mesh(new THREE.BoxGeometry(FW - 0.2, FH - 0.2, 0.3), walnut)
  backing.position.z = 0.15
  const paper = std('#fffaf2', 0.94, 0, { map: kit.blank.white, emissive: '#3a3023' })
  kit.photo('/textures/travel.webp', true, (t) => {
    paper.map = t
    paper.emissiveMap = t
    paper.needsUpdate = true
  })
  const hit = mesh(new THREE.PlaneGeometry(PW, PH), paper, false, true)
  hit.position.z = DEPTH * 0.85
  hit.userData.action = 'poem'
  frame.add(moulding, backing, hit)
  // 아래 변이 책상에 닿게 올리고, 그 변을 축으로 뒤로 기댄다
  frame.position.y = FH / 2
  const lean = new THREE.Group()
  lean.rotation.x = -LEAN
  lean.add(frame)
  stand.add(lean)
  // 받침 다리 — 액자 뒤 2/3 높이에서 책상까지
  const top = new THREE.Vector3(0, FH * 0.6 * Math.cos(LEAN), -FH * 0.6 * Math.sin(LEAN) - 0.2)
  const foot = new THREE.Vector3(0, 0, -5.2)
  const leg = mesh(new THREE.BoxGeometry(1.4, top.distanceTo(foot), 0.35), walnut)
  leg.position.copy(top).add(foot).multiplyScalar(0.5)
  leg.rotation.x = Math.atan2(top.z - foot.z, top.y - foot.y)
  stand.add(leg)
  stand.position.set(AT.x, DESK_Y, AT.z)
  stand.rotation.y = AT.ry
  root.add(stand)
  stand.updateMatrixWorld(true)
  return {
    hit,
    /** 테 바깥 폭(cm) — 카메라가 이 폭을 판독면 폭에 맞춘다 */
    frameW: FW,
    tagAt: frame.localToWorld(new THREE.Vector3(0, FH / 2 + 5, 1)),
  }
}
