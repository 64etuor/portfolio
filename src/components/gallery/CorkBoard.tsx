'use client'

import Link from 'next/link'
import { useEffect, useRef, type CSSProperties } from 'react'
import '@fontsource/nanum-pen-script/latin-400.css'
import { BOARD_H, BOARD_ITEMS, BOARD_STRING, BOARD_W, drawItem, onItem, PIN_HEX, pinOf, PX, tacksOf, type BoardItem } from '@/lib/desk/boardArt'
import { HAND } from '@/lib/desk/canvas'
import { catalogEntry } from '@/scenes/catalog'
import { stillUrl } from '@/lib/desk/stills'
import { useLocale } from '../LocaleProvider'
import type { GalleryCard } from './data'
import type { LocalizedString } from '@/i18n/content'
import styles from './corkBoard.module.css'

/**
 * 코르크 보드(/scenes)의 실제 페이지 — 작업실 벽의 3D 보드(workspace/board.ts)와 같은 표(boardArt)로
 * 같은 종이를 같은 자리 · 같은 기울기로 꽂는다. 다가가면 3D 물건 위로 이 페이지가 겹쳐 켜지므로 한 장씩 그대로 이어진다.
 * 판은 64 × 46cm — 작업실 안 iframe(1024 × 736)에선 1cm = 16px. 폴라로이드를 누르면 그 장면이 열린다.
 */
const pct = (v: number, of: number) => `${(v / of) * 100}%`
/** 판 좌표(cm, 가운데 원점 · y 위) → 왼쪽 위 기준 % */
const left = (x: number) => pct(x + BOARD_W / 2, BOARD_W)
const top = (y: number) => pct(BOARD_H / 2 - y, BOARD_H)

function boxStyle(it: BoardItem): CSSProperties {
  return {
    left: left(it.x - it.w / 2),
    top: top(it.y + it.h / 2),
    width: pct(it.w, BOARD_W),
    height: pct(it.h, BOARD_H),
    rotate: `${-it.rz}rad`,
  }
}

function Paper({ it, still }: { it: BoardItem; still?: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    if (!c) return
    let live = true
    let img: HTMLImageElement | null = null
    const paint = (fonts: boolean) => live && drawItem(c, it, fonts, img)
    paint(false)
    const fonts = document.fonts?.load(`400 32px ${HAND}`, 'SCENES').catch(() => []) ?? Promise.resolve([])
    const photo = still
      ? new Promise<void>((done) => {
          const im = new Image()
          im.decoding = 'async'
          im.onload = () => {
            img = im
            done()
          }
          im.onerror = () => done()
          im.src = still
        })
      : Promise.resolve()
    Promise.all([fonts, photo]).then(() => paint(true))
    return () => {
      live = false
    }
  }, [it, still])
  return <canvas ref={ref} className={styles.canvas} width={Math.round(it.w * PX)} height={Math.round(it.h * PX)} aria-hidden />
}

function CorkBoard({ cards }: { cards: GalleryCard[] }) {
  const { t, locale } = useLocale()
  const byFile = new Map(cards.map((c) => [c.file as string, c]))

  // 핀 · 압정 · 실이 지나는 자리
  const pins: { x: number; y: number; color: string; key: string }[] = []
  const tacks: { x: number; y: number; key: string }[] = []
  BOARD_ITEMS.forEach((it, i) => {
    const p = pinOf(it)
    if (p && 'pin' in it) {
      const [x, y] = onItem(it, ...p)
      pins.push({ x, y, color: PIN_HEX[it.pin], key: `p${i}` })
    }
    tacksOf(it).forEach((tp, k) => {
      const [x, y] = onItem(it, ...tp)
      tacks.push({ x, y, key: `t${i}-${k}` })
    })
  })
  const knots = BOARD_STRING.map((i) => {
    const it = BOARD_ITEMS[i]
    const p = pinOf(it)
    return p ? onItem(it, ...p) : null
  }).filter((v): v is [number, number] => !!v)
  let d = ''
  knots.forEach(([x, y], i) => {
    const sx = x + BOARD_W / 2
    const sy = BOARD_H / 2 - y
    if (i === 0) d = `M${sx} ${sy}`
    else {
      const [px, py] = knots[i - 1]
      const sag = Math.min(2.2, Math.hypot(x - px, y - py) * 0.07) * 2
      d += ` Q${(px + x) / 2 + BOARD_W / 2} ${BOARD_H / 2 - (py + y) / 2 + sag} ${sx} ${sy}`
    }
  })

  return (
    <div className={styles.wrap}>
      <div className={styles.board} role="list">
        {BOARD_ITEMS.map((it, i) => {
          if (it.kind !== 'polaroid')
            return (
              <div key={`i${i}`} className={styles.item} style={boxStyle(it)} aria-hidden>
                <Paper it={it} />
              </div>
            )
          const card = byFile.get(it.file)
          const slug = catalogEntry(it.file)?.slug ?? it.file
          const title = card ? t(card.title) : it.cap
          return (
            <div key={it.file} className={`${styles.item} ${styles.photo}`} style={boxStyle(it)} role="listitem">
              <Link href={`/s/${slug}`} className={styles.link} aria-label={title} title={title}>
                <Paper it={it} still={stillUrl(it.file, locale)} />
              </Link>
            </div>
          )
        })}
        <svg className={styles.string} viewBox={`0 0 ${BOARD_W} ${BOARD_H}`} preserveAspectRatio="none" aria-hidden>
          <path d={d} />
        </svg>
        {tacks.map((p) => (
          <span key={p.key} className={styles.tack} style={{ left: left(p.x), top: top(p.y) }} aria-hidden />
        ))}
        {pins.map((p) => (
          <span key={p.key} className={styles.pin} style={{ left: left(p.x), top: top(p.y), ['--pin' as string]: p.color }} aria-hidden />
        ))}
      </div>
    </div>
  )
}

/** /scenes 페이지 — 제목은 판 위 색인 카드가 맡는다(글은 읽는 이에게만). 좁은 화면은 사진 줄 */
export function CorkBoardPage({ title, sub, cards, narrow }: { title: LocalizedString; sub: LocalizedString; cards: GalleryCard[]; narrow: React.ReactNode }) {
  const { t } = useLocale()
  return (
    <main className={styles.page}>
      <h1 className="sr-only">{t(title)}</h1>
      <p className="sr-only">{t(sub)}</p>
      <CorkBoard cards={cards} />
      <div className={styles.narrow}>{narrow}</div>
    </main>
  )
}
