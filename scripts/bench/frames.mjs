// 화면 프레임 캡처 — 실제 GPU 에서 CDP screencast 로 매 프레임을 JPEG 로 떨군다. 전환 · 디졸브의 중간 프레임 확인용.
//   node scripts/bench/frames.mjs <url> <outDir> [w=1440 h=900 dpr=1 theme=light durMs=8000 mode=home cpuRate=1]
//   mode: home   — url 을 열고 바로 찍는다(/film 도 이 모드로 — 준비 신호에 [data-film-slot-file] 포함)
//         resume — 홈 → /resume 로 간 뒤, 돌아오는 소프트 이동을 찍는다(url 은 기준 주소)
//         back   — resume 와 같되 위 막대의 「작업실」 단추를 눌러 돌아온다(떠 둔 페이지 화면 → 3D). BACK_PATH=/skills 등으로 다른 물건에서,
//                  BACK_SCROLL=600 이면 그만큼 내려 둔 채로
// 출력: <outDir>/NNNN.jpg + meta.json { frames:[ms...], readyAt, info, msgs }. 분석은 frames-analyze.mjs.
import fs from 'node:fs'
import { launch, pinTheme } from './lib.mjs'

const [url, out, w = '1440', h = '900', dpr = '1', theme = 'light', dur = '8000', mode = 'home', thr = '1'] = process.argv.slice(2)
if (!url || !out) {
  console.error('usage: frames.mjs <url> <outDir> [w h dpr theme durMs mode cpuRate]')
  process.exit(2)
}
fs.rmSync(out, { recursive: true, force: true })
fs.mkdirSync(out, { recursive: true })
const b = await launch()
const mobile = +w < 600
const ctx = await b.newContext({
  viewport: { width: +w, height: +h },
  deviceScaleFactor: +dpr,
  colorScheme: theme,
  timezoneId: 'Asia/Seoul',
  locale: 'ko-KR',
  ...(mobile ? { isMobile: true, hasTouch: true } : {}),
})
await pinTheme(ctx, theme)
const p = await ctx.newPage()
const msgs = []
p.on('console', (m) => {
  if (m.type() === 'warning' || m.type() === 'error') msgs.push(m.type() + ': ' + m.text().slice(0, 200))
})
p.on('pageerror', (e) => msgs.push('pageerror: ' + String(e).slice(0, 200)))
const cdp = await ctx.newCDPSession(p)
if (+thr > 1) await cdp.send('Emulation.setCPUThrottlingRate', { rate: +thr })
const frames = []
let t0 = 0
cdp.on('Page.screencastFrame', (f) => {
  const t = f.metadata.timestamp * 1000
  if (!t0) t0 = t
  fs.writeFileSync(`${out}/${String(frames.length).padStart(4, '0')}.jpg`, Buffer.from(f.data, 'base64'))
  frames.push(Math.round(t - t0))
  cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {})
})
const cast = { format: 'jpeg', quality: 70, maxWidth: mobile ? 360 : 720, everyNthFrame: 1 }
const base = url.replace(/\/$/, '')
if (mode === 'resume' || mode === 'back') {
  await p.goto(base + '/?weather=clear', { waitUntil: 'domcontentloaded' })
  await p.waitForSelector('main[data-ready="1"]', { timeout: 60000, state: 'attached' })
  await p.waitForTimeout(7000)
  const page = mode === 'back' ? process.env.BACK_PATH || '/resume' : '/resume'
  await p.evaluate((to) => window.next.router.push(to), page)
  await p.waitForURL('**' + page)
  await p.waitForTimeout(2500)
  if (mode === 'back' && process.env.BACK_SCROLL) {
    await p.evaluate((y) => window.scrollTo(0, y), +process.env.BACK_SCROLL)
    await p.waitForTimeout(400)
  }
  msgs.push('--- return ---')
  await cdp.send('Page.startScreencast', cast)
  if (mode === 'back') await p.getByRole('button', { name: '작업실 — 돌아가기' }).click()
  else await p.evaluate(() => window.next.router.push('/?weather=clear'))
} else {
  await cdp.send('Page.startScreencast', cast)
  await p.goto(url, { waitUntil: 'commit' })
}
const tr = Date.now()
const readyAt = await p
  .waitForSelector('main[data-ready="1"], [data-film-slot-file]', { timeout: 60000, state: 'attached' })
  .then(() => Date.now() - tr)
  .catch(() => -1)
await p.waitForTimeout(+dur)
await cdp.send('Page.stopScreencast')
const info = await p
  .evaluate(() => ({ canvases: document.querySelectorAll('canvas').length, theme: document.documentElement.dataset.theme, path: location.pathname }))
  .catch(() => ({}))
fs.writeFileSync(`${out}/meta.json`, JSON.stringify({ url, mode, readyAt, info, frames, msgs }, null, 1))
console.log(JSON.stringify({ out, frames: frames.length, readyAt, ...info, warn: msgs.length, gl: msgs.filter((m) => /GL_|WebGL|INVALID/.test(m)).length }))
await b.close()
