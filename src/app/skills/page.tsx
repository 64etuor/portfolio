import { SkillsIndex } from '@/components/skills/SkillsIndex'
import { SITE } from '@content/site'
import { pageMetadata } from '../seo'

export const metadata = pageMetadata({
  title: SITE.pages.skills.ko,
  description: '19 works across manufacturing operations, process tech & hardware design, development (infra, data, DevOps), operations, and AI — each one a playable scene.',
  path: '/skills',
})

export default function SkillsHubPage() {
  return <SkillsIndex />
}
