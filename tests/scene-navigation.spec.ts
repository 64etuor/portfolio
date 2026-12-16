import { expect, test } from '@playwright/test'

test.use({
  launchOptions: {
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
  contextOptions: { reducedMotion: 'reduce' },
})

test('코르크보드 사진은 독립 화면에서 재생하고 뒤로 가면 보드로 돌아온다', async ({ page }) => {
  test.setTimeout(90000)
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  await page.locator('[data-mark][data-on="1"]').first().waitFor({ state: 'attached' })
  await page.locator('nav a[href="/scenes"]').press('Enter')
  const photo = page.frameLocator('iframe[title="board"]').locator('a[href="/s/perspectives"]:visible').first()
  await photo.press('Enter')
  await expect(page).toHaveURL(/\/s\/perspectives$/, { timeout: 20000 })
  await page.goBack()
  await expect(photo).toBeVisible({ timeout: 20000 })
  await photo.click()
  await expect(page).toHaveURL(/\/s\/perspectives$/, { timeout: 20000 })
  await page.getByRole('button', { name: '씬 목록' }).click()
  await expect(photo).toBeVisible({ timeout: 20000 })
  await expect(page).toHaveURL('/')
  await expect(page.locator('nav a[href="/scenes"]')).toHaveAttribute('aria-current', 'true')
})
