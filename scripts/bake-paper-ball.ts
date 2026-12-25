// 책상 위 구긴 종이 뭉치의 모양 — 받은 GLB(Blender 로 구긴 33×33 판)에서 점 자리만 뽑아 굽는다.
// 판의 UV 가 정확히 격자라 점을 격자 순서로 세우면 삼각형 · UV 는 그 자리에서 다시 만든다(room/crumple.ts).
// 로더(GLTFLoader)를 번들에 넣지 않으려고, 동봉 종이 그림은 출처가 불분명해 쓰지 않는다(줄 공책 결은 직접 그린다).
// npx tsx scripts/bake-paper-ball.ts <CrumpledPaper.glb>
import { readFileSync, writeFileSync } from 'node:fs'

const G = 33
const b = readFileSync(process.argv[2])
const len = b.readUInt32LE(12)
const j = JSON.parse(b.subarray(20, 20 + len).toString())
const bin = 20 + len + 8
const at = (i: number) => {
  const a = j.accessors[i]
  const bv = j.bufferViews[a.bufferView]
  return { count: a.count as number, off: bin + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0) }
}
const prim = j.meshes[0].primitives[0]
const pos = at(prim.attributes.POSITION)
const uv = at(prim.attributes.TEXCOORD_0)
if (pos.count !== G * G) throw new Error(`판이 ${G}×${G} 가 아니다: ${pos.count}`)
const grid = new Float32Array(G * G * 3)
let range = 0
for (let i = 0; i < pos.count; i++) {
  const u = Math.round(b.readFloatLE(uv.off + i * 8) * (G - 1))
  const v = Math.round(b.readFloatLE(uv.off + i * 8 + 4) * (G - 1))
  for (let k = 0; k < 3; k++) {
    const x = b.readFloatLE(pos.off + i * 12 + k * 4)
    grid[(v * G + u) * 3 + k] = x
    range = Math.max(range, Math.abs(x))
  }
}
const q = new Int16Array(grid.length)
for (let i = 0; i < grid.length; i++) q[i] = Math.round((grid[i] / range) * 32767)
writeFileSync(
  'src/components/workspace/room/paper-ball-baked.ts',
  `// scripts/bake-paper-ball.ts 가 쓴다 — 손대지 않는다. 구긴 ${G}×${G} 판의 점 자리(격자 순서 · Int16 · ±RANGE · base64)\nexport const GRID = ${G}\nexport const RANGE = ${range.toFixed(5)}\nexport const POINTS =\n  '${Buffer.from(q.buffer).toString('base64')}'\n`,
)
console.log('baked', pos.count, 'points, range', range.toFixed(4))
