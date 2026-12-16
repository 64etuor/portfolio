// 홈의 TV 모듈(home3d) 안에서 열린 페이지인지 — iframe 의 window.name 은 그 안에서 페이지를 옮겨 다녀도 남는다.
// TV 안에서는 사이트 바를 숨기고(layout 의 부트 스크립트가 html[data-embed="tv"] 를 단다), 필름이 끝나거나
// HOME 으로 나가려 하면 홈(부모)에 알려 판을 다시 앞면으로 뒤집게 한다.

export const TV_FRAME_NAME = 'pf-tv'
// 보드의 사진은 작은 iframe 안에서 재생하지 않고 부모의 장면 페이지로 연다.
export const TV_SCENE = 'pf:tv-scene'
export const TV_MESSAGE = 'pf:tv'

export type TvExitReason = 'film-end' | 'home'

// TV 의 하드웨어 단추(홈 쪽 3D)가 페이지 안 단추를 대신한다 — TV 안에서는 페이지가 제 단추를 숨기고(data-tv-hide),
// 홈이 명령을 내려보내고(TV_CMD), 페이지는 제 상태를 올려보낸다(TV_STATE). 같은 출처끼리만 주고받는다.
export const TV_CMD = 'pf:tv-cmd'
const TV_STATE = 'pf:tv-state'
/** 필름 → 홈: 부팅 장면이 끝났다 — 홈은 화면 속에서 부팅까지만 보여 주고, 여기서 크게 보기로 파고든다 */
export const TV_BOOTED = 'pf:tv-booted'
/** 크게 보기로 넘어갈 때 필름이 이어 틀 장면(부팅 다음) */
export const FILM_AFTER_BOOT = 1

export type TvCommand = { type: typeof TV_CMD; cmd: 'toggle-pause' | 'rewind' | 'back' } | { type: typeof TV_CMD; cmd: 'page'; step: 1 | -1 }

/** 페이지 → 홈. 여러 장으로 나뉜 종이(이력서)의 지금 장 — 홈이 종이 옆에 넘김 화살표를 단다 */
export const TV_PAGES = 'pf:tv-pages'
export interface TvPages {
  type: typeof TV_PAGES
  at: number
  total: number
}

/** 페이지 → 홈. 이 장에 「목록으로」 돌아가는 길이 있는가(스킬 영역 장 → 점검표) — 홈이 클립보드 집게 왼쪽에 단추를 달고, 누르면 'back' 을 내려보낸다 */
export const TV_BACK = 'pf:tv-back'
export interface TvBack {
  type: typeof TV_BACK
  on: boolean
}

/** 페이지 → 홈. 스킬 클립보드에서 고른 장면들 — 작업실의 클립보드 앞 홀로그램이 같은 장면을 띄운다(빈 목록 = 꺼짐) */
export const TV_HOLO = 'pf:tv-holo'
export interface TvHolo {
  type: typeof TV_HOLO
  items: { file: string; slug: string }[]
  /** 크게 띄워 재생할 장(items 의 자리) — 없으면 고리가 천천히 돈다 */
  focus: number | null
}

/** 페이지 → 홈. `transport` = 되감기 · 재생 단추를 쓸 수 있는 페이지인가(필름). */
interface TvState {
  type: typeof TV_STATE
  transport: boolean
  paused?: boolean
}

export function postTvState(state: Omit<TvState, 'type'>) {
  window.parent.postMessage({ type: TV_STATE, ...state }, window.location.origin)
}

export function isInTv(): boolean {
  return typeof window !== 'undefined' && window.name === TV_FRAME_NAME && window.parent !== window
}

export function exitTv(reason: TvExitReason) {
  window.parent.postMessage({ type: TV_MESSAGE, reason }, window.location.origin)
}

// 보드 링크는 React가 준비되기 전에도 클릭·Enter가 가능하므로 첫 페인트 전에 연결한다.
function bootEmbed(frameName: string, sceneMessage: string) {
  if (window.name !== frameName || window.parent === window) return
  document.documentElement.dataset.embed = 'tv'
  if (location.pathname !== '/scenes') return
  document.addEventListener(
    'click',
    (event) => {
      if (event.button !== 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return
      if (!(event.target instanceof Element)) return
      const link = event.target.closest<HTMLAnchorElement>('a[href^="/s/"]')
      if (!link) return
      event.preventDefault()
      window.parent.postMessage({ type: sceneMessage, path: link.pathname }, location.origin)
    },
    true,
  )
}

export const TV_EMBED_BOOT_SCRIPT = `(${bootEmbed.toString()})('${TV_FRAME_NAME}','${TV_SCENE}')`
