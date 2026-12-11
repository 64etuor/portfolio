'use client'

import Link from 'next/link'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { stillUrl, type StillLocale } from '@/lib/desk/stills'
import { reducedMotion, useSwap } from '@/lib/motion'
import { isInTv, TV_FRAME_NAME, TV_HOLO, type TvHolo } from '@/lib/tv-embed'
import type { HoloSlot } from './holoItems'
import styles from './holo.module.css'

/** 자동으로 도는 빠르기(°/s) · 고른 장면으로 돌아가는 감쇠(1/s) · 줄에서 손을 뗀 뒤 다시 돌기까지(ms) */
const SPIN = 11
const SEEK = 5.5
const RESUME_MS = 1400
/**
 * 큰 화면 시간표(ms) — 고리가 빨려 내려가는 사이 켜기 시작 · 켜는 연출(holo.module.css bigIn 과 같은 길이) · 끄는 연출(bigOut) ·
 * 재생 페이지가 첫 그림을 앉히길 기다리는 시간. 재생 페이지는 켜는 연출이 다 끝난 뒤에 붙인다(같은 메인 스레드라 연출이 끊기지 않게)
 */
const BIG_DELAY_MS = 260
const BIG_IN_MS = 1250
const BIG_CLOSE_MS = 620
const LIVE_SETTLE_MS = 700
/** 신호를 잡는 연출의 최소 길이(ms) — 장면이 캐시에서 바로 떠도 잡히는 모습은 보인다 */
const MIN_TUNE_MS = 1100
/** 화면 한 장의 호 길이(px) · 높이 — 반지름은 장 수에서 나온다(장 사이 틈 15%) */
const CARD_W = 228
const CARD_H = CARD_W * (10 / 16)
/** 한 장을 세로로 몇 조각으로 꺾어 고리에 붙이나 — 많을수록 매끈한 원통 */
const SLICES = 12

const ringRadius = (n: number) => Math.min(250, Math.max(168, (n * CARD_W * 1.15) / (2 * Math.PI)))

/** a 에서 가장 가까운, b 와 같은 각(360° 주기) */
const nearest = (a: number, b: number) => b + 360 * Math.round((a - b) / 360)

/**
 * 클립보드 옆 책상 위의 홀로그램 투영기 — 그 영역 작업의 장면 스틸이 고리로 떠서 돈다(장이 적으면 다른 영역 장면이 흐리게 채운다).
 * 점검표 줄을 고르면(focus = 그 영역의 줄 번호) 고리는 가라앉으며 사라지고, 그 장 하나가 위로 크게 펼쳐져 실제 장면이 재생된다
 * (스틸이 먼저 펼쳐지고, 장면 페이지가 그림을 앉히면 그 위로 스며든다). 다른 줄이면 접혔다가 다음 장이 펼쳐지고, 풀면 고리가 돌아와 다시 돈다.
 * 회전 · 장마다 앞을 보는 정도(--f)는 rAF 에서 직접 쓴다(리렌더 없이). 앞에 선 장이 바뀔 때만 이름표를 다시 그린다.
 * 화면에 안 보이거나 탭이 숨으면 멈추고, 움직임 줄이기 설정이면 돌지 않고 고른 장으로 바로 선다.
 */
export function SkillHolo({
  items,
  focus,
  setKey,
  label,
  related,
  idle,
  locale,
}: {
  items: HoloSlot[]
  focus: number | null
  setKey: string
  label: string
  related: string
  /** 비어 있을 때 투영기 아래 안내 */
  idle: string
  locale: StillLocale
}) {
  const root = useRef<HTMLElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLAnchorElement | null)[]>([])
  const angle = useRef(0)
  const focusRef = useRef<number | null>(focus)
  const resumeAt = useRef(0)
  const [front, setFront] = useState(0)
  /** 크게 켠 장(고리 위 자리) · 켜는 연출이 끝났나(그때 재생 페이지를 붙인다) · 재생 페이지가 앉았나 */
  const [big, setBig] = useState<number | null>(null)
  const [played, setPlayed] = useState(false)
  const [liveOn, setLiveOn] = useState(false)
  const playedAt = useRef(0)

  const n = items.length
  const ownCount = items.filter((it) => it.own != null).length
  const step = 360 / Math.max(n, 1)
  const radius = ringRadius(n)
  // 한 장이 고리에서 차지하는 각과, 조각 하나의 각 · 폭(현의 길이 + 이음매가 비치지 않게 조금 겹친다)
  const arcDeg = ((CARD_W / radius) * 180) / Math.PI
  const sliceDeg = arcDeg / SLICES
  const sliceW = 2 * radius * Math.tan((sliceDeg * Math.PI) / 360) + 1.2

  // 줄 번호 → 고리 위 자리(이 고리에 없는 줄이면 null)
  const slot = focus == null ? -1 : items.findIndex((it) => it.own === focus)
  const want = slot >= 0 ? slot : null

  // 고른 장면이 바뀌면 — 손을 뗀 때는 잠깐 그 자리에 머문 뒤 다시 돈다
  useEffect(() => {
    if (focus == null && focusRef.current != null) resumeAt.current = performance.now() + RESUME_MS
    focusRef.current = want
  }, [focus, want])

  // 큰 화면 — 다른 장이면 먼저 접고, 비어 있으면 고리가 사라지는 동안 기다렸다 펼친다
  useEffect(() => {
    if (big != null && big !== want) {
      // 끄는 연출은 렌더에서 바로(data-state='out') — 다 끈 뒤 비운다
      const t = window.setTimeout(() => {
        setBig(null)
        setPlayed(false)
        setLiveOn(false)
      }, BIG_CLOSE_MS)
      return () => window.clearTimeout(t)
    }
    // 작업실 클립보드(iframe) 안에서는 이 투영기가 숨는다 — 큰 화면(재생 페이지)은 작업실의 투영기가 띄운다
    if (big == null && want != null && !isInTv()) {
      const t = window.setTimeout(() => setBig(want), BIG_DELAY_MS)
      return () => window.clearTimeout(t)
    }
  }, [want, big])
  useEffect(() => {
    if (big == null) return
    const t = window.setTimeout(() => {
      playedAt.current = performance.now()
      setPlayed(true)
    }, BIG_IN_MS)
    return () => window.clearTimeout(t)
  }, [big])

  // 작업실 안(iframe)에서는 페이지 옆 투영기가 숨는다 — 대신 작업실의 클립보드 앞 투영기가 같은 장면을 띄우게 알린다
  const files = items.map((it) => `${it.file}:${it.own == null ? 0 : 1}`).join(',')
  useEffect(() => {
    if (!isInTv()) return
    const msg: TvHolo = { type: TV_HOLO, items: items.map((it) => ({ file: it.file, slug: it.slug, own: it.own != null })), focus: want }
    window.parent.postMessage(msg, window.location.origin)
    // items 는 매 렌더 새 배열 — 내용(files)이 바뀔 때만 보낸다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [files, focus])

  // 장 묶음이 바뀌면(허브에서 다른 영역) 첫 장을 앞으로 두고 새로 시작한다
  useEffect(() => {
    angle.current = 0
    resumeAt.current = performance.now() + 600
  }, [setKey])

  useEffect(() => {
    const el = root.current
    if (!el || !n) return
    const reduced = reducedMotion()
    let raf = 0
    let last = 0
    let visible = true
    let shown = -1

    const paint = () => {
      const a = angle.current
      if (ring.current) ring.current.style.transform = `translateZ(${-radius}px) rotateY(${a}deg)`
      let best = 0
      let bestF = -2
      for (let i = 0; i < n; i++) {
        const f = Math.cos(((a + i * step) * Math.PI) / 180)
        const c = cards.current[i]
        if (c) {
          c.style.setProperty('--f', f.toFixed(3))
          // 뒤편 장은 빛 틀만 남는다 — 누를 수 없게
          c.style.pointerEvents = f > 0.2 ? '' : 'none'
        }
        if (f > bestF) {
          bestF = f
          best = i
        }
      }
      if (best !== shown) {
        shown = best
        setFront(best)
      }
    }

    const frame = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0
      last = t
      const f = focusRef.current
      if (f != null && f < n) {
        const goal = nearest(angle.current, -f * step)
        angle.current = reduced ? goal : goal + (angle.current - goal) * Math.exp(-SEEK * dt)
      } else if (!reduced && t > resumeAt.current) {
        // 다시 돌 때는 서서히 빨라진다 — 툭 출발하지 않게
        const ramp = Math.min(1, (t - resumeAt.current) / 900)
        angle.current -= SPIN * dt * ramp * ramp * (3 - 2 * ramp)
      }
      paint()
      raf = visible && !document.hidden ? requestAnimationFrame(frame) : 0
    }
    const start = () => {
      if (raf || !visible || document.hidden) return
      last = 0
      raf = requestAnimationFrame(frame)
    }
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting && getComputedStyle(el).display !== 'none'
      if (visible) start()
    })
    io.observe(el)
    const onVis = () => start()
    document.addEventListener('visibilitychange', onVis)
    paint()
    start()
    return () => {
      cancelAnimationFrame(raf)
      io.disconnect()
      document.removeEventListener('visibilitychange', onVis)
    }
  }, [n, step, radius, setKey])

  const cur = items[Math.min(front, n - 1)]
  const bigItem = big != null ? items[big] : null
  const bigState = big === want ? 'in' : 'out'
  // 이름표 — 앞에 선 장면(없으면 기다리는 말)이 바뀌면 앞 글과 겹쳐 200ms 에 바뀐다
  const pad2 = (v: number) => String(v).padStart(2, '0')
  const readout: Readout | null = !n
    ? { idx: null, title: idle }
    : cur
      ? { idx: `${cur.own != null ? `${pad2(cur.own + 1)} / ${pad2(ownCount)}` : related} · ${cur.tag}`, title: cur.title }
      : null
  const readoutSwap = useSwap(readout, readout && `${readout.idx}|${readout.title}`, 200)

  return (
    <aside ref={root} className={styles.holo} data-skill-holo data-picked={want != null || big != null ? '' : undefined} aria-label={label}>
      <div className={styles.stick}>
        <div className={styles.stage}>
          <div className={styles.beam} aria-hidden />
          <div className={styles.pivot}>
            <div key={setKey} className={styles.ring} ref={ring} style={{ transform: `translateZ(${-radius}px)` }}>
              <span
                className={styles.orbit}
                aria-hidden
                style={{ width: radius * 2, height: radius * 2, left: -radius, top: -radius, transform: `translateY(${CARD_H / 2 + 26}px) rotateX(90deg)` }}
              />
              {items.map((it, i) => (
                <Link
                  key={it.file}
                  href={`/s/${it.slug}`}
                  ref={(node) => {
                    cards.current[i] = node
                  }}
                  className={styles.card}
                  data-front={i === front ? '' : undefined}
                  data-borrowed={it.own == null ? '' : undefined}
                  style={{ transform: `rotateY(${i * step}deg)` }}
                  tabIndex={i === front ? 0 : -1}
                  aria-label={it.title}
                >
                  {/* 절곡 화면 — 한 장을 세로 조각으로 꺾어 고리 곡면에 붙인다. 조각마다 같은 사진의 제 몫만 보인다 */}
                  {Array.from({ length: SLICES }, (_, j) => (
                    <span
                      key={j}
                      className={styles.slice}
                      data-edge={j === 0 ? 'l' : j === SLICES - 1 ? 'r' : undefined}
                      style={
                        {
                          width: sliceW,
                          height: CARD_H,
                          marginLeft: -sliceW / 2,
                          marginTop: -CARD_H / 2,
                          transform: `rotateY(${(j - (SLICES - 1) / 2) * sliceDeg}deg) translateZ(${radius}px)`,
                          animationDelay: `${i * 60}ms`,
                          '--src': `url(${stillUrl(it.file, locale)})`,
                          '--bw': `${sliceW * SLICES}px`,
                          '--bx': `${-j * sliceW}px`,
                        } as CSSProperties
                      }
                    />
                  ))}
                </Link>
              ))}
            </div>
          </div>
          {bigItem && (
            <Link
              key={bigItem.file}
              href={`/s/${bigItem.slug}`}
              className={styles.big}
              data-state={bigState}
              data-live={liveOn ? '' : undefined}
              data-tune={played && !liveOn && bigState === 'in' ? '' : undefined}
              aria-label={bigItem.title}
            >
              <span className={styles.bigImg}>
                <span className={styles.bigStill} style={{ backgroundImage: `url(${stillUrl(bigItem.file, locale)})` }} aria-hidden />
                {played && bigState === 'in' && (
                  <iframe
                    className={styles.bigLive}
                    name={TV_FRAME_NAME}
                    src={`/s/${bigItem.slug}?holo`}
                    title={bigItem.title}
                    tabIndex={-1}
                    onLoad={(e) => {
                      const el = e.currentTarget
                      if (!el.src.includes(`/s/${bigItem.slug}`)) return
                      const wait = Math.max(LIVE_SETTLE_MS, MIN_TUNE_MS - (performance.now() - playedAt.current))
                      window.setTimeout(() => setLiveOn(true), wait)
                    }}
                  />
                )}
                <span className={styles.bigNoise} aria-hidden />
                <span className={styles.bigRoll} aria-hidden />
                <span className={styles.bigFilm} aria-hidden />
              </span>
              <span className={styles.bigLine} aria-hidden />
            </Link>
          )}
          <div className={styles.base} aria-hidden>
            <span className={styles.disc} />
            <span className={`${styles.disc} ${styles.disc2}`} />
            <span className={styles.lens} />
          </div>
        </div>
        <p className={styles.readout} aria-live="polite">
          {readoutSwap.prev && (
            <span key={readoutSwap.n - 1} className={styles.readoutText} data-swap="out" aria-hidden>
              <ReadoutText {...readoutSwap.prev} />
            </span>
          )}
          {readoutSwap.cur && (
            <span key={readoutSwap.n} className={styles.readoutText} data-swap={readoutSwap.swapped ? 'in' : undefined}>
              <ReadoutText {...readoutSwap.cur} />
            </span>
          )}
        </p>
      </div>
    </aside>
  )
}

type Readout = { idx: string | null; title: string }

/** 이름표 한 벌 — 번호 · 갈래와 장면 이름(고리가 비었으면 기다리는 말만) */
function ReadoutText({ idx, title }: Readout) {
  if (idx == null) return title
  return (
    <>
      <span className={styles.idx}>{idx}</span>
      <span className={styles.name}>{title}</span>
    </>
  )
}
