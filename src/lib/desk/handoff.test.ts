// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { markReturn, pendingReturn, takeReturn } from './handoff'
import type { ZoneId } from './zones'

const KEY = 'pf-return-zone'
const root = () => document.documentElement

function blockStorage() {
  const boom = () => {
    throw new DOMException('blocked', 'SecurityError')
  }
  vi.stubGlobal('sessionStorage', { getItem: boom, setItem: boom, removeItem: boom, clear: boom })
}

beforeEach(() => {
  sessionStorage.clear()
  delete root().dataset.fromFilm
})
afterEach(() => {
  vi.unstubAllGlobals()
  sessionStorage.clear()
  delete root().dataset.fromFilm
})

describe('markReturn / pendingReturn', () => {
  it('nothing pending in a fresh tab', () => {
    expect(pendingReturn()).toBe(false)
  })

  it.each<ZoneId>(['computer', 'poster', 'board', 'clipboard', 'paper'])('pending after leaving from %s', (zone) => {
    markReturn(zone)
    expect(pendingReturn()).toBe(true)
  })

  it('a foreign value under the key is not pending', () => {
    sessionStorage.setItem(KEY, 'garage')
    expect(pendingReturn()).toBe(false)
  })

  it('pendingReturn only reads — the zone is still there for takeReturn', () => {
    markReturn('clipboard')
    pendingReturn()
    expect(takeReturn()).toEqual({ zone: 'clipboard', film: false })
  })
})

describe('takeReturn', () => {
  it('returns the zone the visitor left from, then clears it (camera starts there once)', () => {
    markReturn('board')
    expect(takeReturn()).toEqual({ zone: 'board', film: false })
    expect(pendingReturn()).toBe(false)
    expect(takeReturn()).toBeNull()
  })

  it('null when nothing was written', () => {
    expect(takeReturn()).toBeNull()
  })

  it('null (and cleared) for an unknown zone', () => {
    sessionStorage.setItem(KEY, 'garage')
    expect(takeReturn()).toBeNull()
    expect(sessionStorage.getItem(KEY)).toBeNull()
  })

  it('film end → computer with film:true, consuming the html mark', () => {
    root().dataset.fromFilm = '1'
    expect(takeReturn()).toEqual({ zone: 'computer', film: true })
    expect(root().dataset.fromFilm).toBeUndefined()
    expect(takeReturn()).toBeNull()
  })

  it('data-from-film other than "1" is not a film return and is left alone', () => {
    root().dataset.fromFilm = '0'
    markReturn('paper')
    expect(takeReturn()).toEqual({ zone: 'paper', film: false })
    expect(root().dataset.fromFilm).toBe('0')
  })

  it('film end wins over a stored zone, and the stored zone is cleared too', () => {
    markReturn('poster')
    root().dataset.fromFilm = '1'
    expect(takeReturn()).toEqual({ zone: 'computer', film: true })
    expect(pendingReturn()).toBe(false)
  })
})

describe('storage blocked', () => {
  it('markReturn / pendingReturn / takeReturn do not throw', () => {
    blockStorage()
    expect(() => markReturn('poster')).not.toThrow()
    expect(pendingReturn()).toBe(false)
    expect(takeReturn()).toBeNull()
  })

  it('film end still returns to the computer without storage', () => {
    blockStorage()
    root().dataset.fromFilm = '1'
    expect(takeReturn()).toEqual({ zone: 'computer', film: true })
  })
})
