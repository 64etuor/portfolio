// 3D 인쇄물 글자의 한글 글꼴 — keys/draw 와 떼어 둔다(첫 화면 조각에 draw 를 끌어오지 않게)
import type { DeckKeySpec, PreviewLabels } from './engine'
import type { PrintCopy } from './keys/draw'

/** 3D 인쇄물(키 판 · 미리보기)에 찍히는 글자 — 그 글자가 든 한글 글꼴 조각을 미리 받는다 */
export function printText(cur: { labels: PreviewLabels; deckNav: DeckKeySpec[]; deckUtil: DeckKeySpec[]; deckCopy: PrintCopy }) {
  return [...Object.values(cur.labels), ...cur.deckNav.map((k) => k.label ?? ''), ...cur.deckUtil.map((k) => k.label ?? k.text ?? ''), ...Object.values(cur.deckCopy)].join('')
}
/** 모노 글자의 한글(D2Coding) — 그 글자가 든 조각을 두 굵기로 받는다 */
export function loadKoMono(text: string) {
  if (!document.fonts || !/[\u3131-\uD7A3]/.test(text)) return Promise.resolve()
  return Promise.all(["500 16px 'D2Coding'", "600 16px 'D2Coding'"].map((f) => document.fonts.load(f, text).catch(() => undefined))).then(() => undefined)
}
