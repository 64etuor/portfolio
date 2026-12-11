// x-boule HUD 쓰기 — [data-hud=…] 요소에 상태 글자 · 수치 · 3D 앵커 라벨 위치를 쓴다(값이 바뀔 때만).
// 글자는 마운트 때 푼 copy 로 받는다. 레이아웃 읽기 없음.

import type * as THREE from 'three'
import type { Resolved } from '../_host/copy'
import { placeLabel, projectToScreen, setData, setStyle, setText } from '../_host/three/helpers'
import type { ThreeContext } from '../_host/three/types'
import type { COPY } from './copy'
import { BREACH, HUMAN, KILL_SWITCH, LEDGER, PIPE, ROGUE, STAGE_X } from './data'
import { type Audit, type Breach, auditId, pipeY, pipeZ } from './model'
import { TIMELINE, at } from './timeline'

export interface HudState {
  tt: number
  killed: boolean
  latched: boolean
  open: boolean
  released: boolean
  breach: Breach | null
  audit: Audit
  agentPos: THREE.Vector3[]
  agentIn: number[]
  rogueHot: boolean
  stageIn: number[]
  gateIn: number
  humanIn: number
  canApprove: boolean
  ledgerIn: number
}

export function createHud(ctx: ThreeContext, c: Resolved<typeof COPY>) {
  const T = ctx.THREE
  let els: Record<string, HTMLElement> = {}
  const get = () => {
    const first = Object.values(els)[0]
    if (first && first.isConnected) return els
    const root = ctx.container.parentElement?.querySelector<HTMLElement>('[data-hud="root"]')
    if (!root) return els
    els = { root }
    root.querySelectorAll<HTMLElement>('[data-hud]').forEach((el) => {
      if (el.dataset.hud) els[el.dataset.hud] = el
    })
    return els
  }

  const scr = { x: 0, y: 0, visible: false }
  const w = new T.Vector3()
  const label = (el: HTMLElement | undefined, x: number, y: number, z: number, op: number) => {
    if (!el) return
    projectToScreen(ctx, w.set(x, y, z), scr)
    placeLabel(el, scr.x, scr.y, scr.visible ? op : 0)
  }

  function update(s: HudState) {
    const e = get()
    if (!e.root) return
    const { attempt, approve } = TIMELINE
    const b = s.breach ? s.breach.b : -1
    const a = s.breach && s.breach.a !== null ? s.breach.a : -1

    setText(e.envState, s.open ? c.envState.open : c.envState.closed)
    setData(e.envState, 'tone', s.open ? 'teal' : '')
    setText(e.tickerState, s.killed ? c.tickerState.off : c.tickerState.on)
    setData(e.tickerState, 'tone', s.killed ? 'rust' : '')
    setText(e.latchState, s.released ? c.latchState.released : s.latched ? c.latchState.pinned : c.latchState.armed)
    setData(e.latchState, 'tone', s.released ? 'teal' : s.latched ? 'amber' : '')

    setText(e.nBlocked, String(s.audit.blocked))
    setText(e.nApproved, String(s.audit.approved))
    setText(e.nAudit, auditId(s.audit.total))
    setStyle(e.hero, 'opacity', (0.25 + 0.75 * at(s.tt, [1.4, 2.4])).toFixed(3))

    STAGE_X.forEach((x, i) => label(e[`stage${i}`], x, pipeY(x) - 0.5, pipeZ(x), 0.85 * s.stageIn[i]))
    label(e.gate, PIPE.gateX, pipeY(PIPE.gateX) + 0.68, pipeZ(PIPE.gateX), 0.9 * s.gateIn)
    s.agentPos.forEach((p, i) => label(e[`agent${i}`], p.x, p.y + 0.62, p.z, s.agentIn[i]))
    setData(e[`agent${ROGUE}`], 'hot', s.rogueHot ? '1' : '0')

    label(e.human, HUMAN[0], HUMAN[1] + 0.55, HUMAN[2], s.humanIn)
    label(e.approveHint, HUMAN[0], HUMAN[1] - 0.55, HUMAN[2], s.canApprove ? at(b, attempt.link) : 0)
    label(e.ledger, LEDGER.x, LEDGER.top + 0.75, LEDGER.z, 0.85 * s.ledgerIn)
    label(e.kill, KILL_SWITCH[0], KILL_SWITCH[1] - 0.25, KILL_SWITCH[2], s.humanIn)
    setText(e.killText, s.killed ? c.kill.resume : c.kill.idle)
    setData(e.killText, 'on', s.killed ? '1' : '0')

    // 충돌점 라벨: 차단 → (승인) 1회 허용 → 사라짐. latch 에이전트 이름을 가리지 않게 충돌점 아래에 단다.
    const allowed = a >= approve.open[0]
    const bOp = !s.breach ? 0 : a < 0 ? at(b, [attempt.impact, attempt.impact + 0.3]) : 1 - at(a, [approve.done - 0.4, approve.done + 0.4])
    setText(e.breachText, allowed ? c.allowed : c.blocked)
    setData(e.breachText, 'tone', allowed ? 'teal' : 'rust')
    label(e.breach, BREACH.hit[0], BREACH.hit[1] - 1.25, BREACH.hit[2], bOp)
  }

  return { update }
}
