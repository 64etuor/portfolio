// 머그 수면에 쓸 정적 색상 맵. 실행 중에는 텍스처 한 장으로만 사용한다.
import { chromium } from 'playwright'
import sharp from 'sharp'
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] })
try {
  const page = await browser.newPage()
  const uri = await page.evaluate(() => {
    const c = document.createElement('canvas')
    c.width = c.height = 512
    const g = c.getContext('2d')
    let seed = 2049
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    const liquid = g.createRadialGradient(312, 307, 2, 256, 256, 256)
    for (const [k, color] of [
      [0, '#31180f'],
      [0.61, '#512514'],
      [0.87, '#703819'],
      [0.97, '#a15e29'],
      [0.983, '#c08042'],
      [0.993, '#562513'],
      [1, '#291209'],
    ])
      liquid.addColorStop(k, color)
    g.fillStyle = liquid
    g.fillRect(0, 0, 512, 512)
    // 반사광은 중앙보다 커피와 잔이 맞닿는 가장자리에 모은다.
    function arc(x, y, r, a, b, width, color) {
      g.strokeStyle = color
      g.lineWidth = width
      g.beginPath()
      g.arc(x, y, r, a, b)
      g.stroke()
    }
    g.lineCap = 'round'
    for (const [r, a, b, w, color] of [
      [245, 3.16, 4.26, 4, '#ffe5adba'],
      [238, 3.24, 3.99, 1.7, '#ffd8ab99'],
      [251, 5.06, 5.92, 2, '#ffdb9699'],
      [246, 0.33, 0.99, 2.4, '#ffdfa08c'],
      [249, 1.3, 2.33, 1.4, '#ffe2a666'],
    ])
      arc(256, 256, r, a, b, w, color)
    for (const [angle, spread, count] of [
      [4.62, 0.84, 190],
      [0.89, 0.55, 90],
      [2.3, 0.32, 46],
      [5.89, 0.26, 23],
    ]) {
      for (let i = 0; i < count; i++) {
        const a = angle + (random() - 0.5) * spread
        const radius = 1 + random() ** 5 * 6.3
        const dist = 249 - radius - random() ** 3 * 24 * (1 - Math.abs(a - angle) / spread)
        const x = 256 + Math.cos(a) * dist,
          y = 256 + Math.sin(a) * dist
        const bead = g.createRadialGradient(x - 0.35 * radius, y - 0.35 * radius, 0, x, y, radius)
        bead.addColorStop(0, '#562913')
        bead.addColorStop(0.65, '#80421c')
        bead.addColorStop(1, '#e2a65d')
        g.fillStyle = bead
        g.beginPath()
        g.arc(x, y, radius, 0, Math.PI * 2)
        g.fill()
        arc(x, y, radius * 0.67, 3.53, 4.92, Math.max(0.6, radius * 0.3), '#fff0c3d0')
      }
    }
    g.filter = 'blur(8px)'
    g.fillStyle = '#ffe3b032'
    g.beginPath()
    g.ellipse(138, 128, 86, 19, -0.64, 0, Math.PI * 2)
    g.fill()
    return c.toDataURL()
  })
  await sharp(Buffer.from(uri.split(',')[1], 'base64'))
    .webp({ quality: 91 })
    .toFile('public/textures/coffee.webp')
} finally {
  await browser.close()
}
