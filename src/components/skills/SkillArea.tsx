'use client'

import Link from 'next/link'
import { useState, type MouseEvent } from 'react'
import { isInTv, TV_SCENE, type TvScene } from '@/lib/tv-embed'
import { SKILLS_FORM, SKILLS_HUB, SKILL_AREAS, type SkillAreaKey } from '@/components/gallery/data'
import { catalogEntry } from '@/scenes/catalog'
import { useLocale } from '@/components/LocaleProvider'
import { CheckMark, Field, settleOnHandoff } from './marks'
import { SkillHolo } from './SkillHolo'
import { holoSlots } from './holoItems'
import '@fontsource/noto-serif-kr/600.css'
import '@fontsource/reenie-beanie/latin-400.css'
import styles from './skills.module.css'

const pad = (n: number) => String(n).padStart(2, '0')

/** 작업실 클립보드(iframe) 안이면 그 안에서 틀지 않는다 — 작업실이 홀로그램으로 파고들어 장면 페이지로 넘어간다 */
function openInRoom(e: MouseEvent<HTMLAnchorElement>) {
  if (!isInTv() || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return
  e.preventDefault()
  const msg: TvScene = { type: TV_SCENE, path: new URL(e.currentTarget.href).pathname }
  window.parent.postMessage(msg, window.location.origin)
}

/**
 * /skills/<area> — 점검표 다음 장: 위는 영역 탭(바인더 색인처럼) · 양식 머리, 아래 표는 작업 하나가 한 줄
 * (번호 · 제목 · 한 줄 결과 · 확인). 종이에는 글만 — 장면은 클립보드 옆 홀로그램(SkillHolo)에 떠서 돈다.
 * 줄을 눌러도 장면으로 넘어가지 않는다: 그 장면이 홀로그램 앞으로 돌아오고, 고른 줄에 「장면 열기」가 나타난다.
 * 재생은 그 링크나 홀로그램의 장을 눌러서만 한다.
 */
export function SkillArea({ areaKey }: { areaKey: SkillAreaKey }) {
  const { locale, t } = useLocale()
  const at = SKILL_AREAS.findIndex((item) => item.key === areaKey)
  const area = SKILL_AREAS[at]
  const [picked, setPicked] = useState<number | null>(null)
  if (!area) return null
  const holo = holoSlots(at, t)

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
            const on = picked === i
            return (
              <li key={card.file} className={styles.workItem}>
                <button type="button" className={`${styles.row} ${styles.workGrid}`} aria-pressed={on} onClick={() => setPicked(on ? null : i)}>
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
                </button>
                {on && (
                  <Link href={`/s/${scene?.slug ?? card.file}`} className={styles.open} onClick={openInRoom}>
                    {t(SKILLS_HUB.open)} <span aria-hidden>→</span>
                  </Link>
                )}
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
      <SkillHolo items={holo} focus={picked} setKey={area.key} label={t(SKILLS_HUB.scenes)} related={t(SKILLS_HUB.related)} idle={t(SKILLS_HUB.holoIdle)} locale={locale} />
    </main>
  )
}
