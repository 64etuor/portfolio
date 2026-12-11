// 갤러리 카드(코르크 보드 /scenes · 클립보드 /skills)에 붙는 장면 스틸을 찍는다 — 카드에서는 장면을 돌리지 않고 이 사진만 보인다.
//   PREVIEW_BASE=http://localhost:3217 npm run gen:stills      (개발 서버가 떠 있어야 한다)
//   STILL_ONLY=33-ax-era npm run gen:stills
//
// 장면을 홈 TV 와 같은 임베드 모드(name="pf-tv" iframe)로 띄워, 첫 연출이 다 앉은 뒤 한 장 찍는다.
// 결과: public/stills/<file>.<ko|en>.webp (960 × 600, 카드의 16 : 10)

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { SCENES_GALLERY, SKILL_AREAS } from '../src/components/gallery/data'
import { catalogEntry } from '../src/scenes/catalog'
import { loaderFor } from '../src/scenes/loaders'
import { STILL_SIZE, STILL_SETTLE_MS, STILL_FREEZE_T, stillFile, type StillLocale } from '../src/lib/desk/stills'
import { TV_FRAME_NAME } from '../src/lib/tv-embed'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const outDir = join(root, 'public/stills')
const base = (process.env.PREVIEW_BASE ?? 'http://localhost:3000').replace(/\/$/, '')
const only = process.env.STILL_ONLY?.split(',').filter(Boolean)
const LOCALES: StillLocale[] = ['ko', 'en']
const HIDE_DEV = 'nextjs-portal{display:none!important}'
/** 찍을 카드 — 장면 보드 + 스킬 영역 전부(같은 장면은 한 번), 장면이 있는 것만 */
const CARDS = [...SCENES_GALLERY, ...SKILL_AREAS.flatMap((a) => a.cards)].filter((c, i, all) => all.findIndex((x) => x.file === c.file) === i && loaderFor(c.file))

async function main() {
  mkdirSync(outDir, { recursive: true })
  const tmp = mkdtempSync(join(tmpdir(), 'pf-stills-'))
  const browser = await chromium.launch()
  const { w, h } = STILL_SIZE
  try {
    for (const locale of LOCALES) {
      const context = await browser.newContext({ deviceScaleFactor: 1, viewport: { width: w, height: h } })
      await context.addInitScript((l) => {
        try {
          localStorage.setItem('pf-locale', l)
        } catch {
          /* 없음 */
        }
      }, locale)
      await context.route(`${base}/__still-harness`, (route) =>
        route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body style="margin:0;background:#000"></body></html>' }),
      )
      const page = await context.newPage()
      for (const card of CARDS) {
        const key = card.file.replace(/\.html$/, '')
        if (only && !only.includes(key)) continue
        const slug = catalogEntry(card.file)?.slug ?? key
        await page.goto(`${base}/__still-harness`)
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
          [TV_FRAME_NAME, `/s/${slug}${key in STILL_FREEZE_T ? `?t=${STILL_FREEZE_T[key]}` : ''}`, w, h] as const,
        )
        const frame = page.frames().find((f) => f.name() === TV_FRAME_NAME)!
        await frame.addStyleTag({ content: HIDE_DEV })
        await frame.evaluate(() => document.fonts.ready.then(() => undefined))
        await page.waitForTimeout(STILL_SETTLE_MS[key] ?? STILL_SETTLE_MS.default)
        const png = join(tmp, `${key}.png`)
        await page.locator('iframe').screenshot({ path: png })
        execFileSync('cwebp', ['-quiet', '-q', '80', '-m', '6', '-sharp_yuv', png, '-o', join(outDir, stillFile(key, locale))])
        console.log(`✓ ${key} · ${locale}`)
      }
      await context.close()
    }
  } finally {
    await browser.close()
    rmSync(tmp, { recursive: true, force: true })
  }
  console.log(`→ ${outDir}  (다시 찍었으면 src/lib/desk/stills.ts 의 STILL_VERSION 을 올린다)`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
