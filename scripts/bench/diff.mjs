// 두 PNG 의 픽셀 차이 — 평균 절대 차(0–255, RGB), 임계 넘는 픽셀 %, 큰 차이 영역 상자(16px 격자의 연결 성분).
//   node scripts/bench/diff.mjs <a.png> <b.png> [heatmap.png] [threshold=24]
// heatmap: A 를 흐린 회색으로 깔고 차이를 빨강으로. 크기가 다르면 exit 2.
import sharp from 'sharp'

const [A, B, HEAT, TH = '24'] = process.argv.slice(2)
if (!A || !B) {
  console.error('usage: diff.mjs <a.png> <b.png> [heatmap.png] [threshold]')
  process.exit(2)
}
const th = +TH
const load = (f) => sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true })
const a = await load(A),
  b = await load(B)
if (a.info.width !== b.info.width || a.info.height !== b.info.height) {
  console.log(JSON.stringify({ error: 'size mismatch', a: a.info, b: b.info }))
  process.exit(2)
}
const W = a.info.width,
  H = a.info.height,
  C = a.info.channels
const heat = Buffer.alloc(W * H * 3)
const mask = new Uint8Array(W * H)
let sum = 0,
  over = 0
for (let i = 0, p = 0; p < W * H; p++, i += C) {
  let m = 0
  for (let c = 0; c < 3; c++) {
    const d = Math.abs(a.data[i + c] - b.data[i + c])
    sum += d
    if (d > m) m = d
  }
  if (m > th) {
    over++
    mask[p] = 1
  }
  const g = (a.data[i] + a.data[i + 1] + a.data[i + 2]) / 9
  heat[p * 3] = Math.min(255, g + m * 3)
  heat[p * 3 + 1] = m > th ? 0 : g
  heat[p * 3 + 2] = m > th ? 0 : g
}
// 16px 칸 중 차이 픽셀이 10% 넘는 칸을 8방향으로 이어 상자로
const CS = 16,
  GW = Math.ceil(W / CS),
  GH = Math.ceil(H / CS)
const cell = new Uint32Array(GW * GH)
for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (mask[y * W + x]) cell[((y / CS) | 0) * GW + ((x / CS) | 0)]++
const hot = cell.map((n) => (n > CS * CS * 0.1 ? 1 : 0))
const seen = new Uint8Array(GW * GH)
const boxes = []
for (let k = 0; k < hot.length; k++) {
  if (!hot[k] || seen[k]) continue
  let x0 = 1e9,
    y0 = 1e9,
    x1 = -1,
    y1 = -1,
    px = 0
  const st = [k]
  seen[k] = 1
  while (st.length) {
    const q = st.pop(),
      gx = q % GW,
      gy = (q / GW) | 0
    x0 = Math.min(x0, gx)
    y0 = Math.min(y0, gy)
    x1 = Math.max(x1, gx)
    y1 = Math.max(y1, gy)
    px += cell[q]
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [-1, -1],
      [1, -1],
      [-1, 1],
    ]) {
      const nx = gx + dx,
        ny = gy + dy
      if (nx < 0 || ny < 0 || nx >= GW || ny >= GH) continue
      const n = ny * GW + nx
      if (hot[n] && !seen[n]) {
        seen[n] = 1
        st.push(n)
      }
    }
  }
  boxes.push({ x: x0 * CS, y: y0 * CS, w: Math.min(W, (x1 + 1) * CS) - x0 * CS, h: Math.min(H, (y1 + 1) * CS) - y0 * CS, diffPx: px })
}
boxes.sort((p, q) => q.diffPx - p.diffPx)
if (HEAT)
  await sharp(heat, { raw: { width: W, height: H, channels: 3 } })
    .png()
    .toFile(HEAT)
console.log(
  JSON.stringify({ a: A, b: B, size: [W, H], meanAbs: +(sum / (W * H * 3)).toFixed(3), pctOver: +((over / (W * H)) * 100).toFixed(3), threshold: th, regions: boxes.slice(0, 10) }),
)
