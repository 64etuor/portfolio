import { afterEach, describe, expect, it, vi } from 'vitest'
import { THEME_BOOT_SCRIPT, THEME_PERIOD_KEY, THEME_STORAGE_KEY, seoulPhase } from './theme-boot'

// KST 벽시계 시각 → 그 순간(UTC)
const kst = (y: number, mo: number, d: number, h: number, mi = 0) => new Date(Date.UTC(y, mo - 1, d, h - 9, mi))

afterEach(() => {
  vi.useRealTimers()
})

describe('seoulPhase', () => {
  const at = (date: Date) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(date)
    return seoulPhase()
  }

  it('is day at Seoul noon and names the period after that day', () => {
    expect(at(kst(2026, 12, 14, 12))).toEqual({ theme: 'light', id: 'd20261214' })
  })

  it('is night after sunset, named after the same day', () => {
    expect(at(kst(2026, 12, 14, 23))).toEqual({ theme: 'dark', id: 'n20261214' })
  })

  it('groups the small hours before sunrise with the previous night', () => {
    expect(at(kst(2026, 12, 15, 3))).toEqual({ theme: 'dark', id: 'n20261214' })
  })

  it('groups pre-dawn on New Year with the last night of the previous year', () => {
    expect(at(kst(2027, 1, 1, 3))).toEqual({ theme: 'dark', id: 'n20261231' })
  })

  it('switches exactly at the monthly sunrise and sunset minute (December: 07:38 · 17:15 KST)', () => {
    expect(at(kst(2026, 12, 14, 7, 37)).theme).toBe('dark')
    expect(at(kst(2026, 12, 14, 7, 38))).toEqual({ theme: 'light', id: 'd20261214' })
    expect(at(kst(2026, 12, 14, 17, 14)).theme).toBe('light')
    expect(at(kst(2026, 12, 14, 17, 15))).toEqual({ theme: 'dark', id: 'n20261214' })
  })

  it('uses the per-month table (June has a longer day than December)', () => {
    // 19:00 KST — 6월엔 아직 낮(해 짐 19:54), 12월엔 밤
    expect(at(kst(2026, 6, 15, 19)).theme).toBe('light')
    expect(at(kst(2026, 12, 15, 19)).theme).toBe('dark')
  })

  it('is about Seoul, not the UTC date — 08:00 KST is still the previous UTC day', () => {
    // 2026-12-14 08:00 KST = 2026-12-13 23:00 UTC
    expect(at(kst(2026, 12, 14, 8)).id).toBe('d20261214')
  })
})

// 부트 스크립트를 브라우저처럼 돌린다 — 모듈 바깥 값 없이 문자열 하나로 돌아야 한다(prod CSP: eval 없음, 인라인 스크립트)
function runBoot(storage: { getItem(k: string): string | null }) {
  const document = { documentElement: { dataset: {} as Record<string, string> } }
  new Function('localStorage', 'document', THEME_BOOT_SCRIPT)(storage, document)
  return document.documentElement.dataset.theme
}

const store = (values: Record<string, string>) => ({ getItem: (k: string) => values[k] ?? null })

describe('THEME_BOOT_SCRIPT', () => {
  const night = kst(2026, 12, 14, 23)
  const day = kst(2026, 12, 14, 12)
  const setNow = (d: Date) => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(d)
  }

  it('without a stored choice, follows Seoul day / night', () => {
    setNow(day)
    expect(runBoot(store({}))).toBe('light')
    setNow(night)
    expect(runBoot(store({}))).toBe('dark')
  })

  it('keeps a choice made during the current period', () => {
    setNow(day)
    expect(runBoot(store({ [THEME_STORAGE_KEY]: 'dark', [THEME_PERIOD_KEY]: 'd20261214' }))).toBe('dark')
    setNow(night)
    expect(runBoot(store({ [THEME_STORAGE_KEY]: 'light', [THEME_PERIOD_KEY]: 'n20261214' }))).toBe('light')
  })

  it('keeps a choice made before midnight through the small hours of the same night', () => {
    setNow(kst(2026, 12, 15, 2))
    expect(runBoot(store({ [THEME_STORAGE_KEY]: 'light', [THEME_PERIOD_KEY]: 'n20261214' }))).toBe('light')
  })

  it('drops a choice once the sun has risen or set since (stale period)', () => {
    setNow(night)
    expect(runBoot(store({ [THEME_STORAGE_KEY]: 'light', [THEME_PERIOD_KEY]: 'd20261214' }))).toBe('dark')
    setNow(kst(2026, 12, 15, 12))
    expect(runBoot(store({ [THEME_STORAGE_KEY]: 'dark', [THEME_PERIOD_KEY]: 'd20261214' }))).toBe('light')
  })

  it('ignores a choice without a period (e.g. written by an older version)', () => {
    setNow(day)
    expect(runBoot(store({ [THEME_STORAGE_KEY]: 'dark' }))).toBe('light')
  })

  it('ignores invalid stored values and falls back to Seoul day / night', () => {
    setNow(night)
    for (const bad of ['blue', 'Dark', '', '"dark"', 'null']) {
      expect(runBoot(store({ [THEME_STORAGE_KEY]: bad, [THEME_PERIOD_KEY]: 'n20261214' }))).toBe('dark')
    }
  })

  it('falls back to light when storage is blocked', () => {
    setNow(night)
    const blocked = {
      getItem() {
        throw new DOMException('denied', 'SecurityError')
      },
    }
    expect(runBoot(blocked)).toBe('light')
  })

  it('reads the same keys the client writes', () => {
    expect(THEME_BOOT_SCRIPT).toContain(`'${THEME_STORAGE_KEY}'`)
    expect(THEME_BOOT_SCRIPT).toContain(`'${THEME_PERIOD_KEY}'`)
  })
})
