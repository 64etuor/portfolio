// 낮 · 밤의 저장 자리와 첫 페인트 전 부트 스크립트 — 서버(루트 레이아웃)도 읽는 순수 값만 둔다.
// 구독 · 훅은 theme.ts(클라이언트)에 있다.
export type ThemeId = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'pf-theme'

/** 첫 페인트 전에 html[data-theme] 를 맞춘다(덮개 · 글자 색이 번쩍이지 않게). */
export const THEME_BOOT_SCRIPT = `try{var t=localStorage.getItem('${THEME_STORAGE_KEY}');document.documentElement.dataset.theme=(t==='dark'||t==='light')?t:'light'}catch(e){document.documentElement.dataset.theme='light'}`
