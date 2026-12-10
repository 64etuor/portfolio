import { SkillsIndex } from '@/components/skills/SkillsIndex'
import { SITE } from '@content/site'
import { pageMetadata } from '../seo'

export const metadata = pageMetadata({
  title: SITE.pages.skills.ko,
  description: '21 pieces across PM, process, development, infrastructure, and PKM.',
  path: '/skills',
})

export default function SkillsHubPage() {
  return <SkillsIndex />
}
