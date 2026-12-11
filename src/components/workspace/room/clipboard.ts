// 클립보드(스킬) — 책상 왼쪽, 벽에 기대 세웠다. 그 앞 책상 위에 홀로그램 투영기(holo.ts).
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { drawWood, tex } from '../textures'
import { DESK_Y } from './constants'
import { blob, holeMesh, mesh, previewPlane, std, type Kit } from './kit'
import { buildHolo } from './holo'
import type { Surface } from '.'

export function buildClipboard(kit: Kit) {
  const { root, keep, blobTex, onDesk } = kit
  // ── 클립보드(스킬) — 벽에 기대 세웠다 ───────────────────────
  const clipboard = new THREE.Group()
  const BW = 23
  const BH = 32
  const board = mesh(new RoundedBoxGeometry(BW, BH, 0.5, 2, 0.8), std('#8a6440', 0.6, 0, { map: keep(tex(drawWood(512, 512, '#9a7048', '#5a3a1e', 19))) }))
  board.position.y = BH / 2
  clipboard.add(board)
  const CPW = 21
  const CPH = 27.5
  const clipAnchor = new THREE.Object3D()
  clipAnchor.position.set(0, BH / 2 - 1.6, 0.3)
  clipboard.add(clipAnchor)
  const clipCanvas = document.createElement('canvas')
  const clipTex = keep(tex(clipCanvas))
  const clipPreview = previewPlane(CPW, CPH, std('#ffffff', 0.86, 0, { map: clipTex, transparent: true }))
  clipAnchor.add(clipPreview)
  const clipHole = holeMesh(CPW, CPH)
  clipHole.position.z = 0.02
  clipAnchor.add(clipHole)
  const chrome = std('#d9d9d9', 0.22, 1)
  const clamp = mesh(new RoundedBoxGeometry(10, 3.4, 1.4, 2, 0.5), chrome)
  clamp.position.set(0, BH - 2.6, 0.7)
  clipboard.add(clamp)
  const spring = mesh(new THREE.CylinderGeometry(0.7, 0.7, 7, 16), chrome)
  spring.rotation.z = Math.PI / 2
  spring.position.set(0, BH - 1.2, 1.3)
  clipboard.add(spring)
  onDesk(clipboard, -78, 9.5, 0.12)
  clipboard.rotation.order = 'YXZ'
  clipboard.rotation.x = -0.24
  const cbBlob = blob(blobTex, 30, 10, 0.5)
  cbBlob.position.set(-78, DESK_Y + 0.05, 9)
  root.add(cbBlob)

  // 클립보드 앞 책상 위 — 스킬 장면이 도는 홀로그램 투영기
  const holo = buildHolo(kit, { x: -78, z: 46 })

  const surface: Surface = {
    id: 'clipboard',
    anchor: clipAnchor,
    w: CPW,
    h: CPH,
    preview: clipPreview,
    previewCanvas: clipCanvas,
    previewTex: clipTex,
    hole: clipHole,
    pickables: [board, clipPreview, clamp, ...holo.pickables],
    extras: [],
    // 다가가면 클립보드 아래 앞의 홀로그램까지 함께 담는다
    frameBelow: 17,
    tilt: 0,
  }
  return { surface, holo }
}
