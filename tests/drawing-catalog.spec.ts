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
  const reset = dialog.getByRole('button', { name: '시점 초기화' })
  const tip = () => reset.evaluate((node) => getComputedStyle(node, '::after').visibility)
  await expect(reset).toHaveText('↺')
  await expect.poll(tip).toBe('hidden')
  await reset.hover()
  await expect.poll(tip).toBe('visible')
  await page.mouse.move(0, 0)
  await expect.poll(tip).toBe('hidden')
  await page.keyboard.press('Tab')
  await reset.focus()
  await expect.poll(tip).toBe('visible')
  await page.keyboard.press('Tab')
  await expect.poll(tip).toBe('hidden')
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
  await expect(model).toHaveAttribute('data-display', 'DASHBOARD')
  await model.press('8')
  await expect(model).toHaveAttribute('data-display', 'STT')
  const tilt = dialog.getByRole('slider')
  await expect(tilt).toHaveValue('60')
  await tilt.press('Home')
  await expect(tilt).toHaveValue('6')
  await press('측면')
  await expect(dialog.getByLabel('무무 덱(가제) 3D 모델')).toBeVisible()
  await press('무무 덱 캣')
  const cat = dialog.getByLabel('무무 덱 캣 3D 모델')
  await expect(cat).toHaveAttribute('data-display', 'CAT')
  await expect(dialog.locator('a')).toHaveCount(0)
  await expect(tilt).toHaveValue('60')
  await press('매립')
  await expect(tilt).toHaveValue('6')
  await press('세움')
  await cat.press('7')
  await expect(cat).toHaveAttribute('data-display', 'LISTENING')
  await cat.press('7')
  await expect(cat).toHaveAttribute('data-display', 'CAT')
  await press('다음 키 페이지')
  await expect(cat).toHaveAttribute('data-display', 'DASHBOARD')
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
  const url = page.url()
  const popups: string[] = []
  page.on('popup', (popup) => {
    popups.push(popup.url())
    void popup.close()
  })
  for (const [index, app] of ['GitHub', 'Gmail', 'Calendar', 'Notion', 'Figma', 'YouTube'].entries()) {
    await page.mouse.click(keys[index][0], keys[index][1])
    await expect(model).toHaveAttribute('data-display', app)
  }
  await model.press('4')
  await expect(model).toHaveAttribute('data-display', 'Notion')
  await expect(model).toHaveAttribute('data-display', 'DASHBOARD')
  expect(popups).toEqual([])
  expect(page.url()).toBe(url)
  await dialog.getByRole('button', { name: '다음 키 페이지' }).click()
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
  await page.mouse.move(837, 487)
  await page.mouse.down()
  await page.mouse.move(850, 487, { steps: 4 })
  await page.mouse.up()
  await expect(model).toHaveAttribute('data-page', 'MEDIA')
  expect(await sounds.jsonValue()).toHaveLength(keys.length * 2)
  await page.mouse.move(817, 487)
  await page.mouse.wheel(0, 100)
  await expect(model).toHaveAttribute('data-page', 'APPS')
  await dialog.getByRole('button', { name: '이전 키 페이지' }).click()
  await expect(model).toHaveAttribute('data-page', 'MEDIA')
  await page.mouse.click(850, 365)
  await expect(model).toHaveAttribute('data-display', 'PLAY')
  await model.press('ArrowRight')
  await expect(model).toHaveAttribute('data-page', 'APPS')
  await expect.poll(() => sounds.evaluate((events) => events.length)).toBe((keys.length + 1) * 2)
  await page.mouse.move(716, 458)
  await page.mouse.down()
  await page.mouse.move(786, 458, { steps: 5 })
  await page.mouse.up()
  await expect(model).toHaveAttribute('data-display', 'DASHBOARD')
  const times = await sounds.jsonValue()
  expect(times).toHaveLength((keys.length + 1) * 2)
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
    // DOM에서 이미 분리된 임시 캔버스까지 센다. 검사 자체가 컨텍스트를 붙잡지 않도록 WeakSet을 쓴다.
    const seen = new WeakSet<object>()
    const stats = { created: 0, lost: 0 }
    Object.defineProperty(window, 'catalogGLStats', { value: stats })
    const get = HTMLCanvasElement.prototype.getContext
    Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
      configurable: true,
      writable: true,
      value(this: HTMLCanvasElement, kind: string, ...args: unknown[]) {
        const gl = Reflect.apply(get, this, [kind, ...args])
        if (kind.includes('webgl') && gl && !seen.has(gl)) {
          seen.add(gl)
          stats.created++
          this.addEventListener('webglcontextlost', () => stats.lost++)
        }
        return gl
      },
    })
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
  const stats = () => page.evaluate(() => Reflect.get(window, 'catalogGLStats'))
  await expect.poll(stats).toEqual({ created: 2, lost: 0 })
  for (let i = 0; i < 12; i++) {
    await button(i % 2 ? '무무 덱 캣' : '무무 덱(가제)').click()
    await expect(product).toHaveAttribute('aria-label', /무무 덱/)
    if (i < 4) {
      await button('AI').click()
      await button(i % 2 ? 'Claude' : 'Gemini').click()
      await button('하우징 색상').click()
      await button(i % 2 ? '아이보리' : '블랙').click()
      await button('축 선택').click()
      await button(i % 2 ? '체리 MX 청축' : '체리 MX 갈축').click()
      await page.keyboard.press('Escape')
      await product.press('7')
    }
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
  expect(await stats()).toEqual({ created: 2, lost: 0 })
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

test('무무 설정 · AI와 키보드만 축 소리를 바꾸고 하우징과 AI 선택을 복원한다', async ({ page }) => {
  test.setTimeout(120000)
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('3D 프린팅').press('Enter', { timeout: 90000 })
  await button('무무 덱(가제)').click()
  const model = page.getByLabel('무무 덱(가제) 3D 모델')
  const sounds = await page.evaluateHandle(() => {
    const events: number[] = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...args) {
      if (this.buffer && this.buffer.duration < 0.15) {
        const samples = this.buffer.getChannelData(0)
        let hash = 0
        for (const sample of samples) hash = (Math.imul(hash, 31) + Math.round(sample * 32767)) | 0
        events.push(hash)
      }
      start.apply(this, args)
    }
    return events
  })
  async function hear(action: () => Promise<void>) {
    const before = await sounds.evaluate((events) => events.length)
    await action()
    await expect.poll(() => sounds.evaluate((events) => events.length)).toBe(before + 2)
    return sounds.evaluate((events) => events.slice(-2))
  }
  await model.press('ArrowRight')
  const deck = await hear(() => model.press('1'))
  await button('축 선택').click()
  const panel = page.getByRole('group', { name: '축 선택' })
  const options = panel.getByRole('button')
  await expect(options).toHaveCount(7)
  const unique = new Set<string>()
  for (const option of await options.all()) {
    const pair = await hear(() => option.click())
    await expect(option).toHaveAttribute('aria-pressed', 'true')
    unique.add(pair.join(','))
    expect(await hear(() => model.press('7'))).toEqual(pair)
    expect(await hear(() => model.press('8'))).toEqual(pair)
    expect(await hear(() => model.press('2'))).toEqual(deck)
    expect(await hear(() => model.press('9'))).toEqual(deck)
  }
  expect(unique.size).toBe(7)
  await page.keyboard.press('Escape')
  await expect(panel).toHaveCount(0)
  await button('하우징 색상').click()
  const housing = page.getByRole('group', { name: '하우징 색상' })
  const canvas = await model.elementHandle()
  await expect(housing.getByRole('button')).toHaveCount(2)
  await expect(button('블랙')).toHaveAttribute('aria-pressed', 'true')
  await housing.getByRole('button', { name: '아이보리' }).click()
  await expect(housing).toHaveCount(0)
  for (const name of ['ChatGPT', 'Gemini', 'Claude']) {
    await button('AI').click()
    await button(name).click()
    await expect(model).toHaveAttribute('data-assistant', name)
    await model.press('7')
    await expect(model).toHaveAttribute('data-display', 'LISTENING')
    await model.press('7')
  }
  expect(await model.evaluate((element, original) => element === original, canvas)).toBe(true)
  await button('데스크 정리대').click()
  await button('무무 덱(가제)').click()
  await button('하우징 색상').click()
  await expect(button('아이보리')).toHaveAttribute('aria-pressed', 'true')
  await button('축 선택').click()
  await expect(options.last()).toHaveAttribute('aria-pressed', 'true')
  await expect(model).toHaveAttribute('data-assistant', 'Claude')
  await page.keyboard.press('Escape')
  expect((await hear(() => model.press('7'))).join(',')).toBe([...unique].at(-1))
})
