import { expect, test } from '@playwright/test'

test('프로젝트 행과 미리보기 클릭은 다른 행 위로 이동해도 상세를 유지한다', async ({ page }) => {
  await page.goto('/s/gantt-cpm')
  const rows = page.locator('[data-row]')
  const first = rows.nth(1)
  const other = rows.nth(2)
  const card = page.locator('[data-card]')
  const position = { x: 14, y: 8 }
  await first.hover({ position })
  await expect(card).toBeVisible()
  await first.click({ position })
  await other.hover({ position })
  // 다음 행의 호버 지연과 기존 카드의 닫기 유예가 모두 지난 뒤 검사한다.
  await page.waitForTimeout(350)
  await expect(first).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 })
  await other.click({ position })
  await expect(other).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(card).toHaveCount(0)
  await first.hover({ position })
  await card.click({ position: { x: 12, y: 12 } })
  await other.hover({ position })
  await page.waitForTimeout(350)
  await expect(first).toHaveAttribute('aria-expanded', 'true')
  await page.mouse.click(4, 4)
  await expect(card).toHaveCount(0)
})
