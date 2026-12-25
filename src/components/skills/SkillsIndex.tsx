'use client'

import Link from 'next/link'
import { useEffect } from 'react'
import { SKILLS_FORM, SKILLS_HUB, SKILL_AREAS } from '@/components/gallery/data'
import { useLocale } from '@/components/LocaleProvider'
import { CheckMark, Field, Tally, settleOnHandoff } from './marks'
import { SkillHolo, useHoloMode } from './SkillHolo'
import { useDustLinks } from './dustLinks'
import { isInTv, TV_BACK, type TvBack } from '@/lib/tv-embed'
// 제목용 한글 세리프 — /projects 제목과 같은 서체. unicode-range 서브셋이라 쓰인 글자 조각만 받는다.
import '@fontsource/noto-serif-kr/600.css'
// 펜 글씨(양식 칸에 써 넣은 값) — 씬 보드 손글씨와 같은 서체
import '@fontsource/reenie-beanie/latin-400.css'
import styles from './skills.module.css'

const pad = (n: number) => String(n).padStart(2, '0')

/**
 * /skills — 클립보드에 끼운 점검표 한 장.
 * 위는 양식 머리(인쇄된 칸 이름 + 펜으로 써 넣은 값), 아래는 표: 영역 하나가 한 줄(번호 · 영역 · 작업 · 수량 · 확인).
 * 옆 홀로그램은 비어 있다 — 영역을 눌러 그 장으로 가면 그 영역의 장면들이 떠오른다.
 */
export function SkillsIndex() {
  // 목록 장엔 돌아갈 곳이 없다 — 작업실 클립보드의 「← 이전」 단추를 걷게 알린다(iframe 이 새로 열려 이 장에서 시작해도 맞도록)
  useEffect(() => {
    if (isInTv()) window.parent.postMessage({ type: TV_BACK, on: false } satisfies TvBack, window.location.origin)
  }, [])
  const { locale, t } = useLocale()
  const mode = useHoloMode()
  const total = SKILL_AREAS.reduce((sum, area) => sum + area.skills.length, 0)
  const dustTo = useDustLinks(-1)

  return (
    <main className={styles.page}>
      <div className={styles.sheet} ref={settleOnHandoff} data-dust>
        <header className={styles.form}>
          <div className={styles.formTitle}>
            <p className={styles.kicker}>{SKILLS_FORM.doc} · Skills</p>
            <h1 className={styles.title}>{t(SKILLS_HUB.title)}</h1>
          </div>
          <dl className={styles.fields}>
            <Field className={styles.field} label={t(SKILLS_HUB.sheetNo)} value={SKILLS_FORM.doc} />
            <Field className={styles.field} label={t(SKILLS_HUB.revised)} value={SKILLS_FORM.rev} />
            <Field className={styles.field} label={t(SKILLS_HUB.areas)} value={pad(SKILL_AREAS.length)} />
            <Field className={styles.field} label={t(SKILLS_HUB.colWorks)} value={pad(total)} />
          </dl>
        </header>

        <div className={`${styles.cols} ${styles.areaGrid}`} aria-hidden>
          <span>{t(SKILLS_HUB.colNo)}</span>
          <span>{t(SKILLS_HUB.colArea)}</span>
          <span className={styles.colCount}>{t(SKILLS_HUB.colCount)}</span>
          <span className={styles.colCheck}>{t(SKILLS_HUB.colCheck)}</span>
        </div>

        <ol className={styles.list}>
          {SKILL_AREAS.map((area, i) => (
            <li key={area.key}>
              <Link href={`/skills/${area.key}`} className={`${styles.row} ${styles.areaGrid}`} onClick={dustTo(i)}>
                <span className={styles.no}>{pad(i + 1)}</span>
                <span className={styles.areaMain}>
                  <h2 className={styles.areaName}>
                    <span className={styles.mark}>{t(area.label)}</span>
                    <Nudge i={i} />
                    {i === 0 && <Pointer />}
                  </h2>
                  <span className={styles.areaBlurb}>{t(area.summary)}</span>
                </span>
                <span className={styles.areaCount}>
                  <span className={styles.countNum}>{pad(area.skills.length)}</span>
                  <Tally n={area.skills.length} className={styles.tally} />
                </span>
                <CheckMark className={styles.check} i={i} />
              </Link>
            </li>
          ))}
        </ol>

        <footer className={styles.foot}>
          <p className={styles.note}>{t(SKILLS_HUB.hubNote)}</p>
          <p className={styles.sum}>
            <span>{t(SKILLS_HUB.total)}</span>
            <span className={styles.pen}>{pad(total)}</span>
          </p>
        </footer>
      </div>
      <SkillHolo mode={mode} items={[]} focus={null} setKey="hub" label={t(SKILLS_HUB.scenes)} idle={t(SKILLS_HUB.holoIdle)} locale={locale} />
    </main>
  )
}

/** 줄을 누르면 그 장으로 간다는 표시 — 제목 끝의 펜으로 그은 「›」 */
function Nudge({ i }: { i: number }) {
  return (
    <svg className={styles.nudge} data-i={i} viewBox="0 0 16 16" width="16" height="16" aria-hidden>
      <path d="M5.2 2.6c2.4 1.7 4.3 3.4 6 5.3-1.8 1.9-3.6 3.6-5.9 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

/** 첫 줄의 「›」를 가리키는 손그림 화살표 — 둥둥 떠서 그쪽으로 다가갔다 물러난다. 줄에 손이 가면 스러진다 */
function Pointer() {
  return (
    <span className={styles.pointerAt} aria-hidden>
      <svg className={styles.pointer} viewBox="0 0 44 24" width="44" height="24">
        <path d="M41 15.5c-9.5 2.2-20.6 1.3-31.6-3.6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
        <path d="M15.8 6.2 8.6 11.6l7.9 4.1" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  )
}
