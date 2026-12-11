// 런타임 — build · model · timeline 을 묶는다. update(t) 는 t 와 상호작용 채널만으로 프레임 전체를 계산한다.
// 상호작용: 드래그 = 궤도 회전, [data-act] 버튼 = 조립/분해 · 프로토/양산 토글. HUD 는 [data-hud] 에 쓴다.

import type * as THREE_NS from 'three'
import { roomEnvironment } from '../_host/three/env'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { easeInOutCubic, placeLabel, projectToScreen, setData, setStyle, setText } from '../_host/three/helpers'
import { clamp, lerp, smoothstep } from '../_host/math'
import type { Resolved } from '../_host/copy'
import type { COPY } from './copy'
import { AMBER, EDGE, SCREW, TEAL, buildKiosk, buildMaterials, loadAddons, type Placed } from './build'
import { buildAxes, buildDims, buildFloor, buildShadow } from './stage'
import { CALLOUTS, DIMS, METRICS } from './data'
import { channelTarget, channelValue, idleChannel, metricsAt, retarget, settled, type Channel } from './model'
import {
  TIMELINE,
  autoExplode,
  autoProd,
  autoTargets,
  camIntro,
  countK,
  dimsA,
  edgesA,
  fastenerK,
  foldK,
  frameInK,
  labelsA,
  mergeK,
  partK,
  solidsA,
  statsA,
  swayAt,
} from './timeline'

type Act = 'explode' | 'prod'
type Hud = {
  hero: HTMLElement | null
  heroLabel: HTMLElement | null
  heroFrom: HTMLElement | null
  stats: HTMLElement | null
  statVals: HTMLElement[]
  callouts: HTMLElement[]
  calloutTexts: HTMLElement[]
  dimH: HTMLElement | null
  dimW: HTMLElement | null
  dimD: HTMLElement | null
  buttons: HTMLButtonElement[]
}

const fmtMm = new Intl.NumberFormat('en-US')

export async function setupHwDesign(ctx: ThreeContext, c: Resolved<typeof COPY>): Promise<ThreeSetupResult> {
  const { THREE, scene, camera } = ctx
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const envRT = await roomEnvironment(ctx)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.38
  if (ctx.bloom) {
    ctx.bloom.strength = 0.65
    ctx.bloom.radius = 0.5
    ctx.bloom.threshold = 0.5
  }

  const A = await loadAddons()
  const M = buildMaterials(THREE, A)
  const k = buildKiosk(THREE, A, M)
  const floor = buildFloor(THREE)
  const shadow = buildShadow(THREE)
  const dims = buildDims(THREE, A)
  const axisItems: Placed[] = [k.head, ...Object.values(k.parts).filter((p) => p.ex.lengthSq() > 0)]
  const axes = buildAxes(THREE, axisItems.length)
  scene.add(floor.mesh, shadow.mesh, k.root, dims.line, axes.lines)

  const hemi = new THREE.HemisphereLight(0x9fc4d0, 0x0a0806, 0.7)
  const key = new THREE.DirectionalLight(0xffffff, 1.5)
  key.position.set(3, 6, 5)
  const rim = new THREE.DirectionalLight(0x8fd8ff, 0.7)
  rim.position.set(-4, 3, -5)
  scene.add(hemi, key, rim)

  // ── 상호작용 상태(React 밖) ──
  const ui = {
    explode: idleChannel() as Channel,
    prod: idleChannel() as Channel,
    yaw: 0,
    pitch: 0,
    yawS: 0,
    pitchS: 0,
    drag: null as { x: number; y: number; id: number } | null,
    lastT: 0,
    frames: 0,
  }
  const timeOf = (t: number) => (reduced ? TIMELINE.settle : t)
  const eAt = (T: number) => channelValue(ui.explode, T, autoExplode(T), TIMELINE.toggle.explode)
  const pAt = (T: number) => channelValue(ui.prod, T, autoProd(T), TIMELINE.toggle.prod)

  const render = () => {
    if (ctx.composer) ctx.composer.render()
    else ctx.renderer.render(scene, camera)
  }
  // 루프가 돌지 않을 때(reduced-motion · 일시정지) 상호작용 결과를 직접 한 장 그린다 — 두 프레임 뒤에도 update 가 없으면.
  let kickRaf = 0
  let dead = false
  const kick = () => {
    const f = ui.frames
    cancelAnimationFrame(kickRaf)
    kickRaf = requestAnimationFrame(() => {
      kickRaf = requestAnimationFrame(() => {
        kickRaf = 0
        if (dead || ui.frames !== f) return
        ui.explode = settled(ui.explode)
        ui.prod = settled(ui.prod)
        update(ui.lastT, 0)
        camera.updateMatrixWorld()
        update(ui.lastT, 0)
        render()
      })
    })
  }

  const toggle = (act: Act, v: number) => {
    const T = ui.lastT
    if (act === 'explode') ui.explode = retarget(eAt(T), v, T)
    else ui.prod = retarget(pAt(T), v, T)
    if (reduced) {
      ui.explode = settled(ui.explode)
      ui.prod = settled(ui.prod)
    }
    kick()
  }

  // ── 드래그 궤도 ──
  const el = ctx.container
  el.style.cursor = 'grab'
  el.style.touchAction = 'pan-y'
  const onDown = (e: PointerEvent) => {
    if (e.button !== 0) return
    ui.drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
    el.setPointerCapture(e.pointerId)
    el.style.cursor = 'grabbing'
  }
  const onMove = (e: PointerEvent) => {
    const d = ui.drag
    if (!d || d.id !== e.pointerId) return
    ui.yaw -= (e.clientX - d.x) * 0.006
    ui.pitch = clamp(ui.pitch + (e.clientY - d.y) * 0.004, -0.18, 0.5)
    d.x = e.clientX
    d.y = e.clientY
    kick()
  }
  const onUp = (e: PointerEvent) => {
    if (!ui.drag || ui.drag.id !== e.pointerId) return
    ui.drag = null
    if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId)
    el.style.cursor = 'grab'
  }
  el.addEventListener('pointerdown', onDown)
  el.addEventListener('pointermove', onMove)
  el.addEventListener('pointerup', onUp)
  el.addEventListener('pointercancel', onUp)

  // ── HUD(지연 조회) + 버튼 ──
  let hud: Hud | null = null
  const onClick = (e: Event) => {
    const b = e.currentTarget as HTMLButtonElement
    const act = b.dataset.act
    if (act === 'explode' || act === 'prod') toggle(act, Number(b.dataset.v))
  }
  const getHud = (): Hud | null => {
    if (hud) return hud
    const root = ctx.container.parentElement
    if (!root) return null
    const q = (k2: string) => root.querySelector<HTMLElement>(`[data-hud="${k2}"]`)
    const all = (k2: string) => Array.from(root.querySelectorAll<HTMLElement>(`[data-hud="${k2}"]`))
    hud = {
      hero: q('hero'),
      heroLabel: q('heroLabel'),
      heroFrom: q('heroFrom'),
      stats: q('stats'),
      statVals: all('statVal'),
      callouts: all('callout'),
      calloutTexts: all('calloutText'),
      dimH: q('dimH'),
      dimW: q('dimW'),
      dimD: q('dimD'),
      buttons: Array.from(root.querySelectorAll<HTMLButtonElement>('button[data-act]')),
    }
    for (const b of hud.buttons) b.addEventListener('click', onClick)
    setText(hud.dimH, fmtMm.format(DIMS.h))
    setText(hud.dimW, fmtMm.format(DIMS.w))
    setText(hud.dimD, fmtMm.format(DIMS.d))
    return hud
  }

  // ── 스크래치 ──
  const v = new THREE.Vector3()
  const w = new THREE.Vector3()
  const target = new THREE.Vector3()
  const m4 = new THREE.Matrix4()
  const scl = new THREE.Vector3()
  const col = new THREE.Color()
  const cEdge = new THREE.Color(EDGE).multiplyScalar(0.85)
  const cAmber = new THREE.Color(AMBER).multiplyScalar(2.6)
  const cScrew = new THREE.Color(SCREW)
  const cTeal = new THREE.Color(TEAL).multiplyScalar(2.6)
  const scr = { x: 0, y: 0, visible: false }
  const place = (p: Placed, e: number) => p.obj.position.copy(p.home).addScaledVector(p.ex, partK(e, p.delay))
  const label = (node: HTMLElement | null | undefined, p: THREE_NS.Vector3, o: number) => {
    if (!node) return
    projectToScreen(ctx, p, scr)
    placeLabel(node, scr.x, scr.y, scr.visible ? o : 0)
  }

  function update(t: number, dt: number) {
    const T = timeOf(t)
    ui.frames++
    ui.lastT = T
    const e = eAt(T)
    const p = pAt(T)
    const eA = edgesA(T)
    const sA = solidsA(T)

    // ── 머티리얼(인트로: 와이어프레임 → 솔리드) ──
    M.shell.opacity = sA
    M.panel.opacity = sA
    M.glass.opacity = sA * 0.3
    M.screen.opacity = sA
    M.lens.opacity = sA
    M.edge.opacity = eA * 0.9
    M.edgeGlass.opacity = eA * 0.5
    floor.uniforms.uA.value = eA
    shadow.mat.opacity = sA * 0.75

    // ── 분해 ──
    place(k.head, e)
    for (const part of Object.values(k.parts)) place(part, e)

    // ── 프로토 → 양산: 브래킷 6 → 판금 프레임(절곡) ──
    const fr = k.frame
    place(fr, e)
    const fin = frameInK(p)
    const fold = foldK(p)
    fr.obj.visible = fin > 0.001
    fr.solid.opacity = sA * fin
    fr.line.opacity = eA * fin
    fr.bend.opacity = fin * fold * (0.8 + 0.2 * Math.sin(T * 2.4))
    for (const pv of fr.pivots) pv.obj.rotation[pv.axis] = pv.sign * fold * (Math.PI / 2)
    k.brackets.forEach((b, i) => {
      place(b, e)
      const m = mergeK(p, i)
      b.obj.position.lerp(fr.obj.position, m)
      b.obj.scale.setScalar(1 - 0.65 * m)
      b.obj.visible = m < 0.999
      b.solid.opacity = sA * (1 - m)
      b.line.opacity = eA * 0.9 * (1 - m * m)
      b.line.color.copy(cEdge).lerp(cAmber, Math.sin(Math.PI * m))
    })

    // ── 체결 나사(빠지는 것: 앰버 · 새로 생기는 것: 틸) ──
    for (const f of k.fasteners) {
      f.kinds.forEach((kind, i) => {
        const { scale, flash } = fastenerK(kind, p, f.j0 + i)
        m4.compose(f.pos[i], f.rot, scl.setScalar(Math.max(1e-4, scale * sA)))
        f.mesh.setMatrixAt(i, m4)
        f.mesh.setColorAt(i, col.copy(cScrew).lerp(kind === 'add' ? cTeal : cAmber, flash))
      })
      f.mesh.instanceMatrix.needsUpdate = true
      if (f.mesh.instanceColor) f.mesh.instanceColor.needsUpdate = true
    }

    // ── 분해 축 · 치수 ──
    k.root.updateMatrixWorld(true)
    axisItems.forEach((it, i) => {
      v.copy(it.home)
      it.obj.parent?.localToWorld(v)
      it.obj.getWorldPosition(w)
      axes.pos.set([v.x, v.y, v.z, w.x, w.y, w.z], i * 6)
    })
    axes.lines.geometry.getAttribute('position').needsUpdate = true
    axes.lines.computeLineDistances()
    axes.mat.opacity = 0.5 * sA * smoothstep(0.05, 0.4, e)
    const dA = dimsA(T) * (1 - smoothstep(0, 0.3, e))
    dims.mat.opacity = dA * 0.85
    dims.line.visible = dA > 0.001

    // ── 카메라: 인트로 돌리 → 정착 흔들림 + 드래그 오프셋 ──
    const s = dt > 0 ? 1 - Math.exp(-dt * 9) : 1
    ui.yawS += (ui.yaw - ui.yawS) * s
    ui.pitchS += (ui.pitch - ui.pitchS) * s
    const eE = easeInOutCubic(e)
    const intro = camIntro(T)
    const sway = swayAt(T)
    target.set(0, lerp(0.86, 1.1, eE), lerp(0, 0.1, eE))
    const aspect = ctx.size.w / Math.max(1, ctx.size.h)
    const r = (lerp(4.3, 5.0, eE) + intro * 1.1) * Math.max(1, 1.15 / aspect)
    const az = 0.62 + intro * 0.5 + 0.14 * sway + ui.yawS
    const elv = clamp(0.2 + intro * 0.12 + 0.03 * sway + ui.pitchS, 0.02, 0.8)
    camera.position.set(target.x + r * Math.cos(elv) * Math.sin(az), target.y + r * Math.sin(elv), target.z + r * Math.cos(elv) * Math.cos(az))
    camera.lookAt(target)
    camera.updateMatrixWorld()

    // ── HUD ──
    const h = getHud()
    if (!h) return
    const pk = countK(p)
    const mt = metricsAt(pk)
    const isProd = p >= 0.5
    setText(h.hero, String(mt.parts))
    setData(h.hero, 'state', pk > 0.98 ? 'prod' : pk > 0.02 ? 'mid' : 'proto')
    setText(h.heroLabel, isProd ? c.hero.prod : c.hero.proto)
    setStyle(h.heroFrom, 'opacity', Math.min(1, pk * 3).toFixed(3))
    h.statVals.forEach((node, i) => setText(node, pk > 0.02 ? `${METRICS[i][0]} → ${mt.stats[i]}${c.units[i]}` : `${mt.stats[i]}${c.units[i]}`))
    if (h.stats) {
      const so = statsA(T)
      setStyle(h.stats, 'opacity', so.toFixed(3))
      setStyle(h.stats, 'transform', `translate3d(0, ${((1 - so) * 12).toFixed(1)}px, 0)`)
    }
    const lo = labelsA(T) * smoothstep(0.55, 0.95, e)
    CALLOUTS.forEach((co, i) => {
      const node = h.callouts[i]
      if (!node) return
      const owner = k.owners[co.owner]
      const vis = co.owner === 'frame' ? Math.max(fin, 1 - mergeK(p, 0)) : 1
      label(node, owner.localToWorld(v.set(co.at[0], co.at[1], co.at[2])), lo * vis)
      setText(h.calloutTexts[i], isProd ? c.callouts[i].prod : c.callouts[i].proto)
    })
    label(h.dimH, dims.anchors.h, dA)
    label(h.dimW, dims.anchors.w, dA)
    label(h.dimD, dims.anchors.d, dA)
    const tg = autoTargets(T)
    const on = { explode: channelTarget(ui.explode, tg.explode), prod: channelTarget(ui.prod, tg.prod) }
    for (const b of h.buttons) {
      const act = b.dataset.act as Act
      const pressed = String(on[act] === Number(b.dataset.v))
      if (b.getAttribute('aria-pressed') !== pressed) b.setAttribute('aria-pressed', pressed)
    }
  }

  return {
    update,
    dispose() {
      dead = true
      cancelAnimationFrame(kickRaf)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.style.cursor = ''
      el.style.touchAction = ''
      for (const b of hud?.buttons ?? []) b.removeEventListener('click', onClick)
      envRT.dispose()
    },
  }
}
