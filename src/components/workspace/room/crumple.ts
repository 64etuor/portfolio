// 구겨 버린 종이 뭉치 — Blender 로 구긴 줄 공책 한 장(33×33 판)의 점 자리를 구워 싣고(paper-ball-baked · scripts/bake-paper-ball.ts),
// 삼각형 · UV 는 격자로 다시 만든다. 장의 결(줄 · 여백 선)은 캔버스로 그린다 — 앞뒤가 같은 종이라 양면으로 그린다.
// 해 본 것(docs/experiments/2026-12-25-crumpled-paper.md): 공을 흔들기 = 돌 · 털뭉치 · 매끈한 알, 그림 빌보드 = 붙여 넣은 티,
// 천 시뮬레이션으로 직접 구기기 = 종이 같지만 잘게 각져 공책 장으로는 덜 읽힘.
import * as THREE from 'three'
import { canvas } from '@/lib/desk/canvas'
import { GRID, POINTS, RANGE } from './paper-ball-baked'

let shape: THREE.BufferGeometry | null = null

/** 구긴 장의 모양(가장 먼 점까지 1) — 한 번 풀어 두고 뭉치마다 복제해 돌리고 늘인다 */
function base() {
  if (shape) return shape
  const q = new Int16Array(Uint8Array.from(atob(POINTS), (c) => c.charCodeAt(0)).buffer)
  const pos = new Float32Array(q.length)
  let far = 0
  for (let i = 0; i < q.length; i += 3) {
    for (let k = 0; k < 3; k++) pos[i + k] = (q[i + k] / 32767) * RANGE
    far = Math.max(far, Math.hypot(pos[i], pos[i + 1], pos[i + 2]))
  }
  for (let i = 0; i < pos.length; i++) pos[i] /= far
  const uv = new Float32Array(GRID * GRID * 2)
  const index: number[] = []
  for (let v = 0; v < GRID; v++)
    for (let u = 0; u < GRID; u++) {
      uv[(v * GRID + u) * 2] = u / (GRID - 1)
      uv[(v * GRID + u) * 2 + 1] = v / (GRID - 1)
      if (u < GRID - 1 && v < GRID - 1) {
        const a = v * GRID + u
        index.push(a, a + 1, a + GRID, a + 1, a + GRID + 1, a + GRID)
      }
    }
  shape = new THREE.BufferGeometry()
  shape.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  shape.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  shape.setIndex(index)
  shape.computeVertexNormals()
  return shape
}

/** 구긴 종이 뭉치 — 반지름 r, seed 마다 다르게 돌리고 조금씩 늘인다 */
export function crumple(r: number, seed: number) {
  const g = base().clone()
  g.scale(r * (0.95 + ((seed * 7) % 10) / 100), r * (0.86 + ((seed * 3) % 10) / 100), r * (0.95 + ((seed * 5) % 10) / 100))
  g.rotateX(seed * 0.37).rotateY(seed * 1.1).rotateZ(seed * 0.21)
  return g
}

/** 줄 공책 한 장의 결 — 옅은 파란 줄, 붉은 여백 선, 종이 얼룩 */
export function linedPaper() {
  const c = canvas(256, 356)
  const ctx = c.getContext('2d')!
  ctx.fillStyle = '#fbf8f0'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = 'rgba(120, 100, 70, 0.03)'
  for (let i = 0; i < 160; i++) ctx.fillRect((i * 97) % 256, (i * 61) % 356, 2, 2)
  ctx.strokeStyle = 'rgba(96, 140, 200, 0.55)'
  ctx.lineWidth = 1.4
  for (let y = 40; y < c.height; y += 13) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(c.width, y)
    ctx.stroke()
  }
  ctx.strokeStyle = 'rgba(214, 80, 70, 0.6)'
  ctx.beginPath()
  ctx.moveTo(44, 0)
  ctx.lineTo(44, c.height)
  ctx.stroke()
  return c
}
