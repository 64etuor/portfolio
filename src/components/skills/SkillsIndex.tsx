'use client'

import Link from 'next/link'
import { AREA_META, SKILLS_HUB, SKILL_AREAS } from '@/components/gallery/data'
import { useLocale } from '@/components/LocaleProvider'
import { CheckMark, Tally } from './marks'
// 제목용 한글 세리프 — /projects 제목과 같은 서체. unicode-range 서브셋이라 쓰인 글자 조각만 받는다.
import '@fontsource/noto-serif-kr/600.css'
import styles from './skills.module.css'

/** /skills — 클립보드에 끼운 점검표 한 장: 영역 하나가 한 줄(체크 · 이름 · 하는 일 · 작업 목록 · 개수). */
export function SkillsIndex() {
  const { t } = useLocale()
  const total = SKILL_AREAS.reduce((sum, area) => sum + area.cards.length, 0)

  return (
    <main className={styles.page}>
      <div className={styles.sheet}>
        <header className={styles.head}>
          <p className={styles.kicker}>Skills · {total}</p>
          <h1 className={styles.title}>{t(SKILLS_HUB.title)}</h1>
        </header>
        <ol className={styles.list}>
          {SKILL_AREAS.map((area) => (
            <li key={area.key}>
              <Link href={`/skills/${area.key}`} className={`${styles.row} ${styles.areaRow}`}>
                <CheckMark className={styles.check} />
                <span className={styles.areaMain}>
                  <h2 className={styles.areaName}>{t(area.label)}</h2>
                  <span className={styles.areaBlurb}>{t(area.blurb)}</span>
                </span>
                <span className={styles.areaWorks}>{t(AREA_META[area.key].labelLine)}</span>
                <span className={styles.areaCount}>
                  <span className={styles.countNum}>{String(area.cards.length).padStart(2, '0')}</span>
                  <Tally n={area.cards.length} className={styles.tally} />
                </span>
                <span className={styles.go} aria-hidden>
                  →
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </div>
    </main>
  )
}
