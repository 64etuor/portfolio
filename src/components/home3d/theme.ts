// Home 3D 테마 — 스튜디오 바닥 · 강판 · 유리 키 · 글자의 색을 한 벌로 묶는다.
// 라이트가 기본(밝은 회색 배경지 위의 은색 강판), 다크는 같은 스튜디오의 밤(건메탈 강판 · 스모크 유리).
// 엔진은 두 벌 사이를 0.7초 동안 섞고, 인쇄 글자(캔버스)는 전환 한가운데서 한 번 다시 그린다.

export type ThemeId = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'pf-theme'

export interface HomeTheme {
  /** 바닥(배경지) — 가까운 쪽 · 먼 쪽 */
  floorNear: string
  floorFar: string
  /** 스포트 웅덩이의 색 · 세기 */
  hot: string
  hotK: number
  /** 바닥 그림자 짙기 */
  shadow: number
  /** 유리 몸 색(투과광에 곱해진다) · 유리 위 인쇄 색 · 강판 위 키 그림자 짙기 */
  resin: string
  glyph: string
  haloIdle: number
  /** 강판 색 */
  pane: string
  /** 환경 반사 세기 */
  env: number
  /** 글자 */
  ink: string
  muted: string
  accent: string
  rim: string
  /** 화면 전환 덮개 */
  veil: string
  /** TV(판 뒷면) — 옛 데스크톱 컴퓨터 같은 플라스틱 케이스 · 단추 · 단추 인쇄 · 볼륨 노브 · 케이스 인쇄 */
  tvCase: string
  tvKey: string
  tvGlyph: string
  tvKnob: string
  tvInk: string
}

export const THEMES: Record<ThemeId, HomeTheme> = {
  light: {
    floorNear: '#d9d9d7',
    floorFar: '#b4b4b2',
    hot: '#fbfaf7',
    hotK: 0.75,
    shadow: 0.5,
    resin: '#ffffff',
    glyph: '#15171b',
    haloIdle: 0.3,
    pane: '#d0d4d9',
    env: 1,
    ink: '#16181c',
    muted: '#5b6068',
    accent: '#b4532f',
    rim: 'rgba(255,255,255,0)',
    veil: '#d0d0ce',
    // 플래티넘 — 누렇게 바래기 전의 따뜻한 회백색
    tvCase: '#d9d2c2',
    tvKey: '#e2dccd',
    tvGlyph: '#55514a',
    tvKnob: '#3a3936',
    tvInk: '#4d4943',
  },
  dark: {
    floorNear: '#1b1d21',
    floorFar: '#0b0c0e',
    hot: '#3a3d44',
    hotK: 0.6,
    shadow: 0.65,
    resin: '#e8eef4',
    glyph: '#eef1f5',
    haloIdle: 0.5,
    pane: '#5b616b',
    env: 0.55,
    ink: '#eef0f3',
    muted: '#9aa0a9',
    accent: '#86d3c6',
    rim: 'rgba(255,255,255,0)',
    veil: '#0c0d10',
    // 검은 TV 모델 — 무광 흑색 케이스에 회백 인쇄
    tvCase: '#232326',
    tvKey: '#2c2c30',
    tvGlyph: '#c9c6bf',
    tvKnob: '#141416',
    tvInk: '#bdb9b1',
  },
}

/** 키마다 켜지는 각인 색(화면 값). */
export const KEY_TONE = {
  film: '#e8714f',
  gantt: '#3d8bff',
  scenes: '#8a6cff',
  skills: '#3fae63',
  resume: '#f0a623',
  sun: '#f5b301',
  moon: '#8fa7ff',
  locale: '#22b8a6',
} as const

export function readStoredTheme(): ThemeId {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY)
    if (saved === 'light' || saved === 'dark') return saved
  } catch {
    /* storage blocked */
  }
  return 'light'
}

/** 첫 페인트 전에 html[data-theme] 를 맞추는 인라인 스크립트(폴백 HTML 이 번쩍이지 않게). */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');document.documentElement.dataset.theme=(t==='dark'||t==='light')?t:'light'}catch(e){document.documentElement.dataset.theme='light'}`
