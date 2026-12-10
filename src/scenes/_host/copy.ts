// 장면 글자의 표준 — 모든 장면은 화면에 쓰는 글자를 자기 폴더의 copy.ts 한 곳에 { ko, en } 쌍으로 둔다.
//
//   // src/scenes/<scene>/copy.ts
//   import { l } from '../_host/copy'
//   export const COPY = {
//     title: l('레이저 용접', 'Laser welding'),
//     meters: { prf: l('반복률', 'Rep. rate'), pw: l('펄스 폭', 'Pulse width') },
//     steps: [l('전도형', 'Conduction'), l('키홀', 'Keyhole')],
//   }
//
//   // view.tsx (React)                         // runtime.ts · draw.ts (명령형)
//   const t = useCopy(COPY, locale)             const t = resolveCopy(COPY, locale)  // 마운트 때 한 번
//   <b>{t.title}</b>                            ctx.fillText(t.meters.prf, x, y)
//
// 규칙
// - 한글 문자열 리터럴은 copy.ts 에만 둔다(주석은 자유). scripts/check-scene-copy.ts 가 지킨다.
// - 영어는 한국어를 「번역」하지 않고 같은 뜻을 영어로 쓴다 — 문장 조각을 이어 붙여 한 문장을 만들지 않는다.
//   문장 안에 강조가 있으면 조각이 아니라 문장 단위 쌍으로 두고, 강조는 view 에서 나눈다.
// - 언어가 바뀌면 LazyScene 이 장면을 새로 마운트한다 — 런타임은 마운트 때 받은 locale 만 알면 된다.

import { useMemo } from 'react'
import type { Locale, LocalizedString } from '@/i18n/content'

export type L = LocalizedString

/** 한 줄의 { ko, en } 쌍 */
export const l = (ko: string, en: string): L => ({ ko, en })

const isL = (v: unknown): v is L => typeof v === 'object' && v !== null && !Array.isArray(v) && Object.keys(v).length === 2 && typeof (v as L).ko === 'string' && typeof (v as L).en === 'string'

/** 쌍 하나를 고른다 */
export const tr = (v: L, locale: Locale | undefined): string => (locale === 'en' ? v.en : v.ko)

/** copy 나무 전체에서 쌍을 문자열로 바꾼 모양 */
export type Resolved<T> = T extends L
  ? string
  : T extends (...args: never[]) => unknown
    ? T
    : T extends readonly (infer U)[]
      ? Resolved<U>[]
      : T extends object
        ? { [K in keyof T]: Resolved<T[K]> }
        : T

/** copy 나무를 한 언어로 푼다 — 쌍이 아닌 값(숫자 · 색 · 좌표)은 그대로 둔다 */
export function resolveCopy<T>(tree: T, locale: Locale | undefined): Resolved<T> {
  const walk = (v: unknown): unknown => {
    if (isL(v)) return tr(v, locale)
    if (Array.isArray(v)) return v.map(walk)
    if (v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype) {
      const out: Record<string, unknown> = {}
      for (const [k, x] of Object.entries(v)) out[k] = walk(x)
      return out
    }
    return v
  }
  return walk(tree) as Resolved<T>
}

/** React 쪽 — 언어가 같으면 같은 객체 */
export function useCopy<T>(tree: T, locale: Locale | undefined): Resolved<T> {
  return useMemo(() => resolveCopy(tree, locale), [tree, locale])
}
