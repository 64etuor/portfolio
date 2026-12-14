// src/lib/design/tokens.ts → src/app/tokens.css
//   npm run gen:tokens     — 만든다
//   npm run check:tokens   — 만든 것과 파일이 같은지, 그리고 셸 CSS 가 토큰을 다시 정의하지 않는지 본다(CI 차단 게이트)
// 만드는 규칙은 scripts/lib/tokens-css.ts(테스트도 그걸 읽는다) — 이 파일은 읽고 쓰기만.
import { readFileSync, writeFileSync } from 'node:fs'
import { format, resolveConfig } from 'prettier'
import { css, OUT, redefinitions } from './lib/tokens-css'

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
    const hits = redefinitions(out)
    if (hits.length) {
      console.error(
        `✗ 토큰을 tokens.css 밖에서 다시 정의했다 — 값은 src/lib/design/tokens.ts 에서 바꾼다(꼭 필요하면 scripts/lib/tokens-css.ts 의 OVERRIDES 에 까닭과 함께):\n  ${hits.join('\n  ')}`,
      )
      process.exit(1)
    }
    console.log('✓ tokens.css 가 tokens.ts 와 같다 · 셸 CSS 에 토큰 재정의 없음')
  } else {
    writeFileSync(OUT, out)
    console.log('tokens.css 를 만들었다')
  }
}

void main()
