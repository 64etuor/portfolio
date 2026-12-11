// 낮 · 밤의 저장 자리와 첫 페인트 전 부트 스크립트 — 서버(루트 레이아웃)도 읽는 순수 값만 둔다.
// 구독 · 훅은 theme.ts(클라이언트)에 있다.
//
// 처음엔 서울의 해 뜨고 지는 시각으로 낮 · 밤이 저절로 정해진다(방의 시계 · 창 밖 날씨도 서울).
// 사용자가 바꾸면 그 값은 지금 「낮」 또는 「밤」 동안만 이어지고, 다음에 해가 뜨거나 지면 다시 저절로 맞춰진다.
export type ThemeId = 'light' | 'dark'

export const THEME_STORAGE_KEY = 'pf-theme'
/** 사용자가 고른 때의 낮 · 밤 구간 — 지금 구간과 같을 때만 고른 값을 쓴다 */
export const THEME_PERIOD_KEY = 'pf-theme-at'

/**
 * 지금 서울의 낮 · 밤과 그 구간 이름(예: d20261212 · n20261212 — 해 뜨기 전 새벽은 전날 밤에 묶인다).
 * 해 뜨고 지는 시각은 달마다 가운데 날 값(KST, 분) — 달 사이 오차는 20분 안팎.
 * 부트 스크립트에 소스째 박아 넣는다(prod CSP 에 eval 이 없다) — 바깥 값을 쓰지 않는 닫힌 함수로 둔다.
 */
export function seoulPhase(): { theme: ThemeId; id: string } {
  const R = [464, 443, 406, 361, 326, 311, 324, 350, 376, 403, 432, 458]
  const S = [1059, 1090, 1118, 1145, 1171, 1194, 1192, 1164, 1120, 1077, 1044, 1035]
  const now = Date.now() + 324e5
  const d = new Date(now)
  const m = d.getUTCMonth()
  const n = d.getUTCHours() * 60 + d.getUTCMinutes()
  const day = n >= R[m] && n < S[m]
  const e = new Date(day || n >= S[m] ? now : now - 432e5)
  return { theme: day ? 'light' : 'dark', id: (day ? 'd' : 'n') + (e.getUTCFullYear() * 1e4 + (e.getUTCMonth() + 1) * 100 + e.getUTCDate()) }
}

/** 첫 페인트 전에 html[data-theme] 를 맞춘다(덮개 · 글자 색이 번쩍이지 않게). */
export const THEME_BOOT_SCRIPT = `try{var p=(${seoulPhase.toString()})(),t=localStorage.getItem('${THEME_STORAGE_KEY}'),a=localStorage.getItem('${THEME_PERIOD_KEY}');document.documentElement.dataset.theme=(t==='dark'||t==='light')&&a===p.id?t:p.theme}catch(e){document.documentElement.dataset.theme='light'}`
