// src/lib/design/tokens.ts → src/app/tokens.css
//   npm run gen:tokens     — 만든다
//   npm run check:tokens   — 만든 것과 파일이 같은지만 본다(CI 차단 게이트). 다르면 gen:tokens 를 돌리라고 알린다
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { format, resolveConfig } from 'prettier'
import { DESK, INK, INK_ROOT, MOTION, RADIUS, SHELL, SHELL_BUTTON, TYPE, WORKSPACE, type ThemeId } from '../src/lib/design/tokens'

const OUT = fileURLToPath(new URL('../src/app/tokens.css', import.meta.url))

type Vars = Readonly<Record<string, string | number>>
const vars = (prefix: string, o: Vars) =>
  Object.entries(o).map(([k, v]) => {
    // 이름이 깨지거나 값이 선언을 끊으면(; { }) 만든 CSS 가 조용히 망가진다 — 여기서 막는다
    if (!/^[a-z0-9-]+$/.test(k) || /[;{}]/.test(String(v))) throw new Error(`잘못된 토큰: --${prefix}${k}: ${v}`)
    return `  --${prefix}${k}: ${v};`
  })
const rule = (selector: string, lines: string[]) => `${selector} {\n${lines.join('\n')}\n}`

const themed = (t: ThemeId) => [`  color-scheme: ${t};`, ...vars('desk-', DESK[t]), ...vars('ws-', WORKSPACE[t]), ...vars('', SHELL[t])]

const css = [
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

async function main() {
  const out = await format(css + '\n', { ...(await resolveConfig(OUT)), filepath: OUT })

  if (process.argv.includes('--check')) {
    let cur = ''
    try {
      cur = readFileSync(OUT, 'utf8')
    } catch {
      /* 없음 */
    }
    if (cur !== out) {
      console.error('✗ src/app/tokens.css 가 src/lib/design/tokens.ts 와 다르다 — npm run gen:tokens 를 돌리고 함께 커밋한다')
      process.exit(1)
    }
    console.log('✓ tokens.css 가 tokens.ts 와 같다')
  } else {
    writeFileSync(OUT, out)
    console.log('tokens.css 를 만들었다')
  }
}

void main()
