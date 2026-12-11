// 작업실 테마 — 낮(라이트, 기본)과 밤(다크). 물건의 색은 그대로 두고 빛만 바꾼다:
// 낮은 왼쪽 창으로 드는 햇빛이 창살 그림자를 벽 · 책상에 드리우고, 밤은 스탠드 하나와 모니터 불빛뿐이다.

import type { ThemeId } from '@/lib/desk/theme'

export type { ThemeId }

export interface Lighting {
  /** 창으로 드는 빛(방향광) — 색 · 세기 */
  sun: string
  sunK: number
  /** 하늘 · 바닥 반사(반구광) */
  sky: string
  ground: string
  hemiK: number
  /** 환경 반사 세기 */
  envK: number
  /** 스탠드 전구(스포트) · 갓 안 전구의 밝기 */
  lampK: number
  bulbK: number
  /** 모니터가 방에 비추는 빛 */
  screenK: number
  /** 노출 */
  exposure: number
  /** DOM 글자 · 덮개 */
  ink: string
  muted: string
  accent: string
  veil: string
}

export const LIGHTING: Record<ThemeId, Lighting> = {
  light: {
    sun: '#fff0d8',
    sunK: 3.1,
    sky: '#e9f0f7',
    ground: '#b8a284',
    hemiK: 1.05,
    envK: 0.32,
    lampK: 0,
    bulbK: 0.15,
    screenK: 0,
    exposure: 1,
    ink: '#1d1b18',
    muted: '#6b655c',
    accent: '#b4532f',
    veil: '#e7e1d6',
  },
  dark: {
    sun: '#8fa6d6',
    sunK: 0.5,
    sky: '#1b2233',
    ground: '#0d0c0b',
    hemiK: 0.07,
    envK: 0.035,
    lampK: 1.6,
    bulbK: 3.2,
    screenK: 0.6,
    exposure: 1.15,
    ink: '#efe9df',
    muted: '#a39a8d',
    accent: '#f0b36a',
    veil: '#0b0b0d',
  },
}
