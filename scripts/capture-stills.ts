// 갤러리 카드(코르크 보드 /scenes · 클립보드 /skills)에 붙는 장면 스틸을 찍는다 — 카드에서는 장면을 돌리지 않고 이 사진만 보인다.
//   PREVIEW_BASE=http://localhost:3217 npm run gen:stills      (개발 서버가 떠 있어야 한다)
//   STILL_ONLY=33-ax-era npm run gen:stills
//   STILL_STALE=1 npm run gen:stills                         (소스가 바뀐 · 아직 없는 장면만)
//
// 장면을 홈 TV 와 같은 임베드 모드(name="pf-tv" iframe)로 띄워, 첫 연출이 다 앉은 뒤 한 장 찍는다.
// 결과: public/stills/<file>.<ko|en>.webp (960 × 600, 카드의 16 : 10) + 장부(src/lib/desk/assets.json)

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { catalogEntry } from '../src/scenes/catalog'
import { STILL_SIZE, STILL_SETTLE_MS, STILL_FREEZE_T, stillFile, type StillLocale } from '../src/lib/desk/stills'
import { STILL_KEYS, STILLS_DIR, fileHash, readManifest, sceneSourceHash, writeManifest } from './lib/assets'
import { openInTv, routeHarness } from './lib/tv-harness'

const base = (process.env.PREVIEW_BASE ?? 'http://localhost:3000').replace(/\/$/, '')
const LOCALES: StillLocale[] = ['ko', 'en']

function pick(): string[] {
  const only = process.env.STILL_ONLY?.split(',').filter(Boolean)
  if (only) return STILL_KEYS.filter((k) => only.includes(k))
  if (process.env.STILL_STALE) {
    const m = readManifest()
    return STILL_KEYS.filter((k) => m.stills[k]?.src !== sceneSourceHash(k))
  }
  return STILL_KEYS
}

async function main() {
  const keys = pick()
  if (!keys.length) return console.log('찍을 스틸이 없다 — 전부 최신')
  mkdirSync(STILLS_DIR, { recursive: true })
  const tmp = mkdtempSync(join(tmpdir(), 'pf-stills-'))
  const browser = await chromium.launch({
    args: process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  })
  const { w, h } = STILL_SIZE
  const manifest = readManifest()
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
      await routeHarness(context, base)
      const page = await context.newPage()
      for (const key of keys) {
        const slug = catalogEntry(key)?.slug ?? key
        const freeze = STILL_FREEZE_T[key]
        const frame = await openInTv(page, base, `/s/${slug}${freeze !== undefined ? `?t=${freeze}` : ''}`, w, h)
        if (key.startsWith('x-lab-')) {
          // 실습 장면은 비교할 변화가 드러나는 두 번째 단계를 고정해 찍는다.
          const step = frame.getByRole('figure').getByRole('button').nth(1)
          await step.click()
          await frame.waitForFunction(() => document.querySelectorAll('[role="figure"] button')[1]?.getAttribute('aria-pressed') === 'true')
          await frame.evaluate(() => new Promise<void>((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
        } else await page.waitForTimeout(STILL_SETTLE_MS[key] ?? STILL_SETTLE_MS.default)
        const png = join(tmp, `${key}.png`)
        const out = join(STILLS_DIR, stillFile(key, locale))
        await page.locator('iframe').screenshot({ path: png })
        execFileSync('cwebp', ['-quiet', '-q', '80', '-m', '6', '-sharp_yuv', png, '-o', out])
        const prev = manifest.stills[key] ?? { src: '', ko: '', en: '' }
        manifest.stills[key] = { ...prev, src: sceneSourceHash(key), [locale]: fileHash(out) }
        console.log(`✓ ${key} · ${locale}`)
      }
      await context.close()
    }
  } finally {
    await browser.close()
    rmSync(tmp, { recursive: true, force: true })
    writeManifest(manifest)
  }
  console.log(`→ ${STILLS_DIR} · 장부 src/lib/desk/assets.json`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
