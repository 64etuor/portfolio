// 구겨 버린 종이 뭉치 — Blender 로 구긴 줄 공책 한 장(33×33 판)의 점 자리를 구워 싣고(paper-ball-baked · scripts/bake-paper-ball.ts),
// 삼각형 · UV 는 격자로 다시 만든다. 접힌 골은 언샤프로 깊게 하고 날은 법선을 나눠 세운다(각진 종이).
// 장의 결은 이 노트에서 찢은 장(doodles.drawScrapPage) — 앞뒤가 같은 종이라 양면으로 그린다.
// 해 본 것(docs/experiments/2026-12-25-crumpled-paper.md): 공을 흔들기 = 돌 · 털뭉치 · 매끈한 알, 그림 빌보드 = 붙여 넣은 티,
// 천 시뮬레이션으로 직접 구기기 = 종이 같지만 잘게 각져 공책 장으로는 덜 읽힘.
import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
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
  sharpen(pos)
  far = 0
  for (let i = 0; i < pos.length; i += 3) far = Math.max(far, Math.hypot(pos[i], pos[i + 1], pos[i + 2]))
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
  // 접힌 자리는 날을 세우고(그 각보다 꺾인 면끼리는 법선을 나누지 않는다) 판판한 면만 부드럽게
  shape = toCreasedNormals(shape, CREASE)
  return shape
}

/** 접힌 날 — 이웃 면이 이 각보다 꺾이면 모서리로 그린다 */
const CREASE = 0.7
/** 접힌 골을 더 깊게 — 이웃 평균에서 멀어진 만큼을 한 번 더 민다(언샤프). 클수록 각지고, 너무 크면 장이 찢긴 듯 뾰족해진다 */
const SHARPEN = 0.35

function sharpen(pos: Float32Array) {
  const src = pos.slice()
  for (let v = 0; v < GRID; v++)
    for (let u = 0; u < GRID; u++) {
      const i = (v * GRID + u) * 3
      const nb: number[] = []
      if (u > 0) nb.push(i - 3)
      if (u < GRID - 1) nb.push(i + 3)
      if (v > 0) nb.push(i - GRID * 3)
      if (v < GRID - 1) nb.push(i + GRID * 3)
      for (let k = 0; k < 3; k++) {
        let avg = 0
        for (const j of nb) avg += src[j + k]
        pos[i + k] = src[i + k] + SHARPEN * (src[i + k] - avg / nb.length)
      }
    }
}

/** 구긴 종이 뭉치 — 반지름 r, seed 마다 다르게 돌리고 조금씩 늘인다 */
export function crumple(r: number, seed: number) {
  const g = base().clone()
  g.scale(r * (0.95 + ((seed * 7) % 10) / 100), r * (0.86 + ((seed * 3) % 10) / 100), r * (0.95 + ((seed * 5) % 10) / 100))
  g.rotateX(seed * 0.37).rotateY(seed * 1.1).rotateZ(seed * 0.21)
  return g
}
