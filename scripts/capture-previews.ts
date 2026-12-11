// 작업실 물건 위 미리보기 사진을 실제 페이지에서 찍는다.
//   npm run gen:previews                 (기본: http://localhost:3000 — 개발 서버가 떠 있어야 한다)
//   PREVIEW_BASE=http://localhost:3217 npm run gen:previews
//   PREVIEW_ONLY=paper,board npm run gen:previews
//
// 홈의 iframe 과 똑같이 찍는다: 같은 출처의 틀 페이지 안에 name="pf-tv" iframe(= 임베드 모드)을
// 영역별 크기(src/lib/desk/previews.ts)로 띄우고, 낮 · 밤 × 한국어 · English 로 각각 찍는다.
// 결과: public/previews/<zone>.<theme>.<locale>.<hi|lo>.webp
//       + 장부(src/lib/desk/assets.json — ?v= 해시) + 찍을 때의 페이지 지문(tests/fixtures/previews — e2e 가 실제 페이지와 대조)

import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from '@playwright/test'
import { PREVIEW_LO_SCALE, PREVIEW_SETTLE_MS, previewFile, type PreviewLocale, type ShotId } from '../src/lib/desk/previews'
import { THEME_PERIOD_KEY, THEME_STORAGE_KEY, seoulPhase, type ThemeId } from '../src/lib/desk/theme-boot'
import { PREVIEWS_DIR, PREVIEW_TARGETS, PREVIEW_TEXT_DIR, fileHash, previewTextPath, readManifest, writeManifest } from './lib/assets'
import { openInTv, pageFingerprint, routeHarness } from './lib/tv-harness'

const base = (process.env.PREVIEW_BASE ?? 'http://localhost:3000').replace(/\/$/, '')
const only = process.env.PREVIEW_ONLY?.split(',').filter(Boolean)
const THEMES: ThemeId[] = ['light', 'dark']
const LOCALES: PreviewLocale[] = ['ko', 'en']
/** 고화질을 기기 배율 2 로 찍을 영역 — 글자가 많은 포스터는 다가가는 동안 1x 사진이 레티나에서 뿌옇게 늘어난다 */
const HI_DPR: Partial<Record<ShotId, number>> = { poster: 2, stack: 2 }

function webp(src: string, out: string, width?: number) {
  const args = ['-quiet', '-q', width ? '72' : '84', '-m', '6', '-sharp_yuv']
  if (width) args.push('-resize', String(width), '0')
  execFileSync('cwebp', [...args, src, '-o', out])
}

async function main() {
  mkdirSync(PREVIEWS_DIR, { recursive: true })
  mkdirSync(PREVIEW_TEXT_DIR, { recursive: true })
  const tmp = mkdtempSync(join(tmpdir(), 'pf-previews-'))
  const browser = await chromium.launch()
  const manifest = readManifest()
  try {
    for (const theme of THEMES)
      for (const locale of LOCALES)
        for (const zone of PREVIEW_TARGETS) {
          if (only && !only.includes(zone.id)) continue
          const context = await browser.newContext({ deviceScaleFactor: HI_DPR[zone.id] ?? 1 })
          await context.addInitScript(
            ([tk, t, l, pk, pid]) => {
              try {
                // 낮 · 밤은 지금 구간 이름과 함께 둬야 고른 값으로 선다(아니면 서울 시각대로)
                localStorage.setItem(tk, t)
                localStorage.setItem(pk, pid)
                localStorage.setItem('pf-locale', l)
              } catch {
                /* 없음 */
              }
            },
            [THEME_STORAGE_KEY, theme, locale, THEME_PERIOD_KEY, seoulPhase().id] as const,
          )
          await routeHarness(context, base)
          const page = await context.newPage()
          const { w, h } = zone
          await page.setViewportSize({ width: w, height: h })
          const frame = await openInTv(page, base, zone.href, w, h)
          await page.waitForTimeout(zone.id === 'computer' ? PREVIEW_SETTLE_MS.computer : PREVIEW_SETTLE_MS.default)
          const png = join(tmp, `${zone.id}.png`)
          const hi = join(PREVIEWS_DIR, previewFile(zone.id, theme, locale, 'hi'))
          await page.locator('iframe').screenshot({ path: png })
          webp(png, hi)
          webp(png, join(PREVIEWS_DIR, previewFile(zone.id, theme, locale, 'lo')), Math.round(w * PREVIEW_LO_SCALE))
          manifest.previews[`${zone.id}.${theme}.${locale}`] = fileHash(hi)
          // 글자는 낮 · 밤이 같다 — 밤(마지막)에 찍은 것을 남긴다. 필름 부팅 화면은 시간에 따라 달라 남기지 않는다
          if (zone.id !== 'computer') writeFileSync(previewTextPath(zone.id, locale), await pageFingerprint(frame))
          console.log(`✓ ${zone.id} · ${theme} · ${locale}`)
          await context.close()
        }
  } finally {
    await browser.close()
    rmSync(tmp, { recursive: true, force: true })
    writeManifest(manifest)
  }
  console.log(`→ ${PREVIEWS_DIR} · 장부 src/lib/desk/assets.json · 지문 tests/fixtures/previews`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
