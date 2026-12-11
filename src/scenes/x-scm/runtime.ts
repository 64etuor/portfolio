// 창고물류 이관 — build + model + timeline 연결. update(t) 는 t 만으로 프레임 전체를 계산한다(dt 는 드래그 감쇠에만).
// HUD 는 [data-hud] 요소를 _host 헬퍼로 쓴다. 상호작용: 개선 전/후 토글(버튼), 캔버스 좌우 드래그로 궤도 회전.

import type { Resolved } from '../_host/copy'
import { roomEnvironment } from '../_host/three/env'
import { loopT, placeLabel, projectToScreen, seg, setData, setStyle, setText } from '../_host/three/helpers'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { buildConveyor, buildCrateMeshes, buildErpArc, buildFloor, buildPool, buildRack, buildShortMarks, buildZone, type Kit, PAL, radialTexture } from './build'
import type { COPY } from './copy'
import { BG, BOX, CONV_X0, CONV_X1, CONV_Z, FLOW_N, LEVELS, MFG_X, RACK_D, RACK_W, SALES_X, TURNOVER_PCT, ZONE } from './data'
import { along, beltTop, blendAt, buildCrates, countStock, crateU, initialBlend, requestBlend, shelfY, type Pos } from './model'
import { alarmOut, autoBlend, camIn, flowIn, heroIn, introIn, orbitYaw, TIMELINE, zoneIn } from './timeline'

const FLOW_SPEED = 0.62
const ERP_PULSES = 5
const DRAG_YAW = 0.9
/** 상호작용 직후 이 시간 안에 프레임이 안 오면(감속 모션 · 일시정지) 직접 다시 그린다. */
const STALE_MS = 200

function findHud(container: HTMLElement) {
  const root = container.parentElement?.querySelector<HTMLElement>('[data-hud="root"]') ?? null
  const q = (k: string) => root?.querySelector<HTMLElement>(`[data-hud="${k}"]`) ?? null
  return {
    title: q('title'),
    mfg: q('mfg'),
    mfgCount: q('mfg-count'),
    mfgOver: q('mfg-over'),
    mfgOk: q('mfg-ok'),
    sales: q('sales'),
    salesCount: q('sales-count'),
    salesShort: q('sales-short'),
    salesOk: q('sales-ok'),
    xfer: q('xfer'),
    xferManual: q('xfer-manual'),
    xferErp: q('xfer-erp'),
    zone: q('zone'),
    hero: q('hero'),
    heroNum: q('hero-num'),
    toggle: q('toggle'),
    before: q('before'),
    after: q('after'),
  }
}

export async function setupScm(ctx: ThreeContext, copy: Resolved<typeof COPY>): Promise<ThreeSetupResult> {
  void copy // 글자는 Scene.tsx 의 정적 HUD 가 갖는다 — 캔버스에 그리는 글자는 없다.
  const { THREE, scene, camera, bloom } = ctx
  const [{ RoundedBoxGeometry }, { mergeGeometries }, envRT] = await Promise.all([
    import('three/examples/jsm/geometries/RoundedBoxGeometry.js'),
    import('three/examples/jsm/utils/BufferGeometryUtils.js'),
    roomEnvironment(ctx),
  ])
  const kit: Kit = { THREE, RoundedBox: RoundedBoxGeometry, merge: (g) => mergeGeometries(g) }

  scene.environment = envRT.texture
  scene.environmentIntensity = 0.35
  scene.fog = new THREE.FogExp2(new THREE.Color(BG), 0.03)
  if (bloom) {
    bloom.strength = 0.8
    bloom.radius = 0.5
    bloom.threshold = 0.52
  }

  // ── lights ──
  scene.add(new THREE.HemisphereLight(PAL.blue, 0x050607, 0.3))
  const key = new THREE.DirectionalLight(0xd7d7d7, 1.05)
  key.position.set(-5, 9, 7)
  scene.add(key)
  const rim = new THREE.DirectionalLight(PAL.blue, 0.85)
  rim.position.set(4, 5, -8)
  scene.add(rim)

  // ── world ──
  const radial = radialTexture(THREE)
  scene.add(buildFloor(kit, BG))
  const poolMfg = buildPool(kit, radial, MFG_X, 0.6, RACK_W + 3, RACK_D + 4)
  const poolSales = buildPool(kit, radial, SALES_X, 0.6, RACK_W + 3, RACK_D + 4)
  scene.add(poolMfg.mesh, poolSales.mesh)
  const rackMfg = buildRack(kit, MFG_X)
  const rackSales = buildRack(kit, SALES_X)
  scene.add(rackMfg.group, rackSales.group)
  const conv = buildConveyor(kit)
  scene.add(conv.group)
  const zone = buildZone(kit, radial)
  scene.add(zone.group)
  const erp = buildErpArc(kit, rackMfg.top + 0.2, ERP_PULSES)
  scene.add(erp.group)

  // ── crates ──
  const crates = buildCrates()
  const N = crates.length
  const cm = buildCrateMeshes(kit, N + FLOW_N)
  scene.add(cm.mesh, cm.band)
  // 영업창고 앞줄 0~1단 빈 칸 — 그 칸을 채울 상자가 도착하면 표지가 꺼진다.
  const markOf: number[] = []
  const markAt: Pos[] = []
  crates.forEach((c, i) => {
    if (c.toAt !== 'sales' || c.start < 0 || c.to[2] < 0 || c.to[1] > shelfY(2)) return
    markOf.push(i)
    markAt.push({ x: c.to[0], y: c.to[1] - BOX.h / 2 + 0.02, z: RACK_D / 2 + 0.06 })
  })
  const marks = buildShortMarks(kit, markAt)
  scene.add(marks.mesh)

  // ── scratch ──
  const m4 = new THREE.Matrix4()
  const qt = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  const pv = new THREE.Vector3()
  const sv = new THREE.Vector3()
  const pos: Pos = { x: 0, y: 0, z: 0 }
  const col = new THREE.Color()
  const cTeal = new THREE.Color(PAL.teal)
  const cAmber = new THREE.Color(PAL.amber)
  const cRed = new THREE.Color(PAL.red)
  const cBlue = new THREE.Color(PAL.blue)
  const cRail = new THREE.Color(0x3a4248)
  const cTealDim = new THREE.Color(PAL.teal).multiplyScalar(0.38)
  const tgt = new THREE.Vector3()
  const anchor = new THREE.Vector3()
  const scr = { x: 0, y: 0, visible: false }
  const h = findHud(ctx.container)

  // ── interaction state(React 밖) ──
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const ui = { blend: initialBlend(), pending: null as 0 | 1 | null, instant: false, yaw: 0, yawTarget: 0, dragX: -1, lastT: 0, lastP: 0, lastFrame: 0, raf: 0, mode: '' }

  const update = (tRaw: number, dt: number) => {
    const t = reduced ? Math.max(tRaw, TIMELINE.settle) : tRaw
    ui.lastT = tRaw
    if (dt > 0) ui.lastFrame = performance.now()
    if (ui.pending !== null) {
      ui.blend = requestBlend(ui.blend, ui.pending, ui.lastP, t, ui.instant)
      ui.pending = null
    }
    const p = blendAt(ui.blend, autoBlend(t), t)
    ui.lastP = p
    const alarm = 1 - alarmOut(p)
    const flow = flowIn(p)
    const intro = reduced ? 1 : introIn(t)

    // ── camera ──
    ui.yaw += (ui.yawTarget - ui.yaw) * (dt > 0 ? 1 - Math.exp(-dt * 6) : 1)
    const ci = reduced ? 1 : camIn(t)
    const yaw = -0.46 + 0.34 * ci + orbitYaw(t) + ui.yaw
    const pitch = 0.38 - 0.07 * ci
    let dist = 14.2 - 2.0 * ci
    const aspect = ctx.size.w / Math.max(1, ctx.size.h)
    if (aspect < 1.7) dist *= Math.min(2.2, 1.7 / aspect)
    tgt.set(0.35, 1.0, 0.7)
    camera.position.set(tgt.x + dist * Math.cos(pitch) * Math.sin(yaw), tgt.y + dist * Math.sin(pitch), tgt.z + dist * Math.cos(pitch) * Math.cos(yaw))
    camera.lookAt(tgt)

    // ── crates ──
    for (let i = 0; i < N; i++) {
      const c = crates[i]
      const u = crateU(c, p)
      along(c, u, pos)
      const ship = c.toAt === 'ship'
      const s = ship ? 1 - seg(u, 0.9, 1) : 1
      qt.setFromAxisAngle(up, c.yaw * (1 - Math.min(1, u * 5)))
      pv.set(pos.x, pos.y, pos.z)
      sv.setScalar(Math.max(0.0001, s))
      m4.compose(pv, qt, sv)
      cm.mesh.setMatrixAt(i, m4)
      cm.band.setMatrixAt(i, m4)
      if (u > 0 && u < 1) col.copy(cTeal).multiplyScalar(2.4)
      else if (u === 0 && c.start >= 0) {
        // 이관 대기 — 바닥 적치는 맥동하는 경고, 제조 과잉은 옅은 경고. 전환이 시작되면 식는다.
        const k = c.fromAt === 'floor' ? 1.3 + 0.5 * Math.sin(t * 2.4 + i) : 0.55
        col
          .copy(cAmber)
          .multiplyScalar(k)
          .lerp(cTealDim, 1 - alarm)
      } else col.copy(cTeal).multiplyScalar(c.toAt === 'sales' ? 0.6 : 0.38)
      cm.band.setColorAt(i, col)
    }
    const L = CONV_X1 - CONV_X0 - 0.3
    const by = beltTop()
    for (let k = 0; k < FLOW_N; k++) {
      const d = loopT(t * FLOW_SPEED + (k * L) / FLOW_N, L)
      const edge = Math.min(1, d / 0.35, (L - d) / 0.35)
      const s = Math.max(0.0001, flow * edge)
      pv.set(CONV_X0 + 0.15 + d, by, CONV_Z)
      sv.setScalar(s)
      m4.compose(pv, qt.identity(), sv)
      cm.mesh.setMatrixAt(N + k, m4)
      cm.band.setMatrixAt(N + k, m4)
      cm.band.setColorAt(N + k, col.copy(cTeal).multiplyScalar(2.0))
    }
    cm.mesh.instanceMatrix.needsUpdate = true
    cm.band.instanceMatrix.needsUpdate = true
    if (cm.band.instanceColor) cm.band.instanceColor.needsUpdate = true

    // ── shortage marks ──
    for (let m = 0; m < markOf.length; m++) {
      const filled = crateU(crates[markOf[m]], p)
      marks.mesh.setColorAt(m, col.copy(cRed).multiplyScalar((1.5 + 0.6 * Math.sin(t * 3 + m)) * (1 - seg(filled, 0.85, 1)) * intro))
    }
    if (marks.mesh.instanceColor) marks.mesh.instanceColor.needsUpdate = true

    // ── racks · pools · conveyor ──
    rackMfg.beamMat.color
      .copy(cAmber)
      .multiplyScalar(0.9)
      .lerp(col.copy(cTeal).multiplyScalar(0.75), 1 - alarm)
    rackSales.beamMat.color.copy(cBlue).multiplyScalar(0.5).lerp(col.copy(cTeal).multiplyScalar(0.8), flow)
    poolMfg.mat.color
      .copy(cAmber)
      .multiplyScalar(0.22 * alarm)
      .add(col.copy(cTeal).multiplyScalar(0.1 * (1 - alarm)))
    poolSales.mat.color
      .copy(cBlue)
      .multiplyScalar(0.05)
      .add(col.copy(cTeal).multiplyScalar(0.12 * flow))
    conv.beltTex.offset.x = -loopT((t * FLOW_SPEED) / 1.1, 1)
    conv.beltMat.color.copy(cTeal).multiplyScalar(0.05 + 0.5 * flow)
    conv.railMat.color.copy(cRail).lerp(col.copy(cTeal).multiplyScalar(1.5), flow)

    // ── exemption zone · ERP arc ──
    const zi = zoneIn(p)
    zone.lineMat.opacity = 0.9 * zi
    zone.fillMat.color.copy(cTeal).multiplyScalar(0.07 * zi)
    erp.dashMat.opacity = 0.5 * (1 - flow) * intro
    erp.solidMat.opacity = 0.7 * flow
    erp.pulseMat.color.copy(cTeal).multiplyScalar(2.4)
    for (let j = 0; j < ERP_PULSES; j++) {
      const s = loopT(t * 0.3 + j / ERP_PULSES, 1)
      erp.curve.getPointAt(s, pv)
      sv.setScalar(Math.max(0.0001, flow * Math.sqrt(Math.sin(Math.PI * s))))
      m4.compose(pv, qt.identity(), sv)
      erp.dots.setMatrixAt(j, m4)
    }
    erp.dots.instanceMatrix.needsUpdate = true

    // ── HUD ──
    if (h.title) setStyle(h.title, 'opacity', intro.toFixed(3))
    const stock = countStock(crates, p)
    const rackTop = shelfY(LEVELS) + 0.35
    anchor.set(MFG_X, rackTop, 0)
    projectToScreen(ctx, anchor, scr)
    placeLabel(h.mfg, scr.x, scr.y, scr.visible ? intro : 0)
    anchor.set(SALES_X, rackTop, 0)
    projectToScreen(ctx, anchor, scr)
    placeLabel(h.sales, scr.x, scr.y, scr.visible ? intro : 0)
    setText(h.mfgCount, String(stock.mfg))
    setText(h.salesCount, String(stock.sales))
    setStyle(h.mfgOver, 'opacity', alarm.toFixed(3))
    setStyle(h.mfgOk, 'opacity', (1 - alarm).toFixed(3))
    const salesOk = seg(p, 0.35, 0.8)
    setStyle(h.salesShort, 'opacity', (1 - salesOk).toFixed(3))
    setStyle(h.salesOk, 'opacity', salesOk.toFixed(3))
    erp.curve.getPoint(0.5, anchor)
    anchor.y += 0.2
    projectToScreen(ctx, anchor, scr)
    placeLabel(h.xfer, scr.x, scr.y, scr.visible ? intro : 0)
    setStyle(h.xferManual, 'opacity', (1 - flow).toFixed(3))
    setStyle(h.xferErp, 'opacity', flow.toFixed(3))
    anchor.set(ZONE.x0, 0, ZONE.z1)
    projectToScreen(ctx, anchor, scr)
    placeLabel(h.zone, scr.x, scr.y, scr.visible ? zi : 0)
    if (h.hero) setStyle(h.hero, 'opacity', intro.toFixed(3))
    setText(h.heroNum, `+${Math.round(TURNOVER_PCT * heroIn(p))}`)
    const mode = p > 0.5 ? 'after' : 'before'
    if (mode !== ui.mode) {
      ui.mode = mode
      setData(h.toggle, 'mode', mode)
      h.before?.setAttribute('aria-pressed', String(mode === 'before'))
      h.after?.setAttribute('aria-pressed', String(mode === 'after'))
    }
  }

  // ── 정지 상태(감속 모션 · 일시정지)에서의 상호작용: 직접 다시 그린다 ──
  const stale = () => reduced || performance.now() - ui.lastFrame > STALE_MS
  const redraw = () => {
    if (ui.raf) return
    ui.raf = requestAnimationFrame(() => {
      ui.raf = 0
      update(ui.lastT, 0)
      scene.updateMatrixWorld()
      camera.updateMatrixWorld()
      update(ui.lastT, 0)
      if (ctx.composer) ctx.composer.render(0)
      else ctx.renderer.render(scene, camera)
    })
  }
  const pick = (target: 0 | 1) => () => {
    ui.instant = stale()
    ui.pending = target
    if (ui.instant) redraw()
  }
  const onBefore = pick(0)
  const onAfter = pick(1)
  h.before?.addEventListener('click', onBefore)
  h.after?.addEventListener('click', onAfter)

  const el = ctx.container
  el.style.cursor = 'grab'
  el.style.touchAction = 'pan-y'
  const onDown = (e: PointerEvent) => {
    ui.dragX = e.clientX
    el.style.cursor = 'grabbing'
    el.setPointerCapture(e.pointerId)
  }
  const onMove = (e: PointerEvent) => {
    if (ui.dragX < 0) return
    const dx = e.clientX - ui.dragX
    ui.dragX = e.clientX
    ui.yawTarget = Math.max(-DRAG_YAW, Math.min(DRAG_YAW, ui.yawTarget - dx * 0.005))
    if (stale()) {
      ui.yaw = ui.yawTarget
      redraw()
    }
  }
  const onUp = (e: PointerEvent) => {
    ui.dragX = -1
    el.style.cursor = 'grab'
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
  }
  el.addEventListener('pointerdown', onDown)
  el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerup', onUp)
  el.addEventListener('pointercancel', onUp)

  return {
    update,
    dispose() {
      if (ui.raf) cancelAnimationFrame(ui.raf)
      h.before?.removeEventListener('click', onBefore)
      h.after?.removeEventListener('click', onAfter)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.style.cursor = ''
      el.style.touchAction = ''
      envRT.dispose()
      scene.environment = null
    },
  }
}
