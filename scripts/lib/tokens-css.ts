// 토큰 CSS 를 만드는 순수 부분 — scripts/gen-tokens.ts(명령)와 테스트가 같이 쓴다. 여기서는 아무것도 쓰거나 끝내지 않는다.
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { DESK, INK, INK_ROOT, MOTION, RADIUS, SHELL, SHELL_BUTTON, TYPE, WORKSPACE, type ThemeId } from '../../src/lib/design/tokens'

export const OUT = fileURLToPath(new URL('../../src/app/tokens.css', import.meta.url))
const ROOT = fileURLToPath(new URL('../..', import.meta.url))

/** 토큰을 그 자리에서 다시 정의해도 되는 곳 — `파일:이름` 과 까닭 */
export const OVERRIDES: Record<string, string> = {
  'src/components/resume/OnePager.module.css:--ink': '원페이저 안에서만 --ink 를 작업실 잉크(--desk-ink)로 묶는 지역 별칭',
}

type Vars = Readonly<Record<string, string | number>>
export const vars = (prefix: string, o: Vars) =>
  Object.entries(o).map(([k, v]) => {
    // 이름이 깨지거나 값이 선언을 끊으면(; { }) 만든 CSS 가 조용히 망가진다 — 여기서 막는다
    if (!/^[a-z0-9-]+$/.test(k) || /[;{}]/.test(String(v))) throw new Error(`잘못된 토큰: --${prefix}${k}: ${v}`)
    return `  --${prefix}${k}: ${v};`
  })
const rule = (selector: string, lines: string[]) => `${selector} {\n${lines.join('\n')}\n}`

const themed = (t: ThemeId) => [`  color-scheme: ${t};`, ...vars('desk-', DESK[t]), ...vars('ws-', WORKSPACE[t]), ...vars('', SHELL[t])]

export const css = [
  `/* 만들어진 파일 — 손으로 고치지 않는다. 값은 src/lib/design/tokens.ts 에서 바꾸고 npm run gen:tokens.
 *
 * 순서가 곧 우선순위다: 기본값(:root) → 낮(:root 와 html[data-theme='light']) → 밤 → 화면 속([data-screen]).
 * html[data-theme] 는 루트 레이아웃의 부트 스크립트가 첫 페인트 전에 맞춘다(src/lib/desk/theme-boot.ts). */`,
  rule(':root', [
    ...vars('', INK),
    ...vars('', INK_ROOT),
    ...vars('font-', TYPE.font),
    ...vars('fs-', TYPE.size),
    ...vars('lh-', TYPE.leading),
    ...vars('track-', TYPE.tracking),
    ...vars('radius-', RADIUS),
    ...vars('shell-btn-', SHELL_BUTTON),
    ...vars('ease-', MOTION.ease),
    ...Object.entries(MOTION.dur).map(([k, v]) => `  --dur-${k}: ${v}ms;`),
  ]),
  rule(":root,\nhtml[data-theme='light']", themed('light')),
  rule("html[data-theme='dark']", themed('dark')),
  rule('[data-screen]', ['  color-scheme: dark;', ...vars('', INK)]),
].join('\n\n')

/** 셸 CSS(장면 · tokens.css 밖)에서 tokens.css 의 이름을 다시 정의한 곳 — 값이 두 군데로 갈라지는 길이라 막는다 */
export function redefinitions(generated: string, root = ROOT): string[] {
  const names = new Set([...generated.matchAll(/^\s+(--[a-z0-9-]+):/gm)].map((m) => m[1]))
  const files = (readdirSync(join(root, 'src'), { recursive: true }) as string[])
    .filter((f) => f.endsWith('.css') && !f.startsWith('scenes/'))
    .map((f) => join(root, 'src', f))
    .filter((f) => f !== join(root, 'src/app/tokens.css'))
  const hits: string[] = []
  for (const f of files) {
    const rel = relative(root, f)
    readFileSync(f, 'utf8')
      .split('\n')
      .forEach((line, i) => {
        const m = line.match(/^\s*(--[a-z0-9-]+)\s*:/)
        if (m && names.has(m[1]) && !OVERRIDES[`${rel}:${m[1]}`]) hits.push(`${rel}:${i + 1}  ${line.trim()}`)
      })
  }
  return hits
}
