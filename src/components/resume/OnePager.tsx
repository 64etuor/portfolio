'use client'

import { EN_RESUME } from '@content/i18n/portfolio-en'
import type { ResumeData } from '@content/resume'
import { useLocale } from '@/components/LocaleProvider'
import s from './OnePager.module.css'

/**
 * 한 장 이력서 — 해외에서 흔히 내는 한 장짜리 résumé. 작업실 프린터가 뽑아내는 그 종이.
 *
 * 내용은 모두 public/resume.json(= content/ SSOT 의 투영, npm run gen:resume)에서 온다. 여기서는 고르고 배치만 한다.
 * 종이는 A4(210:297) 한 장 — 글자 크기는 종이 폭(cqw)에 묶여 있어 작업실 안(800px)이든 큰 화면이든 같은 한 장으로 보인다.
 */
const L = {
  ko: {
    about: 'About',
    contact: 'Contact',
    education: 'Education',
    languages: 'Languages',
    skills: 'Skills',
    experience: 'Experience',
    achievements: 'Key Achievements',
    awards: 'Awards',
    courses: 'Courses & Training',
    full: '프로젝트까지 담은 전체 이력서',
  },
  en: {
    about: 'About',
    contact: 'Contact',
    education: 'Education',
    languages: 'Languages',
    skills: 'Skills',
    experience: 'Experience',
    achievements: 'Key Achievements',
    awards: 'Awards',
    courses: 'Courses & Training',
    full: 'Full résumé with projects',
  },
} as const

/** 교육 과정의 영문 이름 — 기관(org)으로 찾는다 */
const COURSE_EN: Record<string, [string, string]> = {
  플레이데이터: ['Beyond SW Bootcamp, Hanwha Systems (Playdata)', 'Backend · Frontend · DevOps'],
  메타코드: ['Data Analytics Bootcamp (Metacode)', 'Python · SQL · BI · Machine learning'],
  '삼성전자 상생협력아카데미': ['Samsung Win-Win Academy — Manufacturing Leader Program', 'SPS · Process innovation · Logistics SCM'],
  스파르타코딩클럽: ['Sparta Coding Club — App & Web Development', 'App/Web build · DB · Deployment'],
}

const strip = (u: string) => u.replace(/^https?:\/\//, '').replace(/\/$/, '')

export function OnePager({ data }: { data: ResumeData }) {
  const { locale } = useLocale()
  const en = locale === 'en'
  const t = L[en ? 'en' : 'ko']
  const b = data.basics

  const work = en
    ? EN_RESUME.work.map((w) => ({ name: w.name, position: w.position, period: w.period, highlights: [...w.highlights] }))
    : data.work.map((w) => ({ name: w.name, position: w.position, period: w.startDate ?? '', highlights: w.highlights ?? [] }))
  const education = en
    ? EN_RESUME.education.slice(0, 3).map((e) => ({ title: e.title, sub: e.subtitle }))
    : data.education.map((e) => ({ title: e.institution, sub: [e.area, e.startDate, e.studyType].filter(Boolean).join(' · ') }))
  const skills = en ? EN_RESUME.skills.map((g) => ({ name: g.name, keywords: [...g.keywords] })) : data.skills
  const max = Math.max(...(data.achievements ?? []).map((a) => Math.abs(a.pct)), 1)
  const range = Math.ceil(max / 25) * 25
  const site = b.url ?? ''
  const github = b.profiles?.find((p) => p.network === 'GitHub')

  return (
    <main className={s.desk}>
      <article className={s.sheet} lang={en ? 'en' : 'ko'} aria-label={en ? 'One-page résumé' : '한 장 이력서'}>
        <aside className={s.side}>
          {b.image && (
            <figure className={s.photo}>
              {/* eslint-disable-next-line @next/next/no-img-element -- 종이 속 사진: 고정 크기 · 정적 파일 */}
              <img src={b.image} alt={en ? (b.nameEn ?? b.name) : b.name} width={600} height={750} />
            </figure>
          )}

          <section className={s.block}>
            <h2 className={s.sideHead}>{t.about}</h2>
            <p className={s.about}>{en ? (b.aboutEn ?? b.about) : b.about}</p>
          </section>

          <section className={s.block}>
            <h2 className={s.sideHead}>{t.contact}</h2>
            <ul className={s.contact}>
              <li>
                <span className={s.ico} aria-hidden>
                  @
                </span>
                <a href={`mailto:${b.email}`}>{b.email}</a>
              </li>
              {github && (
                <li>
                  <span className={s.ico} aria-hidden>
                    gh
                  </span>
                  <a href={github.url} target="_blank" rel="noreferrer">
                    {strip(github.url)}
                  </a>
                </li>
              )}
              {site && (
                <li>
                  <span className={s.ico} aria-hidden>
                    ↗
                  </span>
                  <a href={site} target="_top">
                    {strip(site)}
                  </a>
                </li>
              )}
            </ul>
          </section>

          <section className={s.block}>
            <h2 className={s.sideHead}>{t.education}</h2>
            {education.map((e) => (
              <div key={e.title} className={s.edu}>
                <b>{e.title}</b>
                <span>{e.sub}</span>
              </div>
            ))}
          </section>

          {(data.languages?.length ?? 0) > 0 && (
            <section className={s.block}>
              <h2 className={s.sideHead}>{t.languages}</h2>
              {data.languages!.map((l) => (
                <div key={l.language} className={s.edu}>
                  <b>{en ? 'English' : l.language}</b>
                  <span>{en ? l.fluency.replace('호주 4년 체류', '4 years in Australia') : l.fluency}</span>
                </div>
              ))}
            </section>
          )}

          <section className={s.block}>
            <h2 className={s.sideHead}>{t.skills}</h2>
            {skills.map((g) => (
              <div key={g.name} className={s.edu}>
                <b>{g.name}</b>
                <span>{g.keywords.join(' · ')}</span>
              </div>
            ))}
          </section>
        </aside>

        <div className={s.body}>
          <header className={s.mast}>
            <h1 className={s.name}>{en ? (b.nameEn ?? b.name) : (b.nameEn ?? b.name).split(' ').reverse().join(' ')}</h1>
            {!en && <p className={s.nameKo}>{b.name.split('').join(' ')}</p>}
            <p className={s.role}>{en ? EN_RESUME.label : b.label}</p>
          </header>

          <section className={s.section}>
            <h2 className={s.head}>{t.experience}</h2>
            {work.map((w) => (
              <div key={w.name} className={s.job}>
                <p className={s.jobHead}>
                  <b>
                    {w.name} — {w.position}
                  </b>
                  <span className={s.period}>{w.period.replace('~', '–')}</span>
                </p>
                <ul className={s.bullets}>
                  {w.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </div>
            ))}
          </section>

          {(data.achievements?.length ?? 0) > 0 && (
            <section className={s.section}>
              <h2 className={s.head}>{t.achievements}</h2>
              <div className={s.chart} role="list">
                {data.achievements!.map((a) => {
                  const w = (Math.abs(a.pct) / range) * 50
                  return (
                    <div key={a.label} className={s.row} role="listitem" data-dir={a.pct < 0 ? 'down' : 'up'}>
                      <span className={s.rowLabel}>{en ? (a.labelEn ?? a.label) : a.label}</span>
                      <span className={s.track}>
                        <span className={s.bar} style={{ ['--w' as string]: `${w}%` }} />
                        <span className={s.val} style={{ ['--w' as string]: `${w}%` }}>
                          {a.text}
                        </span>
                      </span>
                    </div>
                  )
                })}
                <div className={s.axis} aria-hidden>
                  <span />
                  <span className={s.ticks}>
                    <i>−{range}%</i>
                    <i>0</i>
                    <i>+{range}%</i>
                  </span>
                </div>
              </div>
            </section>
          )}

          <div className={s.pair}>
            {(data.awards?.length ?? 0) > 0 && (
              <section className={s.section}>
                <h2 className={s.head}>{t.awards}</h2>
                {data.awards!.map((a) => (
                  <p key={a.title} className={s.line}>
                    <b>{en ? 'Maekyung TEST — Excellence' : a.title}</b>
                    <span>
                      {en ? 'Economics & business literacy, Maeil Business' : `${a.awarder} · ${a.summary}`} | {a.date}
                    </span>
                  </p>
                ))}
              </section>
            )}
            <section className={s.section}>
              <h2 className={s.head}>{t.courses}</h2>
              {(data.courses ?? []).map((c) => (
                <p key={c.name} className={s.line}>
                  <b>{en ? (COURSE_EN[c.org ?? '']?.[0] ?? c.name) : c.name}</b>
                  <span>
                    {en ? (COURSE_EN[c.org ?? '']?.[1] ?? c.summary) : c.summary} | {c.date?.replace('~', '–')}
                  </span>
                </p>
              ))}
            </section>
          </div>

          <a className={s.more} href="/resume" target="_top">
            {t.full} →
          </a>
        </div>
      </article>
    </main>
  )
}
