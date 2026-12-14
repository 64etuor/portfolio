// 3D 인쇄물 글자의 한글 글꼴 — keys/draw 와 떼어 둔다(첫 화면 조각에 draw 를 끌어오지 않게)
import type { WorkspaceOptions } from './engine'

/** 키 판과 미리보기에 쓰는 글자만 미리 받는다. */
export function printText({ labels, deck }: Pick<WorkspaceOptions, 'labels' | 'deck'>) {
  return [...Object.values(labels), ...deck.nav.map((k) => k.label ?? ''), ...deck.util.map((k) => k.label ?? k.text ?? ''), ...Object.values(deck.copy)].join('')
}
/** 모노 글자의 한글(D2Coding) — 그 글자가 든 조각을 두 굵기로 받는다 */
export function loadKoMono(text: string) {
  if (!document.fonts || !/[\u3131-\uD7A3]/.test(text)) return Promise.resolve()
  return Promise.all(["500 16px 'D2Coding'", "600 16px 'D2Coding'"].map((f) => document.fonts.load(f, text).catch(() => undefined))).then(() => undefined)
}
