import type { ProjectContent } from '@content/projects/types'

/** Project masthead — mono kicker(회사 · 기간), serif title, role, then the summary under one thick rule. */
export function Hero({ project }: { project: ProjectContent }) {
  const { hero, summary } = project
  return (
    <header className="pj-hero">
      <p className="pj-eyebrow">
        {hero.company} · {hero.period}
      </p>
      <h1 className="pj-title">{hero.title}</h1>
      {hero.role && hero.role !== hero.title ? <p className="pj-role">{hero.role}</p> : null}
      {summary ? <p className="pj-summary">{summary}</p> : null}
    </header>
  )
}
