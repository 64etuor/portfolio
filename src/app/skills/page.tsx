import { SkillsIndex } from '@/components/skills/SkillsIndex'
import { SITE } from '@content/site'
import { pageMetadata } from '../seo'

export const metadata = pageMetadata({
  title: SITE.pages.skills.ko,
  description:
    'Software development, data engineering, analytics and machine learning, AI and automation, infrastructure and DevOps, mechanical and process engineering, production, cost and quality management, and product planning and project management.',
  path: '/skills',
})

export default function SkillsHubPage() {
  return <SkillsIndex />
}
