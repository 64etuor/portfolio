// x-boule 런타임 — build · model · timeline 을 엮는다. update(t) 는 t 와 상호작용 기록(ix)만으로 한 프레임을 결정한다.
// 클릭 판정은 input.ts, HUD 쓰기는 hud.ts.

import type * as THREE from 'three'
import type { Resolved } from '../_host/copy'
import { easeOutBack, easeOutCubic, seg } from '../_host/three/helpers'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { buildAgents, buildHuman, buildKillSwitch, buildLatch } from './actors'
import { PIPE_SEGS, RADIAL, buildBackdrop, buildEnvelope, buildHeartbeat, buildLedger, buildPipe, buildPulses, dotTexture, loadAddons } from './build'
import type { COPY } from './copy'
import { AGENTS, BG, BREACH, CAM, ENV, HUMAN, LEDGER, PALETTE, PIPE, ROGUE, STAGE_X } from './data'
import { createHud } from './hud'
import { attachInput } from './input'
import {
  activeTime,
  alive,
  allowedEmit,
  approve,
  auditAt,
  breachAt,
  canApprove,
  emitTime,
  gateRelease,
  inFlight,
  initialIx,
  isLatched,
  killedAt,
  pipeY,
  pipeZ,
  pulseAt,
  suppressed,
  toggleKill,
} from './model'
import { TIMELINE, ambient, at, atInOut, atOut, bell } from './timeline'

const { attempt, approve: AP } = TIMELINE
const NP = AGENTS.length * 2 + 3
const SLOT_BREACH = AGENTS.length * 2
const SLOT_BEAM = SLOT_BREACH + 1
const SLOT_OUT = SLOT_BREACH + 2

export async function setupBoule(ctx: ThreeContext, copy: Resolved<typeof COPY>): Promise<ThreeSetupResult> {
  const { THREE: T, scene, camera } = ctx
  scene.fog = new T.Fog(BG, 16, 44)
  if (ctx.bloom) {
    ctx.bloom.strength = 0.5
    ctx.bloom.radius = 0.5
    ctx.bloom.threshold = 0.72
  }

  const A = await loadAddons()
  const dot = dotTexture(T)
  const env = buildEnvelope(ctx, A)
  const pipe = buildPipe(ctx)
  const ledger = buildLedger(ctx, A)
  const beats = buildHeartbeat(ctx)
  const agents = buildAgents(ctx, dot)
  const latch = buildLatch(ctx)
  const human = buildHuman(ctx, A, dot)
  const ks = buildKillSwitch(ctx)
  const back = buildBackdrop(ctx, dot)
  const pulses = buildPulses(ctx, dot, NP)
  const hud = createHud(ctx, copy)

  // 상호작용 기록 — React 상태가 아니라 여기 한 곳.
  let ix = initialIx()
  let lastT = 0
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // reduced-motion: 정착 프레임에서 시작, 클릭마다 결과 상태까지 앞당긴 정지 프레임을 다시 그린다.
  let vt: number = TIMELINE.settle
  const hover = { kill: false, approve: false }

  const V = (p: readonly [number, number, number]) => new T.Vector3(...p)
  const HIT = V(BREACH.hit)
  const LATCH_P = V(BREACH.latch)
  const APPROACH = V(BREACH.approach)
  const EXTERNAL = V(BREACH.external)
  const HUMAN_P = V(HUMAN)
  const ROGUE_HOME = agents[ROGUE].home
  env.mat.uniforms.uHit.value.copy(HIT)

  const tmpP = new T.Vector3()
  const tmpQ = new T.Vector3()
  const tmpC = new T.Color()
  const tmpM = new T.Matrix4()
  const look = new T.Vector3()
  const col = {
    teal: new T.Color(PALETTE.teal),
    cyan: new T.Color(PALETTE.cyan),
    amber: new T.Color(PALETTE.amber),
    rust: new T.Color(PALETTE.rust),
    human: new T.Color(PALETTE.human),
    idle: new T.Color(PALETTE.idle),
    white: new T.Color('#e8fffa'),
  }
  const agentPos = agents.map((a) => a.home.clone())
  const stageFr = STAGE_X.map((x) => (x - PIPE.start) / (PIPE.end - PIPE.start))
  const gateFr = (PIPE.gateX - PIPE.start) / (PIPE.end - PIPE.start)

  const setPulse = (i: number, p: THREE.Vector3 | null, c: THREE.Color, k: number) => {
    if (!p || k <= 0) {
      pulses.col.setXYZ(i, 0, 0, 0)
      return
    }
    pulses.pos.setXYZ(i, p.x, p.y, p.z)
    pulses.col.setXYZ(i, c.r * k, c.g * k, c.b * k)
  }

  function update(t: number) {
    const tt = reduced ? vt : t
    lastT = tt
    const act = activeTime(ix, tt)
    const al = alive(ix, tt)
    const killed = killedAt(ix, tt)
    const br = breachAt(ix, tt)
    const latched = isLatched(br)
    const b = br ? br.b : -1
    const a = br && br.a !== null ? br.a : -1
    const approved = a >= 0

    // ── 카메라: 멀리서 밀고 들어와 천천히 흔들린다 ──
    const cm = atInOut(tt, TIMELINE.camera)
    const amb = ambient(tt)
    const sw = amb * Math.sin(tt * 0.15)
    const sw2 = amb * Math.sin(tt * 0.11 + 1)
    const [fp, tp] = [CAM.from.pos, CAM.to.pos]
    const [fl, tl] = [CAM.from.look, CAM.to.look]
    camera.position.set(fp[0] + (tp[0] - fp[0]) * cm + sw * 0.9, fp[1] + (tp[1] - fp[1]) * cm + sw2 * 0.3, fp[2] + (tp[2] - fp[2]) * cm - sw2 * 0.4)
    look.set(fl[0] + (tl[0] - fl[0]) * cm + sw * 0.25, fl[1] + (tl[1] - fl[1]) * cm, fl[2] + (tl[2] - fl[2]) * cm)
    camera.lookAt(look)
    camera.updateMatrixWorld()

    // ── 봉투 · 하트비트 ──
    const envIn = atOut(tt, TIMELINE.envelope)
    env.group.scale.setScalar(0.97 + 0.03 * envIn)
    let beat = 0
    const hb = TIMELINE.heartbeat
    const kNow = Math.floor((tt - hb.start) / hb.period)
    beats.forEach((w, j) => {
      const k = kNow - j
      const hk = hb.start + k * hb.period
      const p = (tt - hk) / hb.life
      const on = k >= 0 && !killedAt(ix, hk) && p < 1
      w.mesh.visible = on
      if (!on) return
      const r = 0.3 + 4.3 * easeOutCubic(p)
      w.mesh.scale.set(r, (r * ENV.d) / ENV.w, 1)
      w.mat.opacity = 0.32 * (1 - p) ** 2 * envIn
      if (j === 0) beat = 0.45 * bell(tt - hk, 0.05, 0.14)
    })
    const u = env.mat.uniforms
    u.uOp.value = envIn
    u.uBeat.value = beat
    // kill 이어도 봉투는 닫힌 채 — 오히려 모서리가 또렷해진다
    env.edgeMat.opacity = envIn * (0.75 + beat * 0.5 + 0.2 * (1 - al))

    // 충돌점: 차단 섬광 → 물결 → latch 동안 잔광. 승인 시 청록 구멍 → 재봉인 물결.
    let spot = 0
    let rip = 0
    let ripK = 0
    let open = 0
    let toTeal = 0
    if (br) {
      const linger = approved ? 1 - at(a, AP.unlatch) : seg(b, 1.0, 1.4)
      spot = 2.2 * bell(b, attempt.impact, 0.15) + linger * (0.45 + 0.12 * Math.sin(tt * 3))
      if (b >= attempt.impact) {
        rip = (b - attempt.impact) * 2.6
        ripK = 1 - at(b, attempt.ripple)
      }
      if (approved) {
        toTeal = at(a, AP.unlatch)
        open = at(a, AP.open) * (1 - at(a, AP.close))
        if (a >= AP.close[0]) {
          rip = (a - AP.close[0]) * 2.6
          ripK = 1 - at(a, [AP.close[0], AP.close[0] + 1])
        }
        spot += 1.4 * bell(a, AP.close[1], 0.18)
      }
    }
    u.uSpot.value = spot
    u.uRip.value = rip
    u.uRipK.value = ripK
    u.uOpen.value = open
    u.uHitCol.value.copy(col.rust).lerp(col.teal, toTeal)

    // ── 파이프라인 드러남 ──
    const pp = atInOut(tt, TIMELINE.pipe)
    const cnt = Math.floor(pp * PIPE_SEGS) * RADIAL * 6
    pipe.tube.geometry.setDrawRange(0, cnt)
    pipe.sheath.geometry.setDrawRange(0, cnt)
    pipe.tubeMat.opacity = pp > 0 ? 0.9 : 0
    pipe.sheathMat.opacity = pp > 0 ? 0.16 : 0
    pipe.ribbonMat.opacity = 0.45 * seg(tt, TIMELINE.pipe[1] - 0.2, TIMELINE.pipe[1] + 0.6)
    back.gridMat.opacity = 0.5 * envIn

    // ── 에이전트 ──
    const ag = TIMELINE.agents
    let amberK = 0
    let moveK = 0
    agents.forEach((h, i) => {
      const inK = seg(tt, ag.start + i * ag.step, ag.start + i * ag.step + ag.dur)
      const p = agentPos[i].copy(h.home)
      p.y += 0.07 * Math.sin(act * 0.9 + i * 1.3)
      p.x += 0.04 * Math.sin(act * 0.6 + i * 2.1)
      let ak = 0
      if (i === ROGUE && br) {
        moveK = atInOut(b, attempt.move)
        p.lerp(APPROACH, moveK).lerp(LATCH_P, atOut(b, attempt.recoil))
        ak = seg(b, 0.95, 1.2)
        if (approved) {
          const back = atInOut(a, AP.home)
          p.lerp(ROGUE_HOME, back)
          moveK *= 1 - back
          ak *= 1 - at(a, AP.unlatch)
        }
        amberK = ak
      }
      h.group.position.copy(p)
      h.group.scale.setScalar(Math.max(0.001, easeOutBack(inK)))
      tmpC
        .copy(col.teal)
        .lerp(col.amber, ak)
        .lerp(col.idle, 1 - al)
      h.coreMat.color.copy(tmpC).multiplyScalar(0.7 + 1.5 * al + ak * 0.9)
      h.shellMat.color.copy(tmpC).multiplyScalar(0.9)
      h.shellMat.opacity = 0.55 * inK
      h.shell.rotation.set(act * 0.3 + i, act * 0.45, 0)
      h.orbit.rotation.set(1.2 + 0.2 * Math.sin(act * 0.4 + i), act * 0.5 + i, 0)
      h.orbitMat.opacity = 0.4 * inK * (0.3 + 0.7 * al) * (1 - ak)
      h.haloMat.color.copy(tmpC)
      h.haloMat.opacity = inK * (0.22 + 0.3 * al + 0.45 * ak)
      h.tetherMat.opacity = 0.22 * inK * al * (i === ROGUE ? 1 - moveK : 1) * seg(pp, stageFr[AGENTS[i].stage] - 0.05, stageFr[AGENTS[i].stage] + 0.1)
    })
    const rogueP = agentPos[ROGUE]

    // ── 행동 펄스 · 단계 링 반응 · readiness 게이트 ──
    const ringFlash = STAGE_X.map(() => 0)
    let holding = false
    let release = 0
    AGENTS.forEach((def, i) => {
      const iv = suppressed(ix, i)
      const ks2 = inFlight(i, tt)
      for (let j = 0; j < 2; j++) {
        const slot = i * 2 + j
        const k = ks2[j]
        const e = k === undefined ? -1 : emitTime(i, k)
        const ph = k === undefined || !allowedEmit(iv, e) ? null : pulseAt(i, tt - e)
        if (!ph) {
          setPulse(slot, null, col.white, 0)
          continue
        }
        const age = tt - e
        let kk = 1.6 * seg(age, 0, 0.12)
        if (ph.kind === 'drop') {
          const sx = STAGE_X[def.stage]
          tmpP.copy(agentPos[i]).lerp(tmpQ.set(sx, pipeY(sx), pipeZ(sx)), atInOut(ph.p, [0, 1]))
        } else if (ph.kind === 'pipe') {
          tmpP.set(ph.x, pipeY(ph.x), pipeZ(ph.x))
          STAGE_X.forEach((x, r) => (ringFlash[r] = Math.max(ringFlash[r], bell(ph.x, x, 0.22))))
          if (ph.holding) holding = true
        } else {
          pipe.ribbon.getPointAt(ph.p * ph.p * (3 - 2 * ph.p), tmpP)
          kk *= 1 - seg(ph.p, 0.82, 1)
        }
        const rel = gateRelease(i)
        if (rel !== null) release = Math.max(release, bell(age, rel, 0.16))
        tmpC.copy(ph.holding ? col.amber : col.white)
        setPulse(slot, tmpP, tmpC, kk)
      }
    })
    pipe.rings.forEach((r, i) => {
      const inK = seg(pp, stageFr[i] - 0.05, stageFr[i] + 0.1)
      r.mesh.scale.setScalar(Math.max(0.001, 0.6 + 0.4 * easeOutBack(inK)))
      r.mat.opacity = inK * (0.45 + 0.9 * ringFlash[i])
    })
    const gateIn = seg(pp, gateFr - 0.05, gateFr + 0.12)
    pipe.gate.scale.setScalar(Math.max(0.001, 0.6 + 0.4 * easeOutBack(gateIn)) * (1 + 0.12 * release))
    pipe.gateMat.color.copy(holding ? col.amber : col.teal).multiplyScalar(1.4 + 1.8 * release)
    pipe.gateMat.opacity = gateIn * (holding ? 0.95 : 0.6)

    // 이탈 시도 펄스 → 벽에서 산란 / 승인 빔 / 1회 외부 쓰기
    if (br && b >= attempt.fire[0] && b < attempt.impact + 0.35) {
      if (b < attempt.impact) {
        const p = at(b, attempt.fire)
        setPulse(SLOT_BREACH, tmpP.copy(rogueP).lerp(HIT, p * p), col.amber, 2.2)
      } else setPulse(SLOT_BREACH, HIT, col.rust, 3.2 * (1 - seg(b, attempt.impact, attempt.impact + 0.35)))
    } else setPulse(SLOT_BREACH, null, col.white, 0)
    const beamP = approved ? at(a, AP.beam) : 0
    setPulse(SLOT_BEAM, approved && beamP < 1 ? tmpP.copy(HUMAN_P).lerp(LATCH_P, atInOut(beamP, [0, 1])) : null, col.human, 2.4)
    const outP = approved ? at(a, AP.out) : 0
    if (approved && outP > 0 && outP < 1) {
      if (outP < 0.5) tmpP.copy(rogueP).lerp(HIT, outP * 2)
      else tmpP.copy(HIT).lerp(EXTERNAL, (outP - 0.5) * 2)
      setPulse(SLOT_OUT, tmpP, col.white, 2.4 * (1 - seg(outP, 0.8, 1)))
    } else setPulse(SLOT_OUT, null, col.white, 0)
    pulses.pos.needsUpdate = true
    pulses.col.needsUpdate = true

    // ── attention latch ──
    const lIn = br ? at(b, attempt.latch) : 0
    const lp = br ? easeOutBack(lIn) : 0
    const lq = approved ? at(a, AP.unlatch) : 0
    const lShow = lIn * (1 - lq)
    latch.group.visible = lShow > 0.001
    latch.group.position.copy(rogueP)
    latch.group.quaternion.copy(camera.quaternion)
    const gap = 0.5 * (1 - lp) + 0.5 * lq
    latch.upper.position.y = gap
    latch.lower.position.y = -gap
    latch.upper.rotation.z = (1 - lp) * 0.8
    latch.lower.rotation.z = Math.PI - (1 - lp) * 0.8
    latch.mat.opacity = lShow
    latch.pin.scale.setScalar(1 + 0.08 * Math.sin(tt * 3.2))
    latch.pinMat.opacity = lShow * (0.35 + 0.25 * Math.sin(tt * 3.2))

    // ── 사람 승인 노드 · 링크 ──
    const hIn = atOut(tt, TIMELINE.human)
    const light = br ? at(b, attempt.human) * (approved ? 1 - at(a, [AP.unlink[1], AP.unlink[1] + 0.6]) : 1) + (approved ? bell(a, 0.08, 0.2) : 0) : 0
    const hv = hover.approve && latched ? 0.5 : 0
    human.coreMat.opacity = hIn
    human.coreMat.color.copy(col.human).multiplyScalar(0.6 + 1.5 * light + hv)
    human.core.rotation.set(0, act * 0.6, 0)
    human.haloMat.opacity = hIn * (0.12 + 0.45 * light + hv * 0.4)
    human.padMat.opacity = hIn * (0.35 + 0.4 * light)
    human.stemMat.opacity = hIn * 0.4
    const linkIn = br ? atOut(b, attempt.link) : 0
    human.linkGroup.scale.setScalar(Math.max(0.001, linkIn))
    human.linkMat.opacity = linkIn * (approved ? 1 - at(a, AP.unlink) : 1) * 0.9
    human.linkMat.dashOffset = -tt * 0.5

    // ── kill 스위치 ──
    const kIn = atOut(tt, TIMELINE.human)
    const press = 1 - al
    const kh = hover.kill ? 0.4 : 0
    ks.cap.position.y = 0.3 - 0.08 * press
    ks.capMat.opacity = kIn
    ks.capMat.color.copy(col.rust).multiplyScalar(0.45 + 2.2 * press + kh)
    ks.baseMat.opacity = kIn
    ks.stemMat.opacity = kIn
    ks.rimMat.opacity = kIn * 0.6
    ks.ringMat.opacity = kIn * (0.2 + 0.55 * press + kh)

    // ── 감사 기둥: 새 기록이 위에 얹히며 아래로 밀린다(append-only) ──
    const ledIn = atOut(tt, TIMELINE.ledger)
    const audit = auditAt(ix, tt)
    const age0 = audit.recent.length ? tt - audit.recent[0].time : 99
    const st = easeOutCubic(Math.min(1, age0 / TIMELINE.stack))
    for (let i = 0; i < LEDGER.slabs; i++) {
      const slot = i - 1 + st
      tmpP.set(0, LEDGER.top - slot * LEDGER.gap, 0)
      tmpM.makeTranslation(tmpP)
      ledger.slabs.setMatrixAt(i, tmpM)
      const ev = audit.recent[i]
      const fade = 1 - seg(slot, LEDGER.slabs - 4, LEDGER.slabs - 1)
      const k = ledIn * fade * (i === 0 ? st : 1)
      const hot = i === 0 ? 1.6 * bell(age0, 0.12, 0.25) : 0
      const c = ev?.kind === 'deny' ? col.rust : ev?.kind === 'allow' ? col.white : ev ? col.teal : col.cyan
      tmpC.copy(c).multiplyScalar(k * ((ev ? 0.42 : 0.16) + hot))
      ledger.slabs.setColorAt(i, tmpC)
    }
    ledger.slabs.instanceMatrix.needsUpdate = true
    if (ledger.slabs.instanceColor) ledger.slabs.instanceColor.needsUpdate = true
    ledger.railMat.opacity = ledIn * 0.35

    // ── HUD ──
    hud.update({
      tt,
      killed,
      latched,
      open: open > 0.05,
      released: approved && a < AP.done,
      breach: br,
      audit,
      agentPos,
      agentIn: agents.map((_, i) => seg(tt, ag.start + i * ag.step, ag.start + i * ag.step + ag.dur) * (0.5 + 0.5 * al)),
      rogueHot: amberK > 0.5,
      stageIn: STAGE_X.map((_, i) => seg(pp, stageFr[i] - 0.05, stageFr[i] + 0.1)),
      gateIn,
      humanIn: hIn,
      canApprove: canApprove(ix, tt),
      ledgerIn: ledIn,
    })
  }

  // ── 클릭: 사람 노드/latch 에이전트 = 1회 승인, kill 스위치 = 정지↔재가동 ──
  const redraw = () => {
    update(vt)
    scene.updateMatrixWorld()
    update(vt)
    if (ctx.composer) ctx.composer.render()
    else ctx.renderer.render(scene, camera)
  }
  const detach = attachInput(ctx, ks.hit, [human.hit, agents[ROGUE].hit], {
    onPick(what) {
      const now = reduced ? vt : lastT
      const next = what === 'kill' ? toggleKill(ix, now) : approve(ix, now)
      if (next === ix) return
      ix = next
      if (reduced) {
        vt += TIMELINE.reducedStep
        redraw()
      }
    },
    canPick: (what) => what === 'kill' || canApprove(ix, lastT),
    onHover(what) {
      hover.kill = what === 'kill'
      hover.approve = what === 'approve'
    },
  })

  return {
    update: (t) => update(t),
    dispose: detach,
  }
}
