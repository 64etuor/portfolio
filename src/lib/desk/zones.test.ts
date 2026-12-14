import { describe, expect, it, vi } from 'vitest'
import { SITE } from '@content/site'
import { DESK_ZONES, isZoneId, zoneForPath } from './zones'

const idOf = (path: string) => zoneForPath(path)?.id ?? null

describe('DESK_ZONES table', () => {
  it('has unique ids, surfaces, icons and lit-key tones', () => {
    for (const key of ['id', 'surface', 'icon', 'tone'] as const) {
      const values = DESK_ZONES.map((z) => z[key])
      expect(new Set(values).size, key).toBe(values.length)
    }
  })

  it('uses #rrggbb tones', () => {
    for (const z of DESK_ZONES) expect(z.tone).toMatch(/^#[0-9a-f]{6}$/i)
  })

  it('covers every landing nav item exactly once, with the nav label', () => {
    expect(DESK_ZONES).toHaveLength(SITE.landing.nav.length)
    for (const item of SITE.landing.nav) {
      const zone = zoneForPath(item.href)
      expect(zone, item.href).not.toBeNull()
      expect(zone!.label).toEqual(item.label)
    }
  })

  // 메뉴로 연 길에서 돌아가면 같은 물건으로 돌아가야 한다
  it('each zone href resolves back to the same zone (menu → page → back is a round trip)', () => {
    for (const z of DESK_ZONES) expect(idOf(z.href), z.href).toBe(z.id)
  })

  it('the printer opens the one-page résumé, not the full one', () => {
    const paper = DESK_ZONES.find((z) => z.id === 'paper')!
    expect(paper.href).toBe('/resume/summary')
  })
})

describe('isZoneId', () => {
  it('accepts every zone id', () => {
    for (const z of DESK_ZONES) expect(isZoneId(z.id)).toBe(true)
  })

  it.each([null, undefined, '', 'window', 'shelf', 'blog', 'Computer', 'computer '])('rejects non-zone %j', (id) => {
    expect(isZoneId(id)).toBe(false)
  })
})

describe('zoneForPath', () => {
  it.each([
    ['/film', 'computer'],
    ['/film/', 'computer'],
    ['/film/chapter-2', 'computer'],
    ['/projects', 'poster'],
    ['/projects/some-slug', 'poster'],
    ['/scenes', 'board'],
    ['/skills', 'clipboard'],
    ['/skills/frontend', 'clipboard'],
    ['/resume', 'paper'],
    ['/resume/summary', 'paper'],
  ])('%s → %s', (path, id) => {
    expect(idOf(path)).toBe(id)
  })

  it('longest matching rule wins: /s/gantt-cpm is the poster, other /s/… scenes are the board', () => {
    expect(idOf('/s/gantt-cpm')).toBe('poster')
    expect(idOf('/s/gantt-cpm/detail')).toBe('poster')
    expect(idOf('/s/pipeline-dag')).toBe('board')
    expect(idOf('/s/x')).toBe('board')
  })

  it('matches on path-segment boundaries, not raw prefixes', () => {
    expect(idOf('/filmography')).toBeNull()
    expect(idOf('/resumes')).toBeNull()
    expect(idOf('/skillset')).toBeNull()
    expect(idOf('/projectsX/a')).toBeNull()
    expect(idOf('/scenes-old')).toBeNull()
  })

  it('/s without a scene is not a board page', () => {
    expect(idOf('/s')).toBeNull()
    expect(idOf('/s/')).toBe('board')
  })

  it.each(['/', '', '/about', '/api/weather', 'film', '/FILM'])('unrelated or malformed path %j → null', (path) => {
    expect(zoneForPath(path)).toBeNull()
  })
})

describe('zone table construction', () => {
  it('fails loudly when a zone has no landing nav item', async () => {
    vi.resetModules()
    vi.doMock('@content/site', async (orig) => {
      const real = (await orig()) as typeof import('@content/site')
      return { SITE: { ...real.SITE, landing: { ...real.SITE.landing, nav: real.SITE.landing.nav.filter((n) => n.href !== '/skills') } } }
    })
    try {
      await expect(import('./zones')).rejects.toThrow(/no landing nav item for \/skills/)
    } finally {
      vi.doUnmock('@content/site')
      vi.resetModules()
    }
  })
})
