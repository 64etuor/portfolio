import * as THREE from 'three'
import { DESK_Y } from './constants'
import { blob, mesh, rounded, std, type Kit } from './kit'

/** R3 슬리브 단면(cm). 책상 모형과 P1S 출력물이 같은 두께를 쓴다. */
export function sleeveGeometry(depth: number) {
  const outline = rounded(15.62, 4, 2)
  outline.holes.push(rounded(15.16, 3.53, 1.765))
  return new THREE.ExtrudeGeometry(outline, { depth, bevelEnabled: false }).rotateX(-Math.PI / 2)
}

// 작업실에서는 R3의 156 × 40 × 90 mm 외피와 20° USB 받침만 작은 단면으로 만든다.
export function buildOrganizer({ onDesk, blobTex }: Kit) {
  const x = 60,
    z = 23,
    angle = -0.25
  const base = onDesk(new THREE.Group(), x, z, angle)
  const body = new THREE.Group()
  base.add(body)
  // 받침 뒤끝과 앞끝의 높이 차가 돌출 길이와 같다. 이 면을 책상에 맞춘다.
  body.rotation.x = Math.PI / 4
  body.position.set(0, (2 - 1.62) * Math.SQRT1_2, -3.2)
  const black = std('#191b1e', 0.42, 0.08)
  const sleeve = mesh(sleeveGeometry(9), black)
  // 실물 슬리브의 앞 하단 모따기. 절단면이 책상을 뚫지 않게 한다.
  const pos = sleeve.geometry.getAttribute('position')
  for (let i = 0; i < pos.count; i++) pos.setY(i, Math.max(pos.getY(i), pos.getZ(i) - 0.34))
  sleeve.geometry.computeVertexNormals()
  body.add(sleeve)
  const rib = new THREE.BoxGeometry(0.16, 7.3, 0.1)
  for (let i = -22; i <= 22; i++) {
    const strip = mesh(rib, black)
    strip.position.set(i * 0.2626, 5.35, 2)
    body.add(strip)
  }
  const profile = new THREE.Shape()
  profile.moveTo(0, 0)
  profile.lineTo(3.2, 3.2)
  profile.lineTo(3.2, 4)
  profile.lineTo(0, 5.17)
  profile.closePath()
  const wedge = mesh(new THREE.ExtrudeGeometry(profile, { depth: 11.6, bevelEnabled: false }).rotateY(-Math.PI / 2), std('#242629', 0.38))
  wedge.position.set(5.8, 1.62, 2)
  body.add(wedge)
  const slotMat = std('#050507', 0.85)
  for (const offset of [-4.6, -3, -1.4, 0.2, 1.8, 3.2, 4.6]) {
    const slot = mesh(new THREE.BoxGeometry(offset > 2 ? 0.31 : 0.5, 0.06, offset > 2 ? 0.89 : 1.25), slotMat)
    slot.position.set(offset, 6.19, 3.7)
    slot.rotation.x = Math.PI / 9
    body.add(slot)
  }
  for (const [i, color] of ['#dad3c5', '#434a52', '#c9a46e'].entries()) {
    const pen = mesh(new THREE.CylinderGeometry(0.36, 0.36, 10, 8), std(color, 0.44))
    pen.position.set(-5 + 1.65 * i, 9.8 + (i % 2) * 1.7, 0)
    pen.rotation.z = 0.14 - i * 0.115
    body.add(pen)
  }
  onDesk(blob(blobTex, 23, 14, 0.64), x, z, angle).position.y += 0.07
  const hit = mesh(new THREE.BoxGeometry(16, 9, 9.2), new THREE.MeshBasicMaterial({ visible: false }), false, false)
  hit.position.set(0, 4.5, 0)
  hit.userData.action = 'organizer'
  base.add(hit)
  return { hit, tagAt: new THREE.Vector3(x, DESK_Y + 14, z) }
}
