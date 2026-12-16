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
    await expect(frame.locator('ol button[aria-pressed]')).toHaveCount(area.skills.length)
    await expect(frame.locator('[data-skill-holo] a')).toHaveCount(0)
    await expect(frame.locator('ol')).not.toContainText(/교육·실습|Coursework/)
    for (const [i, card] of area.skills.entries()) {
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
  await expect(player.locator('canvas')).toBeVisible({ timeout: 30000 })
  await expect(page.locator('iframe[src*="?holo"]')).toHaveCount(1)
  await row.click()
  await expect(page.locator('ol iframe')).toHaveCount(0)
})

test('the 3D capability scene can be stepped and replayed', async ({ page }) => {
  await page.goto('/s/capability')
  const lab = page.getByRole('figure')
  await expect(lab.locator('canvas')).toHaveAttribute('data-engine', /three\.js/, { timeout: 30000 })
  const controls = lab.getByRole('button')
  for (const [i, value] of ['0.52', '1.04', '1.67'].entries()) {
    await controls.nth(i).click()
    await expect(lab.locator('output')).toContainText(value)
    await expect(controls.nth(i)).toHaveAttribute('aria-pressed', 'true')
  }
  await controls.last().click()
  await expect(controls.first()).toHaveAttribute('data-current', '1')
})

test('Back aligns with the page and the BGM mute setting follows navigation', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('pf-locale', 'en'))
  await page.goto('/skills/dev')
  const back = page.getByRole('link', { name: 'Back', exact: true })
  const paper = page.locator('main').first()
  await expect(back).toBeVisible()
  await expect.poll(async () => Math.abs((await back.boundingBox())!.x - (await paper.boundingBox())!.x)).toBeLessThan(0.1)
  const mute = page.getByRole('button', { name: 'Mute background music', exact: true })
  const unmute = page.getByRole('button', { name: 'Unmute background music', exact: true })
  await mute.click()
  await expect(unmute).toBeVisible()
  await back.click()
  await expect(page).toHaveURL(/\/skills$/)
  await expect(unmute).toBeVisible()
  await page.reload()
  await unmute.click()
  await expect(mute).toBeVisible()
})

test('백엔드 개발을 고르면 예약 REST API의 입력 검증·저장·중복 응답을 볼 수 있다', async ({ page }) => {
  test.setTimeout(60000)
  await page.setViewportSize({ width: 760, height: 995 })
  await page.addInitScript(() => localStorage.setItem('pf-locale', 'ko'))
  await page.goto('/skills/dev', { waitUntil: 'networkidle' })
  const rows = page.locator('ol button[aria-pressed]')
  await rows.filter({ hasText: '설비·시스템 연동' }).click()
  await expect(page.locator('ol iframe')).toHaveAttribute('src', '/s/mes-line?holo')
  await rows.filter({ hasText: '백엔드 개발' }).click()
  const scene = page.frameLocator('ol iframe').getByRole('figure')
  await expect(scene).toHaveAccessibleName('백엔드 개발 · 예약 REST API', { timeout: 30000 })
  await expect(scene.locator('canvas')).toBeVisible({ timeout: 30000 })
  await expect(scene).not.toContainText(/설비|센서|OPC UA/)
  for (const [step, status] of [
    ['입력 검증', '422'],
    ['예약 생성', '201'],
    ['중복 요청', '409'],
  ]) {
    await scene.getByRole('button', { name: step }).click()
    await expect(scene.locator('output')).toContainText('POST /bookings → ' + status)
  }
})

test('a selected demo moves between inline and desktop projection without a duplicate player', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/skills/data', { waitUntil: 'networkidle' })
  await page.locator('ol button').filter({ hasText: 'Cpk' }).click()
  await expect(page.locator('ol iframe')).toHaveCount(1)
  await page.setViewportSize({ width: 1366, height: 768 })
  await expect(page.locator('[data-skill-holo] iframe')).toHaveAttribute('src', '/s/capability?holo', { timeout: 15000 })
  await expect(page.locator('ol iframe')).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect(page.locator('ol iframe')).toHaveCount(1)
  await expect(page.locator('[data-skill-holo] iframe')).toHaveCount(0)
})
