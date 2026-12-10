// 코르크 보드(/scenes)의 폴라로이드 사진 = 장면을 미리 찍어 둔 스틸(scripts/capture-stills.ts).
// 보드에서는 장면을 돌리지 않는다 — 열두 장면을 한꺼번에 돌리면 무겁다. 누르면 그 장면이 열린다.

export type StillLocale = 'ko' | 'en'

/** 카드 사진 칸과 같은 16 : 10 */
export const STILL_SIZE = { w: 960, h: 600 }

/** 찍기 전에 기다릴 시간(ms) — 장면마다 첫 연출이 앉는 때가 다르다 */
export const STILL_SETTLE_MS: Record<string, number> = {
  default: 4200,
  '33-ax-era': 6800,
  '32-the-connector': 7400,
  '38-ending-catchphrase': 7000,
  'x-excel-to-db': 10000,
  'x-kip-evidence': 8500,
  'ide-coding': 9000,
}

/** 다시 찍으면 올린다(브라우저 캐시 무효화) */
export const STILL_VERSION = 2

export const stillFile = (key: string, locale: StillLocale) => `${key}.${locale}.webp`

export const stillUrl = (file: string, locale: StillLocale) => `/stills/${stillFile(file.replace(/\.html$/, ''), locale)}?v=${STILL_VERSION}`
