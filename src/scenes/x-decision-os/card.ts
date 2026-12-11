// Decision OS — 선택 판정 카드(DOM) 채우기. 토큰이면 게이트 · 점수 · 보정 · 상한 · 순위 · 결과, 블록이면 해시 링크.
// 선택이 바뀔 때만 runtime 이 부른다 — 위치/투명도는 runtime 이 매 프레임 쓴다.

import type { Resolved } from '../_host/copy'
import { setData, setText } from '../_host/three/helpers'
import type { COPY } from './copy'
import { CAP_VALUE } from './data'
import type { Run, Selection } from './model'

export function fillCard(e: Record<string, HTMLElement>, sel: Selection, run: Run, c: Resolved<typeof COPY>) {
  setData(e.tokenCard, 'on', sel?.kind === 'token' ? '1' : '0')
  setData(e.blockCard, 'on', sel?.kind === 'block' ? '1' : '0')
  if (sel?.kind === 'token') {
    const r = run.rows[sel.index]
    setText(e.tcId, r.c.id)
    setText(e.tcType, c.type[r.c.type])
    setText(e.tcTitle, c.titles[r.index])
    setText(e.tcGate, r.pass ? `${c.card.pass} · ${r.c.deps.join(' ')}` : `${c.card.block} ${r.unmet.join(' ')}`)
    setText(e.tcScore, r.raw.toFixed(1))
    setText(e.tcMod, r.c.mod > 0 ? `${c.card.boost} +${r.c.mod}` : r.c.mod < 0 ? `${c.card.drag} −${-r.c.mod}` : c.card.none)
    setText(e.tcCap, r.capped ? `${r.score.toFixed(1)} → ${CAP_VALUE.toFixed(1)}` : c.card.none)
    setText(e.tcRank, r.pass ? `#${r.rank} / ${run.passed.length} · ${r.eff.toFixed(1)}${r.tie ? ` · ${c.card.tie}` : ''}` : c.card.none)
    setText(e.tcResult, r.outcome === 'committed' ? `${c.card.committed} · ${r.ledger}` : c.card[r.outcome])
    setData(e.tokenCard, 'outcome', r.outcome)
  } else if (sel?.kind === 'block') {
    const b = run.blocks[sel.index]
    setText(e.bcId, b.id)
    setText(e.bcState, c.ledgerState[b.state])
    setText(e.bcNode, b.node)
    setText(e.bcHash, b.hash)
    setText(e.bcPrev, b.prev)
  }
}
