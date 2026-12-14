import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { seoulPhase } from '../src/lib/desk/theme-boot'
import { SCENE_CATALOG } from '../src/scenes/catalog'

/**
 * 접근성 — axe 로 WCAG 2.2 AA + best-practice 를 훑는다. 위반이 하나라도 있으면 실패.
 * 셸 경로는 낮 · 밤 둘 다, 장면은 낮 한 번(장면 색은 테마를 따르지 않는다).
 * 캔버스 속 그림은 axe 가 못 본다 — 그건 장면 label(role=figure) 과 사람 눈으로.
 */

const SHELL = ['/', '/resume', '/resume/summary', '/skills', '/skills/process', '/projects', '/projects/dv-data', '/scenes', '/film']
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice']

/**
 * 알고도 두는 것 — 까닭과 함께.
 * gantt 줄(g[data-row])은 SVG <text> 여러 개라 axe 가 보이는 글자를 띄어쓰기 없이 붙여(「회사직함2020.08 –2022.11」) 비교한다.
 * 이름은 보이는 글자로 시작하게 맞춰 두었다(음성 제어 「○○ 눌러」가 맞는다) — 이 규칙의 그 줄들만 뺀다.
 */
// 무거운 WebGL 장면은 axe 가 DOM 을 훑는 동안 프레임이 밀린다 — 기본 30초로는 모자라다
test.describe.configure({ timeout: 90_000 })

const KNOWN = [{ rule: 'label-content-name-mismatch', target: /^g\[data-row=/ }]

async function scan(page: Page, path: string, theme: 'light' | 'dark', canvas = false) {
  // 테마는 사용자가 고른 것으로(그 값은 지금 낮 · 밤 구간 id 와 같이 적혀야 산다 — 브라우저에서 같은 함수로 구한다), 웰컴 드링크는 이미 본 탭으로
  await page.addInitScript(
    `localStorage.setItem('pf-theme', '${theme}'); localStorage.setItem('pf-theme-at', (${seoulPhase.toString()})().id); sessionStorage.setItem('pf-welcomed', '1')`,
  )
  await page.goto(path, { waitUntil: 'networkidle' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme)
  // three.js 장면(x-*)은 캔버스가 붙은 뒤에 훑는다 — 청크를 받고 GPU 를 데우느라 networkidle 뒤 1–8 초 걸린다.
  // 장면 글자는 캔버스 위에 떠 있어 axe 가 그 바탕을 못 읽고(incomplete) 사람 눈 몫으로 남기는데, 캔버스가 붙기 전에 훑으면
  // 페이지 바탕과 비교해 위반으로 잡는다(부하가 걸리면 가끔) — 그 경주를 없앤다
  if (canvas) await page.locator('[role="figure"] canvas').first().waitFor({ state: 'attached', timeout: 30_000 })
  await page.waitForTimeout(1500)
  const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  return violations
    .map((v) => ({ ...v, nodes: v.nodes.filter((n) => !KNOWN.some((k) => k.rule === v.id && k.target.test(n.target.join(' ')))) }))
    .filter((v) => v.nodes.length)
    .map((v) => `${v.id} (${v.impact}) — ${v.help}\n    ${v.nodes.map((n) => n.target.join(' ')).join('\n    ')}`)
}

for (const theme of ['light', 'dark'] as const)
  for (const path of SHELL)
    test(`a11y ${theme} ${path}`, async ({ page }) => {
      expect(await scan(page, path, theme)).toEqual([])
    })

for (const s of SCENE_CATALOG)
  test(`a11y scene /s/${s.slug}`, async ({ page }) => {
    expect(await scan(page, `/s/${s.slug}`, 'light', s.key.startsWith('x-'))).toEqual([])
  })
