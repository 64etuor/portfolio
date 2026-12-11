import type React from 'react'
import { buildLayout, panEnv } from './draw'
import type { LayoutState, ProcNode } from './types'
import { setStyles } from '../legacy-style'

export const makeProcNodes = (count: number): ProcNode[] => Array.from({ length: count }, () => ({ root: null, scr: null, img: null }))

function layoutSide(nodes: ProcNode[], side: -1 | 1, w: number, h: number, pw: number, ph: number) {
  const left = side < 0 ? w * 0.045 : w - w * 0.045 - pw
  nodes.forEach((p, i) => {
    if (!p.root || !p.scr) return
    setStyles(p.root, { left: `${left}px`, top: `${h * 0.115 + i * h * 0.158}px`, width: `${pw}px` })
    setStyles(p.scr, { width: `${pw}px`, height: `${ph}px` })
  })
}

export function syncLayout(fieldNodes: ProcNode[], devNodes: ProcNode[], layoutRef: React.MutableRefObject<LayoutState>, w: number, h: number) {
  const prev = layoutRef.current
  if (prev.w === w && prev.h === h) return prev
  const next = buildLayout(w, h)
  layoutSide(fieldNodes, -1, w, h, next.pw, next.ph)
  layoutSide(devNodes, 1, w, h, next.pw, next.ph)
  layoutRef.current = next
  return next
}

export function syncSide(nodes: ProcNode[], cOf: (i: number) => number, gate: number, f: number) {
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    const env = panEnv(f, cOf(i)) * gate
    if (node.root) node.root.style.opacity = env.toFixed(3)
  }
}
