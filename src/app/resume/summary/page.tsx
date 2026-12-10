import type { Metadata } from 'next'
import { OnePager } from '@/components/resume/OnePager'
import { ResumeDoc } from '@/components/resume/ResumeDoc'
import type { ResumeData } from '@content/resume'
import resumeJson from '../../../../public/resume.json'
import { PROFILE } from '@content/index'
import { pageMetadata } from '../../seo'

// 한 장 이력서 — 작업실 프린터가 뽑아내는 종이. 전체 이력서 더미 위에 얹혀, 넘기면 그 아래 전체 이력서가 이어진다.
// 내용은 resume.json(SSOT 투영)에서만 온다.
const data = resumeJson as unknown as ResumeData

export const metadata: Metadata = pageMetadata({
  title: '이력서 · 한 장',
  description: PROFILE.identity.tagline,
  path: '/resume/summary',
})

export default function ResumeSummaryPage() {
  return (
    <>
      <OnePager data={data} inline />
      {/* 여기서 장이 끝난다 — 한 장 이력서는 꼭 한 장, 다음 장부터 전체 이력서(PaperPages 가 읽는다) */}
      <div data-page-break aria-hidden />
      <ResumeDoc data={data} />
    </>
  )
}
