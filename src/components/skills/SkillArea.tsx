'use client'

import Link from 'next/link'
import { SKILLS_HUB, SKILL_AREAS, type SkillAreaKey } from '@/components/gallery/data'
import { catalogEntry } from '@/scenes/catalog'
import { formatCopy } from '@/i18n/content'
import { useLocale } from '@/components/LocaleProvider'
import { STILL_SIZE, stillUrl } from '@/lib/desk/stills'
import '@fontsource/noto-serif-kr/600.css'
import styles from './skills.module.css'

/**
 * /skills/<area> — 점검표 다음 장: 영역의 작업을 한 줄씩(번호 · 작은 스틸 · 제목 · 한 줄 결과 · 태그).
 * 사진은 미리 찍어 둔 스틸이다 — 여기서는 장면을 돌리지 않는다. 줄을 누르면 그 장면(/s/<slug>)이 열린다.
 */
export function SkillArea({ areaKey }: { areaKey: SkillAreaKey }) {
  const { locale, t } = useLocale()
  const at = SKILL_AREAS.findIndex((item) => item.key === areaKey)
  const area = SKILL_AREAS[at]
  if (!area) return null

  return (
    <main className={styles.page}>
      <div className={styles.sheet}>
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

        <header className={styles.head}>
          <p className={styles.kicker}>
            Skills · {String(at + 1).padStart(2, '0')} / {String(SKILL_AREAS.length).padStart(2, '0')}
          </p>
          <h1 className={styles.title}>{t(area.label)}</h1>
          <p className={styles.sub}>
            {t(area.blurb)}
            <span className={styles.subCount}>{formatCopy(SKILLS_HUB.works, locale, { count: area.cards.length })}</span>
          </p>
        </header>

        <ol className={styles.list}>
          {area.cards.map((card, i) => {
            const scene = catalogEntry(card.file)
            return (
              <li key={card.file}>
                <Link href={`/s/${scene?.slug ?? card.file}`} className={`${styles.row} ${styles.workRow}`}>
                  <span className={styles.workNo}>{String(i + 1).padStart(2, '0')}</span>
                  <span className={styles.thumb} style={{ background: scene?.bg ?? '#000' }}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- 정적 스틸(이미 webp), 최적화 파이프라인을 거칠 이유가 없다 */}
                    <img src={stillUrl(card.file, locale)} alt="" width={STILL_SIZE.w} height={STILL_SIZE.h} loading={i < 4 ? 'eager' : 'lazy'} decoding="async" />
                  </span>
                  <span className={styles.workMain}>
                    <span className={styles.workHead}>
                      <h2 className={styles.workTitle}>{t(card.title)}</h2>
                      <span className={styles.workTag}>{t(card.tag)}</span>
                    </span>
                    <span className={styles.workDesc}>{t(card.desc)}</span>
                  </span>
                  <span className={styles.go} aria-hidden>
                    ↗
                  </span>
                </Link>
              </li>
            )
          })}
        </ol>
      </div>
    </main>
  )
}
