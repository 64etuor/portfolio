import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { layoutLines, prepare, resetPretextCache } from './pretext'

// 결정적 측정: 폰트 크기(px) 기반 — 공백 0.5em, CJK 2em, 나머지 1em (12px 기준 1em = 12)
const measureText = vi.fn((ch: string) => {
  const ctx = fakeCtx
  const px = Number(/(\d+)px/.exec(ctx.font)?.[1] ?? 10)
  const em = px / 12
  if (ch === ' ') return { width: 5 * em }
  if (/[가-힣一-鿿぀-ヿ]/.test(ch)) return { width: 20 * em }
  return { width: 10 * em }
})
const fakeCtx = { font: '', measureText }
const createElement = vi.fn(() => ({ getContext: () => fakeCtx }))

const FONT = '12px sans'

beforeEach(() => {
  vi.stubGlobal('document', { createElement })
  resetPretextCache()
  measureText.mockClear()
})

afterEach(() => {
  vi.unstubAllGlobals()
})

const lineText = (l: { glyphs: { ch: string }[] }) => l.glyphs.map((g) => g.ch).join('')

describe('prepare', () => {
  it('keeps a Latin word as one unbreakable unit and splits spaces and CJK into their own units', () => {
    const p = prepare('ab 가나 c', FONT)
    expect(p.units.map((u) => [u.glyphs.map((g) => g.ch).join(''), u.w, u.isSpace])).toEqual([
      ['ab', 20, false],
      [' ', 5, true],
      ['가', 20, false],
      ['나', 20, false],
      [' ', 5, true],
      ['c', 10, false],
    ])
    expect(p.font).toBe(FONT)
  })

  it('treats a tab as a breakable space glyph', () => {
    const p = prepare('a\tb', FONT)
    expect(p.units.map((u) => u.isSpace)).toEqual([false, true, false])
    expect(p.units[1].glyphs[0].ch).toBe(' ')
  })

  it('splits a Latin run where CJK starts (mixed text breaks at the script boundary)', () => {
    const p = prepare('ab한c', FONT)
    expect(p.units.map((u) => u.glyphs.map((g) => g.ch).join(''))).toEqual(['ab', '한', 'c'])
  })

  it('measures each distinct glyph only once per font (cache)', () => {
    prepare('aaaa aaaa', FONT)
    prepare('aaaa', FONT)
    const chars = measureText.mock.calls.map((c) => c[0])
    expect(chars.filter((c) => c === 'a')).toHaveLength(1)
    expect(chars.filter((c) => c === ' ')).toHaveLength(1)
  })

  it('caches per font — a different font is measured with its own width', () => {
    const small = prepare('a', FONT).units[0].w
    const big = prepare('a', '24px sans').units[0].w
    expect(small).toBe(10)
    expect(big).toBe(20)
  })

  it('resetPretextCache forces re-measurement (e.g. after a webfont swap)', () => {
    prepare('a', FONT)
    resetPretextCache()
    prepare('a', FONT)
    expect(measureText.mock.calls.filter((c) => c[0] === 'a')).toHaveLength(2)
  })

  it('returns no units for empty text', () => {
    expect(prepare('', FONT).units).toEqual([])
  })
})

describe('layoutLines', () => {
  it('keeps everything on one line when it fits', () => {
    const r = layoutLines(prepare('ab cd', FONT), 1000, 30)
    expect(r.lines).toHaveLength(1)
    expect(lineText(r.lines[0])).toBe('ab cd')
    expect(r.lines[0].glyphs.map((g) => g.x)).toEqual([0, 10, 20, 25, 35])
    expect(r).toMatchObject({ width: 45, height: 30 })
  })

  it('wraps at word boundaries without splitting a Latin word; the next line starts at x=0', () => {
    // "hello world": hello=50, space=5, world=50 → 최대 60 이면 두 줄 (공백은 첫 줄 끝에 남는다)
    const r = layoutLines(prepare('hello world', FONT), 60, 20)
    expect(r.lines.map(lineText)).toEqual(['hello ', 'world'])
    expect(r.lines[1].glyphs[0]).toMatchObject({ ch: 'w', x: 0 })
    expect(r.lines.map((l) => l.y)).toEqual([0, 20])
    expect(r.height).toBe(40)
  })

  it('collapses a space that itself overflows instead of starting the next line with it', () => {
    // "hello" 가 정확히 50 을 채우면 뒤 공백이 넘친다 → 다음 줄 맨 앞에 공백이 오면 안 된다
    const r = layoutLines(prepare('hello world', FONT), 50, 10)
    expect(r.lines.map(lineText)).toEqual(['hello', 'world'])
    expect(r.lines.every((l) => l.glyphs[0].ch !== ' ')).toBe(true)
    expect(r.width).toBe(50)
  })

  it('a unit that exactly fills maxWidth stays on the line (boundary is inclusive)', () => {
    const r = layoutLines(prepare('ab cd', FONT), 45, 10)
    expect(r.lines).toHaveLength(1)
  })

  it('breaks CJK between any two characters', () => {
    // 각 20 → 최대 50 이면 두 글자씩
    const r = layoutLines(prepare('가나다라마', FONT), 50, 10)
    expect(r.lines.map(lineText)).toEqual(['가나', '다라', '마'])
    expect(r.width).toBe(40)
    expect(r.height).toBe(30)
  })

  it('places an over-long word alone on its own line instead of looping or dropping it', () => {
    const r = layoutLines(prepare('a abcdefghij b', FONT), 30, 10)
    expect(r.lines.map(lineText)).toEqual(['a ', 'abcdefghij', 'b'])
    expect(r.width).toBe(100)
  })

  it('never emits an empty line when the very first unit is wider than maxWidth', () => {
    const r = layoutLines(prepare('abcdefghij', FONT), 30, 10)
    expect(r.lines.map(lineText)).toEqual(['abcdefghij'])
    expect(r.height).toBe(10)
  })

  it('reports width as the widest line', () => {
    const r = layoutLines(prepare('aaaaa b', FONT), 60, 10)
    expect(r.lines.map((l) => l.width)).toEqual([55, 10])
    expect(r.width).toBe(55)
  })

  it('returns zero lines and zero size for empty text', () => {
    expect(layoutLines(prepare('', FONT), 100, 10)).toEqual({ lines: [], width: 0, height: 0 })
  })

  it('is pure arithmetic — layout never measures again', () => {
    const p = prepare('hello world 가나', FONT)
    measureText.mockClear()
    layoutLines(p, 40, 10)
    layoutLines(p, 400, 10)
    expect(measureText).not.toHaveBeenCalled()
  })
})
