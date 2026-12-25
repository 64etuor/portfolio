import { expect, test } from '@playwright/test'

test.use({
  launchOptions: {
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
})

/** 작업실의 보이는 캔버스 수 · 다시 붙였나(desk:adopted 표시) */
const state = () =>
  ({
    shown: [...document.querySelectorAll('main[data-zone] canvas')].filter((c) => getComputedStyle(c).display !== 'none' && c.getBoundingClientRect().width > 0).length,
    adopted: performance.getEntriesByName('desk:adopted').length,
    theme: document.querySelector('main[data-zone]')?.getAttribute('data-theme'),
  }) as const

test('페이지에서 돌아오면 멈춰 둔 방을 다시 붙이고, 떠난 사이 바꾼 낮 · 밤을 따른다', async ({ page }) => {
  test.setTimeout(90000)
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  await expect(page.locator('main[data-zone]')).toHaveAttribute('data-ready', '1', { timeout: 60000 })
  const before = await page.locator('main[data-zone]').getAttribute('data-theme')

  // 이력서로 넘어갔다가(작업실 안의 이동) 낮 · 밤을 바꾸고 위 막대로 돌아온다
  await page.evaluate(() => (window as unknown as { next: { router: { push: (p: string) => void } } }).next.router.push('/resume'))
  await page.waitForURL('**/resume')
  await page.locator('.desk-bar__theme').click()
  await expect.poll(() => page.evaluate(() => document.documentElement.dataset.theme)).not.toBe(before)
  await page.getByRole('button', { name: '작업실 — 돌아가기' }).click()
  await page.waitForURL((u) => u.pathname === '/')
  await expect(page.locator('main[data-zone]')).toHaveAttribute('data-ready', '1', { timeout: 20000 })

  const s = await page.evaluate(state)
  expect(s.adopted).toBe(1)
  expect(s.shown).toBe(1)
  expect(s.theme).not.toBe(before)
  // 떠 둔 페이지 화면이 걷히고 방이 손에 들어온다
  await expect(page.locator('#desk-handoff')).toHaveCount(0, { timeout: 10000 })
  await expect(page.locator('[data-mark][data-on="1"]').first()).toBeAttached({ timeout: 10000 })
})

test('자기 WebGL 을 쓰는 장면으로 가면 멈춰 둔 방을 치우고, 돌아오면 새로 짓는다', async ({ page }) => {
  test.setTimeout(90000)
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  await expect(page.locator('main[data-zone]')).toHaveAttribute('data-ready', '1', { timeout: 60000 })
  await page.evaluate(() => (window as unknown as { next: { router: { push: (p: string) => void } } }).next.router.push('/s/mrp'))
  await page.waitForURL('**/s/mrp')
  await page.goBack()
  await page.waitForURL((u) => u.pathname === '/')
  await expect(page.locator('main[data-zone]')).toHaveAttribute('data-ready', '1', { timeout: 60000 })
  const s = await page.evaluate(state)
  expect(s.adopted).toBe(0)
  expect(s.shown).toBe(1)
})

test('다시 붙인 방의 GPU 를 잃으면 그 방을 치우고 이 작업실의 캔버스에 새로 짓는다', async ({ page }) => {
  test.setTimeout(90000)
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  await expect(page.locator('main[data-zone]')).toHaveAttribute('data-ready', '1', { timeout: 60000 })
  await page.evaluate(() => (window as unknown as { next: { router: { push: (p: string) => void } } }).next.router.push('/resume'))
  await page.waitForURL('**/resume')
  await page.getByRole('button', { name: '작업실 — 돌아가기' }).click()
  await page.waitForURL((u) => u.pathname === '/')
  await expect(page.locator('main[data-zone]')).toHaveAttribute('data-ready', '1', { timeout: 20000 })
  expect((await page.evaluate(state)).adopted).toBe(1)
  await expect(page.locator('main[data-zone] canvas')).toHaveCount(2)

  // 보이는(다시 꽂은) 캔버스의 GPU 를 잃게 한다
  await page.evaluate(() => {
    const c = [...document.querySelectorAll<HTMLCanvasElement>('main[data-zone] canvas')].find((x) => getComputedStyle(x).display !== 'none')!
    ;(c.getContext('webgl2') ?? c.getContext('webgl'))?.getExtension('WEBGL_lose_context')?.loseContext()
  })
  await expect(page.locator('main[data-zone] canvas')).toHaveCount(1, { timeout: 20000 })
  await expect(page.locator('main[data-zone]')).toHaveAttribute('data-ready', '1', { timeout: 60000 })
  expect((await page.evaluate(state)).shown).toBe(1)
})
