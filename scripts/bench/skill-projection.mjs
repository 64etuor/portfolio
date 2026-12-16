// node scripts/bench/ab.mjs --base http://localhost:3291 --head http://localhost:3292 --runs 3 -- skill-projection.mjs '{url}'
import assert from 'node:assert/strict'
import { launch } from './lib.mjs'

const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 760, height: 995 }, deviceScaleFactor: 1 })
  await page.goto(new URL('/skills/data', process.argv[2]).href, { waitUntil: 'networkidle' })
  const rows = page.locator('main ol button[aria-pressed]')
  assert.equal(await rows.count(), 7)
  const projection = page.locator('[data-skill-holo]')
  assert.equal(await projection.isVisible(), false)
  const hiddenElements = await projection.locator('*').count()
  await page.setViewportSize({ width: 1366, height: 768 })
  await projection.waitFor()
  const desktopCards = await projection.locator('a').count()
  assert.equal(desktopCards, 7)
  console.log(JSON.stringify({ hiddenElements, desktopCards }))
} finally {
  await browser.close()
}
