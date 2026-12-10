'use client'

import type { ProjectContent } from '@content/projects/types'
import { Hero } from './Hero'
import { MetricGrid } from './MetricGrid'
import { Prose } from './Prose'
import { Gallery } from './Gallery'
import { StackTags } from './StackTags'
import { Diagram } from './Diagram'
import { SITE } from '@content/site'
import { copy } from '@/i18n/content'
import { useLocale } from '../LocaleProvider'
import { projectForLocale } from '@content/i18n/portfolio-en'

// 배경 · 한 일 · 결과 서술은 요약 · 성과를 되풀이하는 경우가 많아 접어 둔다.
const MORE = copy('배경 · 한 일 · 기술', 'Background · what I did · stack')

/**
 * Shared project detail body — rendered by both the /projects/[slug] page and the
 * in-scene ProjectDrawer. Leads with title · role · summary and 2–4 outcomes, then
 * screens; the longer narrative, diagram and stack sit in one collapsed disclosure.
 */
export function ProjectBody({ project }: { project: ProjectContent }) {
  const { locale, t } = useLocale()
  const p = projectForLocale(project, locale)
  const hasMore = p.sections.length > 0 || Boolean(p.diagram) || p.stack.length > 0
  return (
    <>
      <Hero project={p} />

      {p.metrics.length > 0 ? (
        <section className="pj-section">
          <h2 className="pj-h2">{t(SITE.project.keyOutcomes)}</h2>
          <MetricGrid metrics={p.metrics} />
        </section>
      ) : null}

      {p.gallery && p.gallery.length > 0 ? (
        <section className="pj-section">
          <h2 className="pj-h2">{t(SITE.project.screens)}</h2>
          <Gallery items={p.gallery} />
        </section>
      ) : null}

      {hasMore ? (
        <details className="pj-section pj-more">
          <summary className="pj-h2">{t(MORE)}</summary>
          <Prose sections={p.sections} />
          {p.diagram ? (
            <div className="pj-sub">
              <h3 className="pj-h3">{t(SITE.project.workflow)}</h3>
              <Diagram diagram={p.diagram} />
            </div>
          ) : null}
          {p.stack.length > 0 ? (
            <div className="pj-sub">
              <h3 className="pj-h3">{t(SITE.project.stack)}</h3>
              <StackTags stack={p.stack} />
            </div>
          ) : null}
        </details>
      ) : null}

      {p.links && p.links.length > 0 ? (
        <ul className="pj-links" aria-label={t(SITE.project.links)}>
          {p.links.map((link) => {
            const external = /^https?:\/\//.test(link.href)
            return (
              <li key={link.href}>
                <a href={link.href} target={external ? '_blank' : undefined} rel={external ? 'noreferrer' : undefined}>
                  {link.label} ↗
                </a>
              </li>
            )
          })}
        </ul>
      ) : null}
    </>
  )
}
