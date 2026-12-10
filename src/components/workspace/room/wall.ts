// 벽에 건 것 — 간트 포스터(프로젝트) · 코르크 보드(장면).
import * as THREE from 'three'
import { canvas } from '@/lib/desk/canvas'
import { tex } from '../textures'
import { buildCorkBoard } from '../board'
import { holeMesh, mesh, previewPlane, rounded, std, type Kit } from './kit'
import type { Surface } from '.'

export function buildWall(kit: Kit) {
  const { root, keep, photo, pending } = kit
  // ── 벽: 간트 포스터(프로젝트) ───────────────────────────────
  const GW = 112
  const GH = 63
  const poster = new THREE.Group()
  const frameDepth = 2.4
  const fw = GW + 2 * 6 + 2 * 2.2
  const fh = GH + 2 * 6 + 2 * 2.2
  const frameShape = rounded(fw, fh, 0.6)
  frameShape.holes.push(rounded(fw - 4.4, fh - 4.4, 0.2) as unknown as THREE.Path)
  const frame = mesh(
    new THREE.ExtrudeGeometry(frameShape, { depth: frameDepth, bevelEnabled: true, bevelThickness: 0.3, bevelSize: 0.3, bevelSegments: 2 }),
    std('#1b1b1d', 0.35, 0.6),
  )
  poster.add(frame)
  const mat = mesh(new THREE.PlaneGeometry(fw - 4.4, fh - 4.4), std('#f4f2ec', 0.9), false, true)
  mat.position.z = 0.6
  poster.add(mat)
  const posterAnchor = new THREE.Object3D()
  posterAnchor.position.z = 0.7
  poster.add(posterAnchor)
  const posterCanvas = document.createElement('canvas')
  const posterTex = keep(tex(posterCanvas))
  const posterPreview = previewPlane(GW, GH, std('#ffffff', 0.8, 0, { map: posterTex, transparent: true }))
  posterAnchor.add(posterPreview)
  const posterHole = holeMesh(GW, GH)
  posterHole.position.z = 0.02
  posterAnchor.add(posterHole)
  // 유리(아주 옅은 반사)
  const glass = new THREE.Mesh(
    new THREE.PlaneGeometry(fw - 4.4, fh - 4.4),
    new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.05, transmission: 0, transparent: true, opacity: 0.06, metalness: 0, envMapIntensity: 2.5 }),
  )
  glass.position.z = frameDepth + 0.1
  glass.renderOrder = 3
  poster.add(glass)
  poster.position.set(-40, 166, 0.4)
  root.add(poster)

  // ── 벽: 코르크 보드(장면) ──────────────────────────────────
  const KW = 64
  const KH = 46
  // 틀 · 코르크 · 꽂힌 것들은 board.ts — 여기선 실제 페이지 자리(미리보기 사진 · 구멍)만 얹는다
  const corkBoard = buildCorkBoard(KW, KH, { keep, photo })
  pending.push(corkBoard.ready)
  const cork = corkBoard.group
  const boardAnchor = corkBoard.anchor
  const boardCanvas = canvas(2, 2)
  const boardTex = keep(tex(boardCanvas))
  // 둘러볼 땐 비워 둔다(3D 로 꽂힌 물건이 보인다) — 다가가는 동안 엔진이 실제 페이지 사진을 그 위로 스미게 한다
  const boardPreview = previewPlane(KW, KH, std('#ffffff', 0.95, 0, { map: corkBoard.corkMat.map, transparent: true, opacity: 0 }))
  boardPreview.visible = false
  boardAnchor.add(boardPreview)
  const boardHole = holeMesh(KW, KH)
  boardHole.position.z = 0.02
  boardAnchor.add(boardHole)
  const extras = corkBoard.extras
  cork.position.set(70, 158, 0)
  root.add(cork)

  const posterSurface: Surface = {
    id: 'poster',
    anchor: posterAnchor,
    w: GW,
    h: GH,
    preview: posterPreview,
    previewCanvas: posterCanvas,
    previewTex: posterTex,
    hole: posterHole,
    pickables: [frame, mat, posterPreview],
    extras: [],
    tilt: 0,
  }
  const boardSurface: Surface = {
    id: 'board',
    anchor: boardAnchor,
    w: KW,
    h: KH,
    preview: boardPreview,
    previewCanvas: boardCanvas,
    previewTex: boardTex,
    hole: boardHole,
    pickables: [...corkBoard.pick, boardPreview],
    extras,
    tilt: 0,
  }
  return { poster: posterSurface, board: boardSurface }
}
