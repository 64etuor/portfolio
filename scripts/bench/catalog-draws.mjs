// node scripts/bench/ab.mjs --base http://localhost:3196 --head http://localhost:3197 -- catalog-draws.mjs {url} {label}
import { launch } from './lib.mjs'
const [url, label] = process.argv.slice(2)
const browser = await launch()
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
  await page.addInitScript(() => {
    sessionStorage.setItem('pf-welcomed', '1')
    localStorage.setItem('pf-locale', 'ko')
  })
  await page.goto(url)
  const button = (name) => page.getByRole('button', { name, exact: true })
  await button('3D 프린팅').press('Enter', { timeout: 90000 })
  await button('무무 덱 캣').click()
  const canvas = page.locator('dialog canvas')
  await canvas.waitFor()
  await page.waitForTimeout(800)
  await canvas.screenshot({ path: '/tmp/mumu-' + label + '.png' })
  // 측면으로 전환한 뒤 마지막 기본 프레임버퍼의 렌더링 명령만 센다.
  const draws = await canvas.evaluateHandle((node) => {
    const gl = node.getContext('webgl2')
    let count = 0
    const isScreen = () => !gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING)
    for (const name of ['clear', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const original = gl[name].bind(gl)
      gl[name] = (...args) => {
        if (isScreen()) count = name === 'clear' ? 0 : count + 1
        return original(...args)
      }
    }
    return () => count
  })
  await button('측면').click()
  const screenDraws = await draws.evaluate((read) => read())
  if (!screenDraws) throw Error('카탈로그가 그려지지 않음')
  console.log(JSON.stringify({ screenDraws }))
} finally {
  await browser.close()
}
