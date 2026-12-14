// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { deskEntry, markWelcomed, WELCOMED_KEY } from './entry'
import { markReturn } from './handoff'

const root = () => document.documentElement

function resetDom() {
  sessionStorage.clear()
  delete root().dataset.fromFilm
  delete root().dataset.deskHandoff
  delete root().dataset.deskEntry
  history.replaceState(null, '', '/')
}

// 저장소가 막힌 브라우저(사파리 사생활 보호 등) — 읽기 · 쓰기 모두 던진다
function blockStorage() {
  const boom = () => {
    throw new DOMException('blocked', 'SecurityError')
  }
  vi.stubGlobal('sessionStorage', { getItem: boom, setItem: boom, removeItem: boom, clear: boom })
}

beforeEach(resetDom)
afterEach(() => {
  vi.unstubAllGlobals()
  resetDom()
})

describe('deskEntry — welcome', () => {
  it('first visit in a fresh tab shows the welcome (coffee opening)', () => {
    expect(deskEntry()).toBe('welcome')
  })

  it('ignores a welcomed flag that is not exactly "1"', () => {
    sessionStorage.setItem(WELCOMED_KEY, 'true')
    expect(deskEntry()).toBe('welcome')
  })

  it('is welcome on the server (no document)', () => {
    vi.stubGlobal('document', undefined)
    expect(deskEntry()).toBe('welcome')
  })
})

describe('deskEntry — revisit', () => {
  it('after markWelcomed, the next entry in the same tab is a revisit (no coffee, no greeting)', () => {
    markWelcomed()
    expect(sessionStorage.getItem(WELCOMED_KEY)).toBe('1')
    expect(deskEntry()).toBe('revisit')
  })

  it('boot script mark html[data-desk-entry=revisit] alone means revisit', () => {
    root().dataset.deskEntry = 'revisit'
    expect(deskEntry()).toBe('revisit')
  })

  it('an unrelated data-desk-entry value does not force revisit', () => {
    root().dataset.deskEntry = 'welcome'
    expect(deskEntry()).toBe('welcome')
  })

  it('a new tab (cleared sessionStorage) gets the welcome again', () => {
    markWelcomed()
    sessionStorage.clear()
    expect(deskEntry()).toBe('welcome')
  })
})

describe('deskEntry — return', () => {
  it('coming back from the film end (html[data-from-film=1]) is a return, even on first visit', () => {
    root().dataset.fromFilm = '1'
    expect(deskEntry()).toBe('return')
  })

  it('from-film wins over an already-welcomed tab', () => {
    markWelcomed()
    root().dataset.fromFilm = '1'
    expect(deskEntry()).toBe('return')
  })

  it('data-from-film other than "1" is not a return', () => {
    root().dataset.fromFilm = '0'
    expect(deskEntry()).toBe('welcome')
  })

  it('a page handoff in flight (html[data-desk-handoff]) is a return', () => {
    root().dataset.deskHandoff = 'shot'
    expect(deskEntry()).toBe('return')
  })

  it('a pending return zone written by the page top bar is a return', () => {
    markReturn('board')
    expect(deskEntry()).toBe('return')
  })

  it('reading the entry does not consume the pending return', () => {
    markReturn('poster')
    expect(deskEntry()).toBe('return')
    expect(deskEntry()).toBe('return')
  })

  it('an unknown stored zone is not a return', () => {
    sessionStorage.setItem('pf-return-zone', 'kitchen')
    expect(deskEntry()).toBe('welcome')
  })

  it('return beats the opening-capture override', () => {
    history.replaceState(null, '', '/?opening-capture')
    root().dataset.fromFilm = '1'
    expect(deskEntry()).toBe('return')
  })
})

describe('deskEntry — opening capture (localhost ?opening-capture)', () => {
  it('forces welcome even when the tab was already welcomed', () => {
    expect(location.hostname).toBe('localhost')
    markWelcomed()
    history.replaceState(null, '', '/?opening-capture')
    expect(deskEntry()).toBe('welcome')
  })

  it('forces welcome over the boot-script revisit mark', () => {
    root().dataset.deskEntry = 'revisit'
    history.replaceState(null, '', '/?opening-capture')
    expect(deskEntry()).toBe('welcome')
  })
})

describe('storage blocked', () => {
  it('markWelcomed does not throw', () => {
    blockStorage()
    expect(() => markWelcomed()).not.toThrow()
  })

  it('every entry falls back to welcome (no crash)', () => {
    blockStorage()
    markWelcomed()
    expect(deskEntry()).toBe('welcome')
  })

  it('html marks still decide return / revisit without storage', () => {
    blockStorage()
    root().dataset.deskEntry = 'revisit'
    expect(deskEntry()).toBe('revisit')
    root().dataset.deskHandoff = 'shot'
    expect(deskEntry()).toBe('return')
  })
})
