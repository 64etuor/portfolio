// Decision OS — build + model + timeline 배선. update(t) 는 t 만으로 프레임 전체를 정한다(정지 프레임 · 프리스테이징 동일).
// 상호작용(토큰/블록 선택 · 재실행)은 아래 ui 객체 하나에만 산다 — dt 는 선택 강조 감쇠에만 쓴다.

import type * as THREE from 'three'
import type { Resolved } from '../_host/copy'
import { clamp, lerp } from '../_host/math'
import { countUp, loopT, placeLabel, projectToScreen, seg, setData, setStyle, setText } from '../_host/three/helpers'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { CAP_Y, LAYOUT, PAL, buildCap, buildCut, buildEnvironment, buildGate, buildGlows, buildLedger, buildTokens, type TokenHandle } from './build'
import type { COPY } from './copy'
import { fillCard } from './card'
import { computeRun, type Row, type Selection } from './model'
import {
  TIMELINE,
  ambientP,
  approachP,
  cameraP,
  capPlateP,
  capPressP,
  commitEnd,
  commitP,
  commitStart,
  fallTime,
  introP,
  metricsP,
  rankP,
  riseP,
  travelEnd,
  travelP,
  travelStart,
} from './timeline'

type Copy = Resolved<typeof COPY>

const bell = (x: number, w: number) => Math.exp(-((x / w) ** 2))
const GRAVITY = 9
const PICK_TOKEN_PX = 26
const PICK_BLOCK_PX = 42

export function setupDecisionOs(ctx: ThreeContext, c: Copy): ThreeSetupResult {
  const { THREE: T, scene, camera, container } = ctx
  const L = LAYOUT
  const run = computeRun()
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const env = buildEnvironment(ctx)
  const { tokens, ring, ringMat } = buildTokens(ctx, run)
  const gate = buildGate(ctx)
  const cap = buildCap(ctx, run)
  const cut = buildCut(ctx)
  const { blocks } = buildLedger(ctx, run)
  const nTok = tokens.length
  const nFresh = run.counts.committed
  // glows: 0..nTok-1 토큰 후광 · 다음 nFresh 스탬프 섬광 · 마지막 1 체인 검증 펄스
  const G_STAMP = nTok
  const G_PULSE = nTok + nFresh
  const glows = buildGlows(ctx, env.dot, nTok + nFresh + 1)
  const freshBlocks = blocks.filter((b) => b.block.fresh >= 0)
  const blockOf = (row: Row) => blocks.find((b) => b.block.id === row.ledger) ?? null

  // ── 상호작용 상태 ──
  const ui = { sel: null as Selection, selK: 0, t0: 0, lastT: 0, lastFrameAt: 0, filledSel: 'none' }

  // ── 스크래치 ──
  const tmp = new T.Vector3()
  const tmpC = new T.Color()
  const look = new T.Vector3()
  const proj = { x: 0, y: 0, visible: false }
  const tokPos = tokens.map(() => new T.Vector3())
  const tokScale = new Float32Array(nTok)
  const cTeal = new T.Color(PAL.teal)
  const cAmber = new T.Color(PAL.amber)
  const cRed = new T.Color(PAL.red)
  const cWhite = new T.Color(PAL.tealHi)

  // ── HUD ──
  let els: Record<string, HTMLElement> = {}
  const getEls = () => {
    const root = container.parentElement
    const first = els.root
    if (root && (!first || !first.isConnected)) {
      els = {}
      root.querySelectorAll<HTMLElement>('[data-hud]').forEach((el) => {
        els[el.dataset.hud as string] = el
      })
      ui.filledSel = 'none'
    }
    return els
  }
  const place = (el: HTMLElement | undefined, world: THREE.Vector3, op: number) => {
    if (!el) return
    projectToScreen(ctx, world, proj)
    if (!proj.visible || op <= 0.001) setStyle(el, 'opacity', '0')
    else placeLabel(el, proj.x, proj.y, op)
  }

  // ── 토큰 위치(t 만으로) ──
  const yOf = (row: Row, te: number) => {
    const rise = riseP(te, row.index)
    let y = lerp(0.35, L.scoreY(row.score), rise)
    if (row.capped) y = lerp(y, CAP_Y, capPressP(te))
    return y
  }
  const placeToken = (h: TokenHandle, te: number, amb: number, out: THREE.Vector3) => {
    const { row } = h
    const i = row.index
    if (!row.pass) {
      const tau = fallTime(te, i)
      const hitX = L.gateX - 0.24
      if (tau <= 0) {
        out.set(lerp(L.queueX(i), hitX, approachP(te, i)), L.laneY, 0)
        return 1
      }
      const tLand = Math.sqrt((2 * (L.laneY - L.restY)) / GRAVITY)
      const drift = 1 - Math.exp(-3 * tau)
      out.x = hitX - 0.6 * drift
      out.z = (i % 2 ? 0.38 : -0.34) * drift
      out.y = tau < tLand ? L.laneY - 0.5 * GRAVITY * tau * tau : L.restY + 0.14 * Math.abs(Math.sin((tau - tLand) * 9)) * Math.exp(-(tau - tLand) * 6)
      return 1
    }
    const p = travelP(te, i)
    if (te < travelEnd(i)) {
      h.path.getPointAt(p, out)
      out.y = Math.max(out.y, yOf(row, te))
      return 1
    }
    // 순위 재배열: 슬롯 → 순위 자리, 지나칠 때 서로 비켜 가도록 z 로 호를 그린다
    const rp = rankP(te)
    const x0 = L.slotX(row.slot)
    const x1 = L.rankX(row.rank)
    out.set(lerp(x0, x1, rp), yOf(row, te), Math.sign(x1 - x0) * 0.42 * Math.sin(Math.PI * rp))
    out.y += amb * 0.04 * Math.sin(te * 1.3 + i * 1.7)
    if (row.outcome !== 'committed') return 1
    const k = row.rank - 1
    const cp = commitP(te, k)
    if (cp <= 0) return 1
    const b = blockOf(row)
    if (!b) return 1
    const sx = out.x
    const sy = out.y
    out.set(lerp(sx, b.pos.x, cp), lerp(sy, b.pos.y, cp) + Math.sin(Math.PI * cp) * 1.1, lerp(0, b.pos.z, cp))
    return 1 - seg(cp, 0.72, 1)
  }

  const update = (t: number, dt: number) => {
    ui.lastT = t
    ui.lastFrameAt = performance.now()
    const te = reduced ? TIMELINE.settle + 1.2 : Math.max(0, t - ui.t0)
    const amb = ambientP(te)
    const intro = introP(te)
    const target = ui.sel ? 1 : 0
    ui.selK = dt > 0 ? ui.selK + (target - ui.selK) * (1 - Math.exp(-dt * 10)) : target

    // ── 카메라 ──
    const cp = cameraP(te)
    const A = L.camA
    const B = L.camB
    const sw = amb * Math.sin((te - TIMELINE.settle) * 0.17)
    const sw2 = amb * Math.sin((te - TIMELINE.settle) * 0.11)
    camera.position.set(lerp(A.pos[0], B.pos[0], cp) + sw * 0.8, lerp(A.pos[1], B.pos[1], cp) + sw2 * 0.25, lerp(A.pos[2], B.pos[2], cp) - sw2 * 0.4)
    look.set(lerp(A.look[0], B.look[0], cp) + sw * 0.3, lerp(A.look[1], B.look[1], cp), lerp(A.look[2], B.look[2], cp))
    camera.lookAt(look)
    camera.updateMatrixWorld()

    // ── 게이트 ──
    let passFlash = 0
    let blockFlash = 0
    gate.barMat.opacity = intro
    // ── 토큰 ──
    tokens.forEach((h, i) => {
      const { row } = h
      const pos = tokPos[i]
      const scale = placeToken(h, te, amb, pos)
      const fadeIn = seg(te, travelStart(i) - 0.7, travelStart(i) - 0.05)
      const sel = ui.sel?.kind === 'token' && ui.sel.index === i
      const dimOthers = 1 - 0.45 * ui.selK * (sel ? 0 : 1)
      tokScale[i] = scale * (sel ? 1.3 : 1) * (0.6 + 0.4 * fadeIn)
      h.mesh.position.copy(pos)
      h.mesh.scale.setScalar(Math.max(1e-3, tokScale[i]))
      h.mesh.visible = scale > 0.001
      h.mesh.rotation.set(0.4 + te * 0.3, te * 0.7 + i, 0)

      // 색: 통과 = teal, 차단 = 섬광 뒤 꺼진 amber, 기록 비행 = 흰빛
      let k = 1.6
      if (!row.pass) {
        const hitT = travelStart(i) + TIMELINE.reject.hit
        const flash = bell(te - hitT, 0.14)
        blockFlash += flash
        const dead = seg(te, hitT, hitT + 0.8)
        tmpC
          .copy(cTeal)
          .lerp(cRed, seg(te, hitT - 0.08, hitT + 0.05))
          .lerp(cAmber, dead * 0.6)
        k = 1.6 + flash * 2 - dead * 1.15
        h.mesh.rotation.z = 2.3 * (1 - Math.exp(-fallTime(te, i) * 3))
      } else {
        passFlash += bell(pos.x - L.gateX, 0.2) * (te < travelEnd(i) ? 1 : 0)
        tmpC.copy(cTeal)
        if (row.capped) tmpC.lerp(cAmber, 0.55 * capPressP(te))
        if (row.outcome === 'committed') {
          const fp = commitP(te, row.rank - 1)
          tmpC.lerp(cWhite, Math.sin(Math.PI * Math.min(1, fp * 1.2)) * 0.8)
          k += fp * 1.5
        } else k -= 0.45 * rankP(te) * (row.outcome === 'queued' ? 1 : 0)
      }
      k *= fadeIn * dimOthers * (sel ? 1.5 : 1)
      h.mat.emissive.copy(tmpC)
      h.mat.emissiveIntensity = k
      glows.pos.setXYZ(i, pos.x, pos.y, pos.z)
      const gk = h.mesh.visible ? k * 0.22 * scale : 0
      glows.col.setXYZ(i, tmpC.r * gk, tmpC.g * gk, tmpC.b * gk)

      // 스템(바닥 → 토큰): 점수 높이를 읽게 한다
      if (row.pass) {
        const cf = row.outcome === 'committed' ? 1 - seg(te, commitStart(row.rank - 1), commitStart(row.rank - 1) + 0.25) : 1
        h.stem.position.set(pos.x, 0, pos.z)
        h.stem.scale.y = Math.max(1e-3, pos.y - 0.16)
        h.stemMat.opacity = riseP(te, i) * 0.55 * cf * dimOthers
        h.stemMat.color.copy(tmpC).multiplyScalar(0.9)
        h.stem.visible = h.stemMat.opacity > 0.002
      }
    })
    const pf = Math.min(1, passFlash)
    const bf = Math.min(1, blockFlash) * 1.4
    gate.veilMat.color.setRGB(cTeal.r * pf + cAmber.r * bf, cTeal.g * pf + cAmber.g * bf, cTeal.b * pf + cAmber.b * bf)
    gate.veilMat.opacity = intro * (0.05 + 0.32 * Math.min(1, passFlash + blockFlash))

    // ── 상한 ──
    const plate = capPlateP(te)
    const press = capPressP(te)
    cap.lineMat.opacity = plate * (0.85 - 0.3 * amb)
    cap.sheetMat.opacity = plate * 0.035
    for (const p of cap.plates) {
      const tp = tokPos[p.row.index]
      const raw = L.scoreY(p.row.score)
      const yTop = press > 0 ? tp.y + 0.21 : lerp(raw + 1.3, raw + 0.21, plate)
      p.mesh.position.set(tp.x, yTop, tp.z)
      const gone = p.row.outcome === 'committed' ? seg(te, commitStart(p.row.rank - 1), commitStart(p.row.rank - 1) + 0.2) : 0
      p.mat.opacity = plate * 0.85 * (1 - gone)
      p.mesh.visible = p.mat.opacity > 0.002
    }

    // ── 컷 ──
    const rp = rankP(te)
    cut.mat.opacity = rp * 0.05
    cut.edgeMat.opacity = rp * 0.9

    // ── 원장 ──
    const pulseLoop = loopT(te - TIMELINE.settle, TIMELINE.loop) / TIMELINE.loop
    const pulseZ = lerp(blocks[blocks.length - 1].pos.z + 0.3, blocks[0].pos.z - 0.3, pulseLoop)
    blocks.forEach((b, j) => {
      const fresh = b.block.fresh
      const a = fresh < 0 ? seg(te, 0.15 + (blocks.length - j) * 0.05, 0.75 + (blocks.length - j) * 0.05) : seg(te, commitEnd(fresh) - 0.15, commitEnd(fresh) + 0.3)
      const ea = 1 - Math.pow(1 - a, 3)
      const stamp = fresh < 0 ? 0 : bell(te - commitEnd(fresh), 0.18)
      const sel = ui.sel?.kind === 'block' && ui.sel.index === j
      const near = amb * bell(b.pos.z - pulseZ, 0.6)
      b.group.visible = a > 0
      b.group.scale.setScalar(fresh < 0 ? 1 : 0.72 + 0.28 * ea)
      const superseded = b.block.state === 'superseded'
      b.bodyMat.opacity = ea
      b.bodyMat.emissiveIntensity = 0.04 + stamp * 0.6 + (sel ? 0.12 : 0)
      b.edgeMat.opacity = ea * (superseded ? 0.3 : 0.75) * (1 - 0.4 * ui.selK * (sel ? 0 : 1)) + stamp + near * 0.6
      b.topMat.opacity = ea * (superseded ? 0.55 : 1)
      if (b.link) {
        b.link.mat.opacity = ea * (0.35 + stamp * 1.5 + near * 1.2)
        b.link.mesh.visible = a > 0
      }
    })
    freshBlocks.forEach((b, k) => {
      const st = bell(te - commitEnd(k), 0.22)
      glows.pos.setXYZ(G_STAMP + k, b.pos.x, b.pos.y + 0.3, b.pos.z)
      tmpC.copy(cWhite).multiplyScalar(st * 1.4)
      glows.col.setXYZ(G_STAMP + k, tmpC.r, tmpC.g, tmpC.b)
    })
    glows.pos.setXYZ(G_PULSE, L.ledgerX, L.blockY, pulseZ)
    tmpC.copy(cTeal).multiplyScalar(amb * 0.5 * Math.sin(Math.PI * pulseLoop))
    glows.col.setXYZ(G_PULSE, tmpC.r, tmpC.g, tmpC.b)
    glows.pos.needsUpdate = true
    glows.col.needsUpdate = true

    // ── 선택 링 ──
    if (ui.sel) {
      if (ui.sel.kind === 'token') {
        ring.position.copy(tokPos[ui.sel.index])
        ring.scale.setScalar(Math.max(0.01, tokScale[ui.sel.index]))
      } else {
        ring.position.copy(blocks[ui.sel.index].pos)
        ring.position.y = 0.02
        ring.scale.setScalar(2.1)
      }
      ring.rotation.set(Math.PI / 2, 0, te * 0.8)
    }
    ringMat.opacity = ui.selK * 0.9
    ring.visible = ui.selK > 0.01
    env.dust.rotation.y = te * 0.01

    // ── HUD ──
    const e = getEls()
    if (!e.root) return
    place(e.stGate, tmp.set(L.gateX, L.gateH + 0.4, 0), intro * 0.9)
    place(e.stScore, tmp.set(L.slotX(0) - 0.2, 0.02, 0.95), seg(te, 1.0, 1.6) * 0.9)
    place(e.stCap, tmp.set(cap.x1, CAP_Y, 0), plate * 0.95)
    place(e.stCut, tmp.set(L.cutX, 3.95, 0), rp * 0.9)
    place(e.stLedger, tmp.set(L.ledgerX + 0.7, 0.02, blocks[blocks.length - 1].pos.z + 0.6), intro * 0.85)
    tokens.forEach((h, i) => {
      const { row } = h
      const label = e[`tok${i}`]
      const text = e[`tokText${i}`]
      if (!label) return
      let op = 0
      let txt = row.c.id
      if (row.pass) {
        op = seg(te, travelEnd(i) - 0.1, travelEnd(i) + 0.3) * 0.8
        if (rp > 0.5) txt = `${row.c.id} #${row.rank}`
        if (row.outcome === 'committed') op *= 1 - seg(te, commitStart(row.rank - 1), commitStart(row.rank - 1) + 0.2)
      } else {
        const ft = fallTime(te, i)
        op = seg(ft, 0.5, 0.9) * 0.75
        txt = `${row.c.id} BLOCK`
      }
      if (ui.sel?.kind === 'token' && ui.sel.index === i) op = 0
      setText(text, txt)
      setData(text, 'state', row.pass ? row.outcome : 'blocked')
      place(label, tmp.copy(tokPos[i]).setY(tokPos[i].y + 0.34), op * (1 - 0.5 * ui.selK))
    })

    // 선택 카드
    const selKey = ui.sel ? `${ui.sel.kind}${ui.sel.index}` : 'none'
    if (selKey !== ui.filledSel) {
      ui.filledSel = selKey
      fillCard(e, ui.sel, run, c)
    }
    const card = ui.sel?.kind === 'token' ? e.tokenCard : ui.sel?.kind === 'block' ? e.blockCard : null
    for (const el of [e.tokenCard, e.blockCard]) if (el && el !== card) setStyle(el, 'opacity', '0')
    if (card && ui.sel) {
      const w = ui.sel.kind === 'token' ? tokPos[ui.sel.index] : blocks[ui.sel.index].pos
      projectToScreen(ctx, w, proj)
      const left = proj.x > ctx.size.w * 0.6
      setData(card, 'side', left ? 'left' : 'right')
      const y = clamp(proj.y, 90, ctx.size.h - 90)
      placeLabel(card, proj.x + (left ? -22 : 22), y, ui.selK)
    }

    // 지표
    const mp = metricsP(te)
    const vals = [run.counts.candidates, run.counts.blocked, run.counts.capped, run.counts.committed]
    vals.forEach((v, i) => setText(e[`m${i}`], te < TIMELINE.metrics[0] ? '—' : (i === 3 ? '+' : '') + countUp(0, v, mp)))
    setStyle(e.metrics, 'opacity', (0.35 + 0.65 * mp).toFixed(3))
    setText(e.hash, te < TIMELINE.metrics[0] + 0.3 ? '0x········' : run.detHash)
  }

  // ── 입력: 클릭 = 가장 가까운 토큰/블록 선택, 빈 곳 = 해제 · 재실행 버튼 ──
  const pick = (cx: number, cy: number): Selection => {
    const r = container.getBoundingClientRect()
    const x = cx - r.left
    const y = cy - r.top
    let best: Selection = null
    let bestD = Infinity
    tokens.forEach((h, i) => {
      if (!h.mesh.visible) return
      projectToScreen(ctx, tokPos[i], proj)
      const d = Math.hypot(proj.x - x, proj.y - y)
      if (proj.visible && d < PICK_TOKEN_PX && d < bestD) {
        bestD = d
        best = { kind: 'token', index: i }
      }
    })
    blocks.forEach((b, j) => {
      if (!b.group.visible) return
      projectToScreen(ctx, b.pos, proj)
      const d = Math.hypot(proj.x - x, proj.y - y) + 8
      if (proj.visible && d < PICK_BLOCK_PX && d < bestD) {
        bestD = d
        best = { kind: 'block', index: j }
      }
    })
    return best
  }
  const redrawIfIdle = () => {
    // 루프가 돌지 않을 때(정지 · reduced-motion) 선택 결과를 직접 그린다
    if (performance.now() - ui.lastFrameAt < 120) return
    update(ui.lastT, 0)
    if (ctx.composer) ctx.composer.render(0)
    else ctx.renderer.render(scene, camera)
  }
  let down: { x: number; y: number } | null = null
  const onDown = (ev: PointerEvent) => {
    down = { x: ev.clientX, y: ev.clientY }
  }
  const onUp = (ev: PointerEvent) => {
    if (!down || Math.hypot(ev.clientX - down.x, ev.clientY - down.y) > 6) return
    down = null
    ui.sel = pick(ev.clientX, ev.clientY)
    redrawIfIdle()
  }
  const onMove = (ev: PointerEvent) => {
    container.style.cursor = pick(ev.clientX, ev.clientY) ? 'pointer' : ''
  }
  const onReplay = () => {
    ui.t0 = ui.lastT
    ui.sel = null
    redrawIfIdle()
  }
  const replayBtn = container.parentElement?.querySelector<HTMLElement>('[data-hud="replay"]') ?? null
  container.addEventListener('pointerdown', onDown)
  container.addEventListener('pointerup', onUp)
  container.addEventListener('pointermove', onMove)
  replayBtn?.addEventListener('click', onReplay)

  return {
    update,
    dispose() {
      container.removeEventListener('pointerdown', onDown)
      container.removeEventListener('pointerup', onUp)
      container.removeEventListener('pointermove', onMove)
      replayBtn?.removeEventListener('click', onReplay)
      container.style.cursor = ''
    },
  }
}
