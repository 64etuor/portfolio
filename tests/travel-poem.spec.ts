import { test, expect, type Page } from '@playwright/test'

/** 떠 있는 아이콘(data-mark)의 화면 자리 — 엔진이 매 프레임 transform 으로 옮긴다 */
async function markAt(page: Page, id: string): Promise<[number, number]> {
  const mark = page.locator(`[data-mark="${id}"]`)
  await expect(mark).toHaveAttribute('style', /translate/, { timeout: 30000 })
  return mark.evaluate((m) => {
    const t = (m as HTMLElement).style.transform.match(/translate\(([\d.-]+)px, ([\d.-]+)px\)/)!
    return [Number(t[1]), Number(t[2])] as [number, number]
  })
}
test.use({
  viewport: { width: 1280, height: 800 },
  contextOptions: { reducedMotion: 'reduce' },
  launchOptions: {
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})
test('시화 · 책상 액자와 작은 화면에서 열고 확대와 축소 뒤 작업실로 복귀한다', async ({ page }) => {
  test.setTimeout(120000)
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  const title = '여행 · 이병률'
  const shortcut = page.getByRole('button', { name: title })
  await shortcut.waitFor({ state: 'attached', timeout: 90000 })
  // 액자는 책상 위 시계 뒤 — 떠 있는 아이콘 바로 아래가 액자다
  const at = await markAt(page, 'poem')
  await page.mouse.click(at[0], at[1] + 34)
  const reader = page.getByRole('dialog', { name: title })
  await expect(reader).toHaveAttribute('data-arrived', '1')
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
  await expect(reader).toHaveAttribute('data-arrived', '1')
  await reader.getByRole('button', { name: '닫기' }).click()
  await expect(reader).toBeHidden()
})

test('시화 · 카메라가 도착해야 본문이 나타나고 이동 중에도 취소할 수 있다', async ({ page }) => {
  test.setTimeout(120000)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  const name = '여행 · 이병률'
  const shortcut = page.getByRole('button', { name })
  await shortcut.waitFor({ state: 'attached', timeout: 90000 })
  const reader = page.getByRole('dialog', { name })
  const frame = page.locator('main > canvas').first()
  // 화면 중앙 영역을 축소해서 비교한다. 별도 WebGL 컨텍스트는 만들지 않는다.
  const sample = () =>
    frame.evaluate((node) => {
      const c = document.createElement('canvas')
      c.width = 20
      c.height = 14
      const g = c.getContext('2d')!
      g.drawImage(node as HTMLCanvasElement, 0, 0, 20, 14)
      return Array.from(g.getImageData(0, 0, 20, 14).data)
    })
  await shortcut.press('Enter')
  await expect(reader.locator('article')).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(reader).toBeHidden()
  await page.setViewportSize({ width: 390, height: 844 })
  await shortcut.click()
  await expect(reader).toHaveAttribute('data-arrived', '1', { timeout: 20000 })
  await expect(reader.locator('article')).toBeVisible()
  const close = await sample()
  await page.keyboard.press('Escape')
  await expect(reader).toBeHidden()
  await expect
    .poll(
      async () => {
        const current = await sample()
        return current.reduce((sum, n, i) => sum + Math.abs(n - close[i]), 0) / current.length
      },
      { timeout: 20000 },
    )
    .toBeGreaterThan(12)
})
