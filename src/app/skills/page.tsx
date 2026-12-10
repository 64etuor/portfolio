import { SkillsIndex } from '@/components/skills/SkillsIndex'
import { SITE } from '@content/site'
import { pageMetadata } from '../seo'

export const metadata = pageMetadata({
  title: SITE.pages.skills.ko,
  description: '17 works across PM, process, manufacturing systems, and AI · knowledge — each one a playable scene.',
  path: '/skills',
})

export default function SkillsHubPage() {
  return <SkillsIndex />
}
