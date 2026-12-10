import type { Metadata } from 'next'
import { OnePager } from '@/components/resume/OnePager'
import type { ResumeData } from '@content/resume'
import resumeJson from '../../../../public/resume.json'
import { PROFILE } from '@content/index'
import { pageMetadata } from '../../seo'

// 한 장 이력서 — 작업실 프린터가 뽑아내는 종이. 내용은 resume.json(SSOT 투영)에서만 온다.
const data = resumeJson as unknown as ResumeData

export const metadata: Metadata = pageMetadata({
  title: '이력서 · 한 장',
  description: PROFILE.identity.tagline,
  path: '/resume/summary',
})

export default function ResumeSummaryPage() {
  return <OnePager data={data} />
}
