'use client'

import { SITE } from '@content/site'
import { sceneForLocale } from '@/scenes/catalog'
import { useLocale } from '@/components/LocaleProvider'
import { hasLabPage, type SceneEntry } from '../catalog'
import { SceneMount } from './SceneMount'
import s from './ScenePageContent.module.css'

/** Client shell for a standalone scene, so its chrome follows the locale switcher. */
export function ScenePageContent({ scene }: { scene: SceneEntry }) {
  const { locale, t } = useLocale()
  const localized = sceneForLocale(scene, locale)
  const headingId = 'scene-title'
  const heading = localized.domain ? `${localized.title} — ${localized.domain}` : localized.title

  // document.title is owned by LocaleProvider (titleForPath covers /s/<slug>).
  return (
    <main
      aria-labelledby={headingId}
      data-tv-fill
      style={{ height: 'calc(100dvh - var(--desk-chrome-h, 49px))', display: 'flex', flexDirection: 'column', background: localized.bg }}
    >
      <h1 id={headingId} className="sr-only" style={{ position: 'absolute', width: 1, height: 1, padding: 0, margin: -1, overflow: 'hidden', clip: 'rect(0 0 0 0)', whiteSpace: 'nowrap', border: 0 }}>
        {heading}
      </h1>
      <div data-tv-hide className={s.bar} style={{ borderBottom: '1px solid var(--line)', background: 'color-mix(in oklab, var(--bg) 70%, transparent)' }}>
        <div className={s.names} aria-hidden>
          <span className={s.title} style={{ color: 'var(--ink)' }}>{localized.title}</span>
          {localized.domain ? <span className={s.domain} style={{ color: 'var(--accent)' }}>{localized.domain}</span> : null}
        </div>
        {hasLabPage(scene) ? <a href={`/lab/${localized.file}`} target="_blank" rel="noreferrer" className={s.newTab} style={{ color: 'var(--muted)' }}>{t(SITE.chrome.newTab)}</a> : null}
      </div>
      <div style={{ flex: 1, minHeight: 0, position: 'relative' }}>
        <SceneMount name={localized.file} title={localized.title} bg={localized.bg} />
      </div>
    </main>
  )
}
