// Resume type boundary — single projection from content/ SSOT → JSON Resume shape.
// ResumeDoc imports `ResumeData` from here; gen-resume.ts calls `toResumeData`.

import type { Profile } from './types'

// Sub-types mirroring JSON Resume schema fields used by ResumeDoc.
type ResumeProfile = { network: string; username: string; url: string }
type ResumeBasics = {
  name: string
  /** 영문 이름 · About · 사진 — 한 장 이력서(/resume/summary)가 쓴다 */
  nameEn?: string
  about?: string
  aboutEn?: string
  image?: string
  label: string
  email: string
  phone?: string
  url?: string
  summary?: string
  profiles?: ResumeProfile[]
}
type ResumeWork = {
  name: string
  position: string
  summary?: string
  highlights?: string[]
  startDate?: string
}
type ResumeProject = {
  name: string
  description?: string
  highlights?: string[]
  keywords?: string[]
  roles?: string[]
  entity?: string
  url?: string
}
type ResumeSkillGroup = { name: string; keywords: string[] }
type ResumeEducation = {
  institution: string
  area: string
  studyType?: string
  startDate?: string
}
type ResumeCertificate = {
  name: string
  issuer?: string
  summary?: string
  date?: string
}

type ResumeAward = { title: string; date?: string; awarder?: string; summary?: string }
type ResumeLanguage = { language: string; fluency: string }
type ResumeCourse = { name: string; org?: string; summary?: string; date?: string }
type ResumeAchievement = { label: string; labelEn?: string; pct: number; text: string }

export type ResumeData = {
  basics: ResumeBasics
  work: ResumeWork[]
  projects: ResumeProject[]
  skills: ResumeSkillGroup[]
  education: ResumeEducation[]
  certificates?: ResumeCertificate[]
  awards?: ResumeAward[]
  languages?: ResumeLanguage[]
  /** JSON Resume 바깥의 확장 — 한 장 이력서의 교육 과정 · 성과 막대 */
  courses?: ResumeCourse[]
  achievements?: ResumeAchievement[]
}

/** Single projection from the merged SSOT Profile → ResumeData shape. */
export function toResumeData(p: Profile): ResumeData {
  return {
    basics: {
      name: p.identity.name,
      nameEn: p.identity.nameEn,
      about: p.identity.about,
      aboutEn: p.identity.aboutEn,
      image: p.identity.photo,
      label: p.identity.title,
      email: p.contact.email,
      phone: p.contact.phone,
      url: p.contact.url ?? p.contact.githubPage,
      summary: p.identity.tagline,
      profiles: [
        {
          network: 'GitHub',
          username: p.contact.github.replace(/.*\//, ''),
          url: p.contact.github.startsWith('http')
            ? p.contact.github
            : `https://${p.contact.github}`,
        },
        ...(p.contact.blog
          ? [{ network: 'Blog', username: p.contact.blog.replace(/^https?:\/\//, ''), url: p.contact.blog }]
          : []),
      ],
    },
    work: p.experience.map((e) => ({
      name: e.company,
      position: e.title,
      summary: e.summary,
      highlights: e.highlights ?? [],
      // period 문자열은 JSON Resume ISO 필드 대신 highlights/summary 로 보존
      startDate: e.period,
    })),
    projects: p.projects.map((pr) => ({
      name: pr.name,
      description: pr.background,
      highlights: [
        ...pr.work,
        ...pr.impact.map(
          (i) => `${i.metric}: ${i.value}${i.krw ? ` (${i.krw})` : ''}`,
        ),
        ...(pr.awards ?? []).map((a) => `수상: ${a}`),
      ],
      keywords: pr.tech,
      roles: [pr.role],
      entity: pr.org,
      url: pr.links?.[0]?.url,
    })),
    skills: p.skills.map((s) => ({ name: s.name, keywords: s.keywords })),
    education: p.education.map((e) => ({
      institution: e.institution,
      area: e.area,
      studyType: e.note,
      startDate: e.period,
    })),
    certificates: (p.training ?? []).map((t) => ({
      name: t.name,
      issuer: t.org,
      summary: t.summary,
      date: t.period,
    })),
    awards: (p.training ?? []).filter((t) => t.kind === 'award').map((t) => ({ title: t.name, date: t.period, awarder: t.org, summary: t.summary })),
    languages: (p.training ?? []).filter((t) => t.kind === 'language').map((t) => ({ language: '영어', fluency: `${t.name} (${t.period}) · 호주 4년 체류` })),
    courses: (p.training ?? []).filter((t) => t.kind === 'course').map((t) => ({ name: t.name, org: t.org, summary: t.summary, date: t.period })),
    achievements: p.metrics.filter((m) => m.bar).map((m) => ({ label: m.bar!.label ?? m.metric, labelEn: m.bar!.labelEn, pct: m.bar!.pct, text: m.bar!.text ?? `${m.bar!.pct > 0 ? '+' : '−'}${Math.abs(m.bar!.pct)}%` })),
  }
}
