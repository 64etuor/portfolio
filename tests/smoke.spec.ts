import { test, expect, type Page } from '@playwright/test'

/**
 * Functional smoke test for the portfolio.
 *
 * Visits the key routes and asserts each one loads with an OK response,
 * renders a body, sets a non-empty <title>, and produces no uncaught
 * page errors. Intentionally NOT a visual-snapshot test so it stays
 * stable across environments.
 */

const routes = ['/', '/resume', '/scenes', '/s/gantt-cpm'] as const

/** Collect uncaught runtime errors raised on the page during a visit. */
function trackPageErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('pageerror', (err) => errors.push(err.message))
  return errors
}

for (const route of routes) {
  test(`route ${route} loads without runtime errors`, async ({ page }) => {
    const pageErrors = trackPageErrors(page)

    const response = await page.goto(route, { waitUntil: 'domcontentloaded' })

    // Server responded successfully.
    expect(response, `no response for ${route}`).not.toBeNull()
    expect(response!.ok(), `bad status ${response!.status()} for ${route}`).toBeTruthy()

    // A real document rendered with a non-empty title.
    //
    // Asserted on the page root, not <body>: the landing is `position: fixed` so nothing
    // contributes to body's layout box, body measures 1280x0, and Playwright reports it
    // hidden — the route was failing this check while rendering perfectly. #main is the
    // layout's content wrapper, so its first non-script child is the page's own root element
    // (the home page puts its first-paint boot <script> ahead of it).
    await expect(page.locator('#main > :not(script, link)').first()).toBeVisible()
    await expect(page).toHaveTitle(/.+/)

    // No uncaught runtime errors fired while loading.
    expect(pageErrors, `uncaught page errors on ${route}: ${pageErrors.join(' | ')}`).toEqual([])
  })
}

// 링크 미리보기 카드 — 렌더러 오류는 200 에 빈 본문으로 나가서(2026-12 운영에서 0 바이트였다) 상태 코드만으론 못 잡는다
test('og image is a real 1200x630 png', async ({ request }) => {
  const res = await request.get('/opengraph-image')
  expect(res.ok()).toBeTruthy()
  expect(res.headers()['content-type']).toContain('image/png')
  const png = await res.body()
  expect(png.subarray(1, 4).toString('latin1')).toBe('PNG')
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([1200, 630])
  expect(png.length).toBeGreaterThan(5_000)
})
