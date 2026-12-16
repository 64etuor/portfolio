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
  await expect(model).toHaveAttribute('data-display', 'SYSTEM')
  await model.press('8')
  await expect(model).toHaveAttribute('data-display', 'STT')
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
  // 고정 뷰포트에서 실제 키캡 중심을 클릭해 인쇄와 동작 순서가 어긋나는 회귀도 잡는다.
  const keys = [
    [809, 354, 'TALK'],
    [850, 365, 'VOICE'],
    [894, 382, 'NOTES'],
    [789, 376, 'POLISH'],
    [831, 393, 'COPIED'],
    [871, 406, 'SENT'],
    [716, 458, 'LISTENING'],
    [759, 477, 'STT'],
    [817, 487, 'VOLUME'],
  ] as const
  await expect(model).toHaveAttribute('data-page', 'APPS')
  const shortcuts = [
    ['GitHub', 'github.com'],
    ['Gmail', 'mail.google.com'],
    ['Calendar', 'calendar.google.com'],
    ['Notion', 'www.notion.so'],
    ['Figma', 'www.figma.com'],
    ['YouTube', 'www.youtube.com'],
  ] as const
  // 외부 서비스에 실제 요청을 보내지 않고 새 탭과 목적지를 검증한다.
  await page.context().route(
    (url) => shortcuts.some(([, host]) => url.hostname === host),
    (route) => route.fulfill({ contentType: 'text/html', body: 'App' }),
  )
  for (const [index, [app, host]] of shortcuts.entries()) {
    const popup = page.waitForEvent('popup', { timeout: 5000 })
    await page.mouse.click(keys[index][0], keys[index][1])
    const tab = await popup
    await expect(tab).toHaveURL('https://' + host + '/')
    await tab.close()
    await expect(model).toHaveAttribute('data-display', app)
  }
  await model.press('ArrowRight')
  await expect(model).toHaveAttribute('data-page', 'WRITE')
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
  for (const [index, [x, y, display]] of keys.entries()) {
    await page.mouse.click(x, y)
    await expect(model).toHaveAttribute('data-display', display)
    await expect.poll(() => sounds.evaluate((events) => events.length)).toBe((index + 1) * 2)
    const expected = display === 'LISTENING' || display === 'STT' ? 0.09 : 0.06
    for (const event of (await sounds.jsonValue()).slice(-2)) expect(event.duration).toBeCloseTo(expected, 3)
  }
  await page.mouse.move(817, 487)
  await page.mouse.down()
  await page.mouse.move(852, 487, { steps: 6 })
  await page.mouse.up()
  await expect(model).toHaveAttribute('data-page', 'SYSTEM')
  expect(await sounds.jsonValue()).toHaveLength(keys.length * 2)
  for (const [i, metric] of ['CPU', 'RAM', 'DISK', 'GPU', 'TEMP', 'NET'].entries()) {
    await page.mouse.click(keys[i][0], keys[i][1])
    await expect(model).toHaveAttribute('data-display', metric)
  }
  await page.mouse.move(817, 487)
  await page.mouse.wheel(0, 100)
  await expect(model).toHaveAttribute('data-page', 'MEDIA')
  await page.mouse.click(850, 365)
  await expect(model).toHaveAttribute('data-display', 'PLAY')
  await model.press('ArrowRight')
  await expect(model).toHaveAttribute('data-page', 'APPS')
  await expect.poll(() => sounds.evaluate((events) => events.length)).toBe((keys.length + 7) * 2)
  await page.mouse.move(716, 458)
  await page.mouse.down()
  await page.mouse.move(786, 458, { steps: 5 })
  await page.mouse.up()
  await expect(model).toHaveAttribute('data-display', 'SYSTEM')
  const times = await sounds.jsonValue()
  expect(times).toHaveLength((keys.length + 7) * 2)
  for (let i = 0; i < times.length; i += 2) expect(times[i + 1].start - times[i].start).toBeCloseTo(0.1, 3)
})

test('카탈로그 제품 전환과 재열기에서 캔버스를 재사용하고 GPU 손실 후 복구한다', async ({ page }) => {
  test.setTimeout(150000)
  const warnings: string[] = []
  page.on('console', (entry) => {
    if (/Too many active WebGL contexts|sigmaRadians|PCFSoftShadowMap|INVALID_OPERATION/.test(entry.text())) warnings.push(entry.text())
  })
  page.on('pageerror', (error) => warnings.push(error.message))
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const open = async () => button('3D 프린팅').press('Enter', { timeout: 90000 })
  await open()
  const room = page.locator('main > canvas').first()
  const product = page.locator('dialog canvas')
  await expect(product).toBeVisible()
  const first = await product.elementHandle()
  const lost = await page.evaluateHandle(() => {
    const log: string[] = []
    document.addEventListener('webglcontextlost', (e) => log.push((e.target as HTMLElement).className), true)
    return log
  })
  for (let i = 0; i < 12; i++) {
    await button('무무 덱(가제)').click()
    await expect(product).toHaveAttribute('aria-label', /무무 덱/)
    expect(await product.evaluate((canvas, first) => canvas === first, first)).toBe(true)
    if (i % 3 === 2) {
      await page.keyboard.press('Escape')
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await open()
    } else await button('데스크 정리대').click()
    await expect(product).toHaveAttribute('aria-label', '전체 조립도')
    expect(await product.evaluate((canvas, first) => canvas === first, first)).toBe(true)
    await expect(page.getByRole('button', { name: /자동 회전/ })).toBeEnabled()
  }
  expect(await lost.jsonValue()).toEqual([])
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  const roomVisible = () =>
    room.evaluate((node) => {
      const gl = (node as HTMLCanvasElement).getContext('webgl2')!
      const pixel = new Uint8Array(4)
      gl.readPixels(gl.drawingBufferWidth >> 1, gl.drawingBufferHeight >> 1, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      return !gl.isContextLost() && pixel[3] > 0
    })
  await expect.poll(roomVisible).toBe(true)
  // 별도 장애 주입. 복구 이벤트 뒤 기존 작업실 경로로 다시 진입할 수 있어야 한다.
  for (const target of [room, product]) {
    if (target === product) await open()
    const extension = await target.evaluateHandle((node) => (node as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!)
    await extension.evaluate((ext) => ext.loseContext())
    if (target === room) await expect(page.locator('main')).toHaveAttribute('data-ready', '0')
    else await expect(page.getByText('3D 화면을 표시할 수 없습니다.')).toBeVisible()
    await extension.evaluate((ext) => ext.restoreContext())
    if (target === room) {
      await expect(page.locator('main')).toHaveAttribute('data-ready', '1', { timeout: 60000 })
      await expect.poll(roomVisible).toBe(true)
    } else {
      await expect(product).toBeVisible()
      await button('무무 덱(가제)').click()
      await product.press('7')
      await expect(product).toHaveAttribute('data-display', 'LISTENING')
    }
  }
  expect(warnings).toEqual([])
})
