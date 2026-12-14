import { describe, expect, it, vi } from 'vitest'
import { DESK_ZONES } from '@/lib/desk/zones'
import { deskContent, FRAME_PATHS, syncPrint } from './desk-content'
import { printText } from './print-fonts'

describe('작업실 메뉴와 3D 인쇄물', () => {
  it.each(['ko', 'en'] as const)('%s 메뉴와 키 판, 미리보기와 글꼴 요청에 같은 문구를 쓴다', (locale) => {
    const content = deskContent(locale, 'light', false)
    const { nav, labels, deck } = content
    const text = printText(content)
    expect(deck.nav).toHaveLength(DESK_ZONES.length)
    DESK_ZONES.forEach(({ id, href, label }, index) => {
      expect(FRAME_PATHS[id]).toBe(href)
      expect(nav[index]).toMatchObject({ zone: id, href, label: label[locale] })
      expect(deck.nav[index]).toMatchObject({ id, label: label[locale] })
      expect(text).toContain(label[locale])
    })
    expect(labels.name).toBe(deck.copy.name)
    expect(labels.filmTitle).toBe(nav.find((item) => item.zone === 'computer')?.label + '.film')
    expect(text).toContain(labels.filmHint)
    expect(text).toContain(deck.copy.tagline)
  })

  it('블로그는 마지막 키로만 추가하고 방 안의 페이지로 열지 않는다', () => {
    const { nav, deck } = deskContent('ko', 'light', true)
    expect(deck.nav).toHaveLength(nav.length + 1)
    expect(deck.nav.at(-1)).toMatchObject({ id: 'blog', icon: 'open' })
    expect(FRAME_PATHS).not.toHaveProperty('blog')
  })

  it.each([
    ['ko', 'light', 'en', 'dark', 'moon'],
    ['en', 'dark', 'ko', 'light', 'sun'],
  ] as const)('%s · %s의 모바일 키는 전환할 언어와 테마를 가리킨다', (locale, theme, target, next, icon) => {
    const { deck, nextLocale, nextTheme } = deskContent(locale, theme, true)
    expect(nextLocale).toBe(target)
    expect(nextTheme).toBe(next)
    expect(deck.util).toMatchObject([
      { id: 'theme', icon, narrowOnly: true },
      { id: 'locale', text: target.toUpperCase(), narrowOnly: true },
    ])
  })

  it.each([
    ['en', 'light'],
    ['ko', 'dark'],
  ] as const)('엔진 초기화 도중 %s · %s로 바뀌면 최신 키 판을 찍는다', (locale, theme) => {
    const engine = { setLabels: vi.fn(), setDeck: vi.fn() }
    const current = deskContent(locale, theme, true)
    syncPrint(engine, current, deskContent('ko', 'light', true))
    expect(engine.setLabels).toHaveBeenCalledWith(current.labels)
    expect(engine.setDeck).toHaveBeenCalledWith(current.deck.nav, current.deck.util, current.deck.copy)
  })

  it('설정이 같은 초기화 때는 키 판을 유지하고 글꼴 로드 후에는 다시 찍는다', () => {
    const engine = { setLabels: vi.fn(), setDeck: vi.fn() }
    const current = deskContent('ko', 'light', true)
    syncPrint(engine, current, deskContent('ko', 'light', true))
    expect(engine.setDeck).not.toHaveBeenCalled()
    syncPrint(engine, current)
    expect(engine.setDeck).toHaveBeenCalledTimes(1)
  })
})
