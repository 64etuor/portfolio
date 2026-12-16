'use client'

import Link from 'next/link'
import { useMediaQuery } from 'usehooks-ts'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { SKILLS_FORM, SKILLS_HUB, SKILL_AREAS, type SkillAreaKey } from '@/components/gallery/data'
import { useLocale } from '@/components/LocaleProvider'
import { Field, settleOnHandoff } from './marks'
import { SkillHolo } from './SkillHolo'
import { holoSlots } from './holoItems'
import { useDustLinks } from './dustLinks'
import { DESK_COPY } from '@/lib/desk/copy'
import { isInTv, TV_BACK, TV_CMD, TV_FRAME_NAME, type TvBack, type TvCommand } from '@/lib/tv-embed'
import { EASE, reducedMotion } from '@/lib/motion'
import '@fontsource/noto-serif-kr/600.css'
import '@fontsource/reenie-beanie/latin-400.css'
import styles from './skills.module.css'

const pad = (n: number) => String(n).padStart(2, '0')

/** 색인 탭의 표시(형광 칠)가 앞 장에서 있던 자리(nav 기준) · 그 장이 내려간 시각 — 장이 바뀌면 새 장이 여기서부터 미끄러진다 */
type MarkBox = { x: number; y: number; w: number; h: number }
let lastMark: (MarkBox & { at: number }) | null = null
/** 앞 장이 내려가고 새 장이 서는 건 한 번에 일어난다 — 이보다 오래된 자리(목록을 거쳐 온 것)는 잇지 않는다 */
const MARK_HANDOFF_MS = 100
const MARK_SLIDE_MS = 240
const boxIn = (el: Element, nav: Element): MarkBox => {
  const r = el.getBoundingClientRect()
  const n = nav.getBoundingClientRect()
  return { x: r.left - n.left, y: r.top - n.top, w: r.width, h: r.height }
}

/** 색인 탭의 표시 하나 — 장이 바뀌면 앞 탭에서 새 탭으로 미끄러진다(장끼리 새로 그려져도 lastMark 로 잇는다) */
function useTabMark(areaKey: string) {
  const nav = useRef<HTMLElement>(null)
  const mark = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const navEl = nav.current
    const markEl = mark.current
    const tab = navEl?.querySelector('[aria-current="page"]')
    if (!navEl || !markEl || !tab) return
    const to = boxIn(tab, navEl)
    Object.assign(markEl.style, { left: `${to.x}px`, top: `${to.y}px`, width: `${to.w}px`, height: `${to.h}px` })
    navEl.dataset.mark = ''
    const from = lastMark && performance.now() - lastMark.at < MARK_HANDOFF_MS ? lastMark : null
    lastMark = null
    const moved = from && (Math.abs(from.x - to.x) > 0.5 || Math.abs(from.y - to.y) > 0.5 || Math.abs(from.w - to.w) > 0.5)
    const anim =
      moved && !reducedMotion()
        ? markEl.animate(
            [
              { transform: `translate(${from.x - to.x}px, ${from.y - to.y}px)`, width: `${from.w}px`, height: `${from.h}px` },
              { transform: 'none', width: `${to.w}px`, height: `${to.h}px` },
            ],
            { duration: MARK_SLIDE_MS, easing: EASE.out },
          )
        : null
    return () => {
      // 내려가는 순간 보이던 자리(미끄러지는 중이면 그 중간)를 남긴다
      const box = boxIn(markEl, navEl)
      lastMark = box.w > 0 ? { ...box, at: performance.now() } : null
      anim?.cancel()
    }
  }, [areaKey])
  return { navRef: nav, markRef: mark }
}

/**
 * /skills/<area> — 점검표 다음 장: 위는 영역 탭(바인더 색인처럼) · 양식 머리, 아래 표는 작업 하나가 한 줄
 * (번호 · 제목 · 한 줄 결과 · 확인). 종이에는 글만 — 장면은 클립보드 옆 홀로그램(SkillHolo)에 떠서 돈다.
 * 줄을 눌러도 장면으로 넘어가지 않는다: 고리가 가라앉고 그 장 하나가 크게 펼쳐져 재생된다(다시 누르면 접히고 고리가 돌아온다).
 */
export function SkillArea({ areaKey }: { areaKey: SkillAreaKey }) {
  const { locale, t } = useLocale()
  const at = SKILL_AREAS.findIndex((item) => item.key === areaKey)
  const area = SKILL_AREAS[at]
  const [picked, setPicked] = useState<number | null>(null)
  // 작업실 안에서는 좁은 iframe이어도 부모의 투영기가 장면을 재생한다.
  const narrow = useMediaQuery('(width < 1180px)', { initializeWithValue: false })
  const inline = narrow && !isInTv()
  const dustTo = useDustLinks(at)
  const { navRef, markRef } = useTabMark(areaKey)
  const backRef = useRef<HTMLAnchorElement>(null)
  // 작업실(클립보드) 안 — 종이 속 「← 이전」은 작게 비스듬히 보인다. 홈이 집게 왼쪽에 단추를 달고, 누르면 이 링크를 대신 누른다(가루 전환 그대로)
  useEffect(() => {
    if (!isInTv()) return
    const post = (on: boolean) => window.parent.postMessage({ type: TV_BACK, on } satisfies TvBack, window.location.origin)
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return
      const cmd = e.data as TvCommand | null
      if (cmd?.type === TV_CMD && cmd.cmd === 'back') backRef.current?.click()
    }
    post(true)
    window.addEventListener('message', onMessage)
    return () => {
      window.removeEventListener('message', onMessage)
      post(false)
    }
  }, [])
  if (!area) return null
  const holo = holoSlots(at, t)
  const selected = picked === null ? undefined : holo[picked]

  return (
    <main className={styles.page}>
      <Link ref={backRef} href="/skills" className={styles.back} onClick={dustTo(-1)} data-tv-hide>
        <span aria-hidden>←</span> {t(DESK_COPY.skillsBack)}
      </Link>
      <div className={styles.sheet} ref={settleOnHandoff} data-dust>
        <nav ref={navRef} className={styles.tabs} aria-label={t(SKILLS_HUB.areas)}>
          <span ref={markRef} className={styles.tabMark} aria-hidden />
          <ul className={styles.tabList}>
            {SKILL_AREAS.map((item, k) => (
              <li key={item.key}>
                <Link href={`/skills/${item.key}`} className={styles.tab} aria-current={item.key === areaKey ? 'page' : undefined} onClick={dustTo(k)}>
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
          </div>
          <dl className={`${styles.fields} ${styles.fieldsShort}`}>
            <Field className={styles.field} label={t(SKILLS_HUB.sheetNo)} value={`${SKILLS_FORM.doc}-${pad(at + 1)}`} />
            <Field className={styles.field} label={t(SKILLS_HUB.colWorks)} value={pad(area.skills.length)} />
          </dl>
        </header>

        <div className={`${styles.cols} ${styles.workGrid}`} aria-hidden>
          <span>{t(SKILLS_HUB.colNo)}</span>
          <span>{t(SKILLS_HUB.colItem)}</span>
          <span className={styles.colCheck}>{t(SKILLS_HUB.demo)}</span>
        </div>

        <ol className={styles.list}>
          {area.skills.map((item, i) => {
            const on = picked === i
            return (
              <li key={item.file}>
                <button type="button" className={`${styles.row} ${styles.workGrid}`} aria-pressed={on} onClick={() => setPicked(on ? null : i)}>
                  <span className={styles.no}>{pad(i + 1)}</span>
                  <span className={styles.workHead}>
                    <span className={styles.workTitle}>
                      <span className={styles.mark}>{t(item.title)}</span>
                    </span>
                    <span className={styles.workTag}>{t(item.tag)}</span>
                  </span>
                  <svg className={styles.play} viewBox="0 0 24 24" aria-hidden>
                    <circle cx="12" cy="12" r="10" fill="none" stroke="currentColor" strokeWidth="1.4" />
                    <path fill="currentColor" d={on ? 'M8 8h8v8H8z' : 'M9.5 7.5v9L17 12z'} />
                  </svg>
                </button>
                {inline && on && selected && <iframe className={styles.inlineScene} name={TV_FRAME_NAME} title={selected.title} src={`/s/${selected.slug}?holo`} />}
              </li>
            )
          })}
        </ol>

        <footer className={styles.foot}>
          <p className={styles.note}>{t(inline ? SKILLS_HUB.inlineNote : SKILLS_HUB.note)}</p>
          <p className={styles.sum}>
            <span>{t(SKILLS_HUB.total)}</span>
            <span className={styles.pen}>{pad(area.skills.length)}</span>
          </p>
        </footer>
      </div>
      <SkillHolo items={holo} focus={inline ? null : picked} setKey={area.key} label={t(SKILLS_HUB.scenes)} idle={t(SKILLS_HUB.holoIdle)} locale={locale} />
    </main>
  )
}
