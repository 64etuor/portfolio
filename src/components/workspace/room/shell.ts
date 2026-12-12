// 방(벽 · 바닥 · 걸레받이 · 콘센트)과 책상.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { drawPlanks, drawPlaster, drawWood, tex } from '../textures'
import { DESK_L, DESK_R, DESK_Y, WIN } from './constants'
import { blob, mesh, std, type Kit } from './kit'

export function buildShell(kit: Kit) {
  const { root, keep, photo, blank, blobTex } = kit
  // ── 방 ────────────────────────────────────────────────────
  const plaster = drawPlaster(512)
  const wallMap = keep(tex(plaster, true, [6, 3]))
  const wallRough = keep(tex(plaster, false, [6, 3]))
  // 벽은 창 자리가 뚫린 판(창 밖 하늘이 그 구멍으로 보인다). UV 는 예전 평면(900 × 360)과 같게 맞춘다
  const wallShape = new THREE.Shape()
  wallShape.moveTo(-450, 0)
  wallShape.lineTo(450, 0)
  wallShape.lineTo(450, 360)
  wallShape.lineTo(-450, 360)
  wallShape.lineTo(-450, 0)
  const opening = new THREE.Path()
  opening.moveTo(WIN.x - WIN.w / 2, WIN.y - WIN.h / 2)
  opening.lineTo(WIN.x - WIN.w / 2, WIN.y + WIN.h / 2)
  opening.lineTo(WIN.x + WIN.w / 2, WIN.y + WIN.h / 2)
  opening.lineTo(WIN.x + WIN.w / 2, WIN.y - WIN.h / 2)
  opening.lineTo(WIN.x - WIN.w / 2, WIN.y - WIN.h / 2)
  wallShape.holes.push(opening)
  const wallGeo = new THREE.ShapeGeometry(wallShape)
  {
    const pos = wallGeo.attributes.position
    const uv = wallGeo.attributes.uv
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + 450) / 900, pos.getY(i) / 360)
  }
  // 사진(노멀)이 올 자리는 평평한 노멀로 먼저 채워 둔다 — 사진이 들어와도 셰이더가 그대로다
  const wallMat = std('#ece6da', 0.92, 0, { map: wallMap, roughnessMap: wallRough, normalMap: blank.normal, normalScale: new THREE.Vector2(0.45, 0.45), bumpScale: 0.25 })
  // 실사: 칠한 미장벽의 요철(노멀) — 창으로 드는 햇빛이 비스듬히 긁을 때 벽이 진짜 벽처럼 보인다
  photo(
    '/textures/plaster_nor.webp',
    false,
    (t) => {
      wallMat.normalMap = t
      wallMat.needsUpdate = true
    },
    { repeat: [5, 2] },
    () => {
      // 사진이 없으면 캔버스 결로 요철을 낸다
      wallMat.normalMap = null
      wallMat.bumpMap = wallRough
      wallMat.needsUpdate = true
    },
  )
  const wall = mesh(wallGeo, wallMat, false, true)
  root.add(wall)
  // 사진이 올 자리(색 · 거칠기)는 1×1 흰 텍스처로 — 거칠기 맵이 1 이라 보이는 값은 roughness 그대로다
  const floorMat = std('#ffffff', 0.55, 0, { map: blank.white, roughnessMap: blank.white, clearcoat: 0.25, clearcoatRoughness: 0.4 })
  photo(
    '/textures/floor_diff.webp',
    true,
    (t) => {
      floorMat.map = t
      floorMat.needsUpdate = true
    },
    { repeat: [4.5, 3] },
    () => {
      floorMat.map = keep(tex(drawPlanks(1024, 1024), true, [3, 3]))
      floorMat.needsUpdate = true
    },
  )
  photo(
    '/textures/floor_rough.webp',
    false,
    (t) => {
      floorMat.roughnessMap = t
      floorMat.roughness = 1
      floorMat.needsUpdate = true
    },
    { repeat: [4.5, 3] },
    () => {
      floorMat.roughnessMap = null
      floorMat.needsUpdate = true
    },
  )
  const floor = mesh(new THREE.PlaneGeometry(900, 600), floorMat, false, true)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, 300)
  root.add(floor)
  const base = mesh(new THREE.BoxGeometry(900, 9, 1.6), std('#f1ede4', 0.5), false, true)
  base.position.set(0, 4.5, 0.8)
  root.add(base)
  // 콘센트
  const plate = mesh(new RoundedBoxGeometry(7, 11, 0.8, 2, 0.6), std('#f4f1ea', 0.45))
  plate.position.set(-118, 32, 0.4)
  root.add(plate)

  // ── 책상 ──────────────────────────────────────────────────
  const deskMat = std('#ffffff', 0.48, 0, { map: blank.white, roughnessMap: blank.white, clearcoat: 0.35, clearcoatRoughness: 0.32 })
  // 실사 오크 무늬목 — 결이 상판의 긴 쪽으로 흐르게 돌린다
  photo(
    '/textures/oak_diff.webp',
    true,
    (t) => {
      deskMat.map = t
      deskMat.needsUpdate = true
    },
    { repeat: [1.4, 0.55], rotation: Math.PI / 2 },
    () => {
      deskMat.map = keep(tex(drawWood(2048, 512, '#c79a6a', '#6e4626', 3), true))
      deskMat.needsUpdate = true
    },
  )
  photo(
    '/textures/oak_rough.webp',
    false,
    (t) => {
      deskMat.roughnessMap = t
      deskMat.roughness = 0.9
      deskMat.needsUpdate = true
    },
    { repeat: [1.4, 0.55], rotation: Math.PI / 2 },
    () => {
      deskMat.roughnessMap = null
      deskMat.needsUpdate = true
    },
  )
  // 책상 — 왼쪽으로 넓혔다(클립보드 + 옆 홀로그램 투영기 자리). DESK_L · DESK_R = 왼 · 오른 끝(x)
  const top = mesh(new RoundedBoxGeometry(DESK_R - DESK_L, 3.6, 72, 3, 0.8), deskMat)
  top.position.set((DESK_L + DESK_R) / 2, DESK_Y - 1.8, 38)
  root.add(top)
  const steel = std('#1e1e20', 0.42, 0.65)
  for (const sx of [-1, 1]) {
    for (const z of [8, 68]) {
      const leg = mesh(new THREE.BoxGeometry(3.2, DESK_Y - 3.6, 3.2), steel)
      leg.position.set(sx < 0 ? DESK_L + 6 : DESK_R - 6, (DESK_Y - 3.6) / 2, z)
      root.add(leg)
    }
    const rail = mesh(new THREE.BoxGeometry(3.2, 3.2, 60), steel)
    rail.position.set(sx < 0 ? DESK_L + 6 : DESK_R - 6, 12, 38)
    root.add(rail)
  }
  const apron = mesh(new THREE.BoxGeometry(DESK_R - DESK_L - 12, 7, 2), steel)
  apron.position.set((DESK_L + DESK_R) / 2, DESK_Y - 7, 9)
  root.add(apron)
  // 책상 밑 그늘
  const deskBlob = blob(blobTex, DESK_R - DESK_L + 34, 110, 0.5)
  deskBlob.position.set((DESK_L + DESK_R) / 2, 0.05, 40)
  root.add(deskBlob)

  return { wallMap }
}
