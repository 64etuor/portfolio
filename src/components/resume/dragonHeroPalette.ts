/**
 * dragonHeroPalette — colors, glyph sets, fonts, and config defaults for the
 * résumé dragon hero. Values are kept verbatim from the original component:
 * phosphor grey on near-black with a restrained teal accent in place of the
 * playground's fire-orange.
 */

import type { DragonConfig } from './dragonHeroTypes'

// 잉크 — 페이지 셸 토큰(낮 · 밤)을 따른다. 아래 값은 토큰을 읽기 전의 기본(다크 CRT) 값이고,
// syncPalette() 가 캔버스가 놓인 자리의 --ink-hi · --ink-2 · --muted · --accent-cool 로 바꿔 끼운다.
// (ES 모듈의 live binding — 그리는 쪽은 import 한 이름을 그대로 쓰면 늘 지금 값을 본다.)
export let PHOS = '#d7d7d7'
export let PHOS_HI = '#e6ebf0'
export let DIM = '#8d8d8d'
export let ACCENT = '#5fb5c2' // restrained teal — replaces the demo's fire-orange

/** 캔버스가 놓인 자리의 셸 토큰으로 잉크를 맞춘다 — 그리기 전 · 낮/밤이 바뀐 뒤에 부른다. */
export function syncPalette(at: Element) {
  const cs = getComputedStyle(at)
  const read = (name: string, fallback: string) => cs.getPropertyValue(name).trim() || fallback
  PHOS = read('--ink-2', PHOS)
  PHOS_HI = read('--ink-hi', PHOS_HI)
  DIM = read('--muted', DIM)
  ACCENT = read('--accent-cool', ACCENT)
}

/** html[data-theme] 가 바뀔 때마다 부른다(작업실의 창 · 위 막대 단추 · 다른 문서). */
export function onThemeChange(cb: () => void): () => void {
  const mo = new MutationObserver(cb)
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  return () => mo.disconnect()
}

// Original dragon scale glyphs — kept verbatim from the playground.
export const DRAGON_CHARS =
  '◆◆◇▼█▓▓▒╬╬╬╬╬╬╬╬╬╬╫╫╫╪╪╪╧╧╤╤╥╥║║││┃┃╎╎╏╏::····..'.split('')
export const EMBER_CHARS = ['·', '•', '∘', '˚']
export const FIRE_CHARS = '*✦✧⁕❋✺◌•∘˚⋆·'.split('')
export const RUNE_CHARS = '龍火竜鱗焔ᚱᚦᛏ'.split('')

// ── Fonts ──
export const sans = (px: number) =>
  `800 ${px}px 'Pretendard Variable', sans-serif`
export const sansMed = (px: number) =>
  `600 ${px}px 'Pretendard Variable', sans-serif`
export const monoLabel = (px: number) =>
  `500 ${px}px 'JetBrains Mono', 'Pretendard Variable', monospace`

// ── Config (playground defaults, lightly tuned for a masthead) ──
export const CFG: DragonConfig = {
  segments: 46,
  speed: 0.18,
  scale: 0.85,
  wings: true,
  spines: true,
  push: 6,
  spring: 0.015,
  damping: 0.93,
  burnGravity: 0.5,
  fireRadius: 110,
  fireForce: 22,
  shake: true,
}

/** Spacing between dragon chain segments. */
export const SEG_SPACING = 10

export const MAX_EMBERS = 50
export const MAX_PARTICLES = 120
export const RUNE_N = 7

// ── Teal-tinted fire ramp: white-hot → teal → dim grey ──
export function fireColor(t: number): string {
  if (t < 0.2) {
    const g = (235 + t * 100) | 0
    return `rgb(255,255,${Math.min(255, g)})`
  }
  if (t < 0.55) {
    const f = (t - 0.2) / 0.35
    const r = (255 - f * 160) | 0
    const g = (255 - f * 74) | 0
    const b = (235 - f * 41) | 0
    return `rgb(${r},${g},${b})`
  }
  const f = (t - 0.55) / 0.45
  const r = (95 - f * 35) | 0
  const g = (181 - f * 100) | 0
  const b = (194 - f * 110) | 0
  return `rgb(${r},${g},${b})`
}
