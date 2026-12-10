// Decision OS — internal runtime types shared between Scene.tsx and the
// extracted draw/runtime modules. These describe the effect-local state object
// and the DOM-query context that builder functions are threaded with.

import type { Locale } from '@/i18n/content'
import type { Resolved } from '../_host/copy'
import type { COPY } from './copy'

/** 한 언어로 푼 화면 글자 — 마운트 때 한 번 */
export type DecisionCopy = Resolved<typeof COPY>

/** Scoped element-query helper bound to the ref container. */
export type QuerySel = <T extends Element = HTMLElement>(sel: string) => T | null

/** DOM context for builder functions: the root container, scoped query, and SVG. */
export interface SceneCtx {
  root: HTMLDivElement
  locale: Locale
  t: DecisionCopy
  $: QuerySel
  $svg: SVGSVGElement
}

/** Mutable view/transform state owned by the effect and threaded into builders. */
export interface SceneState {
  viewMode: 'tree' | 'rank'
  selId: string
  tx: number
  ty: number
  scale: number
  positions: Record<string, { x: number; y: number }>
}
