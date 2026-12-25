import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DESK_SITES } from './sites'

describe('스크래치 노트의 사이트', () => {
  it('모든 사이트가 CSP frame-src 에 있다(없으면 옆 화면이 빈 칸)', () => {
    const config = readFileSync(new URL('../../../next.config.ts', import.meta.url), 'utf8')
    const frameSrc = config.match(/"frame-src ([^"]+)"/)?.[1] ?? ''
    for (const s of DESK_SITES) expect(frameSrc.split(' ')).toContain(new URL(s.url).origin)
  })
  it('모든 사이트에 첫 화면 사진이 있다', () => {
    for (const s of DESK_SITES) expect(() => readFileSync(new URL(`../../../public/desk/sites/${s.id}.webp`, import.meta.url))).not.toThrow()
  })
})
