// HTML 메뉴와 3D 키 판 · 미리보기는 같은 언어와 테마로 만든다.
import { SITE } from '@content/site'
import { resolveCopy, type Locale } from '@/i18n/content'
import type { ThemeId } from '@/lib/desk/theme-boot'
import { DESK_ZONES, type ZoneId } from '@/lib/desk/zones'
import type { WorkspaceEngine, WorkspaceOptions } from './engine'
import { KEY_TONE } from './keys/theme'

export const FRAME_PATHS = Object.fromEntries(DESK_ZONES.map(({ id, href }) => [id, href])) as Record<ZoneId, string>

export function deskContent(locale: Locale, theme: ThemeId, hasBlog: boolean) {
  const [eyebrow, itsMe, name, tagline] = SITE.landing.hero.map((value) => resolveCopy(value, locale))
  const nav = DESK_ZONES.map(({ id, href, label, icon, tone }) => ({ zone: id, href, label: resolveCopy(label, locale), icon, tone }))
  const labelOf = (zone: ZoneId) => nav.find((item) => item.zone === zone)?.label
  const labels: WorkspaceOptions['labels'] = {
    filmTitle: `${labelOf('computer') ?? 'Portfolio'}.film`,
    filmHint: locale === 'ko' ? '재생' : 'Play',
    ganttTitle: labelOf('poster') ?? 'Projects',
    ganttKicker: 'Project timeline',
    name,
    resumeHeading: labelOf('paper') ?? 'Resume',
    skillsHeading: labelOf('clipboard') ?? 'Skills',
  }
  const nextLocale = locale === 'ko' ? 'en' : 'ko'
  const nextTheme = theme === 'light' ? 'dark' : 'light'
  const themeIcon = nextTheme === 'dark' ? 'moon' : 'sun'
  const deck: WorkspaceOptions['deck'] = {
    nav: nav.map(({ zone, icon, label, tone }) => ({ id: zone, icon, label, tone })),
    // 넓은 화면에서는 창과 깃대로 바꾸고, 폰에서만 보조 키를 쓴다.
    util: [
      { id: 'theme', icon: themeIcon, tone: KEY_TONE[themeIcon], narrowOnly: true },
      { id: 'locale', icon: 'text', text: nextLocale.toUpperCase(), tone: KEY_TONE.locale, narrowOnly: true },
    ],
    copy: { eyebrow, itsMe, name, tagline, navLabel: 'INDEX' },
  }
  if (hasBlog) deck.nav.push({ id: 'blog', icon: 'open', label: 'Blog', tone: KEY_TONE.film })
  return { nav, labels, deck, nextLocale, nextTheme, locale, theme } as const
}

export type DeskContent = ReturnType<typeof deskContent>

/** 엔진을 만드는 사이 설정이 바뀌었을 때만 이미 찍은 키 판을 다시 그린다. */
export function syncPrint(engine: Pick<WorkspaceEngine, 'setLabels' | 'setDeck'>, current: DeskContent, initial?: DeskContent) {
  engine.setLabels(current.labels)
  if (initial && initial.locale === current.locale && initial.theme === current.theme) return
  const { nav, util, copy } = current.deck
  engine.setDeck(nav, util, copy)
}
