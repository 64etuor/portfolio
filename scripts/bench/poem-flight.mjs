// node scripts/bench/ab.mjs --base http://localhost:3194 --head http://localhost:3197 -- poem-flight.mjs {url} {label}
import { launch } from './lib.mjs'
const [url, label] = process.argv.slice(2)
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 })
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto(url + '/?weather=clear')
  const entry = page.getByRole('button', { name: '여행 · 이병률' })
  await entry.waitFor({ state: 'attached', timeout: 90000 })
  await page.waitForTimeout(2800)
  await page.evaluate(() => {
    const intervals = (window.poemIntervals = [])
    let last
    function step(now) {
      if (last !== undefined) intervals.push(now - last)
      last = now
      requestAnimationFrame(step)
    }
    requestAnimationFrame(step)
  })
  await page.mouse.click(400, 220)
  await page.getByRole('dialog', { name: '여행 · 이병률' }).waitFor()
  await page.waitForTimeout(2000)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(1800)
  const gaps = await page.evaluate(() => window.poemIntervals)
  console.log(JSON.stringify({ label, over34: gaps.filter((n) => n > 34).length, worst: +Math.max(...gaps).toFixed(1) }))
} finally {
  await browser.close()
}
