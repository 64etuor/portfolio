import { test, expect } from '@playwright/test'
import { readFileSync, existsSync } from 'node:fs'
import { PREVIEW_SETTLE_MS } from '../src/lib/desk/previews'
import { PREVIEW_TARGETS, previewTextPath } from '../scripts/lib/assets'
import { openInTv, pageFingerprint, routeHarness } from '../scripts/lib/tv-harness'

/**
 * 작업실 물건 위 미리보기 사진 = 찍을 때의 실제 페이지. 페이지가 바뀌었는데 다시 안 찍으면
 * 홈에서 본 사진과 다가가서 켜진 실물이 달라진다 — 찍을 때 남긴 지문(글자 + 사진 주소)과 지금 페이지를 대조한다.
 * 실패하면: PREVIEW_ONLY=<id> npm run gen:previews (개발 서버를 띄운 채로)
 * 컴퓨터(필름)는 켜자마자의 부팅 화면이라 글자가 시간에 따라 달라진다 — 대조하지 않는다.
 */
for (const target of PREVIEW_TARGETS.filter((t) => t.id !== 'computer'))
  for (const locale of ['ko', 'en'] as const) {
    test(`desk preview ${target.id} · ${locale} matches the live page`, async ({ browser, baseURL }) => {
      const fixture = previewTextPath(target.id, locale)
      expect(existsSync(fixture), `지문 없음 — PREVIEW_ONLY=${target.id} npm run gen:previews`).toBe(true)
      const base = baseURL!.replace(/\/$/, '')
      const context = await browser.newContext()
      await context.addInitScript((l) => localStorage.setItem('pf-locale', l), locale)
      await routeHarness(context, base)
      const page = await context.newPage()
      await page.setViewportSize({ width: target.w, height: target.h })
      const frame = await openInTv(page, base, target.href, target.w, target.h)
      await page.waitForTimeout(target.id === 'computer' ? PREVIEW_SETTLE_MS.computer : PREVIEW_SETTLE_MS.default)
      const live = await pageFingerprint(frame)
      expect(live, `미리보기가 실제 페이지와 다름 — PREVIEW_ONLY=${target.id} npm run gen:previews`).toBe(readFileSync(fixture, 'utf8'))
      await context.close()
    })
  }
