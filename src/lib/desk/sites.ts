// 책상 위 스크래치 노트의 웹사이트 — 장마다 한 사이트. 장의 낙서는 workspace/doodles.ts 가 사이트마다 따로 그린다.
// 사이트를 더하면: 여기 한 줄 · doodles.ts 의 그리기 하나 · next.config.ts 의 frame-src · public/desk/sites/<id>.webp(첫 화면 사진).

export const DESK_SITES = [{ id: 'realish', name: 'Realish', url: 'https://realish.vercel.app/en?theme=dark' }] as const

export type DeskSite = (typeof DESK_SITES)[number]
export type DeskSiteId = DeskSite['id']

/** 옆 화면의 iframe 이 그리는 폭 — 사이트의 넓은 화면 배치 그대로 받아 줄여 보인다 */
export const SITE_FRAME = { w: 1920, h: 1080 }

export const siteHost = (url: string) => new URL(url).host
