'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { SITE } from '@content/site'
import { useLocale } from '../LocaleProvider'
import type { HomeEngine, KeySpec } from './engine'
import { TV_MESSAGE, type TvExitReason } from '@/lib/tv-embed'
import type { KeyIcon, PrintCopy } from './draw'
import { KEY_TONE, THEME_STORAGE_KEY, THEMES, readStoredTheme, type ThemeId } from './theme'
import styles from './Home3D.module.css'

const NAV_ICON: Record<string, Exclude<KeyIcon, 'text' | 'sun' | 'moon' | 'back' | 'open'>> = {
  '/film': 'film',
  '/s/gantt-cpm': 'gantt',
  '/scenes': 'scenes',
  '/skills': 'skills',
  '/resume': 'resume',
}
const LEAVE_MS = 700

/**
 * Home — 풀 3D 초안. 흰 방에 떠 있는 젖빛 수지 판 위에 히어로가 인쇄되어 있고, 내비는 판에 박힌 입체 키다.
 *
 * 3D 는 장식이자 조작면이지만 페이지의 의미는 HTML 이 쥔다: 제목 · 태그라인 · 링크 · 테마/언어 단추는 실제 DOM 으로
 * 먼저 그려지고(LCP · SEO · WebGL 실패 시 그대로 페이지), 3D 가 준비되면 시각적으로만 숨는다. 키보드로 링크에
 * 포커스가 가면 해당 키에 불이 들어온다.
 */
export function Home3D() {
  const router = useRouter()
  const { locale, setLocale, t } = useLocale()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<HomeEngine | null>(null)
  const leavingRef = useRef(false)
  const [theme, setTheme] = useState<ThemeId>('light')
  const [ready, setReady] = useState(false)
  const [veil, setVeil] = useState<'off' | 'in' | 'film'>('off')
  /** 판 뒷면(TV)에 열린 모듈 — 내비 키 href */
  const [moduleId, setModuleId] = useState<string | null>(null)

  const [heroPortfolio, heroItsMe, heroName, heroTagline] = SITE.landing.hero.map((value) => t(value))
  const nav = SITE.landing.nav.map((item, i) => ({ href: item.href, label: t(item.label), index: String(i + 1).padStart(2, '0') }))
  const navLabel = t(SITE.landing.navigation)

  const navSpecs: KeySpec[] = nav.map((item) => ({
    id: item.href,
    icon: NAV_ICON[item.href] ?? 'scenes',
    label: item.label,
    index: item.index,
    tone: KEY_TONE[NAV_ICON[item.href] ?? 'scenes'],
  }))
  const utilSpecs: KeySpec[] = [
    { id: 'theme', icon: theme === 'light' ? 'moon' : 'sun', tone: theme === 'light' ? KEY_TONE.moon : KEY_TONE.sun },
    { id: 'locale', icon: 'text', text: locale === 'ko' ? 'EN' : 'KO', tone: KEY_TONE.locale },
  ]
  const ko = locale === 'ko'
  const moduleKeySpecs: KeySpec[] = [
    { id: 'module:back', icon: 'back', tone: KEY_TONE.locale, label: ko ? '뒤로' : 'Back' },
    { id: 'module:open', icon: 'open', tone: KEY_TONE.film, label: ko ? '크게 보기' : 'Open' },
  ]
  const copy: PrintCopy = {
    eyebrow: heroPortfolio,
    itsMe: heroItsMe,
    name: heroName,
    tagline: heroTagline,
    domain: SITE.domain,
    navLabel: 'INDEX',
  }

  // 저장된 테마 · 필름에서 넘어온 진입
  // 저장소 · html 속성은 하이드레이션 뒤에만 읽을 수 있는 외부 값이다(서버 마크업은 라이트로 고정).
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTheme(readStoredTheme())
    if (document.documentElement.dataset.fromFilm === '1') {
      setVeil('film')
      delete document.documentElement.dataset.fromFilm
    }
  }, [])

  useEffect(() => {
    if (veil !== 'film') return
    const id = window.setTimeout(() => setVeil('off'), 60)
    return () => window.clearTimeout(id)
  }, [veil])

  // 최신 값을 엔진 콜백에서 읽는다
  const latest = useRef({ theme, locale, navSpecs, utilSpecs, copy, moduleId, moduleKeySpecs })
  useLayoutEffect(() => {
    latest.current = { theme, locale, navSpecs, utilSpecs, copy, moduleId, moduleKeySpecs }
  })

  function toggleTheme() {
    const next: ThemeId = latest.current.theme === 'light' ? 'dark' : 'light'
    setTheme(next)
  }
  function toggleLocale() {
    setLocale(latest.current.locale === 'ko' ? 'en' : 'ko')
  }

  function openModule(href: string) {
    const engine = engineRef.current
    const item = nav.find((n) => n.href === href)
    if (!engine || !item) return go(href)
    engine.openModule({
      id: href,
      index: item.index,
      title: item.label,
      sub: href === '/film' ? (ko ? '지금 상영 중' : 'Now playing') : SITE.domain + href,
      tone: KEY_TONE[NAV_ICON[href] ?? 'scenes'],
      src: href,
    })
  }

  function go(href: string) {
    if (leavingRef.current) return
    leavingRef.current = true
    setVeil('in')
    const engine = engineRef.current
    const leave = engine ? engine.leave(href) : Promise.resolve()
    Promise.race([leave, new Promise((r) => window.setTimeout(r, LEAVE_MS + 200))]).then(() => router.push(href))
  }

  const activate = useRef<(id: string) => void>(() => {})
  useLayoutEffect(() => {
    activate.current = (id: string) => {
      if (id === 'theme') toggleTheme()
      else if (id === 'locale') toggleLocale()
      else if (id === 'module:back') engineRef.current?.closeModule()
      else if (id === 'module:open') {
        const m = latest.current.moduleId
        if (m) go(engineRef.current?.modulePath() ?? m)
      } else openModule(id)
    }
  })

  // 엔진 — three.js 는 이 라우트에서만, 그것도 첫 페인트 뒤에 싣는다
  useEffect(() => {
    let disposed = false
    let engine: HomeEngine | null = null
    const canvas = canvasRef.current
    if (!canvas) return
    ;(async () => {
      try {
        const [{ createHomeEngine }, { loadFonts }] = await Promise.all([import('./engine'), import('./draw')])
        await loadFonts()
        if (disposed) return
        const cur = latest.current
        engine = await createHomeEngine(canvas, {
          theme: cur.theme,
          reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
          nav: cur.navSpecs,
          util: cur.utilSpecs,
          copy: cur.copy,
          onActivate: (id) => activate.current(id),
          onModule: (id) => setModuleId(id),
          moduleKeys: cur.moduleKeySpecs,
          stage: stageRef.current,
        })
        if (disposed) {
          engine.dispose()
          return
        }
        engineRef.current = engine
        // 엔진이 만들어지는 사이 바뀐 값 반영
        const now = latest.current
        engine.setTheme(now.theme)
        engine.setContent(now.navSpecs, now.utilSpecs, now.copy)
        requestAnimationFrame(() => setReady(true))
      } catch (err) {
        // WebGL 이 없거나 실패 — HTML 홈이 그대로 페이지다
        console.warn('[home3d] fallback to HTML:', err)
      }
    })()
    return () => {
      disposed = true
      engine?.dispose()
      engineRef.current = null
    }
  }, [])

  // TV 안의 페이지가 「끝났다 · 홈으로」를 알리면 판을 되돌린다
  useEffect(() => {
    function onMessage(e: MessageEvent) {
      if (e.origin !== window.location.origin) return
      const data = e.data as { type?: string; reason?: TvExitReason } | null
      if (data?.type !== TV_MESSAGE) return
      engineRef.current?.closeModule(data.reason === 'film-end')
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === 'Escape' && latest.current.moduleId) engineRef.current?.closeModule()
    }
    window.addEventListener('message', onMessage)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('message', onMessage)
      window.removeEventListener('keydown', onKey)
    }
  }, [])

  useEffect(() => {
    nav.forEach((item) => router.prefetch(item.href))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [router])

  // 테마: 저장 · html 속성 · 엔진
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme)
    } catch {
      /* storage blocked */
    }
    engineRef.current?.setTheme(theme)
  }, [theme])

  // 글자 · 라벨이 바뀌면 다시 찍는다(언어 · 테마 아이콘)
  const contentKey = `${locale}|${theme}`
  useEffect(() => {
    const cur = latest.current
    engineRef.current?.setContent(cur.navSpecs, cur.utilSpecs, cur.copy)
  }, [contentKey])

  const themeLabel = theme === 'light' ? (locale === 'ko' ? '다크 테마로' : 'Switch to dark theme') : locale === 'ko' ? '라이트 테마로' : 'Switch to light theme'

  return (
    <main
      className={styles.root}
      data-theme={theme}
      data-ready={ready ? '1' : '0'}
      data-module={moduleId ? '1' : '0'}
      style={{ ['--veil' as string]: THEMES[theme].veil }}
    >
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden />
      {/* 판이 놓일 자리 — 엔진이 이 상자에 맞춰 판 크기를 정한다 */}
      <div ref={stageRef} className={styles.stage} aria-hidden />

      {/* 의미 · 접근성 레이어. 히어로 글자는 그대로 화면의 글자가 되고, 링크 · 단추는 3D 가 준비되면 눈에서만
          사라진다(포커스는 그대로 가서 해당 유리 키에 불이 들어온다). */}
      <div className={styles.doc}>
        <div className={styles.util}>
          <button type="button" className={styles.utilBtn} onClick={toggleTheme} aria-label={themeLabel} onFocus={() => engineRef.current?.setFocus('theme')} onBlur={() => engineRef.current?.setFocus(null)}>
            {theme === 'light' ? '☾' : '☀'}
          </button>
          <button
            type="button"
            className={styles.utilBtn}
            onClick={toggleLocale}
            aria-label={locale === 'ko' ? 'EN — English' : 'KO — 한국어'}
            onFocus={() => engineRef.current?.setFocus('locale')}
            onBlur={() => engineRef.current?.setFocus(null)}
          >
            {locale === 'ko' ? 'EN' : 'KO'}
          </button>
        </div>
        <div className={styles.hero}>
          <p className={styles.eyebrow}>{heroPortfolio}</p>
          <p className={styles.itsMe}>{heroItsMe}</p>
          <h1 className={styles.name}>{heroName}</h1>
          <p className={styles.tagline}>{heroTagline}</p>
          <p className={styles.hint} aria-hidden>
            <span className={styles.hintRule} />
            {ko ? '유리 키를 누르면 판이 돌아 화면이 켜집니다' : 'Press a glass key — the plate turns and the screen comes on'}
          </p>
          <nav className={styles.nav} aria-label={navLabel}>
            {nav.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className={styles.navLink}
                onClick={(e) => {
                  e.preventDefault()
                  openModule(item.href)
                }}
                onFocus={() => engineRef.current?.setFocus(item.href)}
                onBlur={() => engineRef.current?.setFocus(null)}
              >
                <span className={styles.navIndex}>{item.index}</span>
                {item.label}
              </a>
            ))}
          </nav>
          {moduleId && (
            <div className={styles.moduleCtl}>
              <button type="button" className={styles.utilBtn} onClick={() => engineRef.current?.closeModule()} onFocus={() => engineRef.current?.setFocus('module:back')} onBlur={() => engineRef.current?.setFocus(null)}>
                {ko ? '뒤로' : 'Back'}
              </button>
              <button type="button" className={styles.utilBtn} onClick={() => go(engineRef.current?.modulePath() ?? moduleId)} onFocus={() => engineRef.current?.setFocus('module:open')} onBlur={() => engineRef.current?.setFocus(null)}>
                {ko ? '크게 보기' : 'Open'}
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={styles.veil} data-state={veil} aria-hidden />
    </main>
  )
}
