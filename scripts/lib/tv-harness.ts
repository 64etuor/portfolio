// 홈 TV 와 똑같은 임베드 모드로 페이지를 띄운다 — 같은 출처의 빈 틀 페이지 안에 name="pf-tv" iframe.
// 미리보기 · 스틸 촬영과 e2e 미리보기 대조가 같은 길로 페이지를 열어야 같은 화면이 나온다.

import type { BrowserContext, Frame, Page } from '@playwright/test'
import { TV_FRAME_NAME } from '../../src/lib/tv-embed'

/** 개발 서버의 Next 표시(왼쪽 아래 N)는 찍지 않는다 */
const HIDE_DEV = 'nextjs-portal{display:none!important}'

export async function routeHarness(context: BrowserContext, base: string) {
  await context.route(`${base}/__tv-harness`, (route) =>
    route.fulfill({ contentType: 'text/html', body: '<!doctype html><html><body style="margin:0;background:#000"></body></html>' }),
  )
}

/** 틀 페이지를 열고 iframe(w × h)에 href 를 띄운 뒤, 글꼴까지 앉은 프레임을 돌려준다 */
export async function openInTv(page: Page, base: string, href: string, w: number, h: number): Promise<Frame> {
  await page.goto(`${base}/__tv-harness`)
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
    [TV_FRAME_NAME, href, w, h] as const,
  )
  const frame = page.frames().find((f) => f.name() === TV_FRAME_NAME)!
  await frame.waitForLoadState('networkidle').catch(() => undefined)
  await frame.addStyleTag({ content: HIDE_DEV })
  await frame.evaluate(() => document.fonts.ready.then(() => undefined))
  return frame
}

/**
 * 미리보기 대조용 페이지 지문 — 보이는 글자 + 사진 주소(?v 포함 → 스틸을 다시 찍어도 잡힌다).
 * 시간에 따라 바뀌는 칸은 data-fp-skip 을 달아 뺀다.
 */
export function pageFingerprint(frame: Frame): Promise<string> {
  return frame.evaluate(() => {
    // innerText 는 화면에 보이는 글자만 준다(숨김 칸 제외). 빼는 칸은 잠시 숨겼다 되돌린다
    const skipped = Array.from(document.querySelectorAll<HTMLElement>('[data-fp-skip]'))
    const prev = skipped.map((el) => el.style.display)
    skipped.forEach((el) => (el.style.display = 'none'))
    const text = document.body.innerText
      .replace(/[ \t ]+/g, ' ')
      .replace(/\s*\n\s*/g, '\n')
      .trim()
    skipped.forEach((el, i) => (el.style.display = prev[i]))
    const imgs = Array.from(document.images)
      .filter((im) => im.getBoundingClientRect().width > 0 && !im.closest('[data-fp-skip]'))
      .map((im) => {
        const u = new URL(im.currentSrc || im.src, location.href)
        return u.pathname + u.search
      })
      .sort()
    return `${text}\n\n--- images ---\n${imgs.join('\n')}\n`
  })
}
