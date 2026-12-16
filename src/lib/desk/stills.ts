// 코르크 보드(/scenes)의 폴라로이드 사진 = 장면을 미리 찍어 둔 스틸(scripts/capture-stills.ts).
// 보드에서는 장면을 돌리지 않는다 — 열두 장면을 한꺼번에 돌리면 무겁다. 누르면 그 장면이 열린다.

import { stillVersion } from './assets'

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
}

/** 정지 프레임(?t=초)으로 찍는 three.js 씬 — 소프트웨어 GL 에서 셰이더 컴파일이 늦어도 같은 장면이 찍힌다 */
export const STILL_FREEZE_T: Record<string, number> = {
  'x-mrp': 13.8,
  'x-cost': 4.2,
  'x-scm': 4.2,
  'x-robot-teach': 4.2,
  'x-hw-design': 4.2,
  'x-devops': 10.9,
  'x-mes-line': 7,
  'x-smart-factory': 7,
  'x-db-model': 4.2,
  'x-notion-os': 4.6,
  'x-boule': 4.2,
}

export const stillFile = (key: string, locale: StillLocale) => `${key}.${locale}.webp`

/** ?v= 는 사진 파일 해시(assets.json) — 다시 찍으면 캐시가 저절로 풀린다 */
export const stillUrl = (file: string, locale: StillLocale) => {
  const key = file.replace(/\.html$/, '')
  return `/stills/${stillFile(key, locale)}?v=${stillVersion(key, locale)}`
}
