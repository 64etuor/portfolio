// 런타임 — build · model · timeline 을 묶는다. update(t) 는 t 와 상호작용 채널만으로 프레임 전체를 계산한다.
// 상호작용: 드래그 = 궤도 회전, [data-act] 버튼 = 조립/분해 토글. HUD 는 [data-hud] 에 쓴다.

import type * as THREE_NS from 'three'
import { roomEnvironment } from '../_host/three/env'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { easeInOutCubic, placeLabel, projectToScreen, setStyle, setText } from '../_host/three/helpers'
import { clamp, lerp, smoothstep } from '../_host/math'
import { buildKiosk, buildMaterials, loadAddons, type Placed } from './build'
import { buildAxes, buildDims, buildFloor, buildShadow } from './stage'
import { CALLOUTS, DIMS } from './data'
import { channelTarget, channelValue, idleChannel, retarget, settled } from './model'
import { TIMELINE, autoExplode, autoTarget, camIntro, dimsA, edgesA, labelsA, partK, solidsA, statsA, swayAt } from './timeline'

type Hud = {
  stats: HTMLElement | null
  callouts: HTMLElement[]
  dimH: HTMLElement | null
  dimW: HTMLElement | null
  dimD: HTMLElement | null
  buttons: HTMLButtonElement[]
}

const fmtMm = new Intl.NumberFormat('en-US')

export async function setupHwDesign(ctx: ThreeContext): Promise<ThreeSetupResult> {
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
    explode: idleChannel(),
    yaw: 0,
    pitch: 0,
    yawS: 0,
    pitchS: 0,
    drag: null as { x: number; y: number; id: number } | null,
    lastT: 0,
    frames: 0,
  }
  const timeOf = (t: number) => (reduced ? TIMELINE.settle : t)
  const eAt = (T: number) => channelValue(ui.explode, T, autoExplode(T), TIMELINE.toggle)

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
        update(ui.lastT, 0)
        camera.updateMatrixWorld()
        update(ui.lastT, 0)
        render()
      })
    })
  }

  const toggle = (v: number) => {
    const T = ui.lastT
    ui.explode = retarget(eAt(T), v, T)
    if (reduced) ui.explode = settled(ui.explode)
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
    if (b.dataset.act === 'explode') toggle(Number(b.dataset.v))
  }
  const getHud = (): Hud | null => {
    if (hud) return hud
    const root = ctx.container.parentElement
    if (!root) return null
    const q = (k2: string) => root.querySelector<HTMLElement>(`[data-hud="${k2}"]`)
    const all = (k2: string) => Array.from(root.querySelectorAll<HTMLElement>(`[data-hud="${k2}"]`))
    hud = {
      stats: q('stats'),
      callouts: all('callout'),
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
    const eA = edgesA(T)
    const sA = solidsA(T)

    // ── 머티리얼(인트로: 와이어프레임 → 솔리드) ──
    M.shell.opacity = sA
    M.panel.opacity = sA
    M.bracket.opacity = sA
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
    for (const b of k.brackets) place(b, e)

    // ── 체결 나사(솔리드와 함께 자란다) ──
    scl.setScalar(Math.max(1e-4, sA))
    for (const f of k.fasteners) {
      f.pos.forEach((pos, i) => f.mesh.setMatrixAt(i, m4.compose(pos, f.rot, scl)))
      f.mesh.instanceMatrix.needsUpdate = true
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
    if (h.stats) {
      const so = statsA(T)
      setStyle(h.stats, 'opacity', so.toFixed(3))
      setStyle(h.stats, 'transform', `translate3d(0, ${((1 - so) * 12).toFixed(1)}px, 0)`)
    }
    const lo = labelsA(T) * smoothstep(0.55, 0.95, e)
    CALLOUTS.forEach((co, i) => {
      const node = h.callouts[i]
      if (!node) return
      label(node, k.owners[co.owner].localToWorld(v.set(co.at[0], co.at[1], co.at[2])), lo)
    })
    label(h.dimH, dims.anchors.h, dA)
    label(h.dimW, dims.anchors.w, dA)
    label(h.dimD, dims.anchors.d, dA)
    const on = channelTarget(ui.explode, autoTarget(T))
    for (const b of h.buttons) {
      const pressed = String(on === Number(b.dataset.v))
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
