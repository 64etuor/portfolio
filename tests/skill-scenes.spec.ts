import { expect, test } from '@playwright/test'
import { openInTv, routeHarness } from '../scripts/lib/tv-harness'
import { SKILL_AREAS } from '../src/components/gallery/data'
import { TV_HOLO, type TvHolo } from '../src/lib/tv-embed'
import { catalogEntry } from '../src/scenes/catalog'

for (const area of SKILL_AREAS) {
  test(`clipboard · ${area.key} sends the selected scene to the desk`, async ({ page, baseURL }) => {
    const base = baseURL!.replace(/\/$/, '')
    await routeHarness(page.context(), base)
    const frame = await openInTv(page, base, `/skills/${area.key}`, 760, 995)
    await page.evaluate((type) => {
      window.addEventListener('message', ({ data }: MessageEvent<TvHolo>) => {
        if (data?.type === type) document.body.dataset.scene = data.focus === null ? '' : data.items[data.focus].slug
      })
    }, TV_HOLO)
    for (const [i, card] of area.cards.entries()) {
      const row = frame.locator('ol button[aria-pressed]').nth(i)
      await row.click()
      await expect(page.locator('body')).toHaveAttribute('data-scene', catalogEntry(card.file)!.slug)
      await row.click()
      await expect(page.locator('body')).toHaveAttribute('data-scene', '')
    }
  })
}

test('a narrow standalone skill page plays the selected scene inline', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/skills/data')
  const row = page.locator('ol button[aria-pressed]').filter({ hasText: 'Cpk' })
  await row.click()
  const player = page.frameLocator('ol iframe[src="/s/capability?holo"]')
  await expect(player.locator('canvas')).toBeVisible()
  await expect(page.locator('iframe[src*="?holo"]')).toHaveCount(1)
  await row.click()
  await expect(page.locator('ol iframe')).toHaveCount(0)
})
