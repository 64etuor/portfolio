// 시 본문 또는 시화를 교체한 뒤 벽 액자의 축소본을 굽는다. macOS의 AppleMyungjo 사용.
import sharp from 'sharp'
import { launch } from './bench/lib.mjs'

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 2000 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
  await page.addInitScript(() => sessionStorage.setItem('pf-welcomed', '1'))
  await page.goto(process.env.PREVIEW_BASE ?? 'http://localhost:3000')
  await page.waitForSelector('main[data-ready="1"]')
  const article = page.locator('article[aria-label="여행 · 이병률"]')
  await article.evaluate(async (node) => {
    const copy = node.cloneNode(true)
    copy.style.cssText = 'position:fixed;inset:0;z-index:2147483647;width:1500px;height:2000px'
    document.body.append(copy)
    const image = new Image()
    image.src = '/poetry/travel.webp'
    await image.decode()
    await document.fonts.ready
  })
  const print = await page.locator('body > article').screenshot()
  await sharp(print).resize(480, 640).webp({ quality: 87 }).toFile('public/textures/travel.webp')
} finally {
  await browser.close()
}
