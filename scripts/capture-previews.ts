// 작업실 물건 위 미리보기 사진을 실제 페이지에서 찍는다.
//   npm run gen:previews                 (기본: http://localhost:3000 — 개발 서버가 떠 있어야 한다)
//   PREVIEW_BASE=http://localhost:3217 npm run gen:previews
//   PREVIEW_ONLY=paper,board npm run gen:previews
//
// 홈의 iframe 과 똑같이 찍는다: 같은 출처의 틀 페이지 안에 name="pf-tv" iframe(= 임베드 모드)을
// 영역별 크기(src/lib/desk/previews.ts)로 띄우고, 낮 · 밤 × 한국어 · English 로 각각 찍는다.
// 결과: public/previews/<zone>.<theme>.<locale>.<hi|lo>.webp

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { DESK_ZONES, type ZoneId } from '../src/lib/desk/zones'
import { PREVIEW_FRAMES, PREVIEW_LO_SCALE, STACK_SHOT, previewFile, type PreviewLocale, type ShotId } from '../src/lib/desk/previews'
import { THEME_STORAGE_KEY, type ThemeId } from '../src/lib/desk/theme-boot'
import { TV_FRAME_NAME } from '../src/lib/tv-embed'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public/previews')
const base = (process.env.PREVIEW_BASE ?? 'http://localhost:3000').replace(/\/$/, '')
const only = process.env.PREVIEW_ONLY?.split(',').filter(Boolean)
const THEMES: ThemeId[] = ['light', 'dark']
const LOCALES: PreviewLocale[] = ['ko', 'en']
/** 그림이 다 앉을 때까지(글꼴 · 캔버스 · 쪽 나눔 · 첫 애니메이션). 필름은 켜자마자의 부팅 화면을 찍는다 */
const SETTLE_MS = Number(process.env.PREVIEW_SETTLE_MS ?? 3500)
const SETTLE_FILM_MS = 1500
/** 고화질을 기기 배율 2 로 찍을 영역 — 글자가 많은 포스터는 다가가는 동안 1x 사진이 레티나에서 뿌옇게 늘어난다 */
const HI_DPR: Partial<Record<ShotId, number>> = { poster: 2, stack: 2 }
/** 찍을 것: 영역 다섯 + 전체 이력서 더미의 맨 위 장 */
const TARGETS: { id: ShotId; href: string; w: number; h: number }[] = [
  ...DESK_ZONES.map((z) => ({ id: z.id as ShotId, href: z.href, ...PREVIEW_FRAMES[z.id as ZoneId] })),
  { id: STACK_SHOT.id, href: STACK_SHOT.href, w: STACK_SHOT.w, h: STACK_SHOT.h },
]
/** 개발 서버의 Next 표시(왼쪽 아래 N)는 사진에 넣지 않는다 */
const HIDE_DEV = 'nextjs-portal{display:none!important}'

function webp(src: string, out: string, width?: number) {
  const args = ['-quiet', '-q', width ? '72' : '84', '-m', '6', '-sharp_yuv']
  if (width) args.push('-resize', String(width), '0')
  execFileSync('cwebp', [...args, src, '-o', out])
}

async function main() {
  mkdirSync(outDir, { recursive: true })
  const tmp = mkdtempSync(join(tmpdir(), 'pf-previews-'))
  const browser = await chromium.launch()
  try {
    for (const theme of THEMES)
      for (const locale of LOCALES)
        for (const zone of TARGETS) {
          if (only && !only.includes(zone.id)) continue
          const context = await browser.newContext({ deviceScaleFactor: HI_DPR[zone.id] ?? 1 })
          await context.addInitScript(
            ([tk, t, l]) => {
              try {
                localStorage.setItem(tk, t)
                localStorage.setItem('pf-locale', l)
              } catch {
                /* 없음 */
              }
            },
            [THEME_STORAGE_KEY, theme, locale] as const,
          )
          // 같은 출처의 틀 — iframe 이 부모를 가져야 임베드 모드가 켜진다
          await context.route(`${base}/__preview-harness`, (route) =>
            route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body style="margin:0;background:#000"></body></html>' }),
          )
          const page = await context.newPage()
          const { w, h } = zone
          await page.setViewportSize({ width: w, height: h })
          await page.goto(`${base}/__preview-harness`)
          await page.evaluate(
            ([name, src, fw, fh]) =>
              new Promise<void>((done) => {
                const f = document.createElement('iframe')
                f.name = name
                f.style.cssText = `width:${fw}px;height:${fh}px;border:0;display:block`
                f.onload = () => done()
                f.src = src
                document.body.appendChild(f)
              }),
            [TV_FRAME_NAME, zone.href, w, h] as const,
          )
          const frame = page.frames().find((f) => f.name() === TV_FRAME_NAME)!
          await frame.waitForLoadState('networkidle').catch(() => undefined)
          await frame.addStyleTag({ content: HIDE_DEV })
          await frame.evaluate(() => document.fonts.ready.then(() => undefined))
          await page.waitForTimeout(zone.id === 'computer' ? SETTLE_FILM_MS : SETTLE_MS)
          const png = join(tmp, `${zone.id}.png`)
          await page.locator('iframe').screenshot({ path: png })
          webp(png, join(outDir, previewFile(zone.id, theme, locale, 'hi')))
          webp(png, join(outDir, previewFile(zone.id, theme, locale, 'lo')), Math.round(w * PREVIEW_LO_SCALE))
          console.log(`✓ ${zone.id} · ${theme} · ${locale}`)
          await context.close()
        }
  } finally {
    await browser.close()
    rmSync(tmp, { recursive: true, force: true })
  }
  console.log(`→ ${outDir}  (사진을 바꿨으면 src/lib/desk/previews.ts 의 PREVIEW_VERSION 을 올린다)`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
