// frames.mjs 결과 분석 — 프레임마다 평균 밝기 · 이전 프레임과의 차이를 재서 빈 프레임과 튐(pop)을 찾고, 접촉 인화지를 만든다.
//   node scripts/bench/frames-analyze.mjs <dir> [from=0 to=∞ step=1]
//   빈 프레임 = 96x60 축소본의 밝기 범위 < 6.  튐 = 차이 > 6 이고 앞뒤 ±5 프레임 중앙값의 4배 초과.
// 출력: 한 줄 요약(JSON) + <dir>/anal.json + <dir>/sheet-<from>-<step>.jpg (최대 48칸, 칸마다 #번호 · ms)
import fs from 'node:fs'
import sharp from 'sharp'

const dir = process.argv[2]
if (!dir) {
  console.error('usage: frames-analyze.mjs <dir> [from to step]')
  process.exit(2)
}
const from = +(process.argv[3] || 0),
  to = +(process.argv[4] || 1e9),
  step = +(process.argv[5] || 1)
const meta = JSON.parse(fs.readFileSync(dir + '/meta.json'))
const files = fs
  .readdirSync(dir)
  .filter((f) => /^\d+\.jpg$/.test(f))
  .sort()
const W = 96,
  H = 60
let prev = null
const rows = []
for (let i = 0; i < files.length; i++) {
  const { data } = await sharp(`${dir}/${files[i]}`).resize(W, H, { fit: 'fill' }).removeAlpha().raw().toBuffer({ resolveWithObject: true })
  let l = 0,
    mn = 255,
    mx = 0,
    d = 0
  for (let k = 0; k < data.length; k += 3) {
    const y = (data[k] * 2 + data[k + 1] * 5 + data[k + 2]) / 8
    l += y
    mn = Math.min(mn, y)
    mx = Math.max(mx, y)
    if (prev) d += Math.abs(data[k] - prev[k]) + Math.abs(data[k + 1] - prev[k + 1]) + Math.abs(data[k + 2] - prev[k + 2])
  }
  rows.push({ i, t: meta.frames[i], luma: +(l / (W * H)).toFixed(1), range: Math.round(mx - mn), diff: +(d / (W * H * 3)).toFixed(2) })
  prev = data
}
for (const r of rows) {
  const nb = rows
    .slice(Math.max(0, r.i - 5), r.i + 6)
    .filter((x) => x.i !== r.i)
    .map((x) => x.diff)
    .sort((a, b) => a - b)
  r.med = nb[nb.length >> 1] || 0
  r.pop = r.diff > 6 && r.diff > 4 * Math.max(r.med, 0.5)
}
const gaps = rows.slice(1).map((r, k) => r.t - rows[k].t)
const blank = rows.filter((r) => r.range < 6)
const pops = rows.filter((r) => r.pop)
fs.writeFileSync(dir + '/anal.json', JSON.stringify(rows))
console.log(
  JSON.stringify({
    dir,
    n: rows.length,
    span: rows.at(-1)?.t,
    maxGap: Math.max(...gaps),
    gapsOver100: gaps.filter((g) => g > 100).length,
    blank: blank.length,
    blankAt: blank.slice(0, 5).map((r) => `${r.i}@${r.t}`),
    pops: pops.map((r) => `${r.i}@${r.t}:${r.diff}/${r.med}`),
  }),
)
const sel = files
  .map((_, i) => i)
  .filter((i) => i >= from && i <= to && (i - from) % step === 0)
  .slice(0, 48)
if (sel.length) {
  const tw = 240
  const m0 = await sharp(`${dir}/${files[0]}`).metadata()
  const th = Math.round((tw * m0.height) / m0.width)
  const cols = 6
  const label = (i) =>
    Buffer.from(
      `<svg width="${tw}" height="16"><rect width="${tw}" height="16" fill="black"/><text x="2" y="12" font-size="11" fill="yellow">#${i} ${meta.frames[i]}ms</text></svg>`,
    )
  const comps = await Promise.all(
    sel.map(async (i, k) => ({
      input: await sharp(`${dir}/${files[i]}`)
        .resize(tw, th)
        .composite([{ input: label(i), top: 0, left: 0 }])
        .toBuffer(),
      left: (k % cols) * tw,
      top: Math.floor(k / cols) * th,
    })),
  )
  await sharp({ create: { width: cols * tw, height: Math.ceil(sel.length / cols) * th, channels: 3, background: '#f0f' } })
    .composite(comps)
    .jpeg({ quality: 80 })
    .toFile(`${dir}/sheet-${from}-${step}.jpg`)
}
