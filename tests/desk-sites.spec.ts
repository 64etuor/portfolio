import { test, expect } from '@playwright/test'
import { DESK_SITES } from '../src/lib/desk/sites'

test.use({
  viewport: { width: 1280, height: 800 },
  launchOptions: {
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})

test('스크래치 노트 · 카메라가 내려다본 뒤 생각 풍선에 사이트가 뜨고, 크게 보기와 Esc 로 돌아온다', async ({ page }) => {
  test.setTimeout(120000)
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  await expect(page.locator('main[data-zone]')).toHaveAttribute('data-ready', '1', { timeout: 90000 })
  // 떠 있는 아이콘 — 노트와 책상 위 시화
  await expect(page.locator('[data-mark="note"]')).toBeAttached()
  await expect(page.locator('[data-mark="poem"]')).toBeAttached()

  const site = DESK_SITES[0]
  await page.getByRole('button', { name: '사이드 프로젝트' }).evaluate((b: HTMLButtonElement) => b.click())
  const bubble = page.getByRole('dialog', { name: site.name })
  await expect(bubble).toHaveAttribute('data-arrived', '1', { timeout: 15000 })
  // 사이트는 FHD 로 그려 칸에 맞게 줄인다 — 칸은 16:9
  const frame = bubble.locator('iframe')
  await expect(frame).toHaveAttribute('src', site.url)
  const box = await bubble.locator('[class*=screen]').boundingBox()
  expect(Math.abs(box!.width / box!.height - 16 / 9)).toBeLessThan(0.02)
  const w0 = box!.width
  await bubble.getByRole('button', { name: '크게 보기' }).click()
  await expect.poll(async () => (await bubble.locator('[class*=screen]').boundingBox())!.width).toBeGreaterThan(w0 * 1.4)
  await bubble.getByRole('button', { name: '줄이기' }).click()
  await page.keyboard.press('Escape')
  await expect(bubble).toBeHidden()
  await expect(page.locator('main[data-zone]')).not.toHaveAttribute('data-viewing', 'note')
})
