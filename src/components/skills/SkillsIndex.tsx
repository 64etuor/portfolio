'use client'

import Link from 'next/link'
import { useEffect, useId } from 'react'
import { SKILLS_FORM, SKILLS_HUB, SKILL_AREAS } from '@/components/gallery/data'
import { useLocale } from '@/components/LocaleProvider'
import { CheckMark, Field, Tally, settleOnHandoff } from './marks'
import { SkillHolo, useHoloMode } from './SkillHolo'
import { useDustLinks } from './dustLinks'
import { isInTv, TV_BACK, type TvBack } from '@/lib/tv-embed'
// 제목용 한글 세리프 — /projects 제목과 같은 서체. unicode-range 서브셋이라 쓰인 글자 조각만 받는다.
import '@fontsource/noto-serif-kr/600.css'
// 펜 글씨(양식 칸에 써 넣은 값) — 씬 보드 손글씨와 같은 서체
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
            <li key={area.key} className={i === 0 ? styles.pointed : undefined}>
              {i === 0 && <Pointer />}
              <Link href={`/skills/${area.key}`} className={`${styles.row} ${styles.areaGrid}`} onClick={dustTo(i)}>
                <span className={styles.no}>{pad(i + 1)}</span>
                <span className={styles.areaMain}>
                  <h2 className={styles.areaName}>
                    <span className={styles.mark}>{t(area.label)}</span>
                    <Nudge i={i} />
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

/** 첫 줄을 왼쪽 여백에서 가리키는 화살표 — 도톰한 판 화살표(윗면 · 두께 · 윗면 빛 · 그림자). 둥둥 떠서 줄 쪽으로 다가갔다 물러나고,
 *  줄에 손이 가면 스러진다. 색은 반투명한 회색(currentColor) — 밝기만 바꿔 윗면 · 두께를 낸다 */
function Pointer() {
  const id = useId().replace(/:/g, '')
  // 화살표 꼴 — 몸통(둥근 끝) + 머리
  const shape = 'M4 9.6h17.2V4.4c0-1 1.1-1.5 1.9-.9l12.1 9.2c.6.5.6 1.4 0 1.9l-12.1 9.2c-.8.6-1.9.1-1.9-.9v-5.2H4c-1.3 0-2.4-1.1-2.4-2.4v-3.3C1.6 10.7 2.7 9.6 4 9.6Z'
  return (
    <svg className={styles.pointer} viewBox="0 0 38 31" width="38" height="31" aria-hidden>
      <defs>
        <linearGradient id={`${id}f`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.08" />
          <stop offset="1" stopColor="#000" stopOpacity="0.12" />
        </linearGradient>
      </defs>
      {/* 두께 — 같은 꼴을 아래로 밀어 어둡게 */}
      <g transform="translate(0 2.6)">
        <path d={shape} fill="currentColor" />
        <path d={shape} fill="#000" fillOpacity="0.38" />
      </g>
      {/* 윗면 — 강조색 위에 위는 밝고 아래는 살짝 어두운 빛 */}
      <path d={shape} fill="currentColor" />
      <path d={shape} fill={`url(#${id}f)`} />
      {/* 윗 모서리의 가는 빛 */}
      <path d="M4.4 10.9h17.6M23.6 5.2l10.4 7.9" fill="none" stroke="#fff" strokeOpacity="0.55" strokeWidth="0.9" strokeLinecap="round" />
    </svg>
  )
}
