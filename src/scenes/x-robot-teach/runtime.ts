// x-robot-teach — build + model + timeline 배선. update(t) 는 t 하나로 프레임 전체를 결정(조그 상태는 작은 객체 ia).
// HUD 는 캔버스 컨테이너의 형제(data-hud="root"); 교시점 클릭은 ctx.container, FWD/BWD·프로그램 라인은 HUD 위임 클릭.

import type * as THREE_NS from 'three'
import type { Resolved } from '../_host/copy'
import { lerp } from '../_host/math'
import { roomEnvironment } from '../_host/three/env'
import { placeLabel, projectToScreen, seg, setData, setStyle, setText } from '../_host/three/helpers'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { FX, SPARKS, TEAL, WARM, buildDust, buildFloor, buildLights, buildMarkers, buildNuggets, buildPath, buildSparks, haloTexture, loadAddons } from './build'
import type { COPY } from './copy'
import { ARM, GUN, HOME, LINES, POINTS, WELD, type Six } from './data'
import { buildArm, poseArm } from './geometry/robotArm'
import { buildWorkcell } from './geometry/workcell'
import { Q, evaluate, fk, initialDrive, jogTo, lerpSix, moveEase, newFrame, stepPoint, type Vec3 } from './model'
import { TIMELINE, cameraK, currentK, gunClose, hudIn, introIn, markerIn, pathIn, sway, weldPhase } from './timeline'

type Hud = {
  root: HTMLElement
  lines: HTMLElement[]
  chips: (HTMLElement | null)[]
  joints: (HTMLElement | null)[]
  panel: HTMLElement | null
  heroBox: HTMLElement | null
  hero: HTMLElement | null
  heroSub: HTMLElement | null
  phase: HTMLElement | null
  mode: HTMLElement | null
  tcp: HTMLElement | null
}

/** 경로 샘플(이동 구간당) · 클릭 판정 반경(px) · 카메라 */
const PATH_S = 40
const HIT_PX = 30
/** 칩을 점 위로 띄우는 높이(경로 선과 겹치지 않게) */
const CHIP_LIFT = 0.13
const CAM = {
  from: { az: 0.14, el: 0.46, r: 5.6, target: [0.6, 0.9, 0] as Vec3 },
  to: { az: 0.42, el: 0.32, r: 4.2, target: [0.78, 0.78, 0] as Vec3 },
  swayAz: 0.12,
  swayEl: 0.025,
}
const COOL = 0x4c5257

export async function setupRobotTeach(ctx: ThreeContext, c: Resolved<typeof COPY>): Promise<ThreeSetupResult> {
  const { THREE, scene, camera, container } = ctx
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const envRT = await roomEnvironment(ctx)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.32
  if (ctx.bloom) {
    ctx.bloom.strength = 0.5
    ctx.bloom.radius = 0.5
    ctx.bloom.threshold = 0.72
  }

  const A = await loadAddons()
  const halo = haloTexture(THREE)
  const floor = buildFloor(THREE, ARM.a1 + ARM.l2 + ARM.l3a + ARM.l3b)
  const cell = buildWorkcell(THREE)
  const arm = buildArm(THREE, A.RoundedBoxGeometry)
  const tcp = Q.map((q) => fk(q))
  const markers = buildMarkers(THREE, tcp, halo)

  // 교시 경로 = 실제 TCP 궤적(관절 보간 그대로) — 구간 k: 직전 점 → 점 k, 시간 이징으로 샘플
  // 교시 구간 = P[1]→P[5](밝은 선), HOME→P[1] · P[5]→HOME 은 옅은 점선
  const qs: Six = [0, 0, 0, 0, 0, 0]
  const leg = (a: number, b: number): Vec3[] => Array.from({ length: PATH_S + 1 }, (_, i) => fk(lerpSix(Q[a], Q[b], moveEase(i / PATH_S), qs)))
  const taught: Vec3[] = [tcp[0]]
  for (let k = 1; k < HOME; k++) taught.push(...leg(k - 1, k).slice(1))
  const path = buildPath(THREE, A, taught, [leg(HOME, 0), leg(HOME - 1, HOME)])
  const nuggets = buildNuggets(THREE, tcp)
  const sparks = buildSparks(THREE, halo)
  const dust = buildDust(THREE, halo)
  scene.add(
    floor.mesh,
    cell.group,
    arm.group,
    path.ghost.line,
    path.lit.line,
    path.dash.line,
    ...markers.map((m) => m.group),
    sparks.points,
    sparks.flash,
    sparks.light,
    dust.pts,
    ...buildLights(THREE),
  )
  POINTS.forEach((p, i) => p.kind === 'spot' && scene.add(nuggets[i]))

  // ── 상호작용 상태(React 상태 아님) ──
  const ia = { drive: initialDrive(), t: 0, hover: -1, glow: POINTS.map(() => 0) }
  const f = newFrame()
  const prev = newFrame()
  // 화면 좌표 캐시: 점 · 칩(점 위) — 클릭 판정은 둘 중 가까운 쪽
  const scr = POINTS.map(() => ({ x: 0, y: 0, visible: false }))
  const chipScr = POINTS.map(() => ({ x: 0, y: 0, visible: false }))
  const hot = new THREE.Color(WARM).multiplyScalar(2.4)
  const v3 = new THREE.Vector3()
  const col = new THREE.Color()
  const target = new THREE.Vector3()
  let sparksLive = true

  const act = (k: number) => {
    const cur = evaluate(ia.drive, ia.t, newFrame())
    ia.drive = jogTo(ia.drive, cur, k, ia.t, reduced)
    if (reduced) renderNow()
  }
  const step = (dir: 1 | -1) => act(stepPoint(evaluate(ia.drive, ia.t, newFrame()).point, dir))

  const pick = (e: PointerEvent | MouseEvent) => {
    // 갤러리 카드(CSS 와 같은 경계)에선 칩이 숨으므로 조그도 끈다
    if (ctx.size.w < 700) return -1
    const r = container.getBoundingClientRect()
    const x = e.clientX - r.left
    const y = e.clientY - r.top
    let best = -1
    let bd = HIT_PX
    scr.forEach((s, i) => {
      if (!s.visible) return
      const d = Math.min(Math.hypot(s.x - x, s.y - y), Math.hypot(chipScr[i].x - x, chipScr[i].y - y))
      if (d < bd) {
        bd = d
        best = i
      }
    })
    return best
  }
  const onClick = (e: MouseEvent) => {
    const k = pick(e)
    if (k >= 0) act(k)
  }
  const onMove = (e: PointerEvent) => {
    const k = pick(e)
    if (k === ia.hover) return
    ia.hover = k
    container.style.cursor = k >= 0 ? 'pointer' : ''
    if (reduced) renderNow()
  }
  const onLeave = () => {
    ia.hover = -1
    container.style.cursor = ''
  }
  container.addEventListener('click', onClick)
  container.addEventListener('pointermove', onMove)
  container.addEventListener('pointerleave', onLeave)

  const onHudClick = (e: Event) => {
    const el = (e.target as HTMLElement | null)?.closest<HTMLElement>('[data-step],[data-pt]')
    if (!el) return
    if (el.dataset.step) step(el.dataset.step === '1' ? 1 : -1)
    else if (el.dataset.pt) act(Number(el.dataset.pt))
  }

  // HUD 노드 캐시(지연) — 찾는 순간 위임 클릭을 건다
  let hud: Hud | null = null
  const getHud = (): Hud | null => {
    if (hud) return hud
    const root = container.parentElement?.querySelector<HTMLElement>('[data-hud="root"]')
    if (!root) return null
    const q = (k: string) => root.querySelector<HTMLElement>(`[data-hud="${k}"]`)
    hud = {
      root,
      lines: Array.from(root.querySelectorAll<HTMLElement>('[data-line]')),
      chips: POINTS.map((_, i) => q(`pt${i}`)),
      joints: POINTS.map((_, i) => q(`j${i}`)),
      panel: q('panel'),
      heroBox: q('heroBox'),
      hero: q('hero'),
      heroSub: q('heroSub'),
      phase: q('phase'),
      mode: q('mode'),
      tcp: q('tcp'),
    }
    root.addEventListener('click', onHudClick)
    return hud
  }

  const W = TIMELINE.weld

  function update(tIn: number, dt: number) {
    const t = reduced ? TIMELINE.settle : tIn
    ia.t = t
    evaluate(ia.drive, t, f)
    evaluate(ia.drive, t - 1 / 30, prev)
    const intro = introIn(t)

    // ── 팔 · 건 ──
    poseArm(arm, f.q)
    const welding = f.weldAt >= 0
    const close = welding ? gunClose(f.weldTau) : 0
    arm.ram.position.x = -GUN.open * (1 - close)
    arm.rings.forEach((m, i) => {
      const w = Math.min(1, (Math.abs(f.q[i] - prev.q[i]) * 30) / 1.1)
      col.set(TEAL).multiplyScalar(FX.ring + FX.ringMove * w)
      m.color.copy(col)
      m.opacity = intro * (0.25 + 0.5 * w)
    })

    // ── 교시점 ──
    markers.forEach((m, i) => {
      const k = markerIn(t, i, POINTS.length)
      const on = i === f.point ? 1 : 0
      ia.glow[i] += ((ia.hover === i ? 1 : 0) - ia.glow[i]) * (dt > 0 ? Math.min(1, dt * 12) : 1)
      const g = ia.glow[i]
      m.group.visible = k > 0.001
      m.core.scale.setScalar(Math.max(0.001, k * (1 + 0.3 * on + 0.3 * g)))
      m.core.material.opacity = k
      m.halo.material.opacity = k * (0.45 + 0.45 * on + 0.4 * g)
      const pulse = (t * 0.9) % 1
      m.ring.scale.setScalar(on ? 1 + pulse * 1.4 : 1 + 0.3 * g)
      m.ring.material.opacity = k * (on * 0.75 * (1 - pulse) + g * 0.7)
      m.stem.material.opacity = k * (0.14 + 0.2 * on)
    })

    // ── 경로 ──
    const pk = pathIn(t)
    path.ghost.mat.opacity = 0.22 * pk
    path.dash.mat.opacity = 0.14 * pk
    path.lit.mat.opacity = 0.9 * pk * f.pathA
    // travel 은 HOME→P[1] 구간부터 센다 — 밝은 선은 P[1] 이후만
    path.lit.geo.instanceCount = Math.max(0, Math.min(path.count, Math.floor((f.travel - 1) * PATH_S)))

    // ── 너깃: 통전 시작에 달궈졌다 식고, HOME 도착 후 사라진다 ──
    POINTS.forEach((p, i) => {
      if (p.kind !== 'spot') return
      const m = nuggets[i].material
      const born = f.weldT[i] + TIMELINE.weld.squeeze
      if (!(born <= t) || (f.home > f.weldT[i] && t >= f.home + TIMELINE.clear)) {
        m.opacity = 0
        return
      }
      const clear = f.home > f.weldT[i] ? 1 - seg(t, f.home, f.home + TIMELINE.clear) : 1
      const heat = 1 - seg(t, born, born + TIMELINE.cool)
      col.set(COOL).lerp(hot, heat * heat)
      m.color.copy(col)
      m.opacity = seg(t, born, born + 0.08) * clear * 0.95
    })

    // ── 불꽃 · 섬광 ──
    const ck = welding ? currentK(f.weldTau) : 0
    const tip = welding ? tcp[f.weldAt] : null
    const sPos = sparks.points.geometry.getAttribute('position') as THREE_NS.BufferAttribute
    const sCol = sparks.points.geometry.getAttribute('color') as THREE_NS.BufferAttribute
    if (tip || sparksLive) {
      const [l0, l1] = TIMELINE.spark.life
      const st = welding ? f.weldTau - W.squeeze : -1
      let live = false
      for (let i = 0; i < SPARKS; i++) {
        const age = st - sparks.birth[i] * (W.current - W.squeeze)
        const life = lerp(l0, l1, sparks.life[i])
        if (!tip || age < 0 || age > life) {
          sCol.setXYZ(i, 0, 0, 0)
          continue
        }
        live = true
        const k = age / life
        sPos.setXYZ(
          i,
          tip[0] + sparks.vel[i * 3] * age,
          Math.max(0.005, tip[1] + sparks.vel[i * 3 + 1] * age + 0.5 * TIMELINE.spark.gravity * age * age),
          tip[2] + sparks.vel[i * 3 + 2] * age,
        )
        const b = Math.pow(1 - k, 1.6) * FX.spark
        sCol.setXYZ(i, b, b * (0.82 - 0.45 * k), b * (0.5 - 0.42 * k))
      }
      sparksLive = live
      sPos.needsUpdate = true
      sCol.needsUpdate = true
    }
    const flick = 0.78 + 0.22 * Math.sin(t * 97) * Math.sin(t * 61)
    sparks.flash.material.opacity = ck * flick * FX.flashA
    sparks.flash.scale.setScalar(FX.flash + FX.flashPulse * ck * flick)
    sparks.light.intensity = ck * FX.light * flick
    if (tip) {
      sparks.flash.position.set(tip[0], tip[1] + 0.004, tip[2])
      sparks.light.position.set(tip[0], tip[1] + 0.06, tip[2])
    }
    // 캡 잔열: 통전 중 = 섬광 세기, 유지 동안 서서히 식음
    arm.capGlow.opacity = welding ? Math.max(ck, f.weldTau > W.current ? 0.35 * (1 - seg(f.weldTau, W.current, W.end)) : 0) : 0

    // ── 먼지 ──
    const dpos = dust.pts.geometry.getAttribute('position') as THREE_NS.BufferAttribute
    for (let i = 0; i < dust.n; i++) {
      const y = dust.base[i * 3 + 1] + dust.vel[i * 3 + 1] * t
      dpos.setXYZ(i, dust.base[i * 3] + dust.vel[i * 3] * t + 0.1 * Math.sin(t * 0.3 + i), ((y % 2.6) + 2.6) % 2.6, dust.base[i * 3 + 2] + dust.vel[i * 3 + 2] * t)
    }
    dpos.needsUpdate = true
    floor.uniforms.uA.value = intro

    // ── 카메라 ──
    const kc = cameraK(t)
    const sw = sway(t)
    const az = lerp(CAM.from.az, CAM.to.az, kc) + CAM.swayAz * Math.sin(sw.ph) * sw.k
    const el = lerp(CAM.from.el, CAM.to.el, kc) + CAM.swayEl * Math.sin(sw.ph * 2) * sw.k
    const r = lerp(CAM.from.r, CAM.to.r, kc)
    target.set(lerp(CAM.from.target[0], CAM.to.target[0], kc), lerp(CAM.from.target[1], CAM.to.target[1], kc), lerp(CAM.from.target[2], CAM.to.target[2], kc))
    camera.position.set(target.x + r * Math.cos(el) * Math.sin(az), target.y + r * Math.sin(el), target.z + r * Math.cos(el) * Math.cos(az))
    camera.lookAt(target)
    camera.updateMatrixWorld()

    // ── HUD ──
    const h = getHud()
    const hk = hudIn(t)
    POINTS.forEach((_, i) => {
      projectToScreen(ctx, v3.set(tcp[i][0], tcp[i][1], tcp[i][2]), scr[i])
      projectToScreen(ctx, v3.set(tcp[i][0], tcp[i][1] + CHIP_LIFT, tcp[i][2]), chipScr[i])
      const chip = h?.chips[i] ?? null
      placeLabel(chip, chipScr[i].x, chipScr[i].y, chipScr[i].visible ? markerIn(t, i, POINTS.length) * hk : 0)
      setData(chip, 'on', i === f.point ? '1' : '0')
    })
    if (!h) return
    setStyle(h.panel, 'opacity', hk.toFixed(3))
    setStyle(h.heroBox, 'opacity', hk.toFixed(3))
    h.lines.forEach((el, i) => setData(el, 'on', i === f.line ? '1' : '0'))
    setText(h.hero, POINTS[f.point].id)
    const ws = WELD[f.point]
    setText(h.heroSub, ws ? `SD=${ws.sd} · ${ws.force.toFixed(2)} kN · ${ws.current.toFixed(1)} kA · ${ws.cyc} cyc` : LINES[f.line].trim())
    const moving = !welding && f.travel % 1 > 1e-6
    const ph = welding ? weldPhase(f.weldTau) : moving ? 'move' : ''
    setText(h.phase, ph ? c.phase[ph] : '')
    setData(h.phase, 'state', ph || 'idle')
    setText(h.mode, f.manual ? c.mode.step : c.mode.auto)
    setData(h.mode, 'state', f.manual ? 'step' : 'auto')
    h.joints.forEach((el, i) => setText(el, `J${i + 1} ${((f.q[i] * 180) / Math.PI).toFixed(1)}`))
    const p = fk(f.q)
    setText(h.tcp, `X ${(p[0] * 1000).toFixed(1)}  Y ${(-p[2] * 1000).toFixed(1)}  Z ${(p[1] * 1000).toFixed(1)}`)
  }

  function renderNow() {
    update(ia.t, 0)
    scene.updateMatrixWorld()
    update(ia.t, 0)
    if (ctx.composer) ctx.composer.render(0)
    else ctx.renderer.render(scene, camera)
  }

  return {
    update,
    dispose() {
      container.removeEventListener('click', onClick)
      container.removeEventListener('pointermove', onMove)
      container.removeEventListener('pointerleave', onLeave)
      container.style.cursor = ''
      hud?.root.removeEventListener('click', onHudClick)
      envRT.dispose()
      halo.dispose()
    },
  }
}
