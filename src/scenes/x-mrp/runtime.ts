// x-mrp — build · model · timeline 을 엮는다: update(t) 가 자동 연출을 t 로 결정(조작 보간만 dt).
// 조작이 들어오면 그 순간의 화면에서 전경(TIMELINE.hold)으로 0.8초 섞어 넘어가고(필름을 빨리 감지 않는다) 그 계획을 다시 전개한다. 초기화하면 이어서 돈다.

import type * as THREE_NS from 'three'
import type { Resolved } from '../_host/copy'
import { roomEnvironment } from '../_host/three/env'
import { placeLabel, projectToScreen, setData, setStyle, setText } from '../_host/three/helpers'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { clamp, lerp } from '../_host/math'
import { easeInOutCubic } from '../_host/three/helpers'
import { CELL, COL, LABEL_X, MPS_Z, PILLAR, ROWS, TODAY_X, XA, buildBeams, buildFloor, buildGrid, buildPeg, buildPillars, pegPath, xOf, zOf } from './build'
import type { COPY } from './copy'
import { BG, ITEMS, LLC, MPS0, MPS_MAX, MPS_STEP, ROW, WEEK0, WEEKS } from './data'
import { floorPainter, newDisp, newReveal, stackTop, type Reveal } from './floor'
import { heroMotion } from './hero'
import { findHud, fmt, writeControls, writeException, writeRecord, type ExState } from './hud'
import { MPS_INIT, exceptions, explode, peg, reduceMps, type Exc, type MpsAction, type MpsState, type Plan } from './model'
import { buildPack } from './pack'
import { camAt } from './camera'
import { TIMELINE, beamAt, cycleU, ease, easeOut, floorAt, inOut, labelsAt, orderAt, sweepAt } from './timeline'

type Copy = Resolved<typeof COPY>
/** 조작 보간 속도(1/s) — 자동 재생은 거의 즉시, 조작은 부드럽게 */
const DAMP_AUTO = 30
const DAMP = 7
/** 끌기: 이 픽셀만큼 움직이면 MPS 한 칸 */
const DRAG_PX = 10
/** 초점 밖 행 밝기 */
const DIM_ROW = 0.28
/** 조작 진입 — 지금 화면에서 전경으로 섞여 넘어가는 시간(초) */
const MIX = 0.8
/** 행 라벨 왼쪽 끝이 화면 가장자리에서 이만큼(px) 안쪽으로 못 들어오면 잘린 것 — 격자 가장자리의 짧은 행 표식이 대신 선다 */
const TAG_EDGE = { pad: 10, span: 36 }
/** 예외 카드가 페깅 대상(MPS 기둥 · 고리)을 덮는지 볼 때의 여유(px) · 좌우 바꿈 속도(1/s) · 크기 재는 간격(프레임) */
const CARD = { pad: 18, flip: 7, measure: 15 }

export async function setupMrp(ctx: ThreeContext, c: Copy): Promise<ThreeSetupResult> {
  const { THREE, scene, camera, container } = ctx
  const [{ RoundedBoxGeometry }, envRT] = await Promise.all([import('three/examples/jsm/geometries/RoundedBoxGeometry.js'), roomEnvironment(ctx)])
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  scene.environment = envRT.texture
  scene.environmentIntensity = 0.55
  scene.fog = new THREE.FogExp2(new THREE.Color(BG), 0.045)
  if (ctx.bloom) {
    ctx.bloom.strength = 0.45
    ctx.bloom.radius = 0.5
    ctx.bloom.threshold = 0.75
  }
  scene.add(new THREE.HemisphereLight(COL.blue, 0x050607, 0.35))
  const key = new THREE.DirectionalLight(0xe2e6e8, 1.6)
  key.position.set(-4, 9, 6)
  const rim = new THREE.DirectionalLight(COL.blue, 1.1)
  rim.position.set(4, 3, -7)
  scene.add(key, rim)

  const floor = buildFloor(THREE)
  const grid = buildGrid(THREE)
  const pillars = buildPillars(THREE)
  const beams = buildBeams(THREE)
  const pegMesh = buildPeg(THREE)
  const pack = buildPack(THREE, RoundedBoxGeometry)
  scene.add(floor.group, grid.group, pillars.group, beams.lines, pegMesh.tube, pegMesh.head, pegMesh.ring, pack.ghost, pack.cellBody, pack.cellCap)
  for (const p of pack.pieces) scene.add(p.group)
  const hero = heroMotion(THREE, pack)
  const painter = floorPainter(THREE, floor, grid, pillars, beams)
  const hud = findHud(container)
  // 홀로그램 투영(작게 띄움) — 레코드 패널을 걷고 예외 카드를 줄인다(scene.module.css)
  if (new URLSearchParams(window.location.search).has('holo')) setData(hud.root, 'holo', '1')

  // ── 계획: 자동 연출은 기본 MPS 의 두 계획(긴급조달 전 · 후), 조작은 사용자 계획 ──
  const planA = explode(MPS0, false)
  const planB = explode(MPS0, true)
  let st: MpsState = MPS_INIT
  let planM = explode(st.mps, st.expedite)
  let manual = false
  let uEff = 0
  /** 조작 진입 섞임 — 들어온 순간의 바퀴 시각 · 지난 시간 */
  let mixFrom = TIMELINE.hold
  let mixT = MIX
  /** 자동 재생 기준 시각(초기화 후 이어 돌리기) */
  let t0 = 0
  let lastT = 0
  let lastTickWall = 0
  let focus: number = ROW.cells
  let pegDrawM = 0

  const disp = newDisp()
  const rv = newReveal()
  const N = ROWS * WEEKS

  // 빔 — 부모 발주 핀이 내려앉는 시각(자동 연출, 기본 계획)
  const mpsAt = (w: number) => TIMELINE.mps[0] + w * TIMELINE.mpsStagger
  const beamLanded = beams.beams.map((b) => {
    if (b.from < 0) return MPS0[b.w] > 0 ? mpsAt(b.w) + (TIMELINE.mps[1] - TIMELINE.mps[0]) : -1
    const o = planA.recs[b.from].orders.find((x) => x.rel === b.w)
    return o ? orderAt(0, LLC[b.from], o.rcpt, ITEMS[b.from].lt).landed : -1
  })
  const beamK = new Float32Array(beams.beams.length)
  const beamF = new Float32Array(beams.beams.length)

  // ── 페깅 관 — 경로가 바뀔 때만 다시 만든다 ──
  type Peg = ReturnType<typeof peg>
  let pegSrc: Peg | null = null
  let pegTop = -1
  let pegCurve: THREE_NS.CatmullRomCurve3 | null = null
  let pegIndex = 0
  const setPeg = (plan: Plan, pg: Peg, mps: readonly number[]) => {
    if (pg === pegSrc && mps[pg.mpsWeek] === pegTop) return
    pegSrc = pg
    pegTop = mps[pg.mpsWeek]
    const s0 = pg.steps[0]
    const o0 = plan.recs[s0.item].orders.find((o) => o.rcpt === s0.rcpt)
    const pts = pegPath(THREE, pg.steps, stackTop(s0.item, o0 ? o0.qty : 0), pg.mpsWeek)
    pegCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal')
    pegMesh.tube.geometry.dispose()
    const geo = new THREE.TubeGeometry(pegCurve, 240, 0.036, 8, false)
    pegIndex = geo.index ? geo.index.count : 0
    pegMesh.tube.geometry = geo
    pegMesh.ring.position.set(xOf(pg.mpsWeek), 0.012, MPS_Z)
  }
  const excA = exceptions(planA)
  const lateA: Exc | null = excA[0] ?? null
  const pegA = lateA ? peg(planA, lateA.item, lateA.order.rcpt) : null
  if (pegA) setPeg(planA, pegA, MPS0)
  let pegM: Peg | null = pegA
  let excM = excA
  let lateM = lateA
  /** 조작 계획에 대체 리드타임을 켰을 때의 계획 — 조치 제안(켜면 풀리나 · 몇 주에 발주하나) */
  let planAlt = planB
  /** 대체 리드타임으로 낸 첫 오더의 발주 주 */
  const expRelOf = (p: Plan) => {
    for (const r of p.recs) for (const o of r.orders) if (o.exp) return o.rel
    return -1
  }

  // ── 표시 상태 목표 ──
  const target = newDisp()
  const fillTarget = (plan: Plan, out: typeof target) => {
    for (let i = 0; i < ROWS; i++) {
      const r = plan.recs[i]
      for (let w = 0; w < WEEKS; w++) {
        const k = i * WEEKS + w
        out.poh[k] = r.poh[w]
        const o = r.orders.find((x) => x.rcpt === w)
        if (o) {
          out.q[k] = o.qty
          out.net[k] = o.net
          out.vis[k] = 1
          out.rel[k] = Math.max(-1, o.rel)
          out.late[k] = o.rel < 0 ? 1 : 0
          out.exp[k] = o.exp ? 1 : 0
        } else {
          out.vis[k] = 0
          out.q[k] = disp.q[k]
          out.net[k] = disp.net[k]
          out.rel[k] = disp.vis[k] > 0.02 ? disp.rel[k] : w
          out.late[k] = 0
          out.exp[k] = 0
        }
      }
    }
  }
  const targetB = newDisp()
  fillTarget(planA, disp)
  for (let w = 0; w < WEEKS; w++) disp.mps[w] = MPS0[w]

  // ── 그림 도구 ──
  const v3 = new THREE.Vector3()
  const scr = { x: 0, y: 0, visible: false }
  const label = (el: HTMLElement | null, x: number, y: number, z: number, o: number) => {
    projectToScreen(ctx, v3.set(x, y, z), scr)
    placeLabel(el, scr.x, scr.y, scr.visible ? o : 0)
  }
  const cam = [0, 0, 0, 0, 0, 0]
  const cTeal = new THREE.Color(COL.teal)

  // ── 드러남(바퀴 시각만으로 정해지는 몫) — 조작 진입 때는 두 시각의 값을 섞는다 ──
  const revealAt = (u: number, out: Reveal) => {
    out.floor = floorAt(u)
    out.labels = labelsAt(u)
    for (let i = 0; i < ROWS; i++) {
      const L = LLC[i]
      for (let w = 0; w < WEEKS; w++) {
        const j = i * WEEKS + w
        out.stock[j] = easeOut(u, [sweepAt(L, w), sweepAt(L, w) + 0.35])
        const o = orderAt(u, L, w, ITEMS[i].lt)
        out.grow[j] = o.grow
        out.slide[j] = o.slide
      }
    }
    for (let w = 0; w < WEEKS; w++) out.mps[w] = easeOut(u, [mpsAt(w), mpsAt(w) + (TIMELINE.mps[1] - TIMELINE.mps[0])])
  }
  const rvFrom = newReveal()
  const rvHold = newReveal()
  revealAt(TIMELINE.hold, rvHold)
  const camFrom = [0, 0, 0, 0, 0, 0]
  const camHold = [0, 0, 0, 0, 0, 0]
  camAt(TIMELINE.hold, camHold)
  const recAt = (u: number) => easeOut(u, TIMELINE.record) * (1 - ease(u, TIMELINE.out))
  const exAt = (u: number) => inOut(u, TIMELINE.exception, TIMELINE.out)
  const narrAt = (u: number) => inOut(u, [TIMELINE.exception[0] - 0.4, TIMELINE.exception[1]], [TIMELINE.resolve[1], TIMELINE.hold])

  // ── HUD 크기 — 프레임 첫머리(레이아웃이 깨끗할 때)에 가끔 잰다 ──
  const rowW = new Float32Array(ROWS).fill(200)
  const exBox = { w: 0, h: 0 }
  let measureN = 0
  /** 예외 카드 자리(r = 우상단, l = 좌상단) · 바꾸는 중 밝기(0..1) */
  let exSide: 'r' | 'l' = 'r'
  let exFade = 1
  const tgt = { x: 0, y: 0, visible: false }
  /** 화면 점이 우상단 카드 자리 안인가 */
  const underCard = (x: number, y: number) => {
    const W = ctx.size.w
    const edge = clamp(0.024 * W, 14, 34)
    const top = clamp(0.032 * ctx.size.h, 12, 28)
    return x > W - edge - exBox.w - CARD.pad && y < top + exBox.h + CARD.pad
  }

  function update(tRaw: number, dt: number) {
    if (measureN-- <= 0) {
      measureN = CARD.measure
      hud.rows.forEach((el, i) => el && (rowW[i] = el.offsetWidth))
      if (hud.ex) {
        exBox.w = hud.ex.offsetWidth
        exBox.h = hud.ex.offsetHeight
      }
    }
    const t = reduced ? TIMELINE.settle + t0 : tRaw
    lastT = t
    if (dt > 0) lastTickWall = performance.now()
    // ── 바퀴 시각: 자동이면 t 로, 조작 중이면 전경 — 진입 순간 화면에서 MIX 초 동안 섞여 넘어간다 ──
    let u: number
    let m = 1
    if (manual) {
      mixT += Math.max(0, dt)
      m = easeInOutCubic(clamp(mixT / MIX, 0, 1))
      u = TIMELINE.hold
      uEff = u
    } else {
      u = cycleU(t - t0)
      uEff = u
    }
    /** 주인공 팩 · 콜아웃 시각 — 조작 진입 땐 들어온 시각에서 전경으로 */
    const uh = manual ? lerp(mixFrom, TIMELINE.hold, m) : u
    const first = !manual && t0 === 0 && t < TIMELINE.cycle
    const appear = first ? easeOut(u, TIMELINE.appear) : 1
    const k = dt > 0 ? 1 - Math.exp(-dt * (manual ? DAMP : DAMP_AUTO)) : 1

    // ── 카메라 ──
    if (manual) for (let c = 0; c < 6; c++) cam[c] = lerp(camFrom[c], camHold[c], m)
    else camAt(u, cam)
    const aspect = ctx.size.w / Math.max(1, ctx.size.h)
    const pull = clamp(1.6 / aspect, 1, 2.1)
    const sway = Math.sin(t * 0.21) * 0.12
    camera.position.set(cam[3] + (cam[0] - cam[3]) * pull + sway, cam[4] + (cam[1] - cam[4]) * pull, cam[5] + (cam[2] - cam[5]) * pull)
    camera.lookAt(cam[3], cam[4], cam[5])

    // ── 주인공 팩 ──
    setStyle(hud.veil, 'opacity', (1 - appear).toFixed(3))
    const heroOut = hero.update(uh, appear)
    ;(pack.ghost.material as THREE_NS.LineBasicMaterial).opacity = 0.5 * heroOut.ghost

    // ── 계획 · 표시 상태 ──
    const res = manual ? (st.expedite ? 1 : 0) : ease(u, TIMELINE.resolve)
    const plan = manual ? planM : res > 0.5 ? planB : planA
    if (manual) fillTarget(planM, target)
    else {
      fillTarget(planA, target)
      fillTarget(planB, targetB)
      for (let j = 0; j < N; j++) {
        target.rel[j] = lerp(target.rel[j], targetB.rel[j], res)
        target.late[j] = lerp(target.late[j], targetB.late[j], res)
        target.exp[j] = lerp(target.exp[j], targetB.exp[j], res)
      }
    }
    for (let j = 0; j < N; j++) {
      // 새로 생긴 오더는 입고 주에서 출발(리드타임만큼 미끄러진다)
      if (disp.vis[j] < 0.02 && target.vis[j] > 0) disp.rel[j] = j % WEEKS
      disp.poh[j] = lerp(disp.poh[j], target.poh[j], k)
      disp.q[j] = lerp(disp.q[j], target.q[j], k)
      disp.net[j] = lerp(disp.net[j], target.net[j], k)
      disp.vis[j] = lerp(disp.vis[j], target.vis[j], k)
      disp.rel[j] = lerp(disp.rel[j], target.rel[j], k)
      disp.late[j] = lerp(disp.late[j], target.late[j], k)
      disp.exp[j] = lerp(disp.exp[j], target.exp[j], k)
    }
    const mpsNow = manual ? st.mps : MPS0
    const pegNow = manual ? pegM : pegA
    const pegging = ease(u, TIMELINE.peg) * (1 - ease(u, TIMELINE.out))
    for (let w = 0; w < WEEKS; w++) {
      disp.mps[w] = lerp(disp.mps[w], mpsNow[w], k)
      const sel = manual ? (w === st.week ? 1 : 0) : pegNow && w === pegNow.mpsWeek ? pegging : 0
      disp.sel[w] = lerp(disp.sel[w], sel, k)
    }

    // ── 드러남 ──
    if (manual) {
      rv.floor = lerp(rvFrom.floor, rvHold.floor, m)
      rv.labels = lerp(rvFrom.labels, rvHold.labels, m)
      for (let j = 0; j < N; j++) {
        rv.stock[j] = lerp(rvFrom.stock[j], rvHold.stock[j], m)
        rv.grow[j] = lerp(rvFrom.grow[j], rvHold.grow[j], m)
        rv.slide[j] = lerp(rvFrom.slide[j], rvHold.slide[j], m)
      }
      for (let w = 0; w < WEEKS; w++) rv.mps[w] = lerp(rvFrom.mps[w], rvHold.mps[w], m)
    } else revealAt(u, rv)
    rv.pulse = 0.75 + 0.25 * Math.sin(t * 4.4)
    const narrative = manual ? narrAt(mixFrom) * (1 - m) : narrAt(u)
    const chain = new Set(pegNow ? pegNow.steps.map((s) => s.item) : [])
    for (let i = 0; i < ROWS; i++) rv.row[i] = lerp(1, chain.has(i) ? 1 : DIM_ROW, narrative)
    rv.hot.fill(0)
    // 페깅에 걸린 오더 — 경로가 지나가며 차례로 달아오른다
    pegDrawM = lerp(pegDrawM, lateM ? 1 : 0, k)
    const pegDraw = manual ? pegDrawM : ease(u, TIMELINE.peg)
    const pegVis = manual ? pegDrawM : (1 - ease(u, TIMELINE.out)) * (u >= TIMELINE.peg[0] ? 1 : 0) * (1 - ease(u, [TIMELINE.resolve[1] + 0.8, TIMELINE.hold]))
    if (pegNow)
      pegNow.steps.forEach((s, n) => {
        if (s.rcpt < 0) return
        const at = n / (pegNow.steps.length + 1)
        rv.hot[s.item * WEEKS + s.rcpt] = clamp((pegDraw - at) * 5, 0, 1) * pegVis
      })
    rv.hotOk = res

    // 초점 품목 — 자동은 전개 중인 레벨을 따라간다
    if (!manual) focus = u < TIMELINE.level[1] ? ROW.pack : u < TIMELINE.level[2] ? ROW.module : ROW.cells
    rv.focus = focus

    painter.paintFloor(disp, rv)

    // 빔 — 자동 연출만(조작 진입 땐 그 순간 빔이 잦아든다)
    const uBeam = manual ? mixFrom : u
    beams.beams.forEach((b, bi) => {
      const landed = beamLanded[bi]
      if (landed < 0) {
        beamK[bi] = 0
        beamF[bi] = 1
        return
      }
      const bb = beamAt(uBeam, landed)
      beamK[bi] = bb.k
      beamF[bi] = bb.fade
    })
    painter.paintBeams(beamK, beamF, rv.floor * (manual ? 1 - m : 1))

    // 페깅 관
    if (manual && pegM && lateM) setPeg(planM, pegM, st.mps)
    else if (!manual && pegA) setPeg(planA, pegA, MPS0)
    const pm = pegMesh.tube.material as THREE_NS.MeshBasicMaterial
    pm.color.setHex(COL.red).lerp(cTeal, res)
    pm.opacity = 0.9 * pegVis
    const drawn = Math.floor((pegIndex / 6) * pegDraw) * 6
    pegMesh.tube.geometry.setDrawRange(0, drawn)
    const hm = pegMesh.head.material as THREE_NS.MeshBasicMaterial
    if (pegCurve && pegDraw > 0 && pegDraw < 1) {
      pegCurve.getPointAt(pegDraw, pegMesh.head.position)
      hm.opacity = pegVis
    } else hm.opacity = 0
    const rm = pegMesh.ring.material as THREE_NS.MeshBasicMaterial
    rm.color.copy(pm.color)
    rm.opacity = clamp((pegDraw - 0.9) * 10, 0, 1) * pegVis * (0.6 + 0.4 * rv.pulse)

    // ── HUD ──
    // 분해 콜아웃
    const co = inOut(uh, TIMELINE.callouts, TIMELINE.calloutsOut)
    heroOut.anchors.forEach((a, i) => label(hud.callouts[i], a.x, a.y, a.z, co * easeOut(uh, [TIMELINE.callouts[0] + i * 0.05, TIMELINE.callouts[1] + i * 0.05])))
    // 행 · 주 · MPS 라벨
    const lab = rv.labels
    for (let i = 0; i < ROWS; i++) {
      const ro = lab * (0.45 + 0.55 * rv.row[i])
      projectToScreen(ctx, v3.set(LABEL_X, 0.02, zOf(i)), scr)
      // 가까이 다가가 행 라벨이 잘리면 — 라벨은 물러나고 격자 왼쪽 가장자리에 코드만 남긴다
      const tag = clamp((rowW[i] + TAG_EDGE.pad - scr.x) / TAG_EDGE.span, 0, 1)
      placeLabel(hud.rows[i], scr.x, scr.y, scr.visible ? ro * (1 - tag) : 0)
      setStyle(hud.rows[i], 'pointer-events', tag > 0.5 ? 'none' : 'auto')
      // 표식은 페깅 사슬 행만(초점 밖 행은 아예 접는다 — 좌하단 조작 패널과 겹치지 않게)
      label(hud.tags[i], XA - 0.06, 0.02, zOf(i), lab * tag * clamp((rv.row[i] - DIM_ROW) / (1 - DIM_ROW), 0, 1))
      setData(hud.tags[i], 'late', plan.recs[i].late && (manual || u >= TIMELINE.exception[0] - 0.5) ? '1' : '0')
      setData(hud.rows[i], 'focus', i === focus ? '1' : '0')
      setData(hud.rows[i], 'late', plan.recs[i].late && (manual || u >= TIMELINE.exception[0] - 0.5) ? '1' : '0')
    }
    // 주 라벨 — MPS 기둥 위 열 머리(팩 행 수량 라벨과 섞이지 않게)
    const wy = PILLAR.h + 0.24
    for (let w = 0; w < WEEKS; w++) {
      label(hud.weeks[w], xOf(w), wy, MPS_Z, lab)
      const h = (disp.mps[w] / MPS_MAX) * PILLAR.h * rv.mps[w]
      label(hud.mps[w], xOf(w), h + 0.14, MPS_Z, lab * rv.mps[w])
      setText(hud.mps[w], String(Math.round(disp.mps[w])))
      setData(hud.mps[w], 'sel', disp.sel[w] > 0.5 ? '1' : '0')
    }
    label(hud.pd, xOf(-1), wy, MPS_Z, lab)
    label(hud.today, TODAY_X, wy + 0.2, MPS_Z, lab)

    const fr = plan.recs[focus]
    const fL = LLC[focus]
    for (let w = 0; w < WEEKS; w++) {
      const j = focus * WEEKS + w
      const q = fr.rcpt[w]
      const g = rv.grow[j] * disp.vis[j]
      label(hud.qty[w], xOf(w), stackTop(focus, disp.q[j]) * g + 0.12, zOf(focus) + CELL.ordZ, q > 0 ? g * lab : 0)
      if (q > 0) setText(hud.qty[w], fmt(q))
      setData(hud.qty[w], 'late', disp.late[j] * rv.slide[j] > 0.5 && res < 0.5 ? '1' : '0')
      setData(hud.qty[w], 'exp', disp.exp[j] > 0.5 ? '1' : '0')
    }

    // MRP 레코드 패널 — 스윕이 지난 주만 채운다
    const recA = manual ? lerp(recAt(mixFrom), 1, m) : recAt(u)
    setStyle(hud.rec, 'opacity', recA.toFixed(3))
    const landed = (o: { rcpt: number }) => (manual ? rv.slide[focus * WEEKS + o.rcpt] : orderAt(u, fL, o.rcpt, ITEMS[focus].lt).slide) > 0.98
    writeRecord(
      hud,
      c,
      plan,
      focus,
      (w) => rv.stock[focus * WEEKS + w] > 0.5,
      (w) => fr.orders.filter((o) => o.rel === w && landed(o)).reduce((s, o) => s + o.qty, 0),
      fr.orders.filter((o) => o.rel < 0 && landed(o)).reduce((s, o) => s + o.qty, 0),
    )

    // 예외 카드
    const exA = manual ? lerp(exAt(mixFrom), 1, m) : exAt(u)
    const pg = manual ? pegM : pegA
    // 카드가 페깅 대상(고리 · 기둥 꼭대기)을 덮으면 좌상단으로 — 잠깐 사라졌다 옮겨 나타난다
    let want = exSide
    if (pg && pegVis > 0.05) {
      const top = (disp.mps[pg.mpsWeek] / MPS_MAX) * PILLAR.h * rv.mps[pg.mpsWeek] + 0.14
      let hit = false
      for (const [dx, y] of [
        [-0.37, 0],
        [0.37, 0],
        [0, top],
      ] as const) {
        projectToScreen(ctx, v3.set(xOf(pg.mpsWeek) + dx, y, MPS_Z), tgt)
        hit ||= tgt.visible && underCard(tgt.x, tgt.y)
      }
      want = hit ? 'l' : 'r'
    }
    if (dt <= 0) {
      exSide = want
      exFade = 1
    } else if (want !== exSide) {
      exFade -= dt * CARD.flip
      if (exFade <= 0) {
        exFade = 0
        exSide = want
      }
    } else exFade = Math.min(1, exFade + dt * CARD.flip)
    setData(hud.ex, 'side', exSide)
    setStyle(hud.ex, 'opacity', (exA * easeInOutCubic(exFade)).toFixed(3))
    const pegSteps = pg ? pg.steps.length + 1 : 0
    const altHelps = manual && !st.expedite && exceptions(planAlt).length < excM.length
    const ex: ExState = {
      exc: manual ? excM : res < 0.5 ? excA : [],
      peg: pg && (manual ? !!lateM : res < 0.5) ? { ...pg, mpsQty: mpsNow[pg.mpsWeek] } : null,
      pegShown: manual ? pegSteps : Math.floor(ease(u, TIMELINE.peg) * pegSteps + 0.001),
      action: manual ? (lateM ? (altHelps ? 'exp' : 'shift') : st.expedite && expRelOf(planM) >= 0 ? 'exp' : '') : u >= TIMELINE.action[0] ? 'exp' : '',
      expRel: manual ? expRelOf(st.expedite ? planM : planAlt) : expRelOf(planB),
      ok: manual ? !lateM : res > 0.5,
      plan,
    }
    writeException(hud, c, ex)

    // 조작 패널
    writeControls(hud, c, manual ? st.week : WEEK0, Math.round(manual ? st.mps[st.week] : MPS0[WEEK0]), manual ? st.expedite : res > 0.5, manual ? 1 : rv.labels)
  }

  // ── 조작 ──
  /** 루프가 돌지 않을 때(reduced-motion · 화면 밖) 조작 결과를 한 프레임 직접 그린다 */
  const kick = () => {
    if (performance.now() - lastTickWall < 120) return
    // 루프가 멈춰 있으면 섞을 시간이 없다 — 바로 전경
    mixT = MIX
    update(lastT, 0)
    if (ctx.composer) ctx.composer.render()
    else ctx.renderer.render(scene, camera)
  }
  /** 조작 진입 — 지금 바퀴 시각의 카메라 · 드러남을 붙잡아 두고 전경으로 섞는다 */
  const enterManual = () => {
    mixFrom = uEff
    mixT = 0
    camAt(mixFrom, camFrom)
    revealAt(mixFrom, rvFrom)
    pegDrawM = ease(uEff, TIMELINE.peg) * (lateA && ease(uEff, TIMELINE.resolve) > 0.5 ? 0 : 1)
    manual = true
  }
  const replan = () => {
    planM = explode(st.mps, st.expedite)
    planAlt = explode(st.mps, true)
    excM = exceptions(planM)
    lateM = excM[0] ?? null
    if (lateM) {
      pegM = peg(planM, lateM.item, lateM.order.rcpt)
      focus = lateM.item
    }
  }
  const dispatch = (a: MpsAction) => {
    if (a.type === 'reset') {
      st = MPS_INIT
      replan()
      if (manual) {
        manual = false
        t0 = lastT - uEff
      }
      kick()
      return
    }
    let changed = false
    if (!manual) {
      // 지금 연출 상태에서 이어받는다 — 화면은 MIX 초 동안 전경으로 섞여 넘어간다
      enterManual()
      st = { ...st, expedite: ease(uEff, TIMELINE.resolve) > 0.5 }
      changed = true
    }
    const next = reduceMps(st, a)
    if (next !== st || changed) {
      st = next
      replan()
    }
    kick()
  }

  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const pick = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect()
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObjects(pillars.hits, false)[0]
    return hit && rv.labels > 0.5 ? (hit.object.userData.week as number) : -1
  }
  let drag: { id: number; y0: number; v0: number } | null = null
  const onDown = (e: PointerEvent) => {
    const w = pick(e)
    if (w < 0) return
    dispatch({ type: 'week', w })
    drag = { id: e.pointerId, y0: e.clientY, v0: st.mps[w] }
    container.setPointerCapture(e.pointerId)
  }
  const onMove = (e: PointerEvent) => {
    if (drag && e.pointerId === drag.id) {
      dispatch({ type: 'set', v: drag.v0 + Math.round((drag.y0 - e.clientY) / DRAG_PX) * MPS_STEP })
      return
    }
    if (e.pointerType === 'mouse') container.style.cursor = pick(e) >= 0 ? 'ns-resize' : ''
  }
  const onUp = (e: PointerEvent) => {
    if (!drag || e.pointerId !== drag.id) return
    drag = null
    if (container.hasPointerCapture(e.pointerId)) container.releasePointerCapture(e.pointerId)
  }
  container.addEventListener('pointerdown', onDown)
  container.addEventListener('pointermove', onMove)
  container.addEventListener('pointerup', onUp)
  container.addEventListener('pointercancel', onUp)

  const actionOf = (k: (typeof hud.buttons)[number]['k']): MpsAction => {
    switch (k) {
      case 'dec':
        return { type: 'step', d: -1 }
      case 'inc':
        return { type: 'step', d: 1 }
      case 'prev':
        return { type: 'shift', d: -1 }
      case 'next':
        return { type: 'shift', d: 1 }
      case 'reset':
        return { type: 'reset' }
      case 'exp':
        return { type: 'expedite', on: !(manual ? st.expedite : ease(uEff, TIMELINE.resolve) > 0.5) }
    }
  }
  const offs = hud.buttons.map(({ k, el }) => {
    const fn = () => dispatch(actionOf(k))
    el?.addEventListener('click', fn)
    return () => el?.removeEventListener('click', fn)
  })
  // 행 라벨 — 누르면 그 품목의 MRP 레코드
  const rowOffs = hud.rows.map((el, i) => {
    const fn = () => {
      if (!manual) {
        enterManual()
        st = { ...st, expedite: ease(mixFrom, TIMELINE.resolve) > 0.5 }
        replan()
      }
      focus = i
      kick()
    }
    el?.addEventListener('click', fn)
    return () => el?.removeEventListener('click', fn)
  })

  return {
    update,
    dispose() {
      container.removeEventListener('pointerdown', onDown)
      container.removeEventListener('pointermove', onMove)
      container.removeEventListener('pointerup', onUp)
      container.removeEventListener('pointercancel', onUp)
      container.style.cursor = ''
      for (const off of [...offs, ...rowOffs]) off()
      scene.environment = null
      envRT.dispose()
    },
  }
}
