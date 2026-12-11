'use client'

import Link from 'next/link'
import { enabledProjects } from '@content/projects'
import { projectForLocale } from '@content/i18n/portfolio-en'
import { SITE } from '@content/site'
import { useLocale } from '@/components/LocaleProvider'

/** /projects — 벽에 붙은 인쇄물처럼: 키커 · 세리프 제목 · 굵은 괘선 아래 한 줄씩(기간 · 제목 · 회사 · 대표 성과). */
export function ProjectsIndexContent() {
  const { locale, t } = useLocale()
  const projects = enabledProjects().map((project) => projectForLocale(project, locale))

  return (
    <main className="pj-root">
      <div className="pj-sheet pj-sheet--index">
        <header className="pj-hero">
          <p className="pj-eyebrow">Projects · {String(projects.length).padStart(2, '0')}</p>
          <h1 className="pj-title">{t(SITE.project.indexTitle)}</h1>
        </header>
        <ol className="pj-list">
          {projects.map((project) => {
            const topKpi = project.metrics[0]
            return (
              <li key={project.slug}>
                <Link href={`/projects/${project.slug}`} className="pj-card">
                  <span className="pj-card-period">{project.hero.period}</span>
                  <span className="pj-card-main">
                    <h2 className="pj-card-title">{project.hero.title}</h2>
                    <span className="pj-card-company">{project.hero.company}</span>
                  </span>
                  {topKpi ? (
                    <span className="pj-card-kpi">
                      <span className="pj-card-kpi-v">{topKpi.value}</span>
                      {topKpi.label ? <span className="pj-card-kpi-l">{topKpi.label}</span> : null}
                    </span>
                  ) : (
                    <span />
                  )}
                  <span className="pj-card-go" aria-hidden>
                    →
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      </div>
    </main>
  )
}
