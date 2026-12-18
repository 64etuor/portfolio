import { test, expect } from '@playwright/test'
test.use({
  viewport: { width: 1280, height: 800 },
  contextOptions: { reducedMotion: 'reduce' },
  launchOptions: {
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
test('시화 · 벽 액자와 작은 화면에서 열고 확대와 축소 뒤 작업실로 복귀한다', async ({ page }) => {
  test.setTimeout(120000)
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  const title = '여행 · 이병률'
  const shortcut = page.getByRole('button', { name: title })
  await shortcut.waitFor({ state: 'attached', timeout: 90000 })
  await page.mouse.click(400, 220)
  const reader = page.getByRole('dialog', { name: title })
  await expect(reader).toBeVisible()
  const paper = reader.getByRole('article')
  await expect(paper.locator('p')).toHaveCount(7)
  await expect(paper).toContainText('그러니 사는 것은 얼마나 남는 장사인가')
  const width = () => paper.evaluate((p) => p.clientWidth)
  const fit = await width()
  await reader.getByRole('button', { name: '확대' }).click()
  expect(await width()).toBeGreaterThan(fit)
  await reader.getByRole('button', { name: '축소' }).click()
  expect(await width()).toBe(fit)
  await page.keyboard.press('Escape')
  await expect(reader).toBeHidden()
  await page.setViewportSize({ width: 375, height: 812 })
  await shortcut.click()
  await expect(reader).toBeVisible()
  await reader.getByRole('button', { name: '닫기' }).click()
  await expect(reader).toBeHidden()
})
