import { test, expect } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'

test.use({
  viewport: { width: 390, height: 844 },
  launchOptions: {
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  },
  contextOptions: { reducedMotion: 'reduce' },
})
test('작업실 도면 카탈로그 · R3 분해와 도면 전환', async ({ page }) => {
  test.setTimeout(120000)
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  await expect(page.locator('nav')).not.toContainText('도면 카탈로그')
  await expect(page.getByRole('button', { name: /도면 카탈로그/ })).toHaveCount(0)
  const printer = page.getByRole('button', { name: '3D 프린팅' })
  await printer.focus({ timeout: 90000 })
  await printer.press('Enter')
  const dialog = page.getByRole('dialog', { name: '도면 카탈로그' })
  const press = (name: string) => dialog.getByRole('button', { name, exact: true }).click()
  await expect(dialog.getByRole('button', { name: /자동 회전/ })).toBeEnabled({ timeout: 15000 })
  await expect(dialog.getByRole('heading', { name: '데스크 정리대' })).toBeVisible()
  await press('무무 덱(가제)')
  await expect(dialog.getByRole('heading', { name: '무무 덱(가제)' })).toBeVisible()
  await expect(dialog.getByText('개발 중')).toBeVisible()
  await expect(dialog.getByText('도면과 파일은 아직 공개하지 않았습니다.')).toBeVisible()
  await expect(dialog.locator('a')).toHaveCount(0)
  await expect(dialog).not.toContainText('°')
  const model = dialog.getByLabel('무무 덱(가제) 3D 모델')
  await model.press('7')
  await expect(model).toHaveAttribute('data-display', 'LISTENING')
  await model.press('7')
  await expect(model).toHaveAttribute('data-display', 'hello world')
  await model.press('8')
  await expect(model).toHaveAttribute('data-display', 'KEYBOARD')
  const tilt = dialog.getByRole('slider')
  await expect(tilt).toHaveValue('60')
  await tilt.press('Home')
  await expect(tilt).toHaveValue('6')
  await press('측면')
  await expect(dialog.getByLabel('무무 덱(가제) 3D 모델')).toBeVisible()
  await press('데스크 정리대')
  await press('분해도')
  const { violations } = await new AxeBuilder({ page }).include('dialog').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']).analyze()
  expect(violations.map((v) => v.id)).toEqual([])
  await press('03 USB 받침대 선택')
  await expect(dialog.locator('a[download] svg')).toHaveCount(2)
  for (const format of ['STEP', 'STL']) {
    const downloaded = page.waitForEvent('download')
    await dialog.getByRole('link', { name: format + ' 다운로드' }).click()
    expect((await downloaded).suggestedFilename()).toBe('03_usb_wedge.' + format.toLowerCase())
  }
  await expect(dialog.locator('a[download]').last()).toHaveAttribute('href', '/drawings/r3/03_usb_wedge.stl')
  await press('도면')
  await expect(dialog.locator('svg image')).toHaveCount(4)
  await press('우측면')
  await expect(dialog.getByRole('button', { name: '우측면' })).toHaveAttribute('aria-pressed', 'true')
  await expect(dialog.getByText(/35.4 mm.*51.76 mm/)).toBeVisible()
  await dialog.getByRole('button', { name: /전체 조립도/ }).click()
  await press('단면 A–A')
  await expect(dialog.getByRole('img', { name: 'A–A' })).toBeVisible()
  await press('360°')
  await expect(dialog.locator('canvas')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
})

test('무무 · 아홉 키의 OLED와 누름·복귀음, 드래그 취소', async ({ page }) => {
  test.setTimeout(120000)
  await page.setViewportSize({ width: 1280, height: 800 })
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  const printer = page.getByRole('button', { name: '3D 프린팅' })
  await printer.focus({ timeout: 90000 })
  await printer.press('Enter')
  const dialog = page.getByRole('dialog', { name: '도면 카탈로그' })
  await dialog.getByRole('button', { name: '무무 덱(가제)', exact: true }).click()
  const model = dialog.getByLabel('무무 덱(가제) 3D 모델')
  await expect(model).toBeVisible()
  const sounds = await page.evaluateHandle(() => {
    const times: { start: number; duration: number }[] = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      const buffer = this.buffer
      if (buffer && buffer.duration < 0.15 && buffer.getChannelData(0).some((sample) => Math.abs(sample) > 0.01)) times.push({ start: args[0] ?? 0, duration: buffer.duration })
      start.apply(this, args)
    }
    return times
  })
  // 고정 뷰포트에서 실제 키캡 중심을 클릭해 인쇄와 동작 순서가 어긋나는 회귀도 잡는다.
  const keys = [
    [809, 354, 'TALK'],
    [850, 365, 'VOICE'],
    [894, 382, 'NOTES'],
    [789, 376, 'POLISH'],
    [831, 393, 'COPIED'],
    [871, 406, 'SENT'],
    [716, 458, 'LISTENING'],
    [759, 477, 'KEYBOARD'],
    [817, 487, 'VOLUME'],
  ] as const
  for (const [index, [x, y, display]] of keys.entries()) {
    await page.mouse.click(x, y)
    await expect(model).toHaveAttribute('data-display', display)
    await expect.poll(() => sounds.evaluate((events) => events.length)).toBe((index + 1) * 2)
    const expected = display === 'LISTENING' || display === 'KEYBOARD' ? 0.09 : 0.06
    for (const event of (await sounds.jsonValue()).slice(-2)) expect(event.duration).toBeCloseTo(expected, 3)
  }
  await page.mouse.move(716, 458)
  await page.mouse.down()
  await page.mouse.move(786, 458, { steps: 5 })
  await page.mouse.up()
  await expect(model).toHaveAttribute('data-display', 'VOLUME')
  const times = await sounds.jsonValue()
  expect(times).toHaveLength(keys.length * 2)
  for (let i = 0; i < times.length; i += 2) expect(times[i + 1].start - times[i].start).toBeCloseTo(0.1, 3)
})
