// 머그 수면에 쓸 정적 색상 맵. 실행 중에는 텍스처 한 장으로만 사용한다.
//   node scripts/coffee-surface.mjs → public/textures/coffee.webp (바꾸면 npm run gen:coffee-opening 으로 오프닝을 다시 찍는다)
//
// 블랙커피의 몸은 거의 검은 갈색 한 가지다 — 밝기와 윤기는 그리지 않는다. 수면이 비추는 잔 안쪽 벽 · 방 · 램프는 재질이
// 보는 각도에 맞춰 그린다(room/props.ts coffeeWall · engine/lighting.ts). 여기 굽는 것은 보는 각과 상관없는 것만:
//  - 가장자리 메니스커스 — 잔 벽을 타고 얇아진 커피 막 너머로 흰 도자기가 비쳐 가는 호박색 띠, 그 바깥의 짙은 맞닿음 선
//  - 벽에 붙은 잔거품 — 한쪽에 몰린 띠와 흩어진 몇 알, 크기 · 간격이 고르지 않게
import { chromium } from 'playwright'
import sharp from 'sharp'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const uri = await page.evaluate(() => {
    const S = 1024
    const R = S / 2
    const c = document.createElement('canvas')
    c.width = c.height = S
    const g = c.getContext('2d')
    let seed = 2049
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    // 몸 — 가운데로 갈수록 아주 조금 깊다(깊이만큼 빛이 덜 돌아온다). 메니스커스만 밝다
    const body = g.createRadialGradient(R, R, 0, R, R, R)
    for (const [k, color] of [
      [0, '#2a160c'],
      [0.75, '#2d180d'],
      [0.93, '#341b0e'],
      [0.972, '#43220f'],
      [0.986, '#6c3a19'],
      [0.992, '#7d4521'],
      [0.996, '#40200e'],
      [1, '#160a05'],
    ])
      body.addColorStop(k, color)
    g.fillStyle = body
    g.fillRect(0, 0, S, S)
    // 어두운 그러데이션은 8비트에서 동심원 띠가 진다 — 한 단계 안팎의 잡음으로 흩는다
    const img = g.getImageData(0, 0, S, S)
    for (let i = 0; i < img.data.length; i += 4) {
      const n = (random() + random() - 1) * 1.6
      img.data[i] += n
      img.data[i + 1] += n * 0.7
      img.data[i + 2] += n * 0.5
    }
    g.putImageData(img, 0, 0)
    // 잔거품 — 벽에 붙어 띠를 이룬다. 띠의 중심각 · 폭 · 개수
    const bead = (x, y, r) => {
      const fill = g.createRadialGradient(x, y, r * 0.2, x, y, r)
      fill.addColorStop(0, '#2a150b')
      fill.addColorStop(0.72, '#3d2111')
      fill.addColorStop(0.9, '#7b5134')
      fill.addColorStop(1, '#2c160b')
      g.fillStyle = fill
      g.beginPath()
      g.arc(x, y, r, 0, Math.PI * 2)
      g.fill()
      // 거품 윗면의 작은 반짝임 — 빛 쪽(왼쪽 위)으로 치우친 점 하나
      g.fillStyle = 'rgba(236, 206, 160, 0.55)'
      g.beginPath()
      g.arc(x - r * 0.38, y - r * 0.38, Math.max(0.7, r * 0.22), 0, Math.PI * 2)
      g.fill()
    }
    const placed = []
    const fits = (x, y, r) => placed.every(([px, py, pr]) => Math.hypot(px - x, py - y) > pr + r - 0.6)
    for (const [angle, spread, count, depth] of [
      [4.35, 1.15, 260, 30],
      [0.7, 0.42, 60, 12],
      [2.55, 0.2, 14, 7],
    ]) {
      for (let i = 0, tries = 0; i < count && tries < count * 30; tries++) {
        const t = (random() - 0.5) * 2
        const a = angle + t * spread * 0.5
        // 띠 가운데일수록 크고 두껍다, 끝으로 갈수록 작고 벽에 바짝
        const edge = 1 - Math.abs(t)
        const r = 1.2 + random() ** 3 * 5.5 * (0.35 + 0.65 * edge)
        const off = random() ** 2 * depth * edge
        const dist = R * 0.986 - r - off
        const x = R + Math.cos(a) * dist
        const y = R + Math.sin(a) * dist
        if (!fits(x, y, r)) continue
        placed.push([x, y, r])
        i++
      }
    }
    // 큰 것부터 — 작은 거품이 큰 거품 위에 얹혀 보이지 않게
    placed.sort((p, q) => q[2] - p[2])
    for (const [x, y, r] of placed) bead(x, y, r)
    return c.toDataURL()
  })
  await sharp(Buffer.from(uri.split(',')[1], 'base64'))
    .resize(512, 512, { kernel: 'lanczos3' })
    .webp({ quality: 90 })
    .toFile('public/textures/coffee.webp')
} finally {
  await browser.close()
}
