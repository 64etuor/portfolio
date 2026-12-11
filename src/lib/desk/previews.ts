// 작업실 물건 위의 미리보기 = 실제 페이지를 그 물건의 iframe 크기 그대로 찍어 둔 사진.
// 다가가면 같은 자리에 같은 크기로 실제 페이지(iframe)가 켜지므로, 사진 → 실물이 눈에 띄지 않게 이어진다.
//
// 크기의 정본은 여기 하나다 — 엔진(iframe 크기)과 촬영 스크립트(scripts/capture-previews.ts)가 함께 읽는다.
// 높이 = 폭 × 물건 면의 세로/가로(room.ts) — 엔진이 개발 중에 어긋남을 경고한다.
// 페이지가 바뀌면 `npm run gen:previews` 로 다시 찍는다(개발 서버가 떠 있어야 한다). 안 찍으면 e2e(desk-previews)가 막는다.

import type { ZoneId } from './zones'
import type { ThemeId } from './theme-boot'
import { previewVersion } from './assets'

export type PreviewLocale = 'ko' | 'en'
export type PreviewQuality = 'lo' | 'hi'

/** 넓은 화면에서 영역별 iframe 크기(px) */
export const PREVIEW_FRAMES: Record<ZoneId, { w: number; h: number }> = {
  computer: { w: 1024, h: 768 },
  poster: { w: 1280, h: 720 },
  board: { w: 1024, h: 736 },
  clipboard: { w: 760, h: 995 },
  paper: { w: 800, h: 1131 },
}

/** 저화질은 폭 1/4 — 둘러보기에서 먼저 뜨고, 고화질이 오면 바뀐다 */
export const PREVIEW_LO_SCALE = 0.25


/** 영역이 아닌 사진 — 프린터 옆 전체 이력서 더미의 맨 위 장(/resume 첫 쪽). iframe 이 켜지지 않으니 사진이 곧 실물이다 */
export const STACK_SHOT = { id: 'stack', href: '/resume', w: 800, h: 1131 } as const

export type ShotId = ZoneId | typeof STACK_SHOT.id

export const previewFile = (id: ShotId, theme: ThemeId, locale: PreviewLocale, q: PreviewQuality) => `${id}.${theme}.${locale}.${q}.webp`

/** 촬영 → 화면 크기 정착 대기(ms). 필름은 켜자마자의 부팅 화면을 찍는다 — 촬영과 e2e 대조가 같은 값을 쓴다 */
export const PREVIEW_SETTLE_MS = { default: 3500, computer: 1500 } as const

/** ?v= 는 사진 파일 해시(assets.json) — 다시 찍으면 캐시가 저절로 풀린다 */
export const previewUrl = (id: ShotId, theme: ThemeId, locale: PreviewLocale, q: PreviewQuality) =>
  `/previews/${previewFile(id, theme, locale, q)}?v=${previewVersion(`${id}.${theme}.${locale}`)}`
