// 디자인 토큰 — 사이트 셸(작업실 · 페이지)의 값은 여기 하나가 정본이다.
//
// - CSS: `npm run gen:tokens` 가 src/app/tokens.css 를 만든다(손으로 고치지 않는다). `npm run check:tokens` 가 CI 에서 둘이 어긋나면 막는다.
// - TS: 3D 재질 · 캔버스 · el.animate 는 이 파일을 그대로 import 한다(값을 다시 적지 않는다).
// - 장면(src/scenes)은 각자 고유한 룩이라 여기 들지 않는다(docs/experiments/2026-06-24-webgl-postfx.md).
//
// 이름 규칙 — CSS 변수 이름은 아래 각 묶음의 머리말대로 만든다(tokens.css 를 보면 된다).

export type ThemeId = 'light' | 'dark'

// ── 낮 · 밤과 상관없는 것 ────────────────────────────────────────────────

/** 움직임 — CSS --ease-* · --dur-*(ms), JS 는 src/lib/motion.ts 의 EASE · DUR 로 같은 값을 쓴다 */
export const MOTION = {
  ease: {
    /** 기본: 빠르게 나와 길게 내려앉는다(등장 · 이동) */
    out: 'cubic-bezier(0.2, 0.8, 0.2, 1)',
    /** 대칭에 가까운 표준 곡선(겹쳐 바뀌는 페이드 · 덮개 걷기) */
    standard: 'cubic-bezier(0.4, 0, 0.2, 1)',
    /** 천천히 떠나 빨라진다(사라짐 · 덮기) */
    in: 'cubic-bezier(0.5, 0, 0.75, 0)',
    /** 아주 길게 감속(큰 면이 자리 잡을 때) */
    expo: 'cubic-bezier(0.16, 1, 0.3, 1)',
    /** 살짝 넘쳤다 돌아온다(누름 · 튀어 오름) */
    spring: 'cubic-bezier(0.34, 1.56, 0.64, 1)',
  },
  /** ms */
  dur: { fast: 160, base: 240, slow: 420, page: 560 },
} as const

/** 글 — 한글은 늘 Pretendard 로 떨어지게(OS 글꼴 이름 금지, Windows · macOS 같은 렌더). CSS --font-* · --fs-* · --lh-* · --track-* */
export const TYPE = {
  font: {
    sans: "'Pretendard Variable', sans-serif",
    mono: "'JetBrains Mono', 'D2Coding', 'Pretendard Variable', monospace",
    /** 제목 세리프는 하나 — 랜딩 이름과 같은 Playfair Display(+한글 Noto Serif KR) */
    display: "'Playfair Display', 'Noto Serif KR', 'Pretendard Variable', serif",
  },
  size: {
    '2xs': '10px',
    xs: '11px',
    sm: '12.5px',
    base: '14px',
    md: '15.5px',
    lg: '19px',
    xl: '24px',
    '2xl': 'clamp(28px, 4vw, 36px)',
    '3xl': 'clamp(32px, 5vw, 48px)',
  },
  leading: { tight: '1.2', snug: '1.4', body: '1.65' },
  /** 넓은 트래킹은 라틴 대문자 라벨에만. 한글이 들어갈 수 있는 요소는 kr */
  tracking: { label: '0.14em', kr: '0', heading: '-0.015em' },
} as const

/** 모서리 — CSS --radius-* */
export const RADIUS = { card: '14px', sm: '10px' } as const

/** 셸 단추(갤러리 · 프로젝트 등) — CSS --shell-btn-*. 색은 셸 별칭을 따른다 */
export const SHELL_BUTTON = {
  ink: 'var(--ink)',
  muted: 'var(--muted)',
  accent: 'var(--accent)',
  line: 'var(--line)',
  'hover-border': 'color-mix(in srgb, var(--accent) 50%, transparent)',
  'transition-duration': `${MOTION.dur.fast}ms`,
  'transition-easing': 'ease',
} as const

// ── 낮 · 밤 ─────────────────────────────────────────────────────────────

/** 작업실 팔레트 — 방 · 종이 · 글자 · 빛. CSS --desk-* (html[data-theme] 를 루트 레이아웃의 부트 스크립트가 첫 페인트 전에 맞춘다) */
export const DESK = {
  light: {
    wall: '#e9e3d8',
    wood: '#c49a6c',
    'wood-2': '#a67a4d',
    cork: '#c29262',
    /** 사진 재질에 곱하는 빛 — 낮은 그대로, 밤은 스탠드 빛만큼 */
    'wood-tint': '#ffffff',
    'cork-tint': '#ffffff',
    'paper-blend': 'multiply',
    frame: '#2a2622',
    board: '#8d5f3c',
    paper: '#fbf8f1',
    'paper-2': '#f3eee4',
    ink: '#1f1c18',
    'ink-2': '#3f3a33',
    /** 보조 글자 · 보조 강조 — 벽 · 덮개 위에서도 WCAG AA(4.5:1) 이상 */
    muted: '#5f584e',
    accent: '#b4532f',
    'accent-cool': '#285f69',
    line: 'rgba(31, 28, 24, 0.13)',
    veil: '#e7e1d6',
    /** 낮은 왼쪽 위 창에서 드는 햇빛 */
    light: 'radial-gradient(ellipse 90% 70% at 8% 0%, rgba(255, 246, 226, 0.55), transparent 62%)',
    shadow: '0 1px 1px rgba(60, 40, 20, 0.08), 0 14px 28px -10px rgba(60, 40, 20, 0.28), 0 40px 80px -30px rgba(60, 40, 20, 0.35)',
    pill: 'color-mix(in oklab, var(--desk-paper) 80%, transparent)',
  },
  dark: {
    wall: '#1b1815',
    wood: '#3a2c20',
    'wood-2': '#2a1f16',
    cork: '#5b432d',
    'wood-tint': '#4a3a2e',
    'cork-tint': '#4b3b2e',
    /** 섬유 타일을 overlay 로 — 어두운 바탕에선 곱하기처럼 작용해 종이는 어둡게 남고 결만 보인다(soft-light 는 회색으로 들떠 글자 대비가 무너졌다) */
    'paper-blend': 'overlay',
    frame: '#0e0d0c',
    board: '#3f2a1b',
    paper: '#201d19',
    'paper-2': '#191714',
    ink: '#efe8dc',
    'ink-2': '#cfc6b7',
    /** 밤 종이(섬유 overlay 후 약 #48423b) 위에서도 AA */
    muted: '#bab2a5',
    accent: '#f0b36a',
    'accent-cool': '#7cc3cc',
    line: 'rgba(239, 232, 220, 0.12)',
    veil: '#0b0b0d',
    /** 밤엔 오른쪽 위 스탠드 하나 — 따뜻한 웅덩이 */
    light: 'radial-gradient(ellipse 70% 60% at 88% 0%, rgba(255, 196, 120, 0.16), transparent 65%)',
    shadow: '0 1px 1px rgba(0, 0, 0, 0.4), 0 18px 36px -12px rgba(0, 0, 0, 0.6), 0 50px 90px -30px rgba(0, 0, 0, 0.7)',
    pill: 'color-mix(in oklab, var(--desk-paper) 78%, transparent)',
  },
} as const

/**
 * 작업실 홈(3D 방 위)의 글자 층 — CSS --ws-*, 3D 쪽은 components/workspace/theme.ts LIGHTING 이 같은 값을 쓴다.
 * 벽(회벽) 위에 직접 놓이는 글이라 종이 위 글(DESK.ink · muted)보다 한 톤 부드럽다
 */
export const WORKSPACE = {
  light: { veil: '#e7e1d6', ink: '#1d1b18', muted: '#6b655c', accent: '#b4532f' },
  dark: { veil: '#0b0b0d', ink: '#efe9df', muted: '#a39a8d', accent: '#f0b36a' },
} as const

/**
 * 셸 별칭 — 페이지 CSS 가 쓰는 이름(--bg · --ink · --accent …). 값은 작업실 팔레트를 가리킨다.
 * 이름이 곧 CSS 변수 이름이다(--<키>)
 */
export const SHELL = {
  light: {
    bg: 'var(--desk-paper)',
    panel: 'var(--desk-paper-2)',
    ink: 'var(--desk-ink)',
    muted: 'var(--desk-muted)',
    accent: 'var(--desk-accent)',
    line: 'var(--desk-line)',
    'accent-cool': 'var(--desk-accent-cool)',
    'bg-deep': 'var(--desk-paper)',
    'ink-hi': '#15130f',
    'ink-2': 'var(--desk-ink-2)',
    'ink-3': '#5a544b',
    'ink-deep': 'rgba(31, 28, 24, 0.32)',
    'page-wash': 'transparent',
    'scan-opacity': '0',
    'vignette-opacity': '0',
    'surface-1': 'rgba(255, 255, 255, 0.5)',
    'surface-2': 'rgba(255, 255, 255, 0.85)',
    'shadow-lift': '0 16px 34px -18px rgba(60, 40, 20, 0.4), 0 2px 6px rgba(60, 40, 20, 0.12)',
    'shell-btn-hover-bg': 'rgba(31, 28, 24, 0.05)',
    'shell-btn-hover-glow': 'none',
  },
  dark: {
    bg: 'var(--desk-paper)',
    panel: 'var(--desk-paper-2)',
    ink: 'var(--desk-ink)',
    muted: 'var(--desk-muted)',
    accent: 'var(--desk-accent)',
    line: 'var(--desk-line)',
    'accent-cool': 'var(--desk-accent-cool)',
    'bg-deep': 'var(--desk-paper)',
    'ink-hi': '#fbf6ec',
    'ink-2': 'var(--desk-ink-2)',
    'ink-3': '#b3aa9c',
    'ink-deep': 'rgba(239, 232, 220, 0.3)',
    'page-wash': 'transparent',
    'scan-opacity': '0',
    'vignette-opacity': '0',
    'surface-1': 'rgba(255, 255, 255, 0.025)',
    'surface-2': 'rgba(255, 255, 255, 0.05)',
    'shadow-lift': '0 18px 40px -18px rgba(0, 0, 0, 0.75), 0 2px 8px rgba(0, 0, 0, 0.35)',
    'shell-btn-hover-bg': 'rgba(255, 255, 255, 0.06)',
    'shell-btn-hover-glow': 'none',
  },
} as const

/**
 * 잉크 셸 — 원래의 어두운 셸 값. 화면 속(모니터 안의 씬 · 필름, [data-screen])은 낮이어도 꺼진 방 안의 화면이라 늘 이 값이고,
 * 테마 표시가 서기 전의 기본값(:root)도 이것이다. 이름이 곧 CSS 변수 이름이다(--<키>)
 */
export const INK = {
  bg: '#0b0d10',
  panel: '#14171c',
  ink: '#e9e9ec',
  muted: '#8b909a',
  accent: '#e07a5f',
  line: 'rgba(233, 233, 236, 0.12)',
  'accent-cool': '#5fb5c2',
  'bg-deep': '#070809',
  'ink-hi': '#f3f4f6',
  'ink-2': '#c4c8ce',
  'ink-3': '#b2b6bd',
  'ink-deep': '#4a4f57',
  /** 읽는 페이지 공통 배경: 상단 광원 → 딥 블랙 */
  'page-wash': 'radial-gradient(ellipse 130% 120% at 50% 0%, #0c0f14 0%, #070809 62%, #000 100%)',
  'surface-1': 'rgba(255, 255, 255, 0.022)',
  'surface-2': 'rgba(255, 255, 255, 0.045)',
  'shell-btn-hover-bg': 'rgba(255, 255, 255, 0.06)',
} as const

/** 기본값(:root)에만 있는 잉크 셸 값 — 화면 속([data-screen])은 이것들을 지금 테마에서 물려받는다 */
export const INK_ROOT = {
  /** 읽는 페이지의 스캔라인 세기 — 질감은 남기되 본문 가독성을 먼저 */
  'scan-opacity': '0.3',
  'shadow-lift': '0 18px 40px -18px rgba(0, 0, 0, 0.75), 0 2px 8px rgba(0, 0, 0, 0.35)',
  'shell-btn-hover-glow': '0 0 14px color-mix(in srgb, var(--accent) 20%, transparent)',
} as const
