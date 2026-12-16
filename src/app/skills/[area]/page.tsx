import type { Metadata } from 'next'
import { pageMetadata } from '../../seo'
import { notFound } from 'next/navigation'
import { SKILL_AREAS, type SkillAreaKey } from '@/components/gallery/data'
import { SkillArea } from '@/components/skills/SkillArea'

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }): Promise<Metadata> {
  const { area } = await params
  const found = SKILL_AREAS.find((a) => a.key === area)
  if (!found) return {}
  return pageMetadata({ title: `${found.label.en} · Skills`, description: found.summary.en, path: `/skills/${found.key}` })
}

export function generateStaticParams() {
  return SKILL_AREAS.map((a) => ({ area: a.key }))
}

export default async function SkillAreaPage({ params }: { params: Promise<{ area: string }> }) {
  const { area } = await params
  const found = SKILL_AREAS.find((a) => a.key === area)
  if (!found) notFound()
  return <SkillArea areaKey={found.key as SkillAreaKey} />
}
