import { beforeEach, describe, expect, it, vi } from 'vitest'
import { drawHeroEngrave, drawLegend, type KeyFace, type PrintColors, type PrintCopy } from './draw'

// 가짜 2D 캔버스 — 글자 폭은 글꼴 px 에 비례(라틴 0.6em, 한글 1em). 찍힌 글자 · 위치 · 글꼴만 기록한다.
type Glyph = { ch: string; x: number; y: number; font: string; fill: string }
function fakeCanvas() {
  const glyphs: Glyph[] = []
  const px = (font: string) => Number(/([\d.]+)px/.exec(font)![1])
  const ctx = {
    font: '10px sans-serif',
    fillStyle: '',
    strokeStyle: '',
    lineCap: '',
    lineJoin: '',
    lineWidth: 1,
    textAlign: '',
    textBaseline: '',
    measureText(text: string) {
      return { width: [...text].reduce((a, ch) => a + px(this.font) * (/[ㄱ-힣]/.test(ch) ? 1 : 0.6), 0) }
    },
    fillText(ch: string, x: number, y: number) {
      glyphs.push({ ch, x, y, font: this.font, fill: this.fillStyle })
    },
    setTransform() {},
    fillRect() {},
    clearRect() {},
    globalAlpha: 1,
    shadowColor: '',
    shadowBlur: 0,
    shadowOffsetY: 0,
    save() {},
    restore() {},
    translate() {},
    scale() {},
    fill() {},
    stroke() {},
    beginPath() {},
    arc() {},
  }
  const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement
  const fontPx = (g: Glyph) => px(g.font)
  // 찍힌 라벨의 왼쪽 끝 ~ 오른쪽 끝(마지막 글자 폭 포함)
  const span = (gs: Glyph[]) => {
    const last = gs[gs.length - 1]
    return { left: gs[0].x, right: last.x + fontPx(last) * (/[ㄱ-힣]/.test(last.ch) ? 1 : 0.6) }
  }
  return { canvas, glyphs, fontPx, span }
}

beforeEach(() => {
  vi.stubGlobal(
    'Path2D',
    class {
      constructor(public d: string) {}
    },
  )
})

const square = (label: string, extra: Partial<KeyFace> = {}): KeyFace => ({ icon: 'film', label, ...extra })

describe('drawLegend — square key label fit', () => {
  it('sizes the canvas by the device scale', () => {
    const { canvas } = fakeCanvas()
    drawLegend(canvas, 52, 52, square('Film'), 4)
    expect(canvas.width).toBe(208)
    expect(canvas.height).toBe(208)
  })

  it('the longest label (fit) fills ~86% of the key width and never overflows it', () => {
    const w = 52
    const { canvas, glyphs, span } = fakeCanvas()
    drawLegend(canvas, w, w, square('Portfolio'), 4, 'Portfolio')
    expect(glyphs.map((g) => g.ch).join('')).toBe('PORTFOLIO')
    const { left, right } = span(glyphs)
    expect(right - left).toBeCloseTo(w * 0.86, 6)
    expect(left).toBeGreaterThanOrEqual(0)
    expect(right).toBeLessThanOrEqual(w)
  })

  it('every key on the pad uses the same size, set by the longest label', () => {
    const w = 52
    const fit = 'Portfolio'
    const sizes = ['Film', 'Gantt', 'Portfolio', 'CV'].map((label) => {
      const { canvas, glyphs, fontPx } = fakeCanvas()
      drawLegend(canvas, w, w, square(label), 4, fit)
      return fontPx(glyphs[0])
    })
    expect(new Set(sizes).size).toBe(1)
    // 맞춤 없이 그리면 짧은 라벨이 더 크게 찍힌다 — fit 이 크기를 통일하는 이유
    const alone = fakeCanvas()
    drawLegend(alone.canvas, w, w, square('Gantt'), 4)
    expect(alone.fontPx(alone.glyphs[0])).toBeGreaterThan(sizes[0])
  })

  it('short labels are capped at 17% of the key width instead of growing to fill it', () => {
    const w = 60
    const { canvas, glyphs, fontPx } = fakeCanvas()
    drawLegend(canvas, w, w, square('CV'), 4)
    expect(fontPx(glyphs[0])).toBeCloseTo(w * 0.17, 6)
  })

  it('the label scales with key width (same label, twice the key → twice the type)', () => {
    const a = fakeCanvas()
    const b = fakeCanvas()
    drawLegend(a.canvas, 50, 50, square('Portfolio'), 4)
    drawLegend(b.canvas, 100, 100, square('Portfolio'), 4)
    expect(b.fontPx(b.glyphs[0])).toBeCloseTo(2 * a.fontPx(a.glyphs[0]), 6)
  })

  it('a shorter label is centred horizontally under the icon', () => {
    const w = 52
    const { canvas, glyphs, span } = fakeCanvas()
    drawLegend(canvas, w, w, square('Film'), 4, 'Portfolio')
    const { left, right } = span(glyphs)
    expect((left + right) / 2).toBeCloseTo(w / 2, 6)
    // 글자는 키 아래쪽(82%) 기준선에 선다
    expect(glyphs.every((g) => g.y === w * 0.82)).toBe(true)
  })
})

describe('drawLegend — pill key label', () => {
  it('latin label size clamps between 11 and 16 px by key height', () => {
    const size = (h: number) => {
      const { canvas, glyphs, fontPx } = fakeCanvas()
      drawLegend(canvas, h * 4, h, { icon: 'film', label: 'Film' }, 4)
      return fontPx(glyphs[0])
    }
    expect(size(30)).toBe(11)
    expect(size(70)).toBeCloseTo(70 * 0.19, 6)
    expect(size(200)).toBe(16)
  })

  it('hangul labels are set one size larger and bolder than latin', () => {
    const { canvas, glyphs, fontPx } = fakeCanvas()
    drawLegend(canvas, 280, 70, { icon: 'film', label: '필름' }, 4)
    expect(fontPx(glyphs[0])).toBeCloseTo(70 * 0.19 * 1.14, 6)
    expect(glyphs[0].font.startsWith('600 ')).toBe(true)
  })

  it('the label is centred on the pill', () => {
    const { canvas, glyphs, span } = fakeCanvas()
    drawLegend(canvas, 280, 70, { icon: 'film', label: 'Film' }, 4)
    const { left, right } = span(glyphs)
    expect((left + right) / 2).toBeCloseTo(140, 6)
  })
})

describe('drawLegend — ink', () => {
  it('a disabled key prints its legend dim instead of white', () => {
    const on = fakeCanvas()
    const off = fakeCanvas()
    drawLegend(on.canvas, 52, 52, square('Film'), 4)
    drawLegend(off.canvas, 52, 52, square('Film', { disabled: true }), 4)
    expect(on.glyphs[0].fill).toBe('#fff')
    expect(off.glyphs[0].fill).toBe('#303030')
  })
})

describe('drawHeroEngrave — laser reveal', () => {
  const copy: PrintCopy = { eyebrow: 'Portfolio', itsMe: "It's me.", name: 'Ada Lovelace', tagline: 'Builds things', navLabel: 'Nav' }
  const colors: PrintColors = { ink: '#222222', muted: '#666666', accent: '#aa3300', rim: '#000000' }
  const box = { x: 0, y: 0, w: 900, h: 400 }
  const run = (reveal?: number, b = box) => {
    const f = fakeCanvas()
    const done = drawHeroEngrave(f.canvas, b, copy, colors, 2, reveal)
    return { ...f, done }
  }
  const visible = (s: string) => [...s].filter((ch) => ch !== ' ').length
  const total = visible(copy.eyebrow) + visible(copy.itsMe) + visible(copy.name) + visible(copy.tagline)

  it('sizes the canvas to the hero box at the given scale', () => {
    const { canvas } = run()
    expect(canvas.width).toBe(1800)
    expect(canvas.height).toBe(800)
  })

  it('fully revealed (default) prints every glyph in its final colour and reports done', () => {
    const { glyphs, done } = run()
    expect(done).toBe(true)
    expect(glyphs).toHaveLength(total)
    expect(glyphs.some((g) => g.fill.startsWith('rgb('))).toBe(false)
  })

  it('at reveal 0 nothing is engraved yet and it is not done', () => {
    const { glyphs, done } = run(0)
    expect(done).toBe(false)
    expect(glyphs).toHaveLength(0)
  })

  it('engraves progressively — more glyphs over time, the newest still glowing hot', () => {
    const counts = [0.3, 0.8, 1.5].map((t) => run(t))
    for (let i = 1; i < counts.length; i++) expect(counts[i].glyphs.length).toBeGreaterThan(counts[i - 1].glyphs.length)
    for (const c of counts) expect(c.done).toBe(false)
    const mid = counts[1].glyphs
    // 갓 새긴 글자는 HOT 쪽으로 섞인 색(rgb(...)), 먼저 새긴 글자는 이미 식어 원래 색
    expect(mid[mid.length - 1].fill.startsWith('rgb(')).toBe(true)
    expect(mid[0].fill).toBe(colors.muted)
  })

  it('wraps the name onto more lines when the box is narrow', () => {
    const lineCount = (w: number) =>
      new Set(
        run(Infinity, { ...box, w })
          .glyphs.filter((g) => g.font.includes('78px'))
          .map((g) => g.y),
      ).size
    expect(lineCount(900)).toBe(1)
    expect(lineCount(300)).toBe(2)
  })
})
