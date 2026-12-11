// x-cost 런타임 — build · model · timeline 을 엮어 update(t) 로 한 프레임을 t 에서 결정적으로 계산.
// HUD 는 [data-hud] 요소에 _host 헬퍼로 쓰고, 항목 선택(호버 · 클릭)은 ctx.container 포인터로 받는다.

import type * as THREE_NS from 'three'
import type { Resolved } from '../_host/copy'
import { lerp } from '../_host/math'
import { roomEnvironment } from '../_host/three/env'
import { loopT, placeLabel, projectToScreen, setData, setStyle, setText } from '../_host/three/helpers'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { AMBER, buildFloor, buildGlowTexture, buildRail, buildSlabs, buildSparks, LABEL_X, loadAddons, RAIL_X, TEAL } from './build'
import type { COPY } from './copy'
import { INDEX_AFTER, LINES } from './data'
import { activeOf, AFTER_H, cutPct, GHOST_Y, H, indexAt, PICK0, pickReduce, slabFrame, U, W, type Pick, type PickEvent } from './model'
import { cameraK, disStart, dissolveK, explodeK, flagK, ghostK, heroK, namesK, phase, restackK, riseK, TIMELINE } from './timeline'

type Lbl = { root: HTMLElement; val: HTMLElement | null }
type Hud = {
  phases: HTMLElement[]
  idx: HTMLElement | null
  hero: HTMLElement | null
  labels: Lbl[]
  railBase: HTMLElement | null
  railAfter: HTMLElement | null
}

const N = LINES.length
const PAD = 0.04 // 히트 상자 여유

export async function setupCost(ctx: ThreeContext, c: Resolved<typeof COPY>): Promise<ThreeSetupResult> {
  const { THREE, scene, camera } = ctx
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  const envRT = await roomEnvironment(ctx)
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.28
  if (ctx.bloom) {
    ctx.bloom.strength = 0.75
    ctx.bloom.radius = 0.6
    ctx.bloom.threshold = 0.32
  }

  const A = await loadAddons()
  const glow = buildGlowTexture(ctx)
  const tower = buildSlabs(ctx, A, LINES)
  const floor = buildFloor(ctx, glow)
  const rail = buildRail(ctx, A)
  const sparks = buildSparks(ctx, glow, LINES)
  scene.add(floor.group, tower.group, rail.group, sparks.points)
  const lineMats = [...tower.lineMats, ...rail.lineMats]

  const hemi = new THREE.HemisphereLight(0x9fc4d0, 0x05070a, 0.5)
  const key = new THREE.DirectionalLight(0xffffff, 1.3)
  key.position.set(4, 8, 5)
  const rim = new THREE.DirectionalLight(0x8fd8ff, 0.6)
  rim.position.set(-5, 3, -6)
  scene.add(hemi, key, rim)

  // ── HUD 노드(지연 캐시) ──
  let hud: Hud | null = null
  const getHud = (): Hud | null => {
    if (hud) return hud
    const root = ctx.container.parentElement?.querySelector<HTMLElement>('[data-hud="root"]')
    if (!root) return null
    const q = (k: string) => root.querySelector<HTMLElement>(`[data-hud="${k}"]`)
    hud = {
      phases: Array.from(root.querySelectorAll<HTMLElement>('[data-phase]')),
      idx: q('idx'),
      hero: q('hero'),
      labels: Array.from(root.querySelectorAll<HTMLElement>('[data-hud="lbl"]')).map((el) => ({ root: el, val: el.querySelector<HTMLElement>('[data-hud="val"]') })),
      railBase: q('railBase'),
      railAfter: q('railAfter'),
    }
    // 레일 눈금 글자는 레일과 같은 주인(runtime)이 쓴다
    setText(hud.railBase?.firstElementChild, c.rail.base)
    setText(hud.railAfter?.firstElementChild, c.rail.after)
    return hud
  }

  // ── 상호작용 상태(React 밖) ──
  let pick: Pick = PICK0
  const sel = new Float32Array(N) // 항목별 강조 0..1 (dt 감쇠 — 연출 타임라인과 무관)
  let anySel = 0
  const solidBox = LINES.map(() => new THREE.Box3())
  const ghostBox = LINES.map(() => new THREE.Box3())
  let ghostOn = 0
  let lastT = 0
  let lastLive = -1e9
  let kickRaf = 0

  const v3 = new THREE.Vector3()
  const col = new THREE.Color()
  const teal = new THREE.Color(TEAL)
  const amber = new THREE.Color(AMBER)
  const target = new THREE.Vector3()
  const scr = { x: 0, y: 0, visible: false }
  const dis = new Float32Array(N)

  const label = (el: HTMLElement | null, p: THREE_NS.Vector3, o: number) => {
    if (!el) return
    projectToScreen(ctx, p, scr)
    placeLabel(el, scr.x, scr.y, scr.visible ? o : 0)
  }
  /** 탑 좌표계(카메라 방위 az 로 돈 판) 로컬 (x, y) → 월드. */
  const local = (x: number, y: number, az: number) => v3.set(x * Math.cos(az), y, -x * Math.sin(az))

  function update(tIn: number, dt: number) {
    const t = reduced ? Math.max(tIn, TIMELINE.settle) : tIn
    lastT = tIn
    if (dt > 0) lastLive = performance.now()

    // ── 선택 강조(감쇠) ──
    const act = activeOf(pick)
    const k = dt > 0 ? 1 - Math.exp(-dt * 10) : 1
    for (let i = 0; i < N; i++) sel[i] += ((act === i ? 1 : 0) - sel[i]) * k
    anySel += ((act >= 0 ? 1 : 0) - anySel) * k

    // ── 카메라 ──
    const ck = cameraK(t)
    const amb = Math.max(0, t - TIMELINE.settle)
    const ph = (loopT(amb, TIMELINE.loop) / TIMELINE.loop) * Math.PI * 2
    const ramp = Math.min(1, amb / 3)
    const ex = explodeK(t)
    const az = lerp(0.32, 0.78, ck) + 0.26 * Math.sin(ph) * ramp
    const el = lerp(0.1, 0.27, ck) + 0.04 * Math.sin(ph * 2) * ramp
    const r = lerp(9.8, 11.6, ck) + 0.35 * Math.sin(ph) * ramp
    const cy = lerp(1.75, 2.0, ck) + 0.5 * ex * (1 - restackK(t, 0, N))
    // 탑을 화면 오른쪽에 — 시선점을 카메라 왼쪽으로 민다(라벨 · 지수 자리)
    target.set(-Math.cos(az) * 0.55, cy, Math.sin(az) * 0.55)
    camera.position.set(target.x + r * Math.cos(el) * Math.sin(az), target.y + r * Math.sin(el), target.z + r * Math.cos(el) * Math.cos(az))
    camera.lookAt(target)
    camera.updateMatrixWorld()

    // ── 원가 판 ──
    const g = ghostK(t)
    ghostOn = g
    for (let i = 0; i < N; i++) {
      const s = tower.slabs[i]
      const rise = riseK(t, i, N)
      dis[i] = dissolveK(t, i)
      const f = slabFrame(i, ex, dis[i], restackK(t, i, N))
      const y0 = f.y - (1 - rise) * 0.8
      const dim = anySel * (1 - sel[i])
      const on = 1 - 0.65 * dim

      const kp = s.kept
      const kh = Math.max(f.keptH, 1e-4)
      const kv = f.keptH > 0 && rise > 0.001
      kp.mesh.visible = kp.edge.visible = kv
      kp.mesh.position.set(0, y0 + kh / 2, 0)
      kp.mesh.scale.set(W, kh, W)
      kp.edge.position.copy(kp.mesh.position)
      kp.edge.scale.set(W + 0.003, kh + 0.003, W + 0.003)
      kp.mat.opacity = 0.92 * rise * (1 - 0.5 * dim)
      kp.mat.emissiveIntensity = (0.16 + 0.12 * g + 0.55 * sel[i]) * on
      kp.edgeMat.opacity = rise * (0.85 + 0.15 * sel[i]) * on

      const fl = flagK(t, i)
      const burn = Math.sin(Math.PI * Math.min(1, dis[i] * 1.15))
      const wp = s.waste
      const wh = f.wasteH
      wp.mesh.visible = wp.edge.visible = wh > 1e-4 && rise > 0.001
      wp.mesh.position.set(0, y0 + f.keptH + wh / 2, 0)
      wp.mesh.scale.set(W, Math.max(wh, 1e-4), W)
      wp.edge.position.copy(wp.mesh.position)
      wp.edge.scale.set(W + 0.003, wh + 0.003, W + 0.003)
      col.copy(teal).lerp(amber, fl)
      wp.mat.emissive.copy(col)
      wp.mat.emissiveIntensity = (0.14 + 0.32 * fl + 0.9 * burn) * on
      wp.mat.opacity = 0.92 * rise * (1 - 0.25 * fl)
      wp.edgeMat.color.copy(col)
      wp.edgeMat.opacity = rise * (0.9 - 0.3 * fl + 0.4 * burn) * on

      s.ghostEdgeMat.opacity = g * (0.26 + 0.6 * sel[i]) * (1 - 0.6 * dim)
      s.ghostFillMat.opacity = g * 0.045 * sel[i]

      // 히트 상자 — 지금 보이는 판 · 기준 윤곽
      const top = y0 + f.keptH + wh
      if (top - y0 > 1e-3) {
        solidBox[i].min.set(-W / 2 - PAD, y0 - PAD, -W / 2 - PAD)
        solidBox[i].max.set(W / 2 + PAD, Math.max(top, y0 + 0.06) + PAD, W / 2 + PAD)
      } else solidBox[i].makeEmpty()
      ghostBox[i].min.set(-W / 2, GHOST_Y[i], -W / 2)
      ghostBox[i].max.set(W / 2, GHOST_Y[i] + LINES[i].base * U, W / 2)
    }

    // ── 소산 입자 — 타는 면에서 튀어 바깥 · 위로 ──
    const pPos = sparks.points.geometry.getAttribute('position') as THREE_NS.BufferAttribute
    const pCol = sparks.points.geometry.getAttribute('color') as THREE_NS.BufferAttribute
    sparks.seeds.forEach((p, j) => {
      const te = disStart(p.slab) + p.r * TIMELINE.disEach
      const age = t - te
      if (age < 0 || age > p.life) {
        pCol.setXYZ(j, 0, 0, 0)
        return
      }
      const fe = slabFrame(p.slab, explodeK(te), dissolveK(te, p.slab), restackK(te, p.slab, N))
      const ys = fe.y + fe.keptH + fe.wasteH
      pPos.setXYZ(j, p.x + p.vx * age, ys + p.vy * age + 0.18 * age * age, p.z + p.vz * age)
      const fade = Math.pow(1 - age / p.life, 1.6) * Math.min(1, age * 12)
      col.copy(amber).multiplyScalar(1.5 * fade)
      pCol.setXYZ(j, col.r, col.g, col.b)
    })
    pPos.needsUpdate = true
    pCol.needsUpdate = true

    // ── 레일 · 바닥 ──
    rail.group.rotation.y = az
    rail.mat.opacity = g * 0.5
    rail.markMat.opacity = g * 0.9
    floor.poolMat.opacity = 0.13 + 0.04 * g + 0.02 * Math.sin(t * 0.9)

    // ── HUD ──
    const h = getHud()
    if (!h) return
    const p = phase(t)
    h.phases.forEach((e, i) => setData(e, 'on', i === p ? '1' : i < p ? 'done' : '0'))
    if (h.idx) {
      const done = t >= TIMELINE.restack[0]
      setText(h.idx, String(done ? INDEX_AFTER : Math.round(indexAt(dis))))
      setData(h.idx, 'state', t < TIMELINE.dis0 ? 'base' : done ? 'cool' : 'mid')
    }
    if (h.hero) {
      const hk = heroK(t)
      setStyle(h.hero, 'opacity', hk.toFixed(3))
      setStyle(h.hero, 'transform', `translate3d(0, ${((1 - hk) * 12).toFixed(1)}px, 0)`)
    }
    const nk = namesK(t)
    h.labels.forEach((lb, i) => {
      const f = slabFrame(i, ex, dis[i], restackK(t, i, N))
      const solidMid = f.y + (f.keptH + f.wasteH) / 2
      const ghostMid = GHOST_Y[i] + (LINES[i].base * U) / 2
      const dim = anySel * (1 - sel[i])
      label(lb.root, local(LABEL_X, lerp(solidMid, ghostMid, g), az), nk * (1 - 0.65 * dim))
      setData(lb.root, 'on', act === i ? '1' : '0')
      setText(lb.val, dis[i] > 0.98 ? `${LINES[i].base} → ${LINES[i].after}  −${cutPct(i)}%` : String(LINES[i].base))
    })
    label(h.railBase, local(RAIL_X + 0.12, H, az), g)
    label(h.railAfter, local(RAIL_X + 0.12, AFTER_H, az), g)
  }

  // ── 포인터 — 보이는 판이 먼저, 없으면 기준 윤곽 ──
  const ray = new THREE.Raycaster()
  const ndc = new THREE.Vector2()
  const hitAt = (e: PointerEvent | MouseEvent): number => {
    const rect = ctx.container.getBoundingClientRect()
    ndc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const nearest = (boxes: THREE_NS.Box3[]) => {
      let best = -1
      let bd = Infinity
      boxes.forEach((b, i) => {
        if (b.isEmpty() || !ray.ray.intersectBox(b, v3)) return
        const d = v3.distanceTo(ray.ray.origin)
        if (d < bd) {
          bd = d
          best = i
        }
      })
      return best
    }
    const s = nearest(solidBox)
    return s >= 0 || ghostOn < 0.3 ? s : nearest(ghostBox)
  }
  /** 루프가 멈춰 있으면(감속 모션 · 화면 밖) 한 프레임 직접 그린다. */
  const kick = () => {
    if (kickRaf || performance.now() - lastLive < 120) return
    kickRaf = requestAnimationFrame(() => {
      kickRaf = 0
      update(lastT, 0)
      if (ctx.composer) ctx.composer.render(0)
      else ctx.renderer.render(scene, camera)
    })
  }
  const send = (ev: PickEvent) => {
    const next = pickReduce(pick, ev)
    if (next === pick) return
    pick = next
    setStyle(ctx.container, 'cursor', pick.hover >= 0 ? 'pointer' : '')
    kick()
  }
  const onMove = (e: PointerEvent) => send({ type: 'hover', i: hitAt(e) })
  const onLeave = () => send({ type: 'leave' })
  const onClick = (e: MouseEvent) => send({ type: 'click', i: hitAt(e) })
  ctx.container.addEventListener('pointermove', onMove)
  ctx.container.addEventListener('pointerleave', onLeave)
  ctx.container.addEventListener('click', onClick)

  return {
    update,
    resize(w, h) {
      for (const m of lineMats) m.resolution.set(w, h)
    },
    dispose() {
      ctx.container.removeEventListener('pointermove', onMove)
      ctx.container.removeEventListener('pointerleave', onLeave)
      ctx.container.removeEventListener('click', onClick)
      if (kickRaf) cancelAnimationFrame(kickRaf)
      ctx.container.style.cursor = ''
      envRT.dispose()
      glow.dispose()
    },
  }
}
