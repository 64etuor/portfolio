'use client'

import Link from 'next/link'
import type { CSSProperties } from 'react'
import { loaderFor } from '@/scenes/loaders'
import { catalogEntry } from '@/scenes/catalog'
import type { GalleryCard } from './data'
// 인화지 아래 손글씨 캡션(코르크 보드) — unicode-range 서브셋이라 쓰인 글자 조각만 받는다.
import '@fontsource/reenie-beanie/latin-400.css'
import styles from './gallery.module.css'
import { SITE } from '@content/site'
import { useLocale } from '../LocaleProvider'
import { STILL_SIZE, stillUrl } from '@/lib/desk/stills'

// 카드 file → 단독 라우트 slug. catalog 가 모든 씬(필름 비트 포함)을 색인하므로
// 항상 /s 가 해석 가능한 slug 로 매핑된다.
function slugFor(file: string): string {
  const base = file.replace(/\.html$/, '')
  return catalogEntry(file)?.slug ?? base
}

function isFilmBeat(file: string): boolean {
  return catalogEntry(file)?.filmBeat ?? false
}

// 손으로 꽂은 흐트러짐 — 인덱스로 정해지는 기울기 · 어긋남(렌더마다 같아야 SSR 과 맞는다).
// 서로 소인 주기(7 · 5 · 4)로 돌려 이웃끼리 같은 모양이 잘 겹치지 않게 한다. 코르크 보드에서만 쓰인다.
const TILT = [-2.4, 1.6, -0.9, 2.2, -1.7, 0.8, -0.3]
const NUDGE_Y = [6, -4, 14, 0, 10, -2, 4]
const NUDGE_X = [0, -6, 5, 3, -4]
const PIN_X = [50, 46, 54, 48]
const PIN = ['#c8452c', '#2f6fb4', '#d89a1e', '#3d8a52', '#e9e4da']

function pinnedStyle(i: number): CSSProperties {
  return {
    '--tilt': `${TILT[i % TILT.length]}deg`,
    '--nudge-x': `${NUDGE_X[i % NUDGE_X.length]}px`,
    '--nudge-y': `${NUDGE_Y[i % NUDGE_Y.length]}px`,
    '--pin-x': `${PIN_X[i % PIN_X.length]}%`,
    '--pin': PIN[i % PIN.length],
  } as CSSProperties
}

// 폴라로이드 캡션 — "SCENE 01 · 시대 — THE ACCELERATION" 의 부제(— 뒤)를 떼어 한 줄로
const captionOf = (title: string) => title.split(' — ')[0]

// 카드의 사진은 미리 찍어 둔 스틸(src/lib/desk/stills.ts) — 갤러리에서는 장면을 돌리지 않는다(여러 장면을 함께 돌리면 무겁다).
// 누르면 그 장면이 전체 화면으로 열린다.
export function GalleryGrid({ cards, polaroid = false }: { cards: GalleryCard[]; polaroid?: boolean }) {
  const { t, locale } = useLocale()
  if (polaroid) return <PolaroidGrid cards={cards} />
  return (
    <div className={styles.grid}>
      {cards.map((card) => {
        const load = loaderFor(card.file)
        const slug = slugFor(card.file)
        const film = isFilmBeat(card.file)
        const bg = catalogEntry(card.file)?.bg ?? '#000'
        return (
          <article key={card.file} className={`${styles.card}${film ? ` ${styles.cardFilm}` : ''}`}>
            <div className={styles.bar}>
              <h2 className={styles.tt}>{t(card.title)}</h2>
              <span className={styles.tag}>{t(card.tag)}</span>
            </div>
            <div className={styles.desc}>{t(card.desc)}</div>
            <div className={styles.frameWrap} data-screen style={{ background: bg }}>
              {load ? (
                <Link href={`/s/${slug}`} tabIndex={-1} aria-hidden>
                  {/* eslint-disable-next-line @next/next/no-img-element -- 정적 스틸(이미 960px webp) */}
                  <img className={styles.still} src={stillUrl(card.file, locale)} alt="" width={STILL_SIZE.w} height={STILL_SIZE.h} loading="lazy" decoding="async" />
                </Link>
              ) : (
                <div className={styles.placeholder}>● {t(SITE.gallery.previewUnavailable)}</div>
              )}
            </div>
            <div className={styles.actions}>
              <Link href={`/s/${slug}`}>{t(SITE.gallery.openFullscreen)}</Link>
            </div>
          </article>
        )
      })}
    </div>
  )
}

// 코르크 보드(/scenes) — 3D 보드의 drawPolaroid 처럼 사진 한 장 + 손글씨 캡션 한 줄. 카드 전체가 장면으로 가는 링크.
// 사진은 미리 찍어 둔 스틸(src/lib/desk/stills.ts) — 보드에서는 장면을 돌리지 않는다(열두 장면을 함께 돌리면 무겁다).
function PolaroidGrid({ cards }: { cards: GalleryCard[] }) {
  const { t, locale } = useLocale()
  return (
    <div className={`${styles.grid} ${styles.board}`}>
      {cards.map((card, i) => {
        const title = t(card.title)
        const bg = catalogEntry(card.file)?.bg ?? '#000'
        return (
          <article key={card.file} className={`${styles.card} ${styles.polaroid}`} style={pinnedStyle(i)}>
            <span className={styles.fix} aria-hidden />
            <Link href={`/s/${slugFor(card.file)}`} className={styles.shot} aria-label={`${title} · ${t(SITE.gallery.openFullscreen)}`}>
              <div className={styles.frameWrap} data-screen style={{ background: bg }}>
                {/* eslint-disable-next-line @next/next/no-img-element -- 정적 스틸(이미 960px webp), 최적화 파이프라인을 거칠 이유가 없다 */}
                <img className={styles.still} src={stillUrl(card.file, locale)} alt="" width={STILL_SIZE.w} height={STILL_SIZE.h} loading={i < 8 ? 'eager' : 'lazy'} decoding="async" />
              </div>
              <h2 className={styles.caption}>{captionOf(title)}</h2>
            </Link>
          </article>
        )
      })}
    </div>
  )
}
