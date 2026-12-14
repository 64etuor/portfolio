// 결정적 스틸 — 같은 조건(날씨 맑음 · 테마 고정 · 서울 시각)으로 홈을 찍어 "화면이 같은가" 를 diff.mjs 로 비교한다.
//   node scripts/bench/stills.mjs <outDir> [settleMs: s8=8000, desk=22000] [midMs=600]   (BENCH_URL=http://localhost:3491)
//   env: ONLY=light-desk,dark-s8 (찍을 조합 제한) · BENCH_GPU=metal|swiftshader (기본 swiftshader — GPU 없는 경로도 그려진다)
// 출력: <outDir>/{light,dark}-{s8,desk}-{mid,settled}.png + still-log.json(조합별 ready ms · 경고 수)
// 주의: 시계 칸은 늘 다르다. 비교는 diff.mjs 의 영역 상자로 시계 밖이 같은지 본다.
import fs from 'node:fs'
import { baseUrl, DEVICES, launch, pinTheme } from './lib.mjs'

const OUT = process.argv[2]
if (!OUT) {
  console.error('usage: stills.mjs <outDir> [settleMs] [midMs]')
  process.exit(2)
}
const SETTLE_ARG = process.argv[3] ? +process.argv[3] : null
const SETTLE_DEF = { s8: 8000, desk: 22000 }
const MID = +(process.argv[4] || 600)
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null
const URL = baseUrl() + '/?weather=clear'
fs.mkdirSync(OUT, { recursive: true })
const browser = await launch(process.env.BENCH_GPU || 'swiftshader')
const logPath = `${OUT}/still-log.json`
const log = fs.existsSync(logPath) ? JSON.parse(fs.readFileSync(logPath)) : {}
for (const theme of ['light', 'dark'])
  for (const vp of ['s8', 'desk']) {
    if (ONLY && !ONLY.includes(`${theme}-${vp}`)) continue
    const settle = SETTLE_ARG ?? SETTLE_DEF[vp]
    const ctx = await browser.newContext({ ...DEVICES[vp], reducedMotion: 'no-preference', colorScheme: theme, timezoneId: 'Asia/Seoul', locale: 'ko-KR' })
    await pinTheme(ctx, theme)
    const page = await ctx.newPage()
    const msgs = []
    page.on('console', (m) => {
      if (m.type() === 'warning' || m.type() === 'error') msgs.push([m.type(), m.text().slice(0, 300)])
    })
    page.on('pageerror', (e) => msgs.push(['pageerror', String(e)]))
    const t0 = Date.now()
    await page.goto(URL, { waitUntil: 'commit' })
    await page.waitForSelector('main[data-ready="1"]', { timeout: 180000, state: 'attached' })
    const readyMs = Date.now() - t0
    await page.waitForTimeout(MID)
    await page.screenshot({ path: `${OUT}/${theme}-${vp}-mid.png` })
    await page.waitForTimeout(Math.max(0, settle - MID))
    await page.screenshot({ path: `${OUT}/${theme}-${vp}-settled.png` })
    const htmlTheme = await page.evaluate(() => document.documentElement.dataset.theme)
    log[`${theme}-${vp}`] = {
      readyMs,
      settleMs: settle,
      htmlTheme,
      warnCount: msgs.length,
      invalidOp: msgs.filter(([, t]) => /INVALID_OPERATION/.test(t)).length,
      webgl: msgs.filter(([, t]) => /WebGL|GL_/.test(t)).length,
      samples: [...new Set(msgs.map((m) => m.join(': ')))].slice(0, 8),
    }
    console.log(JSON.stringify({ label: `${theme}-${vp}`, readyMs, htmlTheme, warn: msgs.length, themeApplied: htmlTheme === theme }))
    await ctx.close()
  }
fs.writeFileSync(logPath, JSON.stringify(log, null, 1))
await browser.close()
