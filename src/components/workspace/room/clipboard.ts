// 클립보드(스킬) — 책상 왼쪽, 벽에 기대 세웠다. 그 앞 책상 위에 홀로그램 투영기(holo.ts).
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { drawWood, tex } from '../textures'
import { DESK_Y } from './constants'
import { blob, holeMesh, mesh, previewPlane, std, type Kit } from './kit'
import { buildHolo, HOLO_HALF_W } from './holo'
import type { Surface } from '.'

/** 클립보드 자리(x) · 홀로그램 투영기 자리 */
const CLIP_X = -118
const HOLO_AT = { x: -84, z: 14 }

export function buildClipboard(kit: Kit) {
  const { root, keep, blobTex, onDesk } = kit
  // ── 클립보드(스킬) — 벽에 기대 세웠다 ───────────────────────
  const clipboard = new THREE.Group()
  // 크기 — 다가갔을 때 안의 페이지가 읽히게 키웠다(면 비율은 미리보기 iframe 760 × 995 와 같다)
  const K = 1.3
  const BW = 23 * K
  const BH = 32 * K
  const board = mesh(new RoundedBoxGeometry(BW, BH, 0.5, 2, 0.8), std('#8a6440', 0.6, 0, { map: keep(tex(drawWood(512, 512, '#9a7048', '#5a3a1e', 19))) }))
  board.position.y = BH / 2
  clipboard.add(board)
  const CPW = 21 * K
  const CPH = 27.5 * K
  const clipAnchor = new THREE.Object3D()
  clipAnchor.position.set(0, BH / 2 - 1.6 * K, 0.3)
  clipboard.add(clipAnchor)
  const clipCanvas = document.createElement('canvas')
  const clipTex = keep(tex(clipCanvas))
  const clipPreview = previewPlane(CPW, CPH, std('#ffffff', 0.86, 0, { map: clipTex, transparent: true }))
  clipAnchor.add(clipPreview)
  const clipHole = holeMesh(CPW, CPH)
  clipHole.position.z = 0.02
  clipAnchor.add(clipHole)
  const chrome = std('#d9d9d9', 0.22, 1)
  const clamp = mesh(new RoundedBoxGeometry(10 * K, 3.4 * K, 1.4, 2, 0.5), chrome)
  clamp.position.set(0, BH - 2.6 * K, 0.7)
  clipboard.add(clamp)
  const spring = mesh(new THREE.CylinderGeometry(0.7 * K, 0.7 * K, 7 * K, 16), chrome)
  spring.rotation.z = Math.PI / 2
  spring.position.set(0, BH - 1.2 * K, 1.3)
  clipboard.add(spring)
  onDesk(clipboard, CLIP_X, 14, 0.1)
  clipboard.rotation.order = 'YXZ'
  clipboard.rotation.x = -0.24
  const cbBlob = blob(blobTex, 30 * K, 10, 0.5)
  cbBlob.position.set(CLIP_X, DESK_Y + 0.05, 13.5)
  root.add(cbBlob)

  // 클립보드 오른쪽 책상 위 — 스킬 장면이 도는 홀로그램 투영기(실제 /skills 페이지와 같은 배치)
  const holo = buildHolo(kit, HOLO_AT)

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
    // 다가가면 오른쪽 홀로그램까지 함께 담는다 — 세로로 긴 판 옆 빈 가로 자리를 쓰니 판은 화면 높이를 그대로 채운다
    frameRight: HOLO_AT.x + HOLO_HALF_W + 3 - (CLIP_X + CPW / 2),
    tilt: 0,
  }
  return { surface, holo }
}
