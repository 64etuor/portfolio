'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import { createPortal } from 'react-dom'
import { useRouter } from 'next/navigation'
import { SITE } from '@content/site'
import { PROFILE } from '@content/index'
import { useLocale } from '../LocaleProvider'
import { TV_CMD, type TvCommand } from '@/lib/tv-embed'
import type { HoverTarget, Popup, WorkspaceEngine, WorkspaceOptions, ZoneId } from './engine'
import { canPark, heavyRoute, park, takeParked } from './parked'
import { BgmMute } from '../desk/BgmMute'
import { ThemeToggle } from '../desk/ThemeToggle'
import { LocaleSwitcher } from '../LocaleSwitcher'
import { deskContent, FRAME_PATHS, syncPrint, type DeskContent } from './desk-content'
import { fetchWeather, weatherOverride } from './weather'
import { DESK_ZONES, isZoneId } from '@/lib/desk/zones'
import { DESK_COPY } from '@/lib/desk/copy'
import type { LocalizedString } from '@/i18n/content'
import { setTheme, useDeskTheme } from '@/lib/desk/theme'
import { takeReturn, type Return } from '@/lib/desk/handoff'
import { deskEntry, markWelcomed, type DeskEntry } from '@/lib/desk/entry'
import { holdBackdrop, holdHandoff, keepHandoff, releaseHandoff, rideHandoff } from '@/lib/desk/page-handoff'
import { useFrameBox, useFrameBridge } from './hooks'
import { usePresence, useSwap } from '@/lib/motion'
import { attachOpeningSteam, isOpeningCapture, openingBase, openingBucket, openingFile } from '@/lib/desk/opening'
import { OPENING_GEOMETRY } from '@/lib/desk/opening-geometry'
import { BUCKETS, bootMarkPending, createPour, leanOpeningDom, pctRect, prepourVars, steamTimeAt, takeBootMark, themed, unleanOpeningVideos, type Pour } from './opening'
import { clipBackLayout, deckRects, insets, pageRect } from './layout'
import { Eq, MARK_IDS, MarkIcon, NOTE_KINDS, Note } from './icons'
import { BusinessCard } from './contact'
import { SitesPanel } from './SitesPanel'
import { DECK_BACK_MS } from './engine/timing'
import { DESK_SITES } from '@/lib/desk/sites'
import { loadKoMono, printText } from './print-fonts'
import { installBootDebug } from './bootDebug'
import styles from './Workspace.module.css'

const DIVE_MS = 600
const BLOG = PROFILE.contact.blog

/**
 * Home — 작업실. 책상 위 컴퓨터 · 이력서, 벽의 간트 차트 · 코르크 보드, 벽에 기댄 클립보드.
 * 메뉴(또는 물건)를 고르면 카메라가 그 물건으로 다가가고, 그 자리에서 실제 페이지가 켜진다.
 *
 * 의미는 HTML 이 쥔다: 이름 · 태그라인 · 메뉴 · 테마/언어는 실제 DOM 이고, 3D 가 실패하면 그대로 링크 목록인
 * 페이지가 된다. 3D 는 그 메뉴를 공간으로 보여 주는 무대다.
 */

/** 방이 다 서기를 기다리는 최대 시간(ms, 이 화면을 연 때부터) — 그 전엔 첫 화면(커피 오프닝)을 그대로 둔다.
 *  넘기면 다 데우지 못했어도 3D 를 연다 — 단 방(실사 재질 또는 그 대신의 캔버스 결)은 다 지어진 뒤에. 사진마다 받는 시한이 따로 있어
 *  걸린 요청 하나가 방을 붙잡지 않는다(room/kit PHOTO_TIMEOUT_MS) */
const READY_MAX_MS = 25000

const wait = (ms: number) => new Promise((r) => window.setTimeout(r, ms))
/** 카메라가 물러나기 시작해 HTML 이름 · 메뉴가 판으로 넘어가는 동안(ms) — 이름 · 메뉴가 다 스러진 뒤(Workspace.module.css) */
const DECK_MS = 1300
/** 가득 차기 이만큼(ms) 전에 김이 피어오르기 시작한다 */
const BLOOM_LEAD_MS = 140
/** 첫 화면이 캔버스로 스미기 시작해 카메라가 물러나기까지(ms) — 스미는 중(.opening opacity 0.55s)에 물러나기 시작한다 */
const OUT_MS = 470
/** 첫 화면이 다 걷히기까지(ms, .opening opacity 0.55s 뒤) — 움직임 줄이기 · HTML 로 떨어질 때 */
const OUT_DONE_MS = 650
/** 링크로 왔을 때 첫 화면 그림이 풀리길 기다리는 최대 시간(ms) — 넘기면 바탕 색 위에 잔이 늦게라도 뜬다 */
const FADE_MAX_MS = 1500

const DrawingCatalog = dynamic(() => import('./catalog/DrawingCatalog'), { ssr: false })
// 전화기 메모지 — 한글 손글씨 글꼴과 함께, 전화기를 들 때 싣는다
const PhoneMessage = dynamic(() => import('./PhoneMessage'), { ssr: false })

/** 필름 끝에서 넘어오는 중인가(html[data-from-film] — takeReturn 이 읽고 지운다) */
const fromFilmNow = () => typeof document !== 'undefined' && document.documentElement.dataset.fromFilm === '1'
/**
 * 첫 렌더의 길(lib/desk/entry.ts) — 하드 로드는 서버 HTML(첫 화면)과 같게 그려야 하니(하이드레이션) welcome 으로 두고,
 * 레이아웃 이펙트(첫 페인트 전)에서 고친다. 새로 고침의 revisit 은 그 사이를 부트 스크립트(html[data-desk-entry])가 가린다
 */
const initialEntry = (): DeskEntry => (typeof window === 'undefined' || bootMarkPending() ? 'welcome' : deskEntry())
const reducedNow = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** 물건 위 이름표(호버)의 말 — 지금 언어로(메뉴 단추 · 위 막대의 영어 이름과 따로) */
const ZONE_TAG: Record<ZoneId, LocalizedString> = {
  computer: DESK_COPY.tagComputer,
  poster: DESK_COPY.tagPoster,
  board: DESK_COPY.tagBoard,
  clipboard: DESK_COPY.tagClipboard,
  paper: DESK_COPY.tagPaper,
}

// 터치 브라우저는 손을 뗀 뒤에야 :active를 적용하기도 한다.
function touchTip(event: React.PointerEvent<HTMLElement>) {
  if (event.pointerType === 'mouse' || !(event.target instanceof Element)) return
  event.target.closest('[data-tip]')?.toggleAttribute('data-pressed', event.type === 'pointerdown')
}

/** 시화 판독면에서 탁상시계 몸체 자리를 오려 낸다 — 아래 캔버스의 시계가 액자 앞에 그대로 보인다(확대하면 판독면 전체) */
function coverClock(f: HTMLDivElement | null, d: HTMLDialogElement | null, engine: WorkspaceEngine | null, zoom: number) {
  if (!f) return
  const c = zoom === 1 && d?.dataset.arrived ? engine?.poemCover() : null
  const fr = f.getBoundingClientRect()
  if (!c || c.t >= fr.bottom || c.r <= fr.left || c.l >= fr.right) {
    f.style.clipPath = ''
    return
  }
  const l = c.l - fr.left
  const r = c.r - fr.left
  const t = c.t - fr.top
  const b = c.b - fr.top
  const k = Math.min(c.radius, (r - l) / 2)
  const n = (v: number) => v.toFixed(1)
  f.style.clipPath =
    `path(evenodd, "M-99 -99H${n(fr.width + 99)}V${n(fr.height + 99)}H-99Z` +
    `M${n(l + k)} ${n(t)}H${n(r - k)}A${n(k)} ${n(k)} 0 0 1 ${n(r)} ${n(t + k)}V${n(b)}H${n(l)}V${n(t + k)}A${n(k)} ${n(k)} 0 0 1 ${n(l + k)} ${n(t)}Z")`
}

export function Workspace({ children }: { children: React.ReactNode }) {
  const poem = useRef<HTMLDialogElement>(null)
  const [zoom, setZoom] = useState(1)
  const poemFrame = useRef<HTMLDivElement>(null)
  useEffect(() => {
    // 판의 폭 전환(0.24s) · 창 크기에 맞춘 카메라가 다 선 뒤에 다시 잰다
    let timer = 0
    const run = () => {
      window.clearTimeout(timer)
      const cover = () => coverClock(poemFrame.current, poem.current, engineRef.current, zoom)
      cover()
      timer = window.setTimeout(cover, 400)
    }
    run()
    window.addEventListener('resize', run)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('resize', run)
    }
  }, [zoom])
  function openPoem() {
    const d = poem.current!
    d.showModal()
    d.scrollTop = 0
    d.scrollLeft = 0
    engineRef.current?.viewPoem(() => {
      if (!d.open) return
      d.dataset.arrived = '1'
      requestAnimationFrame(() => coverClock(poemFrame.current, d, engineRef.current, 1))
    })
  }
  // 스크래치 노트 — 누르면 카메라가 노트를 내려다보고, 다 오면 옆 화면이 선다. 닫으면 화면이 스러지는 동안 카메라가 물러난다
  const [sitesOpen, setSitesOpen] = useState(false)
  const [noteArrived, setNoteArrived] = useState(false)
  function openSites() {
    setSitesOpen(true)
    setNoteArrived(false)
    engineRef.current?.viewNote(() => setNoteArrived(true))
  }
  function closeSites() {
    markReturning()
    setSitesOpen(false)
    setNoteArrived(false)
    engineRef.current?.viewNote()
  }
  function magnify(step: number) {
    setZoom((z) => Math.max(1, Math.min(3, z + step)))
  }
  const router = useRouter()
  const { locale, setLocale, t } = useLocale()
  const ko = locale === 'ko'
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const tagRef = useRef<HTMLDivElement>(null)
  const notesRef = useRef<HTMLDivElement>(null)
  const contactRef = useRef<HTMLDivElement>(null)
  const namecardRef = useRef<HTMLDivElement>(null)
  const marksRef = useRef<HTMLDivElement>(null)
  const engineRef = useRef<WorkspaceEngine | null>(null)
  const leavingRef = useRef(false)
  const theme = useDeskTheme()
  // load: 3D 를 세우는 중(HTML 글자 층은 숨겨 둔다 — 2D 가 먼저 번쩍이지 않게) · 3d: 섰다 · html: WebGL 실패 → HTML 메뉴가 페이지
  const [mode, setMode] = useState<'load' | '3d' | 'html'>('load')
  /** 작업실에 든 길 — 첫 렌더에 한 번 정하고, 하드 로드면 레이아웃 이펙트에서 고친다(lib/desk/entry.ts) */
  const [entry0] = useState(initialEntry)
  const entryRef = useRef<DeskEntry>(entry0)
  // 첫 프레임부터 덮는다 — 필름 끝에서 넘어오면 검은 덮개, 다시 들어오면(revisit) 방 색 덮개. 레이아웃 이펙트에서 씌우면
  // 아래가 한 프레임 번쩍인다(하드 로드는 서버와 같게 두고, 그 사이는 부트 스크립트 표시가 CSS 로 덮는다)
  const [veil, setVeil] = useState<'off' | 'in' | 'film' | 'dark' | 'boot'>(() => (fromFilmNow() ? 'film' : entry0 === 'revisit' ? 'boot' : 'off'))
  const [zone, setZone] = useState<ZoneId | null>(null)
  // 물건 · 노트 · 시화에서 막 물러나는 중 — 이름 · 메뉴는 카메라가 반쯤 물러난 뒤에 돌아온다(엔진 판의 DECK_BACK_MS 와 같은 때).
  // 클로즈업 위로 글이 먼저 떠 겹쳐 보이지 않게
  const [returning, setReturning] = useState(false)
  const returnTimer = useRef(0)
  const markReturning = () => {
    window.clearTimeout(returnTimer.current)
    setReturning(true)
    returnTimer.current = window.setTimeout(() => setReturning(false), DECK_BACK_MS)
  }
  useEffect(() => () => window.clearTimeout(returnTimer.current), [])
  const [arrived, setArrived] = useState(false)
  const [hover, setHover] = useState<HoverTarget | null>(null)
  const [catalog, setCatalog] = useState<'mumu' | 'organizer' | null>()
  /** 책장 위 턴테이블이 돌고 있다(이름표의 말) */
  const [musicOn, setMusicOn] = useState(false)
  // 전화기 옆 연락 카드 — 전화기를 누르면 열린다
  // 펼친 카드 — 전화기 옆 연락 카드(phone) · 꽂이에서 뽑은 명함(card). 한 번에 하나만
  const [popup, setPopup] = useState<Popup | null>(null)
  const contactOn = popup === 'phone'
  const cardOn = popup === 'card'
  /** 엔진 콜백이 부를 최신 손잡이 — 전화기 누르기 · 지금 포인터 아래 */
  const phoneCb = useRef<{ toggle: (p: Popup) => void; hover: HoverTarget | null }>({ toggle: () => {}, hover: null })
  const [lit, setLit] = useState<ZoneId | null>(null)
  // 이력서 종이의 장 — 종이(iframe)가 알려 준다. 다가가 섰을 때 종이 옆 화살표로 넘긴다
  const [pages, setPages] = useState<{ at: number; total: number } | null>(null)
  /** 클립보드의 장(스킬 영역)에 점검표로 돌아갈 길이 있다 — 집게 왼쪽에 이전 단추 */
  const [canBack, setCanBack] = useState<Window | null>(null)

  const content = deskContent(locale, theme, Boolean(BLOG))
  const { nav, deck, nextLocale } = content
  const [welcomeSite, welcomeHi, welcomeLine] = SITE.landing.welcome.map((value) => t(value))
  const navLabel = t(SITE.landing.navigation)

  // 어디서 돌아왔나(필름이 끝남 · 페이지의 「작업실」) — 하이드레이션 뒤에만 읽을 수 있는 외부 값
  const returnRef = useRef<Return | null>(null)
  // 첫 화면(커피 오프닝)은 welcome 에서만 — 그 밖의 길은 덮개 · 떠 둔 페이지 화면 밑에서 캔버스가 바로 선다
  const [covered, setCovered] = useState(entry0 !== 'welcome')
  /** 첫 화면 — on: 잔이 차오름 · bloom: 가득 차 김이 한 번 피어오름 · out: 같은 구도의 3D 캔버스로 스미며 걷힘 ·
   *  deck: 카메라가 물러나며 HTML 이름 · 메뉴가 스러지고 유리 키 판이 넘겨받음 · off: 없음 */
  const [opening, setOpening] = useState<'on' | 'bloom' | 'out' | 'deck' | 'off'>(() => (entry0 === 'welcome' ? 'on' : 'off'))
  const openingRef = useRef<HTMLDivElement>(null)
  const pourRef = useRef<Pour | null>(null)
  /** 방이 손에 들어왔다 — 첫 화면이 있으면 카메라가 물러나기 시작한 뒤(play), 없으면 3D 가 선 뒤. 그 전엔 메뉴는 보통 링크,
   *  방의 물건 · 키는 누르지 않는다(물러나기 전에 다가가면 시작 비행이 그 비행을 덮어쓴다) */
  const [live, setLive] = useState(false)
  const liveRef = useRef(false)
  function goLive(eng: WorkspaceEngine) {
    // 방이 한 번 손에 들어왔다 — 이 탭에선 다시 첫 화면(웰컴 드링크)을 띄우지 않는다
    markWelcomed()
    eng.play()
    liveRef.current = true
    setLive(true)
    if (window.location.hash === '#scenes') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search)
      eng.focus('board')
    }
  }
  useLayoutEffect(() => {
    // 길을 정한다 — 돌아온 물건 · 필름 표시를 지우기(takeReturn) 전에. 부트 스크립트의 표시(새로 고침의 revisit)는 덮개가 걷힐 때 지운다 —
    // 하이드레이션 중의 상태 갱신은 한참(수백 ms) 늦게 그려질 수 있어, 여기서 지우면 그 사이 첫 화면이 비친다
    const hard = takeBootMark()
    const entry = deskEntry()
    // 표시는 revisit 의 덮개만을 위한 것 — 다른 길(돌아오는 길이 이겼다)이면 바로 지운다. 남겨 두면 덮개가 걷히지 않는다
    if (entry !== 'revisit') delete document.documentElement.dataset.deskEntry
    const drawn = entryRef.current
    entryRef.current = entry
    returnRef.current = takeReturn()
    if (entry !== 'welcome') {
      // 클라이언트 이동이면 첫 렌더가 이미 이 길로 그렸다. 하드 로드(하이드레이션)만 서버 HTML(첫 화면)을 여기서 고친다 — 첫 페인트 전
      if (drawn !== entry) {
        setCovered(true)
        setOpening('off')
        setVeil(returnRef.current?.film ? 'film' : entry === 'revisit' ? 'boot' : 'off')
      }
      return
    }
    const el = openingRef.current
    if (!el) return
    // 잔 채우기를 넘겨받는다(첫 페인트부터 CSS 가 붓고 있었다). 하드 로드가 아니면(다른 페이지에서 링크로) 부트 스크립트가 그림을 미리 받지도,
    // 김 영상을 걸지도 않았다 — 그림은 풀릴 때까지 바탕 색으로 두었다가 스미게 하고(덜 받은 판이 툭 뜨지 않게), 김은 여기서 건다
    const reduced = reducedNow()
    pourRef.current = createPour(el, reduced, hard)
    const theme = () => (document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light')
    const bucket = () => {
      const r = el.getBoundingClientRect()
      return openingBucket(r.width || window.innerWidth, r.height || window.innerHeight)
    }
    let fadeTimer = 0
    if (!hard) {
      el.dataset.fade = 'wait'
      const b = bucket()
      const show = () => {
        window.clearTimeout(fadeTimer)
        if (el.dataset.fade === 'wait') el.dataset.fade = 'in'
      }
      Promise.all(
        (['plate', 'lip', 'liquid'] as const).map((k) => {
          const img = new Image()
          img.src = openingFile(theme(), b, k)
          return img.decode().catch(() => undefined)
        }),
      ).then(show)
      fadeTimer = window.setTimeout(show, FADE_MAX_MS)
    }
    // 보이는 칸의 김 — 화면을 돌리거나 창 크기가 바뀌어 다른 칸이 보이게 되면 그 칸에도 건다
    const steam = () => {
      if (reduced) return
      const b = bucket()
      const v = el.querySelector<HTMLVideoElement>(`video[data-steam="${b}"]`)
      if (v) attachOpeningSteam(v, openingBase(theme(), b))
    }
    steam()
    window.addEventListener('resize', steam)
    return () => {
      window.clearTimeout(fadeTimer)
      window.removeEventListener('resize', steam)
      pourRef.current?.dispose()
      pourRef.current = null
    }
  }, [])
  // 방이 서기 전에 떠나도(뒤로 가기) 부트 스크립트 표시를 남기지 않는다 — 남으면 다음 작업실의 덮개가 걷히지 않는다
  useLayoutEffect(
    () => () => {
      delete document.documentElement.dataset.deskEntry
    },
    [],
  )
  const toggleTheme = () => setTheme(latest.current.content.nextTheme)
  // 필름 끝의 검은 화면 · 다시 들어올 때의 방 색 덮개는 방이 서고 나서 걷는다 — 먼저 걷으면 데워지는 동안의 빈 화면이 비친다
  useEffect(() => {
    if ((veil !== 'film' && veil !== 'boot') || mode === 'load') return
    const id = window.setTimeout(() => {
      delete document.documentElement.dataset.deskEntry
      setVeil('off')
    }, 60)
    return () => window.clearTimeout(id)
  }, [veil, mode])

  function select(z: ZoneId) {
    if (leavingRef.current || !liveRef.current) return
    engineRef.current?.focus(z)
  }
  function back() {
    engineRef.current?.overview()
  }
  function veilColor() {
    const el = stageRef.current
    return el ? getComputedStyle(el).getPropertyValue('--ws-veil').trim() || '#e7e1d6' : '#e7e1d6'
  }
  function holdVeil() {
    holdHandoff(document.createElement('div'), 'veil', veilColor())
  }
  /** 이미 화면을 꽉 덮은 채 섰다(종이) — 다시 파고들 것 없이 덮개만 내리고 페이지로 */
  function enterFull(z: ZoneId) {
    const engine = engineRef.current
    if (!engine || leavingRef.current) return
    leavingRef.current = true
    // 3D 종이가 페이지의 종이와 같은 자리 · 같은 크기로 섰다 — 그 화면을 그대로 얹고 넘어가 밑에서 페이지가 떠오르게 한다
    // 바탕은 종이만 숨긴 같은 화면으로 깔아 두고(배경이 바뀌지 않게), 위엔 종이까지 든 화면을 얹어 종이만 실물로 스미게 한다
    const path = engine.framePath(z)
    holdBackdrop(engine.snapshot({ withoutPaper: true }), new URL(path, window.location.origin).pathname)
    holdHandoff(engine.snapshot(), 'shot', veilColor())
    router.push(path)
  }
  function openFull(override?: string) {
    const z = latest.current.zone
    const engine = engineRef.current
    if (!z || z === 'clipboard' || !engine || leavingRef.current) return
    leavingRef.current = true
    const path = override ?? engine.framePath(z)
    // 필름은 검은 화면으로 이어진다 — 방 색으로 덮였다가 검게 바뀌면 끊겨 보인다
    setVeil(z === 'computer' ? 'dark' : 'in')
    Promise.race([engine.dive(z), new Promise((r) => window.setTimeout(r, DIVE_MS + 300))]).then(() => {
      // 필름은 검은 화면 그대로 이어진다. 나머지는 덮개를 body 로 옮겨 두고 넘어가 새 페이지 위에서 걷는다(덮개 → 바탕이 툭 바뀌지 않게)
      if (z !== 'computer') holdVeil()
      // 브라우저 뒤로 가기로 돌아오면 사진을 골랐던 보드 앞에 선다.
      if (z === 'board' && override) window.history.replaceState(null, '', '#scenes')
      router.push(path)
    })
  }
  /** 방 안의 다른 물건에서 바로 페이지로 — 덮개를 내리고 넘어간다(프린터 옆 전체 이력서) */
  function openPage(path: string) {
    if (leavingRef.current) return
    leavingRef.current = true
    setVeil('in')
    window.setTimeout(() => {
      holdVeil()
      router.push(path)
    }, 380)
  }
  function openBlog() {
    if (BLOG) window.open(BLOG, '_blank', 'noopener,noreferrer')
  }

  const current = { content, zone, setLocale, openFull, enterFull, openPage }
  const latest = useRef(current)
  useLayoutEffect(() => {
    latest.current = current
  })
  function toggleLocale() {
    latest.current.setLocale(latest.current.content.nextLocale)
  }
  function clipBack() {
    engineRef.current?.frameWindow('clipboard')?.postMessage({ type: TV_CMD, cmd: 'back' } satisfies TvCommand, window.location.origin)
  }
  function turnPage(step: 1 | -1) {
    engineRef.current?.frameWindow('paper')?.postMessage({ type: TV_CMD, cmd: 'page', step } satisfies TvCommand, window.location.origin)
  }

  // 실기 진단(?boot-debug) — 엔진보다 먼저 기록을 시작한다
  useEffect(() => installBootDebug() ?? undefined, [])

  // 복구된 GPU에는 기존 환경 맵과 렌더 타깃의 내용이 없다. 같은 캔버스에서 방을 다시 준비한다.
  const [contextLost, setContextLost] = useState(false)
  const rootRef = useRef<HTMLElement>(null)
  /** GPU 를 잃었다 — 떠날 때 그 엔진을 멈춰 두지 않는다(엔진 이펙트가 다시 돌 때 내린다) */
  const lostRef = useRef(false)
  /** 다시 꽂은 앞 작업실의 캔버스를 잃었다 — 그 엔진은 치우고 이 작업실의 캔버스에 새로 짓는다(잃은 캔버스의 복구는 기다리지 않는다) */
  const [rebuild, setRebuild] = useState(0)
  useEffect(() => {
    // 캔버스는 이 작업실의 것이거나, 멈춰 두었다가 다시 꽂은 앞 작업실의 것이다 — 둘 다 받게 뿌리에서 잡는다(이 이벤트는 거품이 없다)
    const root = rootRef.current!
    function lost(event: Event) {
      // 방의 캔버스만 — 도면 카탈로그 같은 다른 WebGL 캔버스의 손실은 그쪽이 맡는다
      const own = event.target === canvasRef.current
      const adopted = !own && event.target === engineRef.current?.canvas
      if (!own && !adopted) return
      event.preventDefault()
      lostRef.current = true
      liveRef.current = false
      setLive(false)
      poem.current?.close()
      setSitesOpen(false)
      setNoteArrived(false)
      if (own) setContextLost(true)
      else setRebuild((n) => n + 1)
      setMode('html')
      setOpening('off')
      setCovered(false)
      setVeil('off')
      setZone(null)
      setArrived(false)
      setPopup(null)
      setHover(null)
      pourRef.current?.dispose()
      pourRef.current = null
      entryRef.current = 'revisit'
      returnRef.current = null
    }
    function restored(event: Event) {
      if (event.target === canvasRef.current) setContextLost(false)
    }
    root.addEventListener('webglcontextlost', lost, true)
    root.addEventListener('webglcontextrestored', restored, true)
    return () => {
      root.removeEventListener('webglcontextlost', lost, true)
      root.removeEventListener('webglcontextrestored', restored, true)
    }
  }, [])

  // 엔진 — three.js 는 이 라우트에서만, 첫 페인트 뒤에 싣는다
  useEffect(() => {
    if (contextLost) return
    // 앞 회차의 정리(멈춰 두지 않고 치움)가 끝났다 — 이제 새로 짓는 엔진은 멀쩡하다
    lostRef.current = false
    let disposed = false
    let engine: WorkspaceEngine | null = null
    const canvas = canvasRef.current
    const stage = stageRef.current
    if (!canvas || !stage) return
    // 시한은 지금부터 — 엔진을 싣고 만드는 시간도 기다린 시간이다
    let capTimer = 0
    const cap = new Promise<void>((r) => (capTimer = window.setTimeout(r, READY_MAX_MS)))
    // 페이지에서 돌아오며 얹어 둔 화면은 이 작업실이 맡는다 — 방이 그려진 뒤(또는 시한 · 실패 · 떠날 때) 걷는다.
    // 얹은 쪽의 안전 시한이 먼저 와 아직 비어 있는 캔버스가 드러나지 않게
    const keeping = document.documentElement.dataset.deskHandoff === 'shot'
    if (keeping) keepHandoff()
    /** 얹은 화면을 물건에 태우는 중이면 그만두는 손잡이(떠날 때 그 화면을 남기지 않게) */
    let unride = () => {}
    /** 방이 손에 들어왔다 — 떠날 때 치우지 않고 멈춰 둘 수 있다 */
    let parkable = false
    const live = (eng: WorkspaceEngine) => {
      parkable = true
      goLive(eng)
    }
    const options = (): WorkspaceOptions => {
      const cur = latest.current.content
      return {
        theme: cur.theme,
        reducedMotion: reducedNow(),
        labels: cur.labels,
        src: FRAME_PATHS,
        start: returnRef.current,
        intro: entryRef.current === 'welcome' ? 'mug' : 'none',
        tag: tagRef.current,
        notes: notesRef.current,
        contact: contactRef.current,
        namecard: namecardRef.current,
        marks: marksRef.current,
        onHover: (z) => setHover(z),
        onSelect: (z) => select(z),
        onDayNight: toggleTheme,
        onCatalog: setCatalog,
        onPoem: openPoem,
        onNote: openSites,
        onShelf: () => openBlog(),
        locale: cur.locale,
        onMusic: setMusicOn,
        onFlag: toggleLocale,
        onPhone: () => phoneCb.current.toggle('phone'),
        onCard: () => phoneCb.current.toggle('card'),
        onPopupAway: () => setPopup(null),
        onDeck: (id) => {
          if (id === 'locale') toggleLocale()
          else if (id === 'theme') toggleTheme()
          else if (id === 'blog') openBlog()
        },
        deck: cur.deck,
        deckRects,
        onFull: (z) => latest.current.enterFull(z),
        pageRect,
        onStage: (s) => {
          performance.mark(`desk:${s}`)
          pourRef.current?.stage(s)
        },
        // GPU 없이 그린다 — 김 영상은 스러져 멈추고 잔은 단계마다 한 걸음씩(합성이 데우기와 CPU 를 다투지 않게). 가득 채울 때 다시 오른다
        onSoftware: () => {
          pourRef.current?.lean()
          leanOpeningDom(openingRef.current)
        },
        onZone: (z, done) => {
          if (!z) markReturning()
          setZone(z)
          setArrived(done)
        },
        insets,
      }
    }
    /** 멈춰 둔 방이 있으면 그 캔버스를 이 작업실의 캔버스 자리에 꽂고 다시 붙인다 — 다 선 방이라 짓기 · 데우기를 건너뛴다 */
    const adopt = () => {
      const eng = takeParked()
      if (!eng) return null
      canvas.before(eng.canvas)
      canvas.style.display = 'none'
      if (eng.attach(stage, options())) {
        performance.mark('desk:adopted')
        return eng
      }
      eng.canvas.remove()
      canvas.style.display = ''
      eng.dispose()
      return null
    }
    ;(async () => {
      try {
        /** 새로 지을 때 넘긴 글자 · 판(다시 붙인 방은 없음) */
        let initial: DeskContent | undefined
        engine = adopt()
        if (!engine) {
          const { createWorkspace } = await import('./engine')
          await Promise.all([
            ...["600 16px 'Playfair Display'", "500 16px 'JetBrains Mono'", "600 16px 'JetBrains Mono'", "700 16px 'Pretendard Variable'"].map((f) =>
              document.fonts?.load(f).catch(() => undefined),
            ),
            loadKoMono(printText(latest.current.content)),
          ])
          if (disposed) return
          performance.mark('desk:chunk')
          pourRef.current?.stage('chunk', true)
          // 잔 채우기의 다음 구간이 합성기에 넘어간 뒤에 방을 짓는다(곧 몇 초씩 막힌다 — 그동안 잔은 합성기가 계속 채운다)
          if (pourRef.current) await new Promise((r) => requestAnimationFrame(() => window.setTimeout(r, 0)))
          if (disposed) return
          initial = latest.current.content
          engine = await createWorkspace(canvas, stage, options())
          if (disposed) {
            engine.dispose()
            return
          }
        }
        engineRef.current = engine
        engine.setTheme(latest.current.content.theme)
        // 지을 때의 글자 · 판과 지금이 다르면(짓는 동안 언어 · 테마가 바뀜 · 다시 붙인 방) 판을 다시 새긴다
        syncPrint(engine, latest.current.content, initial)
        engine.setLocale(latest.current.content.locale)
        // 페이지에서 돌아오며 그 화면을 얹어 두었다 — 캔버스는 스미지 않고 바로 서고, 방이 다 서면 얹은 화면을 걷는다
        const held = document.documentElement.dataset.deskHandoff === 'shot'
        if (held) engine.canvas.style.transition = 'none'
        // 방이 다 선 뒤(실사 재질 · 셰이더 · 그림자까지)를 「섰다」로 친다 — 그 전엔 벽 · 책상이 빠진 덜 지은 방이 비친다.
        // 첫 화면 · 필름 끝의 검은 덮개는 그때까지 덮고 있다. 떠 둔 페이지 화면을 얹고 돌아온 길은 캔버스가 그 밑에서 바로 선다
        const eng = engine
        // 시한이 먼저 오면 엔진이 그리기 시작하고(방이 다 지어진 뒤에) 그때 연다 — 덜 지은 방을 비추지 않는다
        const settled = Promise.race([eng.ready, cap.then(() => (disposed ? undefined : eng.reveal()))])
        // 첫 화면이 없는 길 — 돌아온 길이면 카메라가 그 물건 앞에서 물러나고(play 는 아무 일도 않는다), 돌아온 기록이 없으면
        // (뒤로 가기로 덮개만 남았거나 저장소가 막혔다) 클로즈업에서 물러난다 — 어느 쪽이든 클로즈업에 갇히지 않게 늘 play 한다
        if (held) {
          requestAnimationFrame(() => {
            if (!disposed) setMode('3d')
          })
          void settled.then(() => {
            if (disposed) return
            // 얹어 둔 페이지 화면을 물러나는 그 물건에 태워 걷는다 — 돌아온 기록이 없으면 그 자리에서 스민다
            const z = returnRef.current?.zone
            if (z) unride = rideHandoff((cb) => eng.watchZone(z, cb))
            else releaseHandoff()
            live(eng)
          })
        } else if (!pourRef.current)
          void settled.then(() => {
            if (disposed) return
            requestAnimationFrame(() => {
              if (!disposed) setMode('3d')
            })
            live(eng)
          })
        else if (!isOpeningCapture())
          void settled.then(async () => {
            // 첫 화면 → 3D: 남은 만큼 잔을 채우고(가득 = 3D 의 커피 높이), 김이 한 번 피어오르는 사이 같은 구도의 캔버스로 스민 뒤 물러난다
            const pour = pourRef.current
            const reduced = reducedNow()
            unleanOpeningVideos(openingRef.current)
            // 가득 차기 조금 전에 김이 피어오르기 시작해, 가득 찬 순간 같은 구도의 캔버스로 스미기 시작한다
            if (pour) await pour.finish(reduced ? 0 : BLOOM_LEAD_MS)
            if (disposed) return
            setMode('3d')
            if (!reduced) {
              setOpening('bloom')
              await wait(BLOOM_LEAD_MS)
              if (disposed) return
              // 김은 영상이 보여 주던 그 순간에서 이어 오르게
              const v = openingRef.current?.querySelector<HTMLVideoElement>('video[data-on]')
              if (v && !v.paused) eng.setSteamTime(steamTimeAt(v.currentTime))
            }
            performance.mark('desk:full')
            setOpening('out')
            await wait(reduced ? OUT_DONE_MS : OUT_MS)
            if (disposed) return
            live(eng)
            setOpening('deck')
            await wait(DECK_MS)
            if (!disposed) setOpening('off')
          })
      } catch (err) {
        // WebGL 이 없거나 실패 — HTML 메뉴가 그대로 페이지다
        console.warn('[workspace] fallback to HTML:', err)
        if (!disposed) {
          setMode('html')
          setOpening((o) => (o === 'off' ? o : 'out'))
          window.setTimeout(() => !disposed && setOpening('off'), OUT_DONE_MS)
        }
        releaseHandoff()
      }
    })()
    return () => {
      disposed = true
      window.clearTimeout(capTimer)
      if (keeping) releaseHandoff()
      unride()
      // 방이 손에 들어온 채 페이지로 떠난다 — 치우지 않고 멈춰 둔다(돌아오면 다시 붙인다). GPU 를 잃었거나, 자기 WebGL 을 쓰는
      // 페이지로 가거나, 메모리가 작은 기기면 치운다
      if (engine && parkable && !lostRef.current && canPark() && !heavyRoute(window.location.pathname)) park(engine)
      else engine?.dispose()
      if (engine && engine.canvas !== canvas) {
        engine.canvas.remove()
        canvas.style.display = ''
      }
      engineRef.current = null
    }
  }, [contextLost, rebuild])

  useFrameBridge({ engineRef, latest, setPages, setCanBack, turnPage })

  const atPaper = zone === 'paper' && arrived
  const paperFrame = useFrameBox(atPaper ? 'paper' : null, engineRef)
  const paperBox = paperFrame && { left: paperFrame.left, right: paperFrame.right, mid: (paperFrame.top + paperFrame.bottom) / 2 }
  const atClip = zone === 'clipboard' && arrived
  const clipBox = useFrameBox(atClip ? 'clipboard' : null, engineRef)

  useEffect(() => {
    // 메뉴 전체의 CSS를 미리 불러오지 않고 실제로 진입하는 구역만 준비한다.
    const destination = DESK_ZONES.find((item) => item.id === zone)
    if (destination) router.prefetch(destination.href)
  }, [router, zone])

  // 테마(사이트 전체 값 — 저장 · html 속성은 desk/theme 이 맡는다) → 방의 빛
  useEffect(() => {
    engineRef.current?.setTheme(theme)
  }, [theme])

  // 언어가 바뀌면 물건 위 인쇄물을 다시 찍는다
  useEffect(() => {
    let live = true
    const print = () => {
      if (engineRef.current) syncPrint(engineRef.current, latest.current.content)
    }
    print()
    // 한글 글꼴(D2Coding)은 쓰인 글자의 조각만 받는다 — 아직 안 받은 조각이 있으면 받아 온 뒤 한 번 더 찍는다(캔버스는 스스로 다시 그리지 않는다)
    const text = printText(latest.current.content)
    if (document.fonts && !document.fonts.check("500 16px 'D2Coding'", text)) loadKoMono(text).then(() => live && print())
    return () => {
      live = false
    }
  }, [locale, theme])
  // 창 밖 날씨(서울) — 15분마다 새로 받아 몇 초에 걸쳐 스민다. ?weather=rain 처럼 못 박으면 그 날씨로만.
  // 방이 다 서고 첫 화면이 걷히는 동안엔 하늘을 그대로 둔다(캔버스가 맑은 날 찍은 첫 화면 그림과 맞물려 있다)
  useEffect(() => {
    if (mode !== '3d' || !live) return
    const fixed = weatherOverride(window.location.search)
    if (fixed) {
      engineRef.current?.setWeather(fixed)
      return
    }
    const ac = new AbortController()
    const pull = () =>
      void fetchWeather(ac.signal).then((w) => {
        if (w && !ac.signal.aborted) engineRef.current?.setWeather(w)
      })
    pull()
    const timer = window.setInterval(() => document.visibilityState === 'visible' && pull(), 15 * 60_000)
    return () => {
      ac.abort()
      window.clearInterval(timer)
    }
  }, [mode, live])
  // 게양대의 기 — 언어를 어디서 바꿨든(깃대 · 키 · 메뉴) 내렸다 바꿔 단다
  useEffect(() => {
    engineRef.current?.setLocale(locale)
  }, [locale])

  const active = zone ? nav.find((n) => n.zone === zone) : null
  const lightUp = (z: ZoneId | null) => {
    setLit(z)
    engineRef.current?.highlight(z)
  }
  const tagZone = lit ?? hover
  // 테마 — 누르면 갈 쪽(지금 언어로만). 창의 이름표도 같은 말
  const toDark = content.nextTheme === 'dark'
  const themeLabel = t(toDark ? DESK_COPY.toDark : DESK_COPY.toLight)
  const themeAria = t(toDark ? DESK_COPY.toDarkLabel : DESK_COPY.toLightLabel)
  const windowLabel = themeLabel
  // 메뉴 밖 물건(창 · 책장 · 게양대 · 턴테이블 · 전화기 · 명함 꽂이)의 이름. 음악이 흐르는 동안의 이름엔 막대 셋이 함께 출렁인다(아래 tagWord)
  const stopMusic = ko ? '음악 끄기' : 'Stop music'
  const tagExtra: Partial<Record<string, string>> = {
    window: windowLabel,
    p1s: t(DESK_COPY.printing),
    poem: ko ? '여행 · 이병률' : 'Travel · Lee Byung-ryul',
    mumu: t(DESK_COPY.mumu),
    organizer: t(DESK_COPY.organizer),
    shelf: ko ? '블로그 ↗' : 'Blog ↗',
    flag: t(DESK_COPY.flagTo),
    music: musicOn ? stopMusic : ko ? '음악 틀기' : 'Play music',
    phone: t(DESK_COPY.phoneTag),
    card: t(DESK_COPY.cardTag),
    note: ko ? '사이드 프로젝트' : 'Side projects',
  }
  // 연락 카드가 열려 있으면 전화기 이름표는 걷는다(카드와 겹친다)
  const tagLabel = isZoneId(tagZone) ? t(ZONE_TAG[tagZone]) : tagZone && tagZone !== popup ? (tagExtra[tagZone] ?? null) : null
  // 이름표 — 포인터가 떠나도 알약이 사라지는 동안(.tag opacity 0.2s, 엔진이 다음 프레임에 끈다 — 여유를 둔다)은 마지막 이름을 든다.
  // 물건 사이를 옮기면 글자가 겹쳐 바뀐다
  const tagShown = usePresence(tagLabel, 260).shown
  const tagSwap = useSwap(tagShown, tagShown)
  const tagPill = useRef<HTMLSpanElement>(null)
  const tagWord = useRef<HTMLSpanElement>(null)
  // 알약의 폭 — 새 글자의 폭으로 미끄러진다(.tagText width 전환). 처음 서거나 다 사라진 뒤 다시 서면 바로 맞춘다
  useLayoutEffect(() => {
    const pill = tagPill.current
    const word = tagWord.current
    if (!pill || !word || tagSwap.cur == null) return
    const cs = getComputedStyle(pill)
    const w = `${word.offsetWidth + parseFloat(cs.paddingLeft) + parseFloat(cs.paddingRight)}px`
    if (tagSwap.swapped) {
      pill.style.width = w
      return
    }
    pill.style.transition = 'none'
    pill.style.width = w
    void pill.offsetWidth
    pill.style.transition = ''
    // n 이 바뀔 때만(cur · swapped 도 n 과 함께만 바뀐다) — 앞 글자가 걷힐 때 다시 돌면 미끄러지던 폭이 끊긴다
  }, [tagSwap.n, tagSwap.cur, tagSwap.swapped])
  // 막대의 제목 · 종이 옆 화살표 — 막대가 사라지는 동안(.bar opacity 0.35s)은 마지막 제목을, 화살표는 물러나는 동안(200ms) 남긴다
  const barTitle = usePresence(active?.label ?? null, 400).shown
  const pager = usePresence(atPaper && paperBox && pages && pages.total > 1 ? 'on' : null, 200)
  const clipBackPosition = atClip && clipBox && canBack === clipBox.win ? clipBackLayout(clipBox) : null
  // 연락 카드 — 열리면 카드에 초점, Esc · 카드 밖을 누르면 닫힌다(물건 앞으로 다가가면 onZone 이 닫는다)
  const contact = usePresence(contactOn ? 'on' : null, 200)
  const contactCard = useRef<HTMLDivElement>(null)
  const namecard = usePresence(cardOn ? 'on' : null, 260)
  const namecardCard = useRef<HTMLDivElement>(null)
  // 전화기 · 명함 꽂이를 누르면 — 닫혀 있으면 연다(전화기는 벨이 울린다), 열려 있으면 닫는다. 다른 카드는 접힌다
  // 메시지를 보낸 뒤 — 받았다는 말은 화면 가운데 토스트로, 메모장은 장이 뜯겨 나간 뒤 스르르 사라진다
  const [memoSent, setMemoSent] = useState(false)
  const [sentToast, setSentToast] = useState(0)
  useEffect(() => {
    if (!sentToast) return
    const id = window.setTimeout(() => setSentToast(0), 2900)
    return () => window.clearTimeout(id)
  }, [sentToast])
  const togglePopup = (p: Popup) => {
    if (popup === p) return setPopup(null)
    setMemoSent(false)
    setPopup(p)
    if (p === 'phone') engineRef.current?.ringPhone()
  }
  useLayoutEffect(() => {
    phoneCb.current = { toggle: togglePopup, hover }
  })
  useEffect(() => {
    engineRef.current?.setPopup(popup)
  }, [popup])
  // 열리면 카드에 초점, Esc · 카드 밖을 누르면 닫힌다(물건이 화면 밖으로 나가거나 다른 물건 앞으로 다가가면 엔진이 닫는다)
  // 전화기 위로 서는 메모장은 키가 크다 — 낮은 화면에선 위 끝이 잘리지 않게 그만큼 내려 세운다.
  // 받침점은 엔진이 매 프레임 옮기므로(시차) 열려 있는 동안만 프레임마다 다시 잰다
  useLayoutEffect(() => {
    const memo = contact.shown ? contactCard.current : null
    if (!memo) return
    let dy = 0
    let id = 0
    const fit = () => {
      const next = Math.max(0, Math.ceil(12 - (memo.getBoundingClientRect().top - dy)))
      if (next !== dy) memo.style.translate = (dy = next) ? `0 ${dy}px` : ''
      id = requestAnimationFrame(fit)
    }
    fit()
    return () => cancelAnimationFrame(id)
  }, [contact.shown])
  useEffect(() => {
    if (!popup) return
    const card = popup === 'phone' ? contactCard : namecardCard
    // 카드 자체에 초점(테두리 없이) — 탭 한 번이면 첫 단추, 화면 읽기는 대화 상자를 읽는다
    card.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setPopup(null)
    const onDown = (e: PointerEvent) => {
      // 카드 안 · 그 물건 위(눌러 닫기는 togglePopup 이 한다)는 그냥 둔다
      if (card.current?.contains(e.target as Node) || phoneCb.current.hover === popup) return
      setPopup(null)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onDown, true)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onDown, true)
    }
  }, [popup])
  return (
    <main
      ref={rootRef}
      onPointerDownCapture={touchTip}
      onPointerUpCapture={touchTip}
      onPointerCancelCapture={touchTip}
      className={styles.root}
      data-theme={theme}
      data-ready={mode === '3d' ? '1' : mode === 'load' ? 'load' : '0'}
      data-zone={zone ?? ''}
      data-viewing={sitesOpen ? 'note' : undefined}
      data-returning={returning ? '' : undefined}
      data-return={covered ? '1' : undefined}
      data-opening={opening === 'off' ? undefined : opening}
      data-arrived={arrived ? '1' : '0'}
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
      {live && opening === 'off' && !zone && mode === '3d' && (
        <button type="button" className={styles.printerShortcut} onClick={() => setCatalog('organizer')}>
          {tagExtra.p1s}
        </button>
      )}
      {live && !zone && opening === 'off' && (
        <button className={styles.poemShortcut} onClick={openPoem}>
          {tagExtra.poem}
        </button>
      )}
      {live && !zone && opening === 'off' && mode === '3d' && (
        <button type="button" className={styles.noteShortcut} onClick={openSites}>
          {tagExtra.note}
        </button>
      )}
      <SitesPanel
        site={DESK_SITES[0]}
        ko={ko}
        open={sitesOpen}
        arrived={noteArrived}
        onClose={closeSites}
        bar={
          <div className={`${styles.bar} ${styles.noteBar}`}>
            <button type="button" className={styles.barBtn} onClick={closeSites}>
              <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
                <path d="M9 3.5 4.5 8 9 12.5M5 8h8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {ko ? '작업실' : 'Desk'}
            </button>
            <div className={styles.barRight}>
              <BgmMute className={styles.barBtn} />
              <BarPrefs />
            </div>
          </div>
        }
      />
      <dialog
        className={styles.poemReader}
        ref={poem}
        aria-label={tagExtra.poem}
        onClose={() => {
          markReturning()
          delete poem.current!.dataset.arrived
          setZoom(1)
          engineRef.current?.viewPoem()
        }}
        onClick={(e) => {
          if (e.target === e.currentTarget) poem.current?.close()
        }}
        onKeyDown={(e) => {
          if (e.key === '+' || e.key === '=') magnify(0.5)
          if (e.key === '-') magnify(-0.5)
        }}
      >
        <div className={`${styles.bar} ${styles.poemBar}`}>
          <button type="button" className={styles.barBtn} onClick={() => poem.current?.close()}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              <path d="M9 3.5 4.5 8 9 12.5M5 8h8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {ko ? '작업실' : 'Desk'}
          </button>
          <div className={styles.barRight}>
            <BgmMute className={styles.barBtn} />
            <BarPrefs />
          </div>
        </div>
        <div ref={poemFrame} className={styles.poemFrame} style={{ '--magnify': zoom } as React.CSSProperties} onDoubleClick={() => setZoom(zoom === 1 ? 2 : 1)}>
          {children}
        </div>
        <form method="dialog">
          <button type="button" aria-label={ko ? '축소' : 'Zoom out'} data-tip="top" disabled={zoom === 1} onClick={() => magnify(-0.5)}>
            −
          </button>
          <button type="button" aria-label={ko ? '원래 크기' : 'Fit'} data-tip="top" onClick={() => setZoom(1)}>
            {zoom * 100}%
          </button>
          <button type="button" aria-label={ko ? '확대' : 'Zoom in'} data-tip="top" disabled={zoom === 3} onClick={() => magnify(0.5)}>
            +
          </button>
          <button aria-label={ko ? '닫기' : 'Close'} data-tip="top">
            ×
          </button>
        </form>
      </dialog>
      {catalog !== undefined && <DrawingCatalog ko={ko} initial={catalog} close={() => setCatalog(null)} />}
      <canvas ref={canvasRef} className={styles.canvas} aria-hidden />
      {/* 첫 화면 — 방의 그 머그 클로즈업(엔진에서 찍은 층: scripts/capture-coffee-opening.ts). 커피가 실제 로딩만큼 차오르고,
          가득 차면 같은 구도의 3D 캔버스(이 층 아래)로 스민다. 칸(화면 비율)마다 층이 있고 CSS 컨테이너 질의가 하나만 보인다 */}
      {opening !== 'off' && (
        <div ref={openingRef} className={styles.opening} data-state={opening} aria-hidden>
          {BUCKETS.map((b) => {
            const g = OPENING_GEOMETRY[b]
            const pv = prepourVars(b)
            return (
              <div key={b} className={styles.openStage} data-b={b}>
                <div className={`${styles.openLayer} ${styles.openPlate}`} style={themed(b, 'plate')} />
                <div
                  className={`${styles.openLayer} ${styles.openLiquid}`}
                  data-pour="liquid"
                  style={{ ...pctRect(g.liquid), transformOrigin: `${g.liquid.ox}% ${g.liquid.oy}%`, ...themed(b, 'liquid'), ...pv.liquid }}
                />
                <div className={styles.openLayer} style={{ ...pctRect(g.lip), ...themed(b, 'lip') }} />
                <div className={styles.openSteam} data-pour="steam" style={{ ...pctRect(g.steam), ...pv.steam }}>
                  <div className={styles.openSteamIn}>
                    <video className={styles.openVideo} data-steam={b} muted loop playsInline autoPlay preload="auto" suppressHydrationWarning />
                    <div className={styles.openPuff} />
                  </div>
                </div>
              </div>
            )
          })}
          {/* 칩 위에 둥둥 떠 있는 인사 — 바깥은 걷히기, 가운데는 떠오르며 들어오기, 안은 떠 있기만(한 층에 하나씩 — 섞으면 서로 끊는다).
              칩과 함께 김이 피면 걷힌다 */}
          <div className={styles.openHello}>
            <div className={styles.openHelloIn}>
              <div className={styles.openHelloFloat}>
                <p className={styles.openHelloMain}>{t(DESK_COPY.welcomeDrink)}</p>
                <p className={styles.openHelloSub}>{t(DESK_COPY.welcomeWait)}</p>
              </div>
            </div>
          </div>
          {/* 화면 가운데 회색 칩 — 점 셋은 김 · 잔처럼 합성기만 써서 메인 스레드가 막혀도 멈추지 않는다 */}
          <p className={styles.openBrew}>
            {t(DESK_COPY.brewing)}
            <span className={styles.openDots}>
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </span>
          </p>
        </div>
      )}

      {opening !== 'off' && <div className={styles.openHaze} data-state={opening} aria-hidden />}

      {/* 물건 위 이름표 */}
      <div ref={tagRef} className={styles.tag} aria-hidden>
        <span className={styles.tagDot} />
        <span ref={tagPill} className={styles.tagText} data-empty={tagSwap.cur == null ? '' : undefined}>
          {tagSwap.prev != null && (
            <span key={tagSwap.n - 1} className={styles.tagWord} data-swap="out">
              {tagSwap.prev}
              {tagSwap.prev === stopMusic && <Eq />}
            </span>
          )}
          <span key={tagSwap.n} ref={tagWord} className={styles.tagWord} data-swap={tagSwap.swapped ? 'in' : undefined}>
            {tagSwap.cur}
            {tagSwap.cur === stopMusic && <Eq />}
          </span>
        </span>
      </div>

      {/* 턴테이블 위 음표 — 쉴 땐 둘이 가만히 떠 있고, 바늘이 내려앉으면 셋이 차례로 살짝 떠올랐다 스러진다(엔진이 자리 · data-play 를 맞춘다) */}
      <div ref={notesRef} className={styles.notes} aria-hidden>
        <span className={styles.notesIdle}>
          <Note kind="one" />
          <Note kind="two" />
        </span>
        <span className={styles.notesPlay}>
          {NOTE_KINDS.map((k, i) => (
            <Note key={i} kind={k} />
          ))}
        </span>
      </div>

      {/* 문서 맨 위에 띄운다 — 작업실 안의 어떤 겹침 · 변형에도 가려지지 않게 */}
      {sentToast > 0 &&
        createPortal(
          <div key={sentToast} className={styles.sentToast} role="status">
            <svg viewBox="0 0 20 20" aria-hidden>
              <path pathLength={1} d="M4.5 10.6 8.2 14l7.4-8.2" />
            </svg>
            {t(DESK_COPY.msgSent)}
          </div>,
          document.body,
        )}

      {/* 수납장 위 전화기 옆 — 메시지 남기기(엔진이 자리를 옮긴다). 메일 주소는 명함이 맡는다 */}
      <div ref={contactRef} className={styles.contact}>
        {contact.shown && (
          <div
            ref={contactCard}
            className={styles.contactCard}
            data-memo
            data-sent={memoSent || undefined}
            data-state={contact.state}
            role="dialog"
            aria-label={t(DESK_COPY.contactTitle)}
            tabIndex={-1}
          >
            <PhoneMessage
              t={t}
              onSent={() => {
                setMemoSent(true)
                setSentToast((n) => n + 1)
              }}
              onDone={() => setPopup(null)}
            />
            <button type="button" className={styles.contactClose} data-tip="left" onClick={() => setPopup(null)} aria-label={t(DESK_COPY.contactClose)}>
              <svg viewBox="0 0 16 16" aria-hidden>
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* 수납장 위 명함 꽂이 옆 — 뽑아 든 명함(엔진이 자리를 옮긴다). 이름 · 직함 · 연락 길 · 연락처 저장(vCard) */}
      <div ref={namecardRef} className={styles.namecard}>
        {namecard.shown && (
          <div ref={namecardCard} className={styles.namecardCard} data-state={namecard.state} role="dialog" aria-label={t(DESK_COPY.cardLabel)} tabIndex={-1}>
            <BusinessCard ko={ko} />
            <button type="button" className={styles.namecardClose} data-tip="left" onClick={() => setPopup(null)} aria-label={t(DESK_COPY.contactClose)}>
              <svg viewBox="0 0 16 16" aria-hidden>
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
          </div>
        )}
      </div>

      {/* 메뉴에 없는 물건 위 작은 아이콘 — 턴테이블 위 음표처럼 「누를 수 있다」를 알린다(엔진이 자리 · 보임을 맞춘다) */}
      <div ref={marksRef} className={styles.marks} aria-hidden>
        {MARK_IDS.map((id, i) => (
          <span key={id} className={styles.mark} data-mark={id} style={{ ['--mk-d' as string]: `${-i * 0.9}s` }}>
            <MarkIcon id={id} dark={theme === 'dark'} />
          </span>
        ))}
      </div>

      <div className={styles.ui}>
        {/* JS 가 없으면 3D 도 없다 — 숨겨 둔 HTML 글자 층을 되살린다 */}
        <noscript>
          <style>{'[data-ws-html]{opacity:1!important;pointer-events:auto!important}[data-ws-welcome]{display:none!important}'}</style>
        </noscript>
        {/* 첫 화면 동안만 이름 자리에 서는 인사 — 넓은 화면은 판의 각인이, 폰은 HTML 이름이 이어받는다(이름은 그동안에도 읽는 이에게 남는다) */}
        {opening !== 'off' && (
          <div className={styles.welcome} data-ws-welcome aria-hidden>
            <p className={styles.eyebrow}>{welcomeSite}</p>
            <p className={styles.name}>{welcomeHi}</p>
            <p className={styles.tagline}>{welcomeLine}</p>
          </div>
        )}
        <header className={styles.brand} data-ws-html>
          <p className={styles.eyebrow}>{deck.copy.eyebrow}</p>
          <p className={styles.itsMe}>{deck.copy.itsMe}</p>
          <h1 className={styles.name}>{deck.copy.name}</h1>
          <p className={styles.tagline}>{deck.copy.tagline}</p>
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
                    // 방이 손에 들어오기 전(첫 화면 · 걷히는 중)엔 보통 링크로 넘어간다
                    if (!engineRef.current || mode !== '3d' || !liveRef.current) return
                    e.preventDefault()
                    select(item.zone)
                  }}
                  onMouseEnter={() => lightUp(item.zone)}
                  onMouseLeave={() => lightUp(null)}
                  onFocus={() => lightUp(item.zone)}
                  onBlur={() => lightUp(null)}
                >
                  <span className={styles.menuLabel}>{item.label}</span>
                </a>
              </li>
            ))}
            {BLOG && (
              <li>
                <a href={BLOG} target="_blank" rel="noreferrer" className={styles.menuItem} onFocus={() => setLit(null)}>
                  <span className={styles.menuLabel}>{t(SITE.footer.blog)}</span>
                </a>
              </li>
            )}
          </ol>
        </nav>

        <div className={styles.util} data-ws-html>
          <button type="button" className={styles.utilBtn} onClick={toggleTheme} aria-label={themeAria} title={themeAria}>
            {toDark ? (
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
          <button type="button" className={styles.utilBtn} onClick={toggleLocale} aria-label={ko ? 'EN — English' : 'KO — 한국어'}>
            {nextLocale.toUpperCase()}
          </button>
        </div>

        {/* 클립보드는 목록으로 돌아가고, 다른 물건은 크게 연다 */}
        <div className={styles.bar} data-stacked={clipBackPosition?.stacked || undefined} aria-hidden={!zone}>
          <button type="button" className={styles.barBtn} onClick={back} tabIndex={zone ? 0 : -1}>
            <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden>
              <path d="M9 3.5 4.5 8 9 12.5M5 8h8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {ko ? '작업실' : 'Desk'}
          </button>
          {barTitle && zone !== 'clipboard' && <p className={styles.barTitle}>{barTitle}</p>}
          <div className={styles.barRight}>
            {zone !== 'clipboard' && (
              <button type="button" className={styles.barBtn} onClick={() => openFull()} tabIndex={zone ? 0 : -1} aria-label={ko ? '크게 열기' : 'Open'}>
                <span className={styles.barLabel}>{ko ? '크게 열기' : 'Open'}</span>
                <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden>
                  <path d="M6.5 3.5h6v6M12.5 3.5 4 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
            )}
            {zone && zone !== 'computer' && <BgmMute className={styles.barBtn} />}
            {zone && <BarPrefs />}
          </div>
        </div>

        {clipBackPosition && (
          <button type="button" className={`${styles.barBtn} ${styles.clipBack}`} style={clipBackPosition.style} onClick={clipBack}>
            {clipBackPosition.arrow && (
              <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden>
                <path d="M9 3.5 4.5 8 9 12.5M5 8h8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            )}
            {t(DESK_COPY.skillsBack)}
          </button>
        )}

        {pager.shown && paperBox && pages && (
          <div
            className={styles.pager}
            data-state={pager.state}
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
      </div>

      <div className={styles.veil} data-state={veil} aria-hidden />
    </main>
  )
}

/** 물건 앞 막대의 낮 · 밤과 언어 — 페이지 위 막대(DeskBar)와 같은 단추. 방 밖 페이지에서와 같은 자리에 같은 손잡이 */
function BarPrefs() {
  return (
    <>
      <ThemeToggle className={`${styles.barBtn} ${styles.barIcon}`} />
      <LocaleSwitcher className={styles.barLocale} />
    </>
  )
}
