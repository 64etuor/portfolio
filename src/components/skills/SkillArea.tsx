'use client'

import Link from 'next/link'
import { useState } from 'react'
import { SKILLS_FORM, SKILLS_HUB, SKILL_AREAS, type SkillAreaKey } from '@/components/gallery/data'
import { catalogEntry } from '@/scenes/catalog'
import { useLocale } from '@/components/LocaleProvider'
import { CheckMark, Field, settleOnHandoff } from './marks'
import { SkillHolo } from './SkillHolo'
import '@fontsource/noto-serif-kr/600.css'
import '@fontsource/reenie-beanie/latin-400.css'
import styles from './skills.module.css'

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * /skills/<area> — 점검표 다음 장: 위는 영역 탭(바인더 색인처럼) · 양식 머리, 아래 표는 작업 하나가 한 줄
 * (번호 · 제목 · 한 줄 결과 · 확인). 종이에는 글만 — 장면은 클립보드 옆 홀로그램(SkillHolo)에 떠서 돈다.
 * 줄에 손이 가면 그 장면이 앞으로 돌아오고, 줄을 누르면 그 장면(/s/<slug>)이 열린다.
 */
export function SkillArea({ areaKey }: { areaKey: SkillAreaKey }) {
  const { locale, t } = useLocale()
  const at = SKILL_AREAS.findIndex((item) => item.key === areaKey)
  const area = SKILL_AREAS[at]
  const [focus, setFocus] = useState<number | null>(null)
  if (!area) return null
  const holo = area.cards.map((card) => {
    const scene = catalogEntry(card.file)
    return { file: card.file, slug: scene?.slug ?? card.file, title: t(card.title), tag: t(card.tag) }
  })

  return (
    <main className={styles.page}>
      <div className={styles.sheet} ref={settleOnHandoff}>
        <nav className={styles.tabs} aria-label={t(SKILLS_HUB.areas)}>
          <Link href="/skills" className={styles.back}>
            <span aria-hidden>←</span> {t(SKILLS_HUB.allAreas)}
          </Link>
          <ul className={styles.tabList}>
            {SKILL_AREAS.map((item) => (
              <li key={item.key}>
                <Link href={`/skills/${item.key}`} className={styles.tab} aria-current={item.key === areaKey ? 'page' : undefined}>
                  {t(item.label)}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <header className={styles.form}>
          <div className={styles.formTitle}>
            <p className={styles.kicker}>
              {SKILLS_FORM.doc} · {pad(at + 1)} / {pad(SKILL_AREAS.length)}
            </p>
            <h1 className={styles.title}>{t(area.label)}</h1>
            <p className={styles.sub}>{t(area.blurb)}</p>
          </div>
          <dl className={`${styles.fields} ${styles.fieldsShort}`}>
            <Field className={styles.field} label={t(SKILLS_HUB.sheetNo)} value={`${SKILLS_FORM.doc}-${pad(at + 1)}`} />
            <Field className={styles.field} label={t(SKILLS_HUB.colWorks)} value={pad(area.cards.length)} />
          </dl>
        </header>

        <div className={`${styles.cols} ${styles.workGrid}`} aria-hidden>
          <span>{t(SKILLS_HUB.colNo)}</span>
          <span>{t(SKILLS_HUB.colItem)}</span>
          <span className={styles.colCheck}>{t(SKILLS_HUB.colCheck)}</span>
        </div>

        <ol className={styles.list}>
          {area.cards.map((card, i) => {
            const scene = catalogEntry(card.file)
            return (
              <li key={card.file}>
                <Link
                  href={`/s/${scene?.slug ?? card.file}`}
                  className={`${styles.row} ${styles.workGrid}`}
                  onPointerEnter={() => setFocus(i)}
                  onPointerLeave={() => setFocus(null)}
                  onFocus={() => setFocus(i)}
                  onBlur={() => setFocus(null)}
                >
                  <span className={styles.no}>{pad(i + 1)}</span>
                  <span className={styles.workMain}>
                    <span className={styles.workHead}>
                      <h2 className={styles.workTitle}>
                        <span className={styles.mark}>{t(card.title)}</span>
                      </h2>
                      <span className={styles.workTag}>{t(card.tag)}</span>
                    </span>
                    <span className={styles.workDesc}>{t(card.desc)}</span>
                  </span>
                  <CheckMark className={styles.check} i={i} />
                </Link>
              </li>
            )
          })}
        </ol>

        <footer className={styles.foot}>
          <p className={styles.note}>{t(SKILLS_HUB.note)}</p>
          <p className={styles.sum}>
            <span>{t(SKILLS_HUB.total)}</span>
            <span className={styles.pen}>{pad(area.cards.length)}</span>
          </p>
        </footer>
      </div>
      <SkillHolo items={holo} focus={focus} setKey={area.key} label={t(SKILLS_HUB.scenes)} locale={locale} />
    </main>
  )
}
