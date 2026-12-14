'use client'

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import { SITE } from '@content/site'
import { PROFILE } from '@content/index'
import { useLocale } from '../LocaleProvider'
import { TV_CMD, type TvCommand } from '@/lib/tv-embed'
import type { DeckKeySpec, HoverTarget, Popup, PreviewLabels, WorkspaceEngine, ZoneId } from './engine'
import type { PrintCopy } from './keys/draw'
import { KEY_TONE } from './keys/theme'
import { fetchWeather, weatherOverride } from './weather'
import { DESK_ZONES, isZoneId } from '@/lib/desk/zones'
import { DESK_COPY } from '@/lib/desk/copy'
import type { LocalizedString } from '@/i18n/content'
import { setTheme, useDeskTheme } from '@/lib/desk/theme'
import { takeReturn, type Return } from '@/lib/desk/handoff'
import { deskEntry, markWelcomed, type DeskEntry } from '@/lib/desk/entry'
import { holdBackdrop, holdHandoff, keepHandoff, releaseHandoff } from '@/lib/desk/page-handoff'
import { useFrameBox, useFrameBridge } from './hooks'
import { usePresence, useSwap } from '@/lib/motion'
import { OPENING_BUCKETS, attachOpeningSteam, isOpeningCapture, openingBase, openingBucket, openingFile, type OpeningBucket } from '@/lib/desk/opening'
import { OPENING_GEOMETRY, OPENING_STEAM } from '@/lib/desk/opening-geometry'
import { bootMarkPending, createPour, prepourVars, takeBootMark, type Pour } from './opening'
import { installBootDebug } from './bootDebug'
import styles from './Workspace.module.css'

const DIVE_MS = 600
const BLOG = PROFILE.contact.blog
const EMAIL = PROFILE.contact.email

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

/** 방이 다 서기를 기다리는 최대 시간(ms, 이 화면을 연 때부터) — 그 전엔 첫 화면(커피 오프닝)을 그대로 둔다.
 *  넘기면 다 데우지 못했어도 3D 를 연다 — 단 방(실사 재질 또는 그 대신의 캔버스 결)은 다 지어진 뒤에. 사진마다 받는 시한이 따로 있어
 *  걸린 요청 하나가 방을 붙잡지 않는다(room/kit PHOTO_TIMEOUT_MS) */
const READY_MAX_MS = 25000

const BUCKETS = Object.keys(OPENING_BUCKETS) as OpeningBucket[]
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
/** 첫 화면의 김 영상이 보여 주던 순간 → 엔진 김의 시각. 영상의 처음 이음 섞기 구간 앞 절반은 한 바퀴 뒤의 장면이 더 짙다 */
function steamTimeAt(videoT: number) {
  const { t0, loop, blend } = OPENING_STEAM
  return t0 + (videoT < blend / 2 ? loop + videoT : videoT)
}
const pctRect = (r: { x: number; y: number; w: number; h: number }) => ({ left: `${r.x}%`, top: `${r.y}%`, width: `${r.w}%`, height: `${r.h}%` })
const themed = (b: OpeningBucket, layer: 'plate' | 'liquid' | 'lip') => ({
  ['--l' as string]: `url(${openingFile('light', b, layer)})`,
  ['--d' as string]: `url(${openingFile('dark', b, layer)})`,
})

/** 필름 끝에서 넘어오는 중인가(html[data-from-film] — takeReturn 이 읽고 지운다) */
const fromFilmNow = () => typeof document !== 'undefined' && document.documentElement.dataset.fromFilm === '1'
/**
 * 첫 렌더의 길(lib/desk/entry.ts) — 하드 로드는 서버 HTML(첫 화면)과 같게 그려야 하니(하이드레이션) welcome 으로 두고,
 * 레이아웃 이펙트(첫 페인트 전)에서 고친다. 새로 고침의 revisit 은 그 사이를 부트 스크립트(html[data-desk-entry])가 가린다
 */
const initialEntry = (): DeskEntry => (typeof window === 'undefined' || bootMarkPending() ? 'welcome' : deskEntry())
/** 클립보드 「← 점검표」 단추의 높이(글자 · 아이콘만) · 위 막대 「← 작업실」 단추의 오른끝 · 아래끝(Workspace.module.css .bar · .barBtn) */
const CLIP_BACK_H = 38
const CLIP_ICON_H = 34
const BAR_BACK = { right: 126, bottom: 57 }
const reducedNow = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
/** 울리는 동안 판에서 차례로 살짝 떠오르는 음표 셋 — 홑음표 · 잇단음표를 섞는다 */
const NOTE_KINDS = ['one', 'two', 'one'] as const

function Note({ kind }: { kind: 'one' | 'two' }) {
  return (
    <svg className={styles.note} viewBox="0 0 24 24">
      {kind === 'one' ? (
        <path d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6Z" />
      ) : (
        <>
          <path d="M9 18V5.5l11-2V16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
          <circle cx="6.2" cy="18" r="3" />
          <circle cx="17.2" cy="16" r="3" />
        </>
      )}
    </svg>
  )
}

/** 음악이 흐르는 동안 이름표 글자 옆에서 출렁이는 막대 셋 */
function Eq() {
  return (
    <span className={styles.eq}>
      <i />
      <i />
      <i />
    </span>
  )
}

/** 명함의 연락 길 — 링크드인은 주소가 있을 때만 */
const CARD_LINKS: { id: 'email' | 'github' | 'blog' | 'linkedin'; href: string; text: string }[] = [
  { id: 'email' as const, href: `mailto:${PROFILE.contact.email}`, text: PROFILE.contact.email },
  { id: 'github' as const, href: PROFILE.contact.github, text: PROFILE.contact.github.replace(/^https?:\/\//, '') },
  ...(PROFILE.contact.blog ? [{ id: 'blog' as const, href: PROFILE.contact.blog, text: PROFILE.contact.blog.replace(/^https?:\/\//, '') }] : []),
  ...(PROFILE.contact.linkedin
    ? [{ id: 'linkedin' as const, href: PROFILE.contact.linkedin, text: PROFILE.contact.linkedin.replace(/^https?:\/\/(www\.)?linkedin\.com\//, '').replace(/\/$/, '') }]
    : []),
]

/** 연락처 저장 — vCard(.vcf) 한 장을 내려받는다(휴대폰 · 메일 앱이 바로 연락처로 넣는다) */
function saveVcard(ko: boolean) {
  const { identity: id, contact: c } = PROFILE
  const esc = (v: string) => v.replace(/[\\,;]/g, (m) => `\\${m}`)
  const lines = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `FN:${esc(ko ? id.name : id.nameEn)}`,
    `N:${esc(id.nameEn.split(' ').slice(1).join(' '))};${esc(id.nameEn.split(' ')[0])};;;`,
    `TITLE:${esc(DESK_COPY.cardRole[ko ? 'ko' : 'en'])}`,
    `EMAIL;TYPE=INTERNET:${c.email}`,
    ...(c.url ? [`URL:${c.url}`] : []),
    `URL:${c.github}`,
    ...(c.blog ? [`URL:${c.blog}`] : []),
    ...(c.linkedin ? [`URL:${c.linkedin}`] : []),
    'END:VCARD',
  ]
  const url = URL.createObjectURL(new Blob([lines.join('\r\n')], { type: 'text/vcard;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = 'yangha-park.vcf'
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

const CARD_ICON: Record<(typeof CARD_LINKS)[number]['id'], string> = {
  email: 'M2.5 4.5h11v7h-11zM2.8 4.8 8 9l5.2-4.2',
  github:
    'M6 13c-3 .9-3-1.5-4.2-1.8M10 14.5v-2.3c0-.7.1-1-.4-1.4 1.6-.2 3.4-.8 3.4-3.6a2.8 2.8 0 0 0-.8-1.9 2.6 2.6 0 0 0 0-1.9s-.6-.2-2 .7a6.9 6.9 0 0 0-3.6 0c-1.4-.9-2-.7-2-.7a2.6 2.6 0 0 0 0 1.9 2.8 2.8 0 0 0-.8 1.9c0 2.8 1.8 3.4 3.4 3.6-.4.4-.5.8-.4 1.4v2.3',
  blog: 'M3 13l1-3.5L10.5 3l2.5 2.5L6.5 12zM9 4.5l2.5 2.5',
  linkedin: 'M3.5 6.5v6M3.5 3.6v.1M6.5 12.5v-6M6.5 9a2.5 2.5 0 0 1 5 0v3.5',
}
function CardIcon({ id }: { id: keyof typeof CARD_ICON }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden>
      <path d={CARD_ICON[id]} />
    </svg>
  )
}

/** 아이콘을 띄울 물건 — 창(낮 ⇄ 밤) · 게양대(언어) · 전화기(메일) · 명함 꽂이(블로그는 메뉴 키가 있다) */
const MARK_IDS = ['window', 'flag', 'phone', 'card'] as const
/**
 * 떠 있는 아이콘 — 한 색의 굵고 둥근 선(끝 · 모서리 모두 둥글게), 모양은 최소로.
 * 창: 누르면 갈 쪽(낮이면 초승달, 밤이면 해) · 게양대: 지구 · 전화기: 편지 · 명함 꽂이: 명함
 */
function MarkIcon({ id, dark }: { id: (typeof MARK_IDS)[number]; dark: boolean }) {
  const shape =
    id === 'window' && !dark ? (
      <path d="M15.5 4.6A7.6 7.6 0 1 0 19.4 15a6 6 0 0 1-3.9-10.4Z" />
    ) : id === 'window' ? (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3.6v.4M12 20v.4M3.6 12h.4M20 12h.4M6.06 6.06l.28.28M17.66 17.66l.28.28M6.06 17.94l.28-.28M17.66 6.34l.28-.28" />
      </>
    ) : id === 'flag' ? (
      <>
        <circle cx="12" cy="12" r="8" />
        <path d="M4.4 9.5h15.2M4.4 14.5h15.2M12 4c-2.2 2.3-3.2 5-3.2 8s1 5.7 3.2 8c2.2-2.3 3.2-5 3.2-8s-1-5.7-3.2-8Z" />
      </>
    ) : id === 'phone' ? (
      <>
        <rect x="3.6" y="6" width="16.8" height="12" rx="3.4" />
        <path d="m4.6 8 6.2 4.4a2 2 0 0 0 2.4 0L19.4 8" />
      </>
    ) : (
      <>
        <rect x="3.2" y="6" width="17.6" height="12" rx="3.4" />
        <circle cx="8.6" cy="11" r="1.6" />
        <path d="M13 10.2h3.8M13 13.8h2.6" />
      </>
    )
  return <svg viewBox="0 0 24 24">{shape}</svg>
}

/** 3D 인쇄물(키 판 · 미리보기)에 찍히는 글자 — 그 글자가 든 한글 글꼴 조각을 미리 받는다 */
function printText(cur: { labels: PreviewLabels; deckNav: DeckKeySpec[]; deckUtil: DeckKeySpec[]; deckCopy: PrintCopy }) {
  return [...Object.values(cur.labels), ...cur.deckNav.map((k) => k.label ?? ''), ...cur.deckUtil.map((k) => k.label ?? k.text ?? ''), ...Object.values(cur.deckCopy)].join('')
}
/** 모노 글자의 한글(D2Coding) — 그 글자가 든 조각을 두 굵기로 받는다 */
function loadKoMono(text: string) {
  if (!document.fonts || !/[\u3131-\uD7A3]/.test(text)) return Promise.resolve()
  return Promise.all(["500 16px 'D2Coding'", "600 16px 'D2Coding'"].map((f) => document.fonts.load(f, text).catch(() => undefined))).then(() => undefined)
}

/** 물건 위 이름표(호버)의 말 — 지금 언어로(메뉴 단추 · 위 막대의 영어 이름과 따로) */
const ZONE_TAG: Record<ZoneId, LocalizedString> = {
  computer: DESK_COPY.tagComputer,
  poster: DESK_COPY.tagPoster,
  board: DESK_COPY.tagBoard,
  clipboard: DESK_COPY.tagClipboard,
  paper: DESK_COPY.tagPaper,
}

export function Workspace() {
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
  const [arrived, setArrived] = useState(false)
  const [hover, setHover] = useState<HoverTarget | null>(null)
  /** 책장 위 턴테이블이 돌고 있다(이름표의 말) */
  const [musicOn, setMusicOn] = useState(false)
  // 전화기 옆 연락 카드 — 전화기를 누르면 열린다
  // 펼친 카드 — 전화기 옆 연락 카드(phone) · 꽂이에서 뽑은 명함(card). 한 번에 하나만
  const [popup, setPopup] = useState<Popup | null>(null)
  const contactOn = popup === 'phone'
  const cardOn = popup === 'card'
  const [copied, setCopied] = useState(false)
  /** 엔진 콜백이 부를 최신 손잡이 — 전화기 누르기 · 지금 포인터 아래 */
  const phoneCb = useRef<{ toggle: (p: Popup) => void; hover: HoverTarget | null }>({ toggle: () => {}, hover: null })
  const [lit, setLit] = useState<ZoneId | null>(null)
  // 이력서 종이의 장 — 종이(iframe)가 알려 준다. 다가가 섰을 때 종이 옆 화살표로 넘긴다
  const [pages, setPages] = useState<{ at: number; total: number } | null>(null)
  /** 클립보드의 장(스킬 영역)에 점검표로 돌아갈 길이 있다 — 집게 왼쪽에 단추 */
  const [canBack, setCanBack] = useState<Window | null>(null)

  const [heroPortfolio, heroItsMe, heroName, heroTagline] = SITE.landing.hero.map((value) => t(value))
  const [welcomeSite, welcomeHi, welcomeLine] = SITE.landing.welcome.map((value) => t(value))
  const nav = DESK_ZONES.map((z) => ({
    href: z.href,
    zone: z.id,
    label: t(z.label),
    icon: z.icon,
    tone: z.tone,
  }))
  const navLabel = t(SITE.landing.navigation)
  // 메뉴 키 — 다섯 영역 + 블로그(새 탭, HTML 메뉴의 마지막 줄과 같다)
  const deckNav: DeckKeySpec[] = [
    ...nav.map((item) => ({
      id: item.zone,
      icon: item.icon,
      label: item.label,
      tone: item.tone,
    })),
    ...(BLOG ? [{ id: 'blog', icon: 'open' as const, label: 'Blog', tone: KEY_TONE.film }] : []),
  ]
  // 낮 · 밤은 방의 창, 언어는 창 옆 국기 게양대가 맡는다 — 넓은 화면엔 작은 판이 없다.
  // 폰은 창 · 게양대가 화면 밖이라 그 둘을 작은 판 키로 둔다(블로그는 메뉴 키에 있다)
  const deckUtil: DeckKeySpec[] = [
    {
      id: 'theme',
      icon: theme === 'light' ? 'moon' : 'sun',
      tone: theme === 'light' ? KEY_TONE.moon : KEY_TONE.sun,
      narrowOnly: true,
    },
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
    navLabel: 'INDEX',
  }
  const labelOf = (z: ZoneId) => nav.find((n) => n.zone === z)
  const labels: PreviewLabels = {
    filmTitle: `${labelOf('computer')?.label ?? 'Portfolio'}.film`,
    filmHint: ko ? '재생' : 'Play',
    ganttTitle: labelOf('poster')?.label ?? 'Projects',
    ganttKicker: 'Project timeline',
    name: heroName,
    resumeHeading: labelOf('paper')?.label ?? 'Resume',
    skillsHeading: labelOf('clipboard')?.label ?? 'Skills',
  }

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
  const toggleTheme = () => setTheme(latest.current.theme === 'light' ? 'dark' : 'light')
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
    if (!z || !engine || leavingRef.current) return
    leavingRef.current = true
    const path = override ?? engine.framePath(z)
    // 필름은 검은 화면으로 이어진다 — 방 색으로 덮였다가 검게 바뀌면 끊겨 보인다
    setVeil(z === 'computer' ? 'dark' : 'in')
    Promise.race([engine.dive(z), new Promise((r) => window.setTimeout(r, DIVE_MS + 300))]).then(() => {
      // 필름은 검은 화면 그대로 이어진다. 나머지는 덮개를 body 로 옮겨 두고 넘어가 새 페이지 위에서 걷는다(덮개 → 바탕이 툭 바뀌지 않게)
      if (z !== 'computer') holdVeil()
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

  const latest = useRef({
    theme,
    labels,
    zone,
    nav,
    locale,
    deckNav,
    deckUtil,
    deckCopy,
    setLocale,
    openFull,
    enterFull,
    openPage,
  })
  useLayoutEffect(() => {
    latest.current = {
      theme,
      labels,
      zone,
      nav,
      locale,
      deckNav,
      deckUtil,
      deckCopy,
      setLocale,
      openFull,
      enterFull,
      openPage,
    }
  })
  function clipBack() {
    engineRef.current?.frameWindow('clipboard')?.postMessage({ type: TV_CMD, cmd: 'back' } satisfies TvCommand, window.location.origin)
  }
  function turnPage(step: 1 | -1) {
    engineRef.current?.frameWindow('paper')?.postMessage({ type: TV_CMD, cmd: 'page', step } satisfies TvCommand, window.location.origin)
  }

  // 실기 진단(?boot-debug) — 엔진보다 먼저 기록을 시작한다
  useEffect(() => installBootDebug() ?? undefined, [])

  // 엔진 — three.js 는 이 라우트에서만, 첫 페인트 뒤에 싣는다
  useEffect(() => {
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
    ;(async () => {
      try {
        const { createWorkspace } = await import('./engine')
        await Promise.all([
          ...["600 16px 'Playfair Display'", "500 16px 'JetBrains Mono'", "600 16px 'JetBrains Mono'", "700 16px 'Pretendard Variable'"].map((f) =>
            document.fonts?.load(f).catch(() => undefined),
          ),
          loadKoMono(printText(latest.current)),
        ])
        if (disposed) return
        performance.mark('desk:chunk')
        pourRef.current?.stage('chunk', true)
        // 잔 채우기의 다음 구간이 합성기에 넘어간 뒤에 방을 짓는다(곧 몇 초씩 막힌다 — 그동안 잔은 합성기가 계속 채운다)
        if (pourRef.current) await new Promise((r) => requestAnimationFrame(() => window.setTimeout(r, 0)))
        if (disposed) return
        const cur = latest.current
        const src = Object.fromEntries(cur.nav.map((n) => [n.zone, n.href])) as Record<ZoneId, string>
        engine = await createWorkspace(canvas, stage, {
          theme: cur.theme,
          reducedMotion: reducedNow(),
          labels: cur.labels,
          src,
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
          onShelf: () => openBlog(),
          locale: cur.locale,
          onMusic: setMusicOn,
          onFlag: () => latest.current.setLocale(latest.current.locale === 'ko' ? 'en' : 'ko'),
          onPhone: () => phoneCb.current.toggle('phone'),
          onCard: () => phoneCb.current.toggle('card'),
          onPopupAway: () => setPopup(null),
          onDeck: (id) => {
            if (id === 'locale') latest.current.setLocale(latest.current.locale === 'ko' ? 'en' : 'ko')
            else if (id === 'theme') toggleTheme()
            else if (id === 'blog') openBlog()
          },
          deck: { nav: cur.deckNav, util: cur.deckUtil, copy: cur.deckCopy },
          deckRects,
          onFull: (z) => latest.current.enterFull(z),
          // desk.css 의 종이(.desk-object) 자리와 같은 셈 — 폭 min(화면 − 2·여백, 1000), 위 막대 아래 여백
          pageRect: () => {
            const vw = window.innerWidth
            if (vw < 760) return { x: 10, y: 64, w: vw - 20 }
            const gutter = Math.min(40, Math.max(10, vw * 0.03))
            const w = Math.min(vw - 2 * gutter, 1000)
            return { x: (vw - w) / 2, y: 76 + Math.min(18, Math.max(4, vw * 0.014)), w }
          },
          onStage: (s) => {
            performance.mark(`desk:${s}`)
            pourRef.current?.stage(s)
          },
          // GPU 없이 그린다 — 김 영상은 스러져 멈추고 잔은 단계마다 한 걸음씩(합성이 데우기와 CPU 를 다투지 않게). 가득 채울 때 다시 오른다
          onSoftware: () => {
            pourRef.current?.lean()
            // 점 셋도 멈춘다 — GPU 없이 합성하면 쉼 없는 움직임이 데우기와 CPU 를 다툰다(docs/experiments/2026-12-12-coffee-opening-software-gpu.md)
            if (openingRef.current) openingRef.current.dataset.lean = '1'
            for (const v of openingRef.current?.querySelectorAll<HTMLVideoElement>('video[data-steam]') ?? []) {
              v.dataset.lean = '1'
              v.pause()
              // 재생을 기다리지 않고 받은 첫 장을 멈춘 김으로 보인다
              if (v.readyState >= 2) v.dataset.on = '1'
              else v.addEventListener('loadeddata', () => (v.dataset.on = '1'), { once: true })
              const hold = () => (v.dataset.lean ? v.pause() : v.removeEventListener('playing', hold))
              v.addEventListener('playing', hold)
            }
          },
          onZone: (z, done) => {
            setZone(z)
            setArrived(done)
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
        // 페이지에서 돌아오며 그 화면을 얹어 두었다 — 캔버스는 스미지 않고 바로 서고, 방이 다 서면 얹은 화면을 걷는다
        const held = document.documentElement.dataset.deskHandoff === 'shot'
        if (held) canvas.style.transition = 'none'
        // 방이 다 선 뒤(실사 재질 · 셰이더 · 그림자까지)를 「섰다」로 친다 — 그 전엔 벽 · 책상이 빠진 덜 지은 방이 비친다.
        // 첫 화면 · 필름 끝의 검은 덮개는 그때까지 덮고 있다. 떠 둔 페이지 화면을 얹고 돌아온 길은 캔버스가 그 밑에서 바로 선다
        const eng = engine
        // 시한이 먼저 오면 엔진이 그리기 시작하고(방이 다 지어진 뒤에) 그때 연다 — 덜 지은 방을 비추지 않는다
        const settled = Promise.race([eng.ready, cap.then(() => (disposed ? undefined : eng.reveal()))])
        // 첫 화면이 없는 길 — 돌아온 길이면 카메라가 그 물건 앞에서 물러나고(play 는 아무 일도 않는다), 돌아온 기록이 없으면
        // (뒤로 가기로 덮개만 남았거나 저장소가 막혔다) 클로즈업에서 물러난다 — 어느 쪽이든 클로즈업에 갇히지 않게 늘 play 한다
        if (held) {
          requestAnimationFrame(() => setMode('3d'))
          void settled.then(() => {
            if (disposed) return
            releaseHandoff()
            goLive(eng)
          })
        } else if (!pourRef.current)
          void settled.then(() => {
            if (disposed) return
            requestAnimationFrame(() => setMode('3d'))
            goLive(eng)
          })
        else if (!isOpeningCapture())
          void settled.then(async () => {
            // 첫 화면 → 3D: 남은 만큼 잔을 채우고(가득 = 3D 의 커피 높이), 김이 한 번 피어오르는 사이 같은 구도의 캔버스로 스민 뒤 물러난다
            const pour = pourRef.current
            const reduced = reducedNow()
            for (const v of openingRef.current?.querySelectorAll<HTMLVideoElement>('video[data-lean]') ?? []) {
              delete v.dataset.lean
              if (v.dataset.src) v.play().catch(() => {})
            }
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
            goLive(eng)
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
      engine?.dispose()
      engineRef.current = null
    }
  }, [])

  useFrameBridge({ engineRef, latest, setPages, setCanBack, turnPage })

  const atPaper = zone === 'paper' && arrived
  const paperFrame = useFrameBox(atPaper ? 'paper' : null, engineRef)
  const paperBox = paperFrame && { left: paperFrame.left, right: paperFrame.right, mid: (paperFrame.top + paperFrame.bottom) / 2 }
  const atClip = zone === 'clipboard' && arrived
  const clipBox = useFrameBox(atClip ? 'clipboard' : null, engineRef)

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
    let live = true
    const print = () => {
      const cur = latest.current
      engineRef.current?.setLabels(cur.labels)
      engineRef.current?.setDeck(cur.deckNav, cur.deckUtil, cur.deckCopy)
    }
    print()
    // 한글 글꼴(D2Coding)은 쓰인 글자의 조각만 받는다 — 아직 안 받은 조각이 있으면 받아 온 뒤 한 번 더 찍는다(캔버스는 스스로 다시 그리지 않는다)
    const text = printText(latest.current)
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
  const tagItem = isZoneId(tagZone) ? nav.find((n) => n.zone === tagZone) : null
  // 테마 — 누르면 갈 쪽(지금 언어로만). 창의 이름표도 같은 말
  const toDark = theme === 'light'
  const themeLabel = t(toDark ? DESK_COPY.toDark : DESK_COPY.toLight)
  const themeAria = t(toDark ? DESK_COPY.toDarkLabel : DESK_COPY.toLightLabel)
  const windowLabel = themeLabel
  // 메뉴 밖 물건(창 · 책장 · 게양대 · 턴테이블 · 전화기 · 명함 꽂이)의 이름. 음악이 흐르는 동안의 이름엔 막대 셋이 함께 출렁인다(아래 tagWord)
  const stopMusic = ko ? '음악 끄기' : 'Stop music'
  const tagExtra: Partial<Record<string, string>> = {
    window: windowLabel,
    shelf: ko ? '블로그 ↗' : 'Blog ↗',
    flag: t(DESK_COPY.flagTo),
    music: musicOn ? stopMusic : ko ? '음악 틀기' : 'Play music',
    phone: t(DESK_COPY.phoneTag),
    card: t(DESK_COPY.cardTag),
  }
  // 연락 카드가 열려 있으면 전화기 이름표는 걷는다(카드와 겹친다)
  const tagLabel = (tagItem && t(ZONE_TAG[tagItem.zone])) ?? (tagZone && tagZone !== popup ? (tagExtra[tagZone] ?? null) : null)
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
  const clipBackBtn = usePresence(atClip && clipBox && canBack && canBack === clipBox.win ? 'on' : null, 200)
  // 연락 카드 — 열리면 카드에 초점, Esc · 카드 밖을 누르면 닫힌다(물건 앞으로 다가가면 onZone 이 닫는다)
  const contact = usePresence(contactOn ? 'on' : null, 200)
  const contactCard = useRef<HTMLDivElement>(null)
  const namecard = usePresence(cardOn ? 'on' : null, 260)
  const namecardCard = useRef<HTMLDivElement>(null)
  // 전화기 · 명함 꽂이를 누르면 — 닫혀 있으면 연다(전화기는 벨이 울리고 복사 표시는 새로), 열려 있으면 닫는다. 다른 카드는 접힌다
  const togglePopup = (p: Popup) => {
    if (popup === p) return setPopup(null)
    setCopied(false)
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
  useEffect(() => {
    if (!copied) return
    const id = window.setTimeout(() => setCopied(false), 1800)
    return () => window.clearTimeout(id)
  }, [copied])
  const copyEmail = async () => {
    try {
      await navigator.clipboard.writeText(EMAIL)
      setCopied(true)
    } catch {
      // 클립보드를 쓸 수 없으면(권한 · 오래된 브라우저) 주소 글자를 골라 둔다 — 바로 복사할 수 있게
      const el = contactCard.current?.querySelector('[data-addr]')
      if (el) window.getSelection()?.selectAllChildren(el)
    }
  }

  return (
    <main
      className={styles.root}
      data-theme={theme}
      data-ready={mode === '3d' ? '1' : mode === 'load' ? 'load' : '0'}
      data-zone={zone ?? ''}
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

      {/* 수납장 위 전화기 옆 — 연락 카드(엔진이 자리를 옮긴다). 주소 · 메일 쓰기(mailto) · 주소 복사 */}
      <div ref={contactRef} className={styles.contact}>
        {contact.shown && (
          <div ref={contactCard} className={styles.contactCard} data-state={contact.state} role="dialog" aria-label={t(DESK_COPY.contactTitle)} tabIndex={-1}>
            <p className={styles.contactTitle}>{t(DESK_COPY.contactTitle)}</p>
            <p className={styles.contactAddr} data-addr>
              {EMAIL}
            </p>
            <div className={styles.contactActions}>
              <a className={styles.contactBtn} data-primary href={`mailto:${EMAIL}?subject=${encodeURIComponent(t(DESK_COPY.contactSubject))}`} onClick={() => setPopup(null)}>
                {t(DESK_COPY.contactWrite)}
              </a>
              <button type="button" className={styles.contactBtn} onClick={copyEmail} aria-live="polite">
                {copied ? t(DESK_COPY.contactCopied) : t(DESK_COPY.contactCopy)}
              </button>
            </div>
            <button type="button" className={styles.contactClose} onClick={() => setPopup(null)} aria-label={t(DESK_COPY.contactClose)}>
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
            {/* 실제 명함처럼 — 90 × 50mm 비율의 종이 한 장. 위: 이름(한국어 화면은 한글 이름 + 영문 이름) · 직함, 아래: 연락처 · 사이트 주소 */}
            <div className={styles.namecardTop}>
              <p className={styles.namecardName}>
                {ko ? PROFILE.identity.name : PROFILE.identity.nameEn}
                {ko && <span className={styles.namecardNameEn}>{PROFILE.identity.nameEn.toUpperCase()}</span>}
              </p>
              <p className={styles.namecardRole}>{t(DESK_COPY.cardRole)}</p>
            </div>
            <div className={styles.namecardBottom}>
              <ul className={styles.namecardLinks}>
                {CARD_LINKS.map((l) => (
                  <li key={l.id}>
                    <a href={l.href} target={l.id === 'email' ? undefined : '_blank'} rel={l.id === 'email' ? undefined : 'noopener noreferrer'}>
                      <CardIcon id={l.id} />
                      <span>{l.text}</span>
                    </a>
                  </li>
                ))}
              </ul>
              <p className={styles.namecardSite}>{(PROFILE.contact.url ?? '').replace(/^https?:\/\//, '')}</p>
            </div>
            <button type="button" className={styles.namecardSave} onClick={() => saveVcard(ko)} aria-label={t(DESK_COPY.cardSave)} title={t(DESK_COPY.cardSave)}>
              <svg viewBox="0 0 16 16" aria-hidden>
                <path d="M8 2.5v7.5M4.8 6.8 8 10l3.2-3.2M3.5 13h9" />
              </svg>
            </button>
            <button type="button" className={styles.namecardClose} onClick={() => setPopup(null)} aria-label={t(DESK_COPY.contactClose)}>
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
          {barTitle && (
            <p className={styles.barTitle} data-hide={clipBackBtn.shown ? '' : undefined}>
              {barTitle}
            </p>
          )}
          <div className={styles.barRight}>
            <button type="button" className={styles.barBtn} onClick={() => openFull()} tabIndex={zone ? 0 : -1}>
              {ko ? '크게 열기' : 'Open'}
              <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden>
                <path d="M6.5 3.5h6v6M12.5 3.5 4 12" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
        </div>

        {/* 클립보드 집게 왼쪽 — 스킬 영역 장에서 점검표(목록)로. 집게(폭 = 종이의 0.476배)는 종이 윗변 위 1.6cm(종이 높이의 0.045배)에 걸려 있다.
            세로는 집게 가운데에 맞추되 종이 윗변보다 6px 위에서 그친다(종이를 가리지 않게). 집게 왼쪽이 위 막대의 「← 작업실」과 겹치면
            글자를 접고 아이콘 단추만 남긴다. 그만한 틈도 없으면(좁은 화면) 집게 오른쪽에 선다 */}
        {clipBackBtn.shown &&
          clipBox &&
          (() => {
            const cx = (clipBox.left + clipBox.right) / 2
            const half = (clipBox.right - clipBox.left) * 0.238
            const clipL = cx - half - 10
            const mid = clipBox.top - (clipBox.bottom - clipBox.top) * 0.045
            // 단추(높이 h)를 세로 c 에 세우면 들어갈 수 있는 왼끝 — 위 막대 높이에 걸치면 「← 작업실」 오른끝 + 틈
            const floor = (c: number, h: number) => (c - h / 2 < BAR_BACK.bottom + 6 ? BAR_BACK.right + 8 : 0)
            const above = (h: number) => Math.min(mid, clipBox.top - 6 - h / 2)
            const below = BAR_BACK.bottom + 6 + CLIP_ICON_H / 2
            const fullW = ko ? 92 : 116
            let mode: 'full' | 'icon' | 'right' = 'right'
            let y = above(CLIP_BACK_H)
            if (clipL - fullW >= floor(y, CLIP_BACK_H)) mode = 'full'
            else if (clipL - CLIP_ICON_H >= floor((y = above(CLIP_ICON_H)), CLIP_ICON_H)) mode = 'icon'
            else if (below + CLIP_ICON_H / 2 <= clipBox.top - 4) {
              mode = 'icon'
              y = below
            } else y = above(CLIP_BACK_H)
            const label = t(DESK_COPY.toChecklist)
            return (
              <button
                type="button"
                className={styles.clipBack}
                data-state={clipBackBtn.state}
                data-side={mode === 'right' ? 'right' : 'left'}
                data-compact={mode === 'icon' ? '' : undefined}
                aria-label={mode === 'icon' ? label : undefined}
                title={mode === 'icon' ? label : undefined}
                style={{
                  ['--cb-x' as string]: `${mode === 'right' ? cx + half + 10 : clipL}px`,
                  ['--cb-y' as string]: `${y}px`,
                }}
                onClick={clipBack}
              >
                {mode === 'icon' ? (
                  // 점검표 — 체크 표시 셋 · 줄 셋(옆의 「← 작업실」 화살표와 헷갈리지 않게)
                  <svg viewBox="0 0 24 24" aria-hidden>
                    <path d="M10 6.5h10M10 12h10M10 17.5h10M3.5 6.5l1.5 1.5 2.5-2.5M3.5 12l1.5 1.5 2.5-2.5M3.5 17.5l1.5 1.5 2.5-2.5" />
                  </svg>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" aria-hidden>
                      <path d="M19 12H5M11 6l-6 6 6 6" />
                    </svg>
                    {label}
                  </>
                )}
              </button>
            )
          })()}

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
