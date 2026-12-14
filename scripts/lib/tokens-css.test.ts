import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { format, resolveConfig } from 'prettier'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { DESK, INK, INK_ROOT, MOTION, RADIUS, SHELL, SHELL_BUTTON, TYPE, WORKSPACE } from '../../src/lib/design/tokens'
import { css, OVERRIDES, redefinitions, vars } from './tokens-css'

// css 문자열을 규칙 단위로 — selector 와 그 안의 `--이름: 값` 쌍
type Rule = { selector: string; decls: Map<string, string> }
function parseRules(src: string): Rule[] {
  // 첫 덩어리는 머리 주석, 나머지는 `selector {\n...\n}` — 규칙 사이는 빈 줄 하나
  return src
    .split('\n\n')
    .slice(1)
    .map((block) => {
      const m = block.match(/^([\s\S]+?) \{\n([\s\S]*)\n\}$/)
      if (!m) throw new Error(`unparsable block: ${block.slice(0, 40)}`)
      return { selector: m[1], decls: new Map([...m[2].matchAll(/^\s+(--[a-z0-9-]+|color-scheme): (.*);$/gm)].map((d) => [d[1], d[2]])) }
    })
}
const rules = parseRules(css)
const bySelector = (s: string) => {
  const r = rules.find((x) => x.selector === s)
  if (!r) throw new Error(`no rule ${s}`)
  return r
}
const ROOT_SEL = ':root'
const LIGHT_SEL = ":root,\nhtml[data-theme='light']"
const DARK_SEL = "html[data-theme='dark']"
const SCREEN_SEL = '[data-screen]'
const names = (r: Rule) => [...r.decls.keys()].filter((k) => k.startsWith('--')).sort()

describe('vars', () => {
  it('turns entries into prefixed CSS declarations', () => {
    expect(vars('x-', { a: '1px', 'b-2': 3 })).toEqual(['  --x-a: 1px;', '  --x-b-2: 3;'])
  })

  it.each(['Bad', 'a_b', 'a b', '', 'a:b'])('rejects bad token name %j', (k) => {
    expect(() => vars('', { [k]: 'red' })).toThrow(/잘못된 토큰/)
  })

  it.each(['red;', 'red; color: blue', 'a{', '}', 'x } y { z'])('rejects value %j that would break the declaration', (v) => {
    expect(() => vars('p-', { ok: v })).toThrow(/잘못된 토큰/)
  })

  it('accepts real-world values with parens, commas, quotes and %', () => {
    expect(() => vars('', { a: 'color-mix(in srgb, var(--accent) 20%, transparent)', b: "'Pretendard Variable', sans-serif" })).not.toThrow()
  })
})

describe('generated css', () => {
  it('orders rules :root → light → dark → [data-screen] (order is cascade priority)', () => {
    expect(rules.map((r) => r.selector)).toEqual([ROOT_SEL, LIGHT_SEL, DARK_SEL, SCREEN_SEL])
  })

  it(':root defines every theme-independent token with its value from tokens.ts', () => {
    const root = bySelector(ROOT_SEL).decls
    const expected: [string, Readonly<Record<string, string | number>>][] = [
      ['', INK],
      ['', INK_ROOT],
      ['font-', TYPE.font],
      ['fs-', TYPE.size],
      ['lh-', TYPE.leading],
      ['track-', TYPE.tracking],
      ['radius-', RADIUS],
      ['shell-btn-', SHELL_BUTTON],
      ['ease-', MOTION.ease],
    ]
    for (const [prefix, group] of expected)
      for (const [k, v] of Object.entries(group)) {
        // INK_ROOT 는 INK 뒤에 오므로 같은 이름이면 마지막 값이 이긴다 — 지금은 겹치지 않는다
        expect(root.get(`--${prefix}${k}`), `--${prefix}${k}`).toBe(String(v))
      }
    for (const [k, v] of Object.entries(MOTION.dur)) expect(root.get(`--dur-${k}`)).toBe(`${v}ms`)
  })

  it.each([
    ['light', LIGHT_SEL],
    ['dark', DARK_SEL],
  ] as const)('%s theme defines every DESK / WORKSPACE / SHELL token with its value', (theme, sel) => {
    const d = bySelector(sel).decls
    expect(d.get('color-scheme')).toBe(theme)
    for (const [k, v] of Object.entries(DESK[theme])) expect(d.get(`--desk-${k}`), `--desk-${k}`).toBe(String(v))
    for (const [k, v] of Object.entries(WORKSPACE[theme])) expect(d.get(`--ws-${k}`), `--ws-${k}`).toBe(String(v))
    for (const [k, v] of Object.entries(SHELL[theme])) expect(d.get(`--${k}`), `--${k}`).toBe(String(v))
  })

  it('light and dark define exactly the same set of names (no token leaks from one theme)', () => {
    expect(names(bySelector(DARK_SEL))).toEqual(names(bySelector(LIGHT_SEL)))
  })

  it('[data-screen] is always dark and defines exactly the INK keys with INK values', () => {
    const r = bySelector(SCREEN_SEL)
    expect(r.decls.get('color-scheme')).toBe('dark')
    expect(names(r)).toEqual(
      Object.keys(INK)
        .map((k) => `--${k}`)
        .sort(),
    )
    for (const [k, v] of Object.entries(INK)) expect(r.decls.get(`--${k}`)).toBe(v)
  })

  it('committed src/app/tokens.css matches what gen:tokens would write (check:tokens gate)', async () => {
    // main() 과 같은 방식으로 포맷만 하고 쓰지는 않는다
    const out = fileURLToPath(new URL('../../src/app/tokens.css', import.meta.url))
    const expected = await format(css + '\n', { ...(await resolveConfig(out)), filepath: out })
    expect(readFileSync(out, 'utf8')).toBe(expected)
  })

  it('declares no name twice within one rule', () => {
    for (const r of rules) {
      const block = css.split('\n\n').find((b) => b.startsWith(`${r.selector} {`))!
      const all = [...block.matchAll(/^\s+(--[a-z0-9-]+):/gm)].map((m) => m[1])
      expect(all.length, r.selector).toBeGreaterThan(0)
      expect(new Set(all).size, r.selector).toBe(all.length)
    }
  })
})

describe('redefinitions', () => {
  let root: string
  const put = (rel: string, body: string) => {
    const p = join(root, rel)
    mkdirSync(dirname(p), { recursive: true })
    writeFileSync(p, body)
  }
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'gen-tokens-'))
    mkdirSync(join(root, 'src'))
  })
  afterEach(() => rmSync(root, { recursive: true, force: true }))

  it('flags a shell CSS file that redeclares a generated token, with file:line', () => {
    put('src/a.css', '.x {\n  color: red;\n  --accent: hotpink;\n}\n')
    expect(redefinitions(css, root)).toEqual(['src/a.css:3  --accent: hotpink;'])
  })

  it('finds files in nested directories too', () => {
    put('src/components/deep/b.module.css', '.y {\n  --desk-paper : #fff;\n}\n')
    expect(redefinitions(css, root)).toEqual(['src/components/deep/b.module.css:2  --desk-paper : #fff;'])
  })

  it('ignores uses (var(--x)), unknown local custom properties and non-CSS files', () => {
    put('src/a.css', '.x {\n  color: var(--accent);\n  --my-local: 1px;\n  --accent-coolish: red;\n}\n')
    put('src/a.ts', 'const s = `\n  --accent: red;\n`\n')
    expect(redefinitions(css, root)).toEqual([])
  })

  it('ignores scenes under src/scenes/ (each scene owns its look)', () => {
    put('src/scenes/foo/scene.css', ':root {\n  --accent: red;\n}\n')
    expect(redefinitions(css, root)).toEqual([])
  })

  it('does not ignore a non-scenes folder whose name merely contains "scenes"', () => {
    put('src/components/scenes/x.css', '.a {\n  --accent: red;\n}\n')
    expect(redefinitions(css, root)).toHaveLength(1)
  })

  it('honors OVERRIDES for exactly the listed file:name pair', () => {
    const [key] = Object.keys(OVERRIDES)
    const i = key.lastIndexOf(':')
    const file = key.slice(0, i)
    const name = key.slice(i + 1)
    // 허용된 이름은 통과, 같은 파일의 다른 토큰은 여전히 막힌다
    put(file, `.one {\n  ${name}: var(--desk-ink);\n  --muted: red;\n}\n`)
    expect(redefinitions(css, root)).toEqual([`${file}:3  --muted: red;`])
  })

  it('does not apply an override to a different file', () => {
    const [key] = Object.keys(OVERRIDES)
    const name = key.slice(key.lastIndexOf(':') + 1)
    put('src/other.css', `.x {\n  ${name}: red;\n}\n`)
    expect(redefinitions(css, root)).toEqual([`src/other.css:2  ${name}: red;`])
  })

  it('only treats names present in the generated css as tokens', () => {
    put('src/a.css', '.x {\n  --accent: red;\n}\n')
    expect(redefinitions(':root {\n  --other: 1;\n}', root)).toEqual([])
  })

  it('the real repo shell CSS has no unapproved redefinitions (check:tokens gate)', () => {
    expect(redefinitions(css)).toEqual([])
  })
})
