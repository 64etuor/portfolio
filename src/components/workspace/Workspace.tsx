'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { SITE } from '@content/site'
import { PROFILE } from '@content/index'
import { useLocale } from '../LocaleProvider'
import { FILM_AFTER_BOOT, TV_BOOTED, TV_CMD, TV_MESSAGE, TV_PAGES, TV_STATE, type TvCommand, type TvExitReason, type TvPages, type TvState } from '@/lib/tv-embed'
import type { DeckKeySpec, HoverTarget, PreviewLabels, WorkspaceEngine, ZoneId } from './engine'
import type { KnobId } from './knobs'
import type { PrintCopy } from '../home3d/draw'
import { KEY_TONE } from '../home3d/theme'
import { LIGHTING } from './theme'
import { DESK_ZONES } from '@/lib/desk/zones'
import { setTheme, useDeskTheme } from '@/lib/desk/theme'
import { takeReturn, type Return } from '@/lib/desk/handoff'
import styles from './Workspace.module.css'

const DIVE_MS = 600
const BLOG = PROFILE.contact.blog

/** 유리 키 판 자리(px) — 넓은 화면은 왼쪽 글자 칸 아래, 폰은 아래 띠. 작은 판(언어)은 오른쪽 위 */
/** 데스크톱의 아래 여유 — 맥 독(자동 숨김 포함)이 창 아래 70px 남짓을 덮는다. 웹에선 독을 알 수 없으니 넓은 화면이면 늘 비워 둔다. */
function dockGap(w: number, h: number) {
  return w >= 760 && h >= 640 ? 78 : 26
}

function deckRects() {
  const w = window.innerWidth
  const h = window.innerHeight
  if (w < 760)
    return {
      narrow: true,
      nav: { x: 12, y: h - 132, w: w - 24, h: 116 },
      util: { x: w - 162, y: 12, w: 150, h: 44 },
    }
  // 판 위쪽에 이름이 새겨져 있으므로 판이 화면 왼쪽 칸 위에서 아래까지 선다
  const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
  const top = clamp(h * 0.035, 18, 36)
  const left = Math.round(Math.min(Math.max(w * 0.3, 380), 560))
  return {
    narrow: false,
    nav: { x: 30, y: top, w: left - 60, h: Math.max(300, h - top - dockGap(w, h) - 70) },
    util: { x: w - 40 - 110, y: 22, w: 110, h: 76 },
  }
}

/**
 * Home — 작업실. 책상 위 컴퓨터 · 이력서, 벽의 간트 차트 · 코르크 보드, 벽에 기댄 클립보드.
 * 메뉴(또는 물건)를 고르면 카메라가 그 물건으로 다가가고, 그 자리에서 실제 페이지가 켜진다.
 *
 * 의미는 HTML 이 쥔다: 이름 · 태그라인 · 메뉴 · 테마/언어는 실제 DOM 이고, 3D 가 실패하면 그대로 링크 목록인
 * 페이지가 된다. 3D 는 그 메뉴를 공간으로 보여 주는 무대다.
 */
export function Workspace() {
  const router = useRouter()
  const { locale, setLocale, t } = useLocale()
  const ko = locale === 'ko'
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const tagRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<WorkspaceEngine | null>(null)
  const leavingRef = useRef(false)
  const theme = useDeskTheme()
  // load: 3D 를 세우는 중(HTML 글자 층은 숨겨 둔다 — 2D 가 먼저 번쩍이지 않게) · 3d: 섰다 · html: WebGL 실패 → HTML 메뉴가 페이지
  const [mode, setMode] = useState<'load' | '3d' | 'html'>('load')
  const ready = mode === '3d'
  const [veil, setVeil] = useState<'off' | 'in' | 'film' | 'dark'>('off')
  const [zone, setZone] = useState<ZoneId | null>(null)
  const [arrived, setArrived] = useState(false)
  const [hover, setHover] = useState<HoverTarget | null>(null)
  const [lit, setLit] = useState<ZoneId | null>(null)
  const [transport, setTransport] = useState<{ on: boolean; paused: boolean }>({
    on: false,
    paused: false,
  })
  const [sound, setSound] = useState(true)
  // 이력서 종이의 장 — 종이(iframe)가 알려 준다. 다가가 섰을 때 종이 옆 화살표로 넘긴다
  const [pages, setPages] = useState<{ at: number; total: number } | null>(null)
  const [paperBox, setPaperBox] = useState<{ left: number; right: number; mid: number } | null>(null)

  const [heroPortfolio, heroItsMe, heroName, heroTagline] = SITE.landing.hero.map((value) => t(value))
  const nav = DESK_ZONES.map((z) => ({
    href: z.href,
    zone: z.id,
    label: t(z.label),
    index: z.index,
    object: t(z.object),
    icon: z.icon,
    tone: z.tone,
  }))
  const navLabel = t(SITE.landing.navigation)
  const deckNav: DeckKeySpec[] = nav.map((item) => ({
    id: item.zone,
    icon: item.icon,
    label: item.label,
    index: item.index,
    tone: item.tone,
  }))
  // 낮 · 밤은 방의 창, 언어는 창 옆 국기 게양대가 맡는다 — 넓은 화면엔 작은 판이 없다.
  // 폰은 창 · 게양대가 화면 밖이라 그 셋을 작은 판 키로 둔다
  const deckUtil: DeckKeySpec[] = [
    {
      id: 'theme',
      icon: theme === 'light' ? 'moon' : 'sun',
      tone: theme === 'light' ? KEY_TONE.moon : KEY_TONE.sun,
      narrowOnly: true,
    },
    { id: 'blog', icon: 'open', tone: KEY_TONE.film, narrowOnly: true },
    {
      id: 'locale',
      icon: 'text',
      text: ko ? 'EN' : 'KO',
      tone: KEY_TONE.locale,
      narrowOnly: true,
    },
  ]
  const deckCopy: PrintCopy = {
    eyebrow: heroPortfolio,
    itsMe: heroItsMe,
    name: heroName,
    tagline: heroTagline,
    domain: SITE.domain,
    navLabel: 'INDEX',
  }
  const labelOf = (z: ZoneId) => nav.find((n) => n.zone === z)
  const labels: PreviewLabels = {
    filmTitle: `${labelOf('computer')?.label ?? 'Portfolio'}.film`,
    filmHint: ko ? '재생' : 'Play',
    ganttTitle: labelOf('poster')?.label ?? 'Projects',
    ganttKicker: ko ? 'Project timeline' : 'Project timeline',
    name: heroName,
    resumeHeading: labelOf('paper')?.label ?? 'Resume',
    skillsHeading: labelOf('clipboard')?.label ?? 'Skills',
  }

  // 어디서 돌아왔나(필름이 끝남 · 페이지의 「작업실」) — 하이드레이션 뒤에만 읽을 수 있는 외부 값
  const returnRef = useRef<Return | null>(null)
  useLayoutEffect(() => {
    returnRef.current = takeReturn()
    if (returnRef.current?.film) setVeil('film')
  }, [])
  const toggleTheme = () => setTheme(latest.current.theme === 'light' ? 'dark' : 'light')
  useEffect(() => {
    if (veil !== 'film') return
    const id = window.setTimeout(() => setVeil('off'), 60)
    return () => window.clearTimeout(id)
  }, [veil])

  const latest = useRef({
    theme,
    labels,
    zone,
    sound,
    nav,
    locale,
    deckNav,
    deckUtil,
    deckCopy,
    setLocale,
    onKnob,
    openFull,
    openPage,
  })
  useLayoutEffect(() => {
    latest.current = {
      theme,
      labels,
      zone,
      sound,
      nav,
      locale,
      deckNav,
      deckUtil,
      deckCopy,
      setLocale,
      onKnob,
      openFull,
      openPage,
    }
  })

  // 필름 상태 → 컴퓨터 다이얼 자리 · 상태 등
  useEffect(() => {
    engineRef.current?.setTransport({ on: transport.on, paused: transport.paused, sound })
  }, [transport, sound, ready])

  function select(z: ZoneId) {
    if (leavingRef.current) return
    engineRef.current?.focus(z)
  }
  function back() {
    engineRef.current?.overview()
  }
  function openFull(override?: string) {
    const z = latest.current.zone
    const engine = engineRef.current
    if (!z || !engine || leavingRef.current) return
    leavingRef.current = true
    const path = override ?? engine.framePath(z)
    // 필름은 검은 화면으로 이어진다 — 방 색으로 덮였다가 검게 바뀌면 끊겨 보인다
    setVeil(z === 'computer' ? 'dark' : 'in')
    Promise.race([engine.dive(z), new Promise((r) => window.setTimeout(r, DIVE_MS + 300))]).then(() => router.push(path))
  }
  /** 방 안의 다른 물건에서 바로 페이지로 — 덮개를 내리고 넘어간다(프린터 옆 전체 이력서) */
  function openPage(path: string) {
    if (leavingRef.current) return
    leavingRef.current = true
    setVeil('in')
    window.setTimeout(() => router.push(path), 380)
  }
  function openBlog() {
    if (BLOG) window.open(BLOG, '_blank', 'noopener,noreferrer')
  }
  function sendFilm(msg: TvCommand) {
    engineRef.current?.frameWindow('computer')?.postMessage(msg, window.location.origin)
  }
  function turnPage(step: 1 | -1) {
    engineRef.current?.frameWindow('paper')?.postMessage({ type: TV_CMD, cmd: 'page', step } satisfies TvCommand, window.location.origin)
  }
  function onKnob(id: KnobId) {
    if (id === 'rewind') sendFilm({ type: TV_CMD, cmd: 'rewind' })
    else if (id === 'play') sendFilm({ type: TV_CMD, cmd: 'toggle-pause' })
    else toggleSound()
  }
  function toggleSound() {
    const next = !latest.current.sound
    setSound(next)
    sendFilm({ type: TV_CMD, cmd: 'volume', v: next ? 0.85 : 0 })
  }

  // 엔진 — three.js 는 이 라우트에서만, 첫 페인트 뒤에 싣는다
  useEffect(() => {
    let disposed = false
    let engine: WorkspaceEngine | null = null
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    ;(async () => {
      try {
        const { createWorkspace } = await import('./engine')
        await Promise.all(["600 16px 'Playfair Display'", "500 16px 'JetBrains Mono'", "600 16px 'JetBrains Mono'"].map((f) => document.fonts?.load(f).catch(() => undefined)))
        if (disposed) return
        const cur = latest.current
        const src = Object.fromEntries(cur.nav.map((n) => [n.zone, n.href])) as Record<ZoneId, string>
        engine = await createWorkspace(canvas, stage, {
          theme: cur.theme,
          reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          labels: cur.labels,
          src,
          start: returnRef.current,
          tag: tagRef.current,
          onHover: (z) => setHover(z),
          onSelect: (z) => select(z),
          onDayNight: toggleTheme,
          onShelf: () => openBlog(),
          onStack: () => latest.current.openPage('/resume'),
          locale: cur.locale,
          onKnob: (id) => latest.current.onKnob(id),
          onFlag: () => latest.current.setLocale(latest.current.locale === 'ko' ? 'en' : 'ko'),
          onDeck: (id) => {
            if (id === 'locale') latest.current.setLocale(latest.current.locale === 'ko' ? 'en' : 'ko')
            else if (id === 'theme') toggleTheme()
            else if (id === 'blog') openBlog()
          },
          deck: { nav: cur.deckNav, util: cur.deckUtil, copy: cur.deckCopy },
          deckRects,
          onZone: (z, done) => {
            setZone(z)
            setArrived(done)
            if (!z || z !== 'computer') setTransport({ on: false, paused: false })
          },
          insets: () => {
            const w = window.innerWidth
            const h = window.innerHeight
            if (w < 760)
              return {
                top: 64,
                bottom: 18,
                left: 10,
                right: 10,
                overviewLeft: 0,
                overviewTop: Math.round(h * 0.25),
                overviewBottom: 150,
              }
            return {
              top: 84,
              bottom: dockGap(w, h) + 40,
              left: 40,
              right: 40,
              overviewLeft: Math.round(Math.min(Math.max(w * 0.3, 360), 560)),
              overviewTop: 64,
              overviewBottom: dockGap(w, h) + 4,
            }
          },
        })
        if (disposed) {
          engine.dispose()
          return
        }
        engineRef.current = engine
        engine.setTheme(latest.current.theme)
        engine.setLabels(latest.current.labels)
        engine.setLocale(latest.current.locale)
        requestAnimationFrame(() => setMode('3d'))
      } catch (err) {
        // WebGL 이 없거나 실패 — HTML 메뉴가 그대로 페이지다
        console.warn('[workspace] fallback to HTML:', err)
        if (!disposed) setMode('html')
      }
    })()
    return () => {
      disposed = true
      engine?.dispose()
      engineRef.current = null
    }
  }, [])

  // 페이지(iframe)와 주고받기 — 끝났다 · 홈으로(필름) / 재생 상태
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin) return
      const data = e.data as { type?: string; reason?: TvExitReason } | TvState | null
      if (data?.type === TV_MESSAGE) engineRef.current?.overview()
      // 필름의 부팅이 화면 속에서 끝났다 — 그대로 크게 보기로 파고들어 다음 장면부터 이어 튼다
      else if (data?.type === TV_BOOTED) {
        if (latest.current.zone === 'computer') latest.current.openFull(`/film?from=${FILM_AFTER_BOOT}`)
      }
      else if (data?.type === TV_PAGES) {
        const p = data as TvPages
        setPages({ at: p.at, total: p.total })
      } else if (data?.type === TV_STATE) {
        const st = data as TvState
        setTransport({ on: st.transport, paused: !!st.paused })
        if (st.transport)
          sendFilm({
            type: TV_CMD,
            cmd: 'volume',
            v: latest.current.sound ? 0.85 : 0,
          })
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && latest.current.zone) engineRef.current?.overview()
      else if (latest.current.zone === 'paper' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        e.preventDefault()
        turnPage(e.key === 'ArrowRight' ? 1 : -1)
      }
    }
    window.addEventListener('message', onMessage)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('message', onMessage)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  // 종이가 화면에서 차지하는 자리 — 화살표를 그 양옆에 둔다(CSS3D iframe 의 변환된 상자)
  const atPaper = zone === 'paper' && arrived
  useEffect(() => {
    if (!atPaper) return
    const measure = () => {
      const el = engineRef.current?.frameWindow('paper')?.frameElement as HTMLElement | null | undefined
      const r = el?.getBoundingClientRect()
      if (r && r.width > 0) setPaperBox({ left: r.left, right: r.right, mid: (r.top + r.bottom) / 2 })
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [atPaper])

  useEffect(() => {
    nav.forEach((item) => router.prefetch(item.href))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router])

  // 테마(사이트 전체 값 — 저장 · html 속성은 desk/theme 이 맡는다) → 방의 빛
  useEffect(() => {
    engineRef.current?.setTheme(theme)
  }, [theme])

  // 언어가 바뀌면 물건 위 인쇄물을 다시 찍는다
  useEffect(() => {
    const cur = latest.current
    engineRef.current?.setLabels(cur.labels)
    engineRef.current?.setDeck(cur.deckNav, cur.deckUtil, cur.deckCopy)
  }, [locale, theme])
  // 게양대의 기 — 언어를 어디서 바꿨든(깃대 · 키 · 메뉴) 내렸다 바꿔 단다
  useEffect(() => {
    engineRef.current?.setLocale(locale)
  }, [locale])

  const L = LIGHTING[theme]
  const active = zone ? nav.find((n) => n.zone === zone) : null
  const lightUp = (z: ZoneId | null) => {
    setLit(z)
    engineRef.current?.highlight(z)
  }
  const tagZone = lit ?? hover
  const tagItem = tagZone && tagZone !== 'window' && tagZone !== 'flag' && tagZone !== 'shelf' && tagZone !== 'stack' ? nav.find((n) => n.zone === tagZone) : null
  const themeLabel = theme === 'light' ? (ko ? '밤으로' : 'Night') : ko ? '낮으로' : 'Day'
  const windowLabel = theme === 'light' ? (ko ? '밤으로' : 'Night') : ko ? '아침으로' : 'Morning'

  return (
    <main
      className={styles.root}
      data-theme={theme}
      data-ready={mode === '3d' ? '1' : mode === 'load' ? 'load' : '0'}
      data-zone={zone ?? ''}
      data-arrived={arrived ? '1' : '0'}
      style={{
        ['--ws-veil' as string]: L.veil,
        ['--ws-ink' as string]: L.ink,
        ['--ws-muted' as string]: L.muted,
        ['--ws-accent' as string]: L.accent,
      }}
    >
      {/* 실제 페이지 층(CSS3D) — 캔버스 뒤. 다가가 서면 이 층의 iframe 이 포인터를 받는다 */}
      <div
        ref={stageRef}
        className={styles.stage}
        onClick={(e) => {
          // 페이지 바깥(방)을 누르면 물러난다
          if (e.target === e.currentTarget && zone && arrived) back()
        }}
      />
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden />

      {/* 물건 위 이름표 */}
      <div ref={tagRef} className={styles.tag} aria-hidden>
        <span className={styles.tagDot} />
        {tagItem && (
          <span className={styles.tagText}>
            <b>{tagItem.index}</b> {tagItem.label}
          </span>
        )}
        {tagZone === 'window' && <span className={styles.tagText}>{windowLabel}</span>}
        {tagZone === 'shelf' && <span className={styles.tagText}>{ko ? '블로그 ↗' : 'Blog ↗'}</span>}
        {tagZone === 'stack' && <span className={styles.tagText}>{ko ? '전체 이력서 ↗' : 'Full résumé ↗'}</span>}
        {tagZone === 'flag' && <span className={styles.tagText}>{ko ? 'English' : '한국어'}</span>}
      </div>

      <div className={styles.ui}>
        {/* JS 가 없으면 3D 도 없다 — 숨겨 둔 HTML 글자 층을 되살린다 */}
        <noscript>
          <style>{'[data-ws-html]{opacity:1!important;pointer-events:auto!important}'}</style>
        </noscript>
        <header className={styles.brand} data-ws-html>
          <p className={styles.eyebrow}>{heroPortfolio}</p>
          <p className={styles.itsMe}>{heroItsMe}</p>
          <h1 className={styles.name}>{heroName}</h1>
          <p className={styles.tagline}>{heroTagline}</p>
        </header>

        <nav className={styles.menu} aria-label={navLabel} data-ws-html>
          <ol>
            {nav.map((item) => (
              <li key={item.href}>
                <a
                  href={item.href}
                  className={styles.menuItem}
                  data-active={zone === item.zone ? '1' : '0'}
                  data-hover={hover === item.zone ? '1' : '0'}
                  aria-current={zone === item.zone ? 'true' : undefined}
                  onClick={(e) => {
                    if (!engineRef.current) return
                    e.preventDefault()
                    select(item.zone)
                  }}
                  onMouseEnter={() => lightUp(item.zone)}
                  onMouseLeave={() => lightUp(null)}
                  onFocus={() => lightUp(item.zone)}
                  onBlur={() => lightUp(null)}
                >
                  <span className={styles.menuIndex}>{item.index}</span>
                  <span className={styles.menuLabel}>{item.label}</span>
                  <span className={styles.menuWhere}>{item.object}</span>
                </a>
              </li>
            ))}
            {BLOG && (
              <li>
                <a href={BLOG} target="_blank" rel="noreferrer" className={styles.menuItem} onFocus={() => setLit(null)}>
                  <span className={styles.menuIndex}>↗</span>
                  <span className={styles.menuLabel}>{t(SITE.footer.blog)}</span>
                  <span className={styles.menuWhere}>{ko ? '책장' : 'Bookshelf'}</span>
                </a>
              </li>
            )}
          </ol>
        </nav>

        <div className={styles.util} data-ws-html>
          <button type="button" className={styles.utilBtn} onClick={toggleTheme} aria-label={themeLabel}>
            {theme === 'light' ? (
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden>
                <path d="M11.8 10.4A5.4 5.4 0 1 1 6.6 2.6a4.3 4.3 0 0 0 5.2 7.8Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
              </svg>
            ) : (
              <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden>
                <circle cx="8" cy="8" r="2.8" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <path
                  d="M8 1.2v1.6M8 13.2v1.6M1.2 8h1.6M13.2 8h1.6M3.2 3.2l1.1 1.1M11.7 11.7l1.1 1.1M3.2 12.8l1.1-1.1M11.7 4.3l1.1-1.1"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                />
              </svg>
            )}
            <span>{themeLabel}</span>
          </button>
          <button type="button" className={styles.utilBtn} onClick={() => setLocale(ko ? 'en' : 'ko')} aria-label={ko ? 'EN — English' : 'KO — 한국어'}>
            {ko ? 'EN' : 'KO'}
          </button>
        </div>

        {/* 다가가 섰을 때의 막대 — 돌아가기 · 지금 보는 것 · (필름) 재생 단추 · 크게 열기 */}
        <div className={styles.bar} aria-hidden={!zone}>
          <button type="button" className={styles.barBtn} onClick={back} tabIndex={zone ? 0 : -1}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              <path d="M9 3.5 4.5 8 9 12.5M5 8h8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {ko ? '작업실' : 'Desk'}
          </button>
          {active && (
            <p className={styles.barTitle}>
              <span className={styles.barIndex}>{active.index}</span>
              {active.label}
              <span className={styles.barWhere}>{active.object}</span>
            </p>
          )}
          <div className={styles.barRight}>
            {zone === 'computer' && (
              // 필름 조작은 컴퓨터 턱의 다이얼이 맡는다 — 여기엔 키보드 · 스크린 리더용 단추만(보이지 않게, 포커스하면 그 다이얼이 밝아진다)
              <div className={styles.srOnly} role="group" aria-label={ko ? '필름 조작' : 'Film controls'}>
                {(
                  [
                    ['rewind', t(SITE.film.previous), !transport.on],
                    ['play', transport.paused ? t(SITE.film.play) : t(SITE.film.pause), !transport.on],
                    ['volume', sound ? t(SITE.film.soundMute) : t(SITE.film.soundUnmute), false],
                  ] as const
                ).map(([id, label, off]) => (
                  <button
                    key={id}
                    type="button"
                    disabled={off}
                    aria-label={label}
                    onFocus={() => engineRef.current?.focusKnob(id)}
                    onBlur={() => engineRef.current?.focusKnob(null)}
                    onClick={() => {
                      engineRef.current?.pressKnob(id)
                      onKnob(id)
                    }}
                  />
                ))}
              </div>
            )}
            <button type="button" className={styles.barBtn} onClick={() => openFull()} tabIndex={zone ? 0 : -1}>
              {ko ? '크게 열기' : 'Open'}
              <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden>
                <path d="M6.5 3.5h6v6M12.5 3.5 4 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        {atPaper && paperBox && pages && pages.total > 1 && (
          <div
            className={styles.pager}
            style={{ ['--pg-l' as string]: `${paperBox.left}px`, ['--pg-r' as string]: `${paperBox.right}px`, ['--pg-y' as string]: `${paperBox.mid}px` }}
          >
            {([-1, 1] as const).map((step) => (
              <button
                key={step}
                type="button"
                className={styles.pagerBtn}
                data-side={step > 0 ? 'right' : 'left'}
                disabled={step > 0 ? pages.at >= pages.total - 1 : pages.at <= 0}
                onClick={() => turnPage(step)}
                aria-label={step > 0 ? (ko ? '다음 장' : 'Next page') : ko ? '앞 장' : 'Previous page'}
                title={step > 0 ? (ko ? '다음 장 (→)' : 'Next page (→)') : ko ? '앞 장 (←)' : 'Previous page (←)'}
              >
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d={step > 0 ? 'M9 5l7 7-7 7' : 'M15 5l-7 7 7 7'} />
                </svg>
                <span className={styles.pagerCount}>
                  {pages.at + 1} / {pages.total}
                </span>
              </button>
            ))}
          </div>
        )}

        <p className={styles.hint} aria-hidden>
          {zone ? (ko ? 'Esc · 뒤로' : 'Esc · Back') : null}
        </p>
      </div>

      <div className={styles.veil} data-state={veil} aria-hidden />
    </main>
  )
}
