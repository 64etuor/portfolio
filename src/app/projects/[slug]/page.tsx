import type { Metadata } from 'next'
import { pageMetadata } from '../../seo'
import { notFound } from 'next/navigation'
import { enabledProjects, projectBySlug } from '@content/projects'
import { ProjectBody } from '@/components/projects/ProjectBody'
import { ProjectNav } from '@/components/projects/ProjectNav'
import { SiteFooter } from '@/components/SiteFooter'

export function generateStaticParams() {
  return enabledProjects().map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const p = projectBySlug(slug)
  if (!p) return {}
  const desc = p.summary || `${p.hero.company} · ${p.hero.period} · ${p.hero.title}`
  return pageMetadata({ title: `${p.hero.title} · Project`, description: desc, path: `/projects/${p.slug}` })
}

export default async function ProjectPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const project = projectBySlug(slug)
  if (!project) notFound()

  const list = enabledProjects()
  const i = list.findIndex((p) => p.slug === slug)
  const prev = i > 0 ? list[i - 1] : undefined
  const next = i >= 0 && i < list.length - 1 ? list[i + 1] : undefined

  return (
    <>
      <main className="pj-root">
        <article className="pj-sheet">
          <ProjectBody project={project} />
          <ProjectNav prev={prev} next={next} />
        </article>
      </main>
      <SiteFooter width={880} />
    </>
  )
}
