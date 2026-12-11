// x-mrp — build · model · timeline 을 엮는다: update(t) 가 프레임 전체를 t 로 결정(조작 보간만 dt),
// HUD([data-hud]) 쓰기, MPS 기둥 끌기 · 버튼 조작 → 재전개. 리스너는 dispose 에서 뗀다.

import type * as THREE_NS from 'three'
import type { Resolved } from '../_host/copy'
import { roomEnvironment } from '../_host/three/env'
import { placeLabel, projectToScreen, setData, setStyle, setText } from '../_host/three/helpers'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { clamp, lerp } from '../_host/math'
import { CELL, COL, HEAD, LABEL_X, LANE_SPAN, MPS_Z, PILLAR, ROWS, buildFloor, buildGrid, buildLanes, buildPillars, buildTree, xOf, zOf } from './build'
import type { COPY } from './copy'
import { BG, ITEMS, MPS_MAX, MPS_STEP, WEEKS } from './data'
import { MPS_INIT, QTY_SCALE, STOCK_SCALE, explode, firstShort, reduceMps, type MpsAction, type MpsState } from './model'
import { MODULE_CENTER, buildPack } from './pack'
import { TIMELINE, driftAmp, ease, easeOut, explode1At, explode2At, orderBorn, orderPhase, pillarAt, tankAt } from './timeline'

/** 조립 팩이 처음 떠 있는 곳 · 배율 */
const PACK_AT = { x: 0.9, y: 1.35, z: -0.3, s: 1.9, cy: 0.28 }
const CAM = {
  from: { pos: [1.9, 2.55, 3.4], at: [0.9, 1.3, -0.3] },
  to: { pos: [0.5, 6.4, 8.3], at: [0.1, 0, -0.55] },
}
/** 조작 보간 속도(1/s) */
const DAMP = 7
/** 끌기: 이 픽셀만큼 움직이면 MPS 한 칸 */
const DRAG_PX = 9
/** 결품이 아닌 행의 밝기(결품 행 · 선택 주가 주인공) */
const DIM_ROW = 0.35

type Copy = Resolved<typeof COPY>

function findHud(container: HTMLElement) {
  const root = container.parentElement?.querySelector<HTMLElement>('[data-hud="root"]') ?? null
  const q = (k: string) => root?.querySelector<HTMLElement>(`[data-hud="${k}"]`) ?? null
  const many = (k: string, n: number) => Array.from({ length: n }, (_, i) => q(`${k}-${i}`))
  return {
    hero: q('hero'),
    heroNum: q('heroNum'),
    heroBuy: q('heroBuy'),
    heroMake: q('heroMake'),
    heroAmount: q('heroAmount'),
    risk: q('risk'),
    riskText: q('riskText'),
    ctl: q('ctl'),
    ctlWeek: q('ctlWeek'),
    ctlVal: q('ctlVal'),
    legend: q('legend'),
    rows: many('row', ROWS),
    weeks: many('wk', WEEKS),
    mps: many('mps', WEEKS),
    shorts: many('short', ROWS),
    buttons: (['dec', 'inc', 'prev', 'next', 'reset'] as const).map((k) => ({ k, el: q(k) })),
  }
}

export async function setupMrp(ctx: ThreeContext, c: Copy): Promise<ThreeSetupResult> {
  const { THREE, scene, camera, container } = ctx
  const [{ RoundedBoxGeometry }, envRT] = await Promise.all([import('three/examples/jsm/geometries/RoundedBoxGeometry.js'), roomEnvironment(ctx)])
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  scene.environment = envRT.texture
  scene.environmentIntensity = 0.4
  scene.fog = new THREE.FogExp2(new THREE.Color(BG), 0.034)
  if (ctx.bloom) {
    ctx.bloom.strength = 0.5
    ctx.bloom.radius = 0.5
    ctx.bloom.threshold = 0.72
  }
  scene.add(new THREE.HemisphereLight(COL.blue, 0x050607, 0.3))
  const key = new THREE.DirectionalLight(0xd7d7d7, 1.1)
  key.position.set(-4, 8, 6)
  const rim = new THREE.DirectionalLight(COL.blue, 0.85)
  rim.position.set(3, 4, -7)
  scene.add(key, rim)

  scene.add(buildFloor(THREE).group)
  const lanes = buildLanes(THREE)
  const pillars = buildPillars(THREE)
  const grid = buildGrid(THREE)
  const tree = buildTree(THREE)
  const pack = buildPack(THREE, RoundedBoxGeometry)
  scene.add(lanes.group, pillars.group, grid.group, tree.group, pack.ghostPack, pack.ghostModule)
  for (const p of pack.pieces) scene.add(p.group)
  const baseOpacity = pack.materials.map((m) => m.opacity)
  pack.ghostPack.position.set(HEAD.x, HEAD.y, zOf(0))
  pack.ghostPack.scale.setScalar(0.6)
  pack.ghostModule.position.set(HEAD.x, HEAD.y, zOf(1))
  pack.ghostModule.scale.setScalar(0.62)

  const hud = findHud(container)

  // ── 조작 상태(React 밖) — 리듀서 상태 · 계획 · 슬롯별 표시값 ──
  const N = ROWS * WEEKS
  let st: MpsState = MPS_INIT
  let plan = explode(st.mps)
  const born = new Float32Array(N)
  const qtyShown = new Float32Array(N)
  const vis = new Float32Array(N)
  const red = new Float32Array(N)
  const tankCur = new Float32Array(N)
  const fenceCur = new Float32Array(ROWS)
  const focusCur = new Float32Array(ROWS)
  const mpsCur = Float32Array.from(st.mps)
  const selCur = new Float32Array(WEEKS)
  let selX = xOf(st.week)
  for (let i = 0; i < ROWS; i++) {
    const r = plan.recs[i]
    fenceCur[i] = r.risk ? 1 : 0
    focusCur[i] = r.risk || plan.risky.length === 0 ? 1 : DIM_ROW
    for (let w = 0; w < WEEKS; w++) {
      const k = i * WEEKS + w
      born[k] = orderBorn(ITEMS[i].level, w)
      qtyShown[k] = r.rcpt[w]
      vis[k] = r.rcpt[w] > 0 ? 1 : 0
      red[k] = r.short[w] ? 1 : 0
      tankCur[k] = r.poh[w]
    }
  }
  selCur[st.week] = 1
  let lastT = 0
  let lastTickWall = 0

  /** MPS 가 바뀌었다 — 새로 생긴 오더만 리드타임 슬라이드를 다시 탄다(레벨 순 지연) */
  const replan = () => {
    const next = explode(st.mps)
    for (let i = 0; i < ROWS; i++) {
      for (let w = 0; w < WEEKS; w++) {
        const k = i * WEEKS + w
        const q = next.recs[i].rcpt[w]
        if (q > 0 && plan.recs[i].rcpt[w] === 0) {
          born[k] = reduced ? -1e3 : lastT + ITEMS[i].level * TIMELINE.replanPerLevel
          qtyShown[k] = q
        }
      }
    }
    plan = next
  }

  // ── 그림 ──
  const m4 = new THREE.Matrix4()
  const v3 = new THREE.Vector3()
  const s3 = new THREE.Vector3()
  const q0 = new THREE.Quaternion()
  const col = new THREE.Color()
  const cTeal = new THREE.Color(COL.teal)
  const cRed = new THREE.Color(COL.red)
  const cMake = new THREE.Color(COL.make)
  const cPale = new THREE.Color(COL.pale)
  const put = (im: THREE_NS.InstancedMesh, k: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) => {
    im.setMatrixAt(k, m4.compose(v3.set(x, y, z), q0, s3.set(sx, sy, sz)))
  }
  const tint = (im: THREE_NS.InstancedMesh, k: number, a: THREE_NS.Color, b: THREE_NS.Color, mixK: number, gain: number) => {
    im.setColorAt(k, col.copy(a).lerp(b, mixK).multiplyScalar(gain))
  }
  const A = new THREE.Vector3()
  const B = new THREE.Vector3()
  const C = new THREE.Vector3()
  const ctl = new THREE.Vector3()
  /** 위로 부푼 2차 베지어 */
  const arc = (out: THREE_NS.Vector3, a: THREE_NS.Vector3, b: THREE_NS.Vector3, k: number, lift: number) => {
    ctl.addVectors(a, b).multiplyScalar(0.5)
    ctl.y = Math.max(a.y, b.y) + lift
    const u = 1 - k
    return out.set(u * u * a.x + 2 * u * k * ctl.x + k * k * b.x, u * u * a.y + 2 * u * k * ctl.y + k * k * b.y, u * u * a.z + 2 * u * k * ctl.z + k * k * b.z)
  }
  const head = (out: THREE_NS.Vector3, item: number) => out.set(HEAD.x, HEAD.y, zOf(item))

  const scr = { x: 0, y: 0, visible: false }
  const label = (el: HTMLElement | null, x: number, y: number, z: number, o: number) => {
    projectToScreen(ctx, v3.set(x, y, z), scr)
    placeLabel(el, scr.x, scr.y, scr.visible ? o : 0)
  }
  const per = Number(c.money.per)
  const digits = Number(c.money.digits)
  const money = (won: number) => `${c.money.prefix}${(won / per).toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}`

  function update(tRaw: number, dt: number) {
    const t = reduced ? Math.max(tRaw, TIMELINE.settle) : tRaw
    lastT = t
    if (dt > 0) lastTickWall = performance.now()
    const k = dt > 0 ? 1 - Math.exp(-dt * DAMP) : 1

    // ── 카메라: 팩 근접 → 격자 전경, 이후 느린 표류 ──
    const pc = ease(t, TIMELINE.camera)
    const aspect = ctx.size.w / Math.max(1, ctx.size.h)
    const pull = lerp(1, clamp(1.78 / aspect, 1, 2.2), pc)
    const amp = driftAmp(t)
    const tx = lerp(CAM.from.at[0], CAM.to.at[0], pc)
    const ty = lerp(CAM.from.at[1], CAM.to.at[1], pc)
    const tz = lerp(CAM.from.at[2], CAM.to.at[2], pc)
    camera.position.set(
      tx + (lerp(CAM.from.pos[0], CAM.to.pos[0], pc) - tx) * pull + amp * 0.45 * Math.sin(t * 0.19),
      ty + (lerp(CAM.from.pos[1], CAM.to.pos[1], pc) - ty) * pull + amp * 0.15 * Math.sin(t * 0.13 + 1),
      tz + (lerp(CAM.from.pos[2], CAM.to.pos[2], pc) - tz) * pull,
    )
    camera.lookAt(tx, ty, tz)

    // ── 팩 분해: 레벨 1 → 행 머리, 레벨 2(셀 · 니켈) → 모듈 행에서 갈라짐 ──
    const appear = easeOut(t, TIMELINE.assemble)
    pack.materials.forEach((m, i) => (m.opacity = baseOpacity[i] * appear))
    const yaw = 0.85 * (1 - ease(t, TIMELINE.spin))
    const cy = Math.cos(yaw)
    const sy = Math.sin(yaw)
    const rise = (1 - appear) * -0.35
    for (const p of pack.pieces) {
      const p1 = explode1At(t, p.order)
      const p2 = p.item2 >= 0 ? explode2At(t, p.key === 'strips' ? 0 : 1) : 0
      const hx = p.home.x * PACK_AT.s
      const hz = p.home.z * PACK_AT.s
      A.set(PACK_AT.x + hx * cy + hz * sy, PACK_AT.y + rise + (p.home.y - PACK_AT.cy) * PACK_AT.s, PACK_AT.z - hx * sy + hz * cy)
      head(B, p.item1)
      if (p.item2 >= 0) B.add(C.set(p.home.x - MODULE_CENTER.x, p.home.y - MODULE_CENTER.y, p.home.z - MODULE_CENTER.z).multiplyScalar(p.headScale))
      else B.add(p.headOffset)
      if (p2 > 0) {
        head(C, p.item2).add(p.headOffset)
        arc(p.group.position, B, C, p2, 0.45)
      } else arc(p.group.position, A, B, p1, 0.9)
      const landed = p.item2 >= 0 ? p2 : p1
      p.group.position.y += 0.018 * landed * Math.sin(t * 1.3 + p.order * 1.7)
      p.group.scale.setScalar(lerp(PACK_AT.s, p.headScale, p1))
      p.group.rotation.y = yaw * (1 - p1)
    }
    ;(pack.ghostPack.material as THREE_NS.LineBasicMaterial).opacity = 0.55 * ease(t, TIMELINE.ghost)
    ;(pack.ghostModule.material as THREE_NS.LineBasicMaterial).opacity = 0.45 * explode2At(t, 1)

    // ── 바닥 · 트리 · 기둥 ──
    const lp = ease(t, TIMELINE.lanes)
    lanes.lanes.forEach((m, w) => (m.material.opacity = (w % 2 ? 0.05 : 0.03) * lp))
    lanes.rowLines.material.opacity = 0.14 * lp
    const labP = ease(t, TIMELINE.labels)
    selX = lerp(selX, xOf(st.week), k)
    lanes.select.position.x = selX
    lanes.select.material.opacity = 0.07 * labP
    for (const l of tree.lines) l.mat.opacity = 0.55 * ease(t, TIMELINE.tree[l.level - 1])
    tree.rings.forEach((m, i) => ((m.material as THREE_NS.MeshBasicMaterial).opacity = 0.35 * ease(t, TIMELINE.tree[Math.max(0, ITEMS[i].level - 1)])))

    for (let w = 0; w < WEEKS; w++) {
      mpsCur[w] = lerp(mpsCur[w], st.mps[w], k)
      selCur[w] = lerp(selCur[w], w === st.week ? 1 : 0, k)
      const pp = pillarAt(t, w)
      const h = Math.max(0.002, (mpsCur[w] / MPS_MAX) * PILLAR.h * pp)
      const body = pillars.bodies[w]
      body.scale.set(PILLAR.w, h, PILLAR.d)
      body.material.opacity = (0.2 + 0.4 * selCur[w]) * pp
      body.material.emissiveIntensity = 0.1 + 0.5 * selCur[w]
      pillars.caps[w].position.y = h
      pillars.caps[w].material.opacity = (0.3 + 0.7 * selCur[w]) * pp
      label(hud.mps[w], xOf(w), h + 0.16, MPS_Z, labP)
      setText(hud.mps[w], String(st.mps[w]))
      setData(hud.mps[w], 'sel', w === st.week ? '1' : '0')
      label(hud.weeks[w], xOf(w), 0, MPS_Z + 0.42, labP)
      setData(hud.weeks[w], 'sel', w === st.week ? '1' : '0')
    }

    // ── 격자: 탱크(기말재고 · 안전재고선) · 오더 블록(입고 주 → 발주 주) · 궤적 · L/T 펜스 ──
    const alertP = ease(t, TIMELINE.alert)
    const pulse = 0.82 + 0.18 * Math.sin(t * 4.2)
    for (let i = 0; i < ROWS; i++) {
      const it = ITEMS[i]
      const r = plan.recs[i]
      const z = zOf(i)
      const tp = tankAt(t, it.level)
      // 경보가 뜨면 결품 없는 행은 물러난다
      focusCur[i] = lerp(focusCur[i], r.risk || plan.risky.length === 0 ? 1 : DIM_ROW, k)
      const dim = lerp(1, focusCur[i], alertP)
      const scale = STOCK_SCALE[i]
      const ssH = (it.ss / scale) * CELL.tankH
      if (it.ss > 0) put(grid.ssLines, i, xOf(0) + (xOf(WEEKS - 1) - xOf(0)) / 2, ssH * tp, z + CELL.tankZ, WEEKS * LANE_SPAN.dx, 0.008, CELL.tankD + 0.05)
      else put(grid.ssLines, i, 0, -1, 0, 0, 0, 0)
      grid.ssLines.setColorAt(i, col.copy(cPale).multiplyScalar(0.4 * tp * dim))
      // 결품 품목은 리드타임 펜스(지금 발주해도 못 받는 주) 바닥을 붉게
      fenceCur[i] = lerp(fenceCur[i], r.risk ? 1 : 0, k)
      const fw = it.lt * LANE_SPAN.dx
      put(grid.fences, i, LANE_SPAN.x0 + fw / 2, 0.003, z, fw, 1, LANE_SPAN.dz * 0.92)
      grid.fences.setColorAt(i, col.copy(cRed).multiplyScalar(0.16 * fenceCur[i] * alertP))

      for (let w = 0; w < WEEKS; w++) {
        const s = i * WEEKS + w
        tankCur[s] = lerp(tankCur[s], r.poh[w], k)
        red[s] = lerp(red[s], r.short[w] ? 1 : 0, k)
        const rd = red[s] * alertP
        const h = clamp(tankCur[s] / scale, 0, 1.25) * CELL.tankH * tp
        const x = xOf(w)
        put(grid.tanks, s, x, h / 2, z + CELL.tankZ, CELL.tankW, Math.max(0.002, h), CELL.tankD)
        tint(grid.tanks, s, cTeal, cRed, rd, (0.05 * dim + 0.5 * rd * pulse) * tp)
        put(grid.tops, s, x, h, z + CELL.tankZ, CELL.tankW, 0.012, CELL.tankD + 0.01)
        tint(grid.tops, s, cTeal, cRed, rd, (0.32 * dim + 1.1 * rd * pulse) * tp)

        // 오더 — 입고 주(w)에서 솟아 리드타임만큼 왼쪽 발주 주로 미끄러진다
        const q = r.rcpt[w]
        if (q > 0) qtyShown[s] = q
        vis[s] = lerp(vis[s], q > 0 ? 1 : 0, k)
        const ph = orderPhase(t, born[s])
        const xr = x
        const xl = xOf(w - it.lt)
        const bx = lerp(xr, xl, ph.slide)
        const bh = lerp(CELL.blockMin, CELL.blockMax, clamp(qtyShown[s] / QTY_SCALE[i], 0, 1.3)) * ph.grow * vis[s]
        const bz = z + CELL.blockZ
        if (bh < 0.002) {
          put(grid.blocks, s, 0, -1, 0, 0, 0, 0)
          put(grid.trails, s, 0, -1, 0, 0, 0, 0)
          continue
        }
        put(grid.blocks, s, bx, bh / 2, bz, CELL.blockW, bh, CELL.blockD)
        grid.blocks.setColorAt(s, col.copy(it.price > 0 ? cTeal : cMake).multiplyScalar((it.price > 0 ? 0.42 : 0.36) * dim))
        const len = xr - bx
        put(grid.trails, s, bx + len / 2, 0.006, bz, Math.max(0.001, len), 1, 0.09)
        grid.trails.setColorAt(s, col.copy(it.price > 0 ? cTeal : cMake).multiplyScalar(0.75 * ph.trail * vis[s] * dim))
      }

      label(hud.rows[i], LABEL_X, 0.02, z, labP * Math.max(dim, 0.5))
      const fs = firstShort(r)
      const sh = hud.shorts[i]
      if (fs >= 0) {
        const th = clamp(tankCur[i * WEEKS + fs] / scale, 0, 1.25) * CELL.tankH
        label(sh, xOf(fs), Math.max(th, ssH) + 0.12, z + CELL.tankZ, alertP * fenceCur[i])
        setText(sh, `${c.short} ${c.week}${fs + 1}`)
      } else placeLabel(sh, 0, 0, 0)
    }
    for (const im of [grid.tanks, grid.tops, grid.blocks, grid.trails, grid.ssLines, grid.fences]) {
      im.instanceMatrix.needsUpdate = true
      if (im.instanceColor) im.instanceColor.needsUpdate = true
    }

    // ── HUD: 핵심 수치 · 결품 · 조작 패널 ──
    const hp = ease(t, TIMELINE.hero)
    setStyle(hud.hero, 'opacity', easeOut(t, TIMELINE.heroFade).toFixed(3))
    setText(hud.heroNum, String(Math.round((plan.po + plan.wo) * hp)))
    setText(hud.heroBuy, String(Math.round(plan.po * hp)))
    setText(hud.heroMake, String(Math.round(plan.wo * hp)))
    setText(hud.heroAmount, money(plan.amount * hp))
    const risky = plan.risky
    setStyle(hud.risk, 'opacity', alertP.toFixed(3))
    setData(hud.risk, 'state', risky.length ? 'hot' : 'ok')
    setText(hud.riskText, risky.length ? `${c.risk} ${risky.length} ${c.unitItem} · ${risky.map((i) => ITEMS[i].code).join(' · ')}` : c.riskNone)
    const cp = easeOut(t, TIMELINE.controls)
    setStyle(hud.ctl, 'opacity', cp.toFixed(3))
    setStyle(hud.legend, 'opacity', cp.toFixed(3))
    setText(hud.ctlWeek, `${c.week}${st.week + 1}`)
    setText(hud.ctlVal, String(st.mps[st.week]))
  }

  // ── 조작 ──
  /** 루프가 돌지 않을 때(reduced-motion · 화면 밖) 조작 결과를 한 프레임 직접 그린다 */
  const kick = () => {
    if (performance.now() - lastTickWall < 120) return
    update(lastT, 0)
    if (ctx.composer) ctx.composer.render()
    else ctx.renderer.render(scene, camera)
  }
  const dispatch = (a: MpsAction) => {
    const next = reduceMps(st, a)
    if (next === st) return
    const mpsChanged = next.mps !== st.mps
    st = next
    if (mpsChanged) replan()
    kick()
  }

  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const pick = (e: PointerEvent) => {
    const rect = container.getBoundingClientRect()
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObjects(pillars.hits, false)[0]
    return hit ? (hit.object.userData.week as number) : -1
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

  const actions: Record<(typeof hud.buttons)[number]['k'], MpsAction> = {
    dec: { type: 'step', d: -1 },
    inc: { type: 'step', d: 1 },
    prev: { type: 'shift', d: -1 },
    next: { type: 'shift', d: 1 },
    reset: { type: 'reset' },
  }
  const clicks = hud.buttons.map(({ k, el }) => {
    const fn = () => dispatch(actions[k])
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
      for (const off of clicks) off()
      scene.environment = null
      envRT.dispose()
    },
  }
}
