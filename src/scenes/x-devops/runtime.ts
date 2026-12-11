// x-devops 런타임 — build · model · timeline 을 잇는다. update(t) 는 한 프레임 전체를 t 로만 결정한다(정지 프레임 · 스틸 동일).
// 상호작용(재배포 · 장애 주입)은 작은 상태 객체의 World 만 바꾸고, 움직임 줄이기에선 settle 프레임을 다시 그린다.

import type * as THREE_NS from 'three'
import { roomEnvironment } from '../_host/three/env'
import { easeInOutCubic, easeOutCubic, placeLabel, projectToScreen, seg, setData, setText } from '../_host/three/helpers'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { fractHash } from '../_host/random'
import type { Resolved } from '../_host/copy'
import type { COPY } from './copy'
import {
  AMBER,
  DIM,
  LAYOUT,
  RED,
  STEEL,
  TEAL,
  buildBlocks,
  buildFloor,
  buildLights,
  buildPipeline,
  buildPlatform,
  buildPoints,
  buildRibbon,
  gateX,
  haloTexture,
  loadRoundedBox,
} from './build'
import { collectHud, writeHud, type Hud } from './hud'
import { INF, createWorld, derive, endAt, hcAt, inService, injectKill, oldSince, scheduleRun, stStart, taskSt, type Task, type TaskSt, type World } from './model'
import { DEPLOY, HEALTHY, TIMELINE, intro } from './timeline'

/** HUD 스파크라인 치수(px) — Scene.tsx 의 svg 와 같다 */
export const SPARK = { w: 150, h: 20 }

interface Look {
  edge: number
  edgeOp: number
  bodyOp: number
  emis: number
  emisK: number
  cap: number
}

export async function setupDevops(ctx: ThreeContext, c: Resolved<typeof COPY>): Promise<ThreeSetupResult> {
  const { THREE, scene, camera } = ctx

  const env = await roomEnvironment(ctx)
  scene.environment = env.texture
  scene.environmentIntensity = 0.25
  if (ctx.bloom) {
    ctx.bloom.strength = 0.85
    ctx.bloom.radius = 0.55
    ctx.bloom.threshold = 0.32
  }

  const RoundedBox = await loadRoundedBox()
  const halo = haloTexture(THREE)
  const floor = buildFloor(ctx)
  const plats = LAYOUT.plat.x.map((x) => buildPlatform(ctx, x))
  const pipe = buildPipeline(ctx, halo, c.stages.length)
  const blocks = buildBlocks(ctx, RoundedBox)
  const packets = buildPoints(ctx, halo, LAYOUT.pool * LAYOUT.packets, 0.16)
  const drops = buildPoints(ctx, halo, LAYOUT.drops, 0.42)
  const ribbon = buildRibbon(ctx, halo)
  scene.add(floor.mesh, ...plats.map((p) => p.group), pipe.group, blocks.group, packets.points, drops.points, ribbon.mesh, ribbon.head)
  buildLights(ctx)

  // ── 상호작용 상태 — World 만 바뀐다 ──
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const state: { world: World; lastT: number; stillT: number } = { world: createWorld(), lastT: 0, stillT: TIMELINE.settle }
  const slots = new Map<string, number>()

  let hud: Hud | null = null
  const getHud = () => (hud ??= collectHud(ctx.container, c.stages.length, LAYOUT.pool, c.tf.lines.length))

  const v3 = new THREE.Vector3()
  const col = new THREE.Color()
  const colB = new THREE.Color()
  const target = new THREE.Vector3(...LAYOUT.camera.target)
  const scr = { x: 0, y: 0, visible: false }
  const place = (el: HTMLElement | null, x: number, y: number, z: number, o: number) => {
    if (!el) return
    projectToScreen(ctx, v3.set(x, y, z), scr)
    placeLabel(el, scr.x, scr.y, scr.visible ? o : 0)
  }

  const look = (st: TaskSt, base: number, t: number, k: Task): Look => {
    switch (st) {
      case 'prov':
        return { edge: base, edgeOp: 0.55, bodyOp: 0.12, emis: base, emisK: 0, cap: 0 }
      case 'pend':
        return { edge: AMBER, edgeOp: 0.85, bodyOp: 0.45, emis: AMBER, emisK: 0.12, cap: 0 }
      case 'run':
        return { edge: base, edgeOp: 0.85, bodyOp: 0.85, emis: base, emisK: 0.18, cap: 0.08 }
      case 'up':
        return { edge: base, edgeOp: 1, bodyOp: 0.95, emis: base, emisK: 0.32, cap: 0.32 }
      case 'drain':
        return { edge: STEEL, edgeOp: 0.3, bodyOp: 0.55, emis: STEEL, emisK: 0.03, cap: 0 }
      case 'killed':
        return { edge: RED, edgeOp: 1, bodyOp: 0.9, emis: RED, emisK: 0.35 + 0.9 * (1 - seg(t, k.kill, k.kill + 0.7)), cap: 0 }
      default:
        return { edge: DIM, edgeOp: 0.3, bodyOp: 0.5, emis: DIM, emisK: 0, cap: 0 }
    }
  }

  function update(tIn: number) {
    const t = reduced ? state.stillT : tIn
    state.lastT = t
    const w = state.world
    const s = derive(w, t)

    // ── 카메라 — 돌리 인 후 아주 느린 흔들림 ──
    const dk = intro.dolly(t)
    const sway = seg(t, 2.5, 7)
    const r = LAYOUT.camera.r[0] + (LAYOUT.camera.r[1] - LAYOUT.camera.r[0]) * dk
    const az = -0.06 * (1 - dk) + 0.05 * Math.sin(t * 0.16) * sway
    const el = LAYOUT.camera.el + 0.04 * (1 - dk) + 0.012 * Math.sin(t * 0.11) * sway
    camera.position.set(target.x + r * Math.cos(el) * Math.sin(az), target.y + r * Math.sin(el), target.z + r * Math.cos(el) * Math.cos(az))
    camera.lookAt(target)
    camera.updateMatrixWorld()

    floor.uniforms.uO.value = intro.floor(t)

    // ── 플랫폼 — 장애가 난 AZ 테두리가 잠깐 붉어진다 ──
    const pk = intro.platforms(t)
    plats.forEach((p, i) => {
      p.group.position.y = -0.25 * (1 - pk)
      p.slab.opacity = pk
      p.slab.transparent = pk < 1
      let hot = 0
      for (const k of w.tasks) if (k.az === i && t >= k.kill) hot = Math.max(hot, 1 - seg(t, k.kill, k.kill + 1.4))
      p.edge.color.set(TEAL).lerp(colB.set(RED), hot)
      p.edge.opacity = pk * (0.32 + 0.5 * hot)
    })

    // ── 게이트 · 레일 · 커밋 펄스 ──
    const { x0 } = LAYOUT.rail
    let px: number = x0
    s.stages.forEach((g, i) => {
      const h = pipe.gates[i]
      const ap = intro.gate(t, i)
      const end = g.at + (i < DEPLOY.stages.length ? DEPLOY.stages[i] : s.run.end - s.run.deploy)
      const k = g.st === 'run' ? easeOutCubic(seg(t, g.at, g.at + 0.25)) : g.st === 'ok' ? easeOutCubic(seg(t, end, end + 0.25)) : 1
      const from = g.st === 'ok' ? AMBER : DIM
      const to = g.st === 'run' ? AMBER : g.st === 'ok' ? TEAL : DIM
      h.frame.color.set(from).lerp(colB.set(to), k)
      h.frame.opacity = ap * (g.st === 'q' ? 0.7 : 1)
      h.group.scale.setScalar(0.86 + 0.14 * ap)
      h.fill.color.set(to)
      h.fill.opacity = g.st === 'run' ? 0.07 + 0.04 * Math.sin(t * 7) : g.st === 'ok' ? 0.025 + 0.22 * Math.exp(-(t - end) * 3) : 0
      h.bar.scale.x = Math.max(0.0001, g.p)
      h.barMat.color.set(to)
      h.barMat.opacity = g.st === 'run' ? 0.9 : g.st === 'ok' ? 0.45 * ap : 0
      if (g.st !== 'q') px = i === 0 ? x0 + (gateX(0) - x0) * easeInOutCubic(seg(t, g.at, g.at + 0.2)) : gateX(i - 1) + LAYOUT.gate.dx * easeInOutCubic(seg(t, g.at, g.at + 0.18))
    })
    const on = seg(t, s.run.start, s.run.start + 0.15) * (1 - seg(t, s.run.end, s.run.end + 0.6))
    const railFade = seg(t, s.run.start, s.run.start + 0.15) * (1 - seg(t, s.run.end, s.run.end + 1.2))
    pipe.railBase.opacity = intro.gate(t, 0)
    pipe.railLit.scale.x = Math.max(0.0001, px - x0)
    pipe.railLitMat.opacity = 0.75 * railFade
    pipe.pulse.position.set(px, LAYOUT.gate.y, LAYOUT.gate.z)
    pipe.halo.position.copy(pipe.pulse.position)
    pipe.pulseMat.opacity = on
    ;(pipe.halo.material as THREE_NS.SpriteMaterial).opacity = on * 0.9
    pipe.halo.scale.setScalar(0.85 + 0.12 * Math.sin(t * 8))

    // ── 태스크 블록 — AZ 마다 등장 가중치로 자리를 매끈하게 밀고 당긴다 ──
    const { block, plat } = LAYOUT
    const vis: { k: Task; pres: number; lay: number }[][] = [[], []]
    for (const k of w.tasks) {
      if (k.intro < 0 && t < k.launch) continue
      const leave = 1 - easeInOutCubic(seg(t, endAt(k), endAt(k) + DEPLOY.leave))
      if (leave <= 0) continue
      const enter = k.intro >= 0 ? intro.oldTask(t, k.intro) : easeInOutCubic(seg(t, k.launch, k.launch + DEPLOY.enter))
      vis[k.az].push({ k, pres: enter * leave, lay: (k.intro >= 0 ? 1 : enter) * leave })
    }
    const live = new Set<string>()
    for (const list of vis) for (const v of list) live.add(v.k.id)
    for (const [id] of slots) if (!live.has(id)) slots.delete(id)
    const used = new Set(slots.values())
    const pc = packets.col.array as Float32Array
    const pp = packets.pos.array as Float32Array
    pc.fill(0)
    const shown = new Set<number>()
    let drop = 0
    const dc = drops.col.array as Float32Array
    dc.fill(0)

    vis.forEach((list, azi) => {
      list.sort((a, b) => a.k.launch - b.k.launch)
      const total = list.reduce((sum, v) => sum + v.lay * block.gap, 0)
      let cursor = plat.x[azi] - total / 2
      list.forEach((v) => {
        const k = v.k
        let slot = slots.get(k.id)
        if (slot === undefined) {
          slot = 0
          while (used.has(slot) && slot < LAYOUT.pool - 1) slot++
          slots.set(k.id, slot)
          used.add(slot)
        }
        shown.add(slot)
        const b = blocks.blocks[slot]
        const x = cursor + (v.lay * block.gap) / 2
        cursor += v.lay * block.gap
        const st = taskSt(k, t)
        const oldK = easeInOutCubic(seg(t, oldSince(w, k), oldSince(w, k) + 0.6))
        const base = col.set(TEAL).lerp(colB.set(STEEL), oldK).getHex()
        const cur = look(st, base, t, k)
        const t0 = stStart(k, t)
        const bk = t0 === -INF || t0 === k.launch ? 1 : easeOutCubic(seg(t, t0, t0 + DEPLOY.blend))
        const prev = bk < 1 ? look(taskSt(k, t0 - 1e-4), base, t, k) : cur
        const mix = (a: number, z: number) => a + (z - a) * bk
        const jitter = st === 'killed' ? 0.025 * Math.sin(t * 90) * (1 - seg(t, k.kill, k.kill + 0.5)) : 0
        b.group.visible = v.pres > 0.002
        b.group.position.set(x + jitter, -(1 - v.pres) * 0.85, plat.z)
        b.edge.color.set(prev.edge).lerp(colB.set(cur.edge), bk)
        b.edge.opacity = mix(prev.edgeOp, cur.edgeOp) * v.pres
        b.body.opacity = mix(prev.bodyOp, cur.bodyOp) * v.pres
        b.body.emissive.set(prev.emis).lerp(colB.set(cur.emis), bk)
        b.body.emissiveIntensity = mix(prev.emisK, cur.emisK)
        b.cap.color.set(base)
        b.cap.opacity = mix(prev.cap, cur.cap) * v.pres
        const hc = st === 'run' || st === 'up' ? hcAt(k, t) : 0
        const pipO = st === 'run' || st === 'up' ? 1 - seg(t, k.launch + HEALTHY + 0.6, k.launch + HEALTHY + 1.0) : 0
        b.pips.forEach((m, j) => {
          m.color.set(j < hc ? TEAL : DIM)
          m.opacity = pipO * v.pres
        })

        // 요청 입자 — 서비스 중인 블록 위로 떨어져 들어간다
        const serve = inService(k, t) ? easeOutCubic(seg(t, k.launch + HEALTHY, k.launch + HEALTHY + 0.3)) : 0
        const cut = Math.min(k.drain, k.kill)
        const fade = serve > 0 ? serve : cut < INF && t >= cut ? 1 - seg(t, cut, cut + 0.25) : 0
        for (let p = 0; p < LAYOUT.packets; p++) {
          const o = (slot * LAYOUT.packets + p) * 3
          const f = (((t * 0.85 + fractHash(p, slot + 3)) % 1) + 1) % 1
          pp[o] = x + (fractHash(p, 11) - 0.5) * 0.55
          pp[o + 1] = block.h + 0.06 + 1.05 * (1 - f) + b.group.position.y
          pp[o + 2] = plat.z + (fractHash(p, 17) - 0.5) * 0.7
          const a = Math.pow(Math.sin(Math.PI * f), 0.7) * fade * v.pres * 0.9
          col.set(base)
          pc[o] = col.r * a
          pc[o + 1] = col.g * a
          pc[o + 2] = col.b * a
        }

        // 배포 구슬 — deploy 게이트에서 새 블록으로 내려온다
        if (k.wave && t >= k.launch && t < k.launch + 0.45 && drop < LAYOUT.drops) {
          const q = easeInOutCubic(seg(t, k.launch, k.launch + 0.45))
          const gx = gateX(c.stages.length - 1)
          const dp = drops.pos.array as Float32Array
          dp[drop * 3] = gx + (x - gx) * q
          dp[drop * 3 + 1] = LAYOUT.gate.y + (block.h - LAYOUT.gate.y) * q + Math.sin(Math.PI * q) * 0.6
          dp[drop * 3 + 2] = LAYOUT.gate.z + (plat.z - LAYOUT.gate.z) * q
          const a = Math.sin(Math.PI * Math.min(1, q * 1.2)) * 1.2
          col.set(TEAL)
          dc[drop * 3] = col.r * a
          dc[drop * 3 + 1] = col.g * a
          dc[drop * 3 + 2] = col.b * a
          drop++
        }

        // 블록 라벨 — 플랫폼 앞 턱
        const h = getHud()
        if (h) {
          const lab = h.tasks[slot]
          setText(h.taskRev[slot], `:${k.rev}`)
          setText(h.taskSt[slot], c.ecs.st[st])
          setData(lab, 'st', st)
          setData(lab, 'old', oldK > 0.5 ? '1' : '0')
          place(lab, x, 0, plat.z + plat.d / 2 + 0.05, v.pres * intro.hud(t))
        }
      })
    })
    blocks.blocks.forEach((b, i) => {
      if (shown.has(i)) return
      b.group.visible = false
      const h = getHud()
      if (h) place(h.tasks[i], 0, 0, 0, 0)
    })
    packets.pos.needsUpdate = true
    packets.col.needsUpdate = true
    drops.pos.needsUpdate = true
    drops.col.needsUpdate = true

    // ── 요청 리본 ──
    const rk = intro.ribbon(t)
    for (let j = 0; j < 64; j++) ribbon.data[j * 4] = Math.round(255 * s.bars[Math.min(j, s.bars.length - 1)])
    ribbon.tex.needsUpdate = true
    ribbon.uniforms.uX0.value = s.barX0
    ribbon.uniforms.uN.value = DEPLOY.bars
    ribbon.uniforms.uTime.value = t
    ribbon.uniforms.uOn.value = rk * 1.05
    ribbon.head.material.opacity = seg(rk, 0.9, 1) * (0.75 + 0.25 * Math.sin(t * 5))
    ribbon.head.material.color.set(s.bars[s.bars.length - 1] > 0.5 ? TEAL : STEEL)

    // ── HUD ──
    const h = getHud()
    if (!h) return
    writeHud(h, c, s, t, SPARK)
    const hk = intro.hud(t)
    s.stages.forEach((_, i) => place(h.gates[i], gateX(i), LAYOUT.gate.y - LAYOUT.gate.h / 2 - 0.32, LAYOUT.gate.z, intro.gate(t, i) * hk))
    plat.x.forEach((x, i) => place(h.azs[i], x - plat.w / 2, 0, plat.z - plat.d / 2, pk * hk))
  }

  // ── 버튼 — 다음 프레임부터 반영. 움직임 줄이기에선 명령이 끝난 화면을 바로 다시 그린다 ──
  const redraw = () => {
    update(state.stillT)
    if (ctx.composer) ctx.composer.render()
    else ctx.renderer.render(scene, camera)
  }
  const act = (fn: (w: World, at: number) => World) => () => {
    if (state.lastT < state.world.busyUntil) return
    state.world = fn(state.world, state.lastT)
    if (reduced) {
      state.stillT = state.world.busyUntil + 0.3
      redraw()
    }
  }
  const onDeploy = act(scheduleRun)
  const onKill = act(injectKill)
  const h0 = getHud()
  h0?.deploy?.addEventListener('click', onDeploy)
  h0?.kill?.addEventListener('click', onKill)

  return {
    update,
    dispose() {
      h0?.deploy?.removeEventListener('click', onDeploy)
      h0?.kill?.removeEventListener('click', onKill)
      env.dispose()
      halo.dispose()
      ribbon.tex.dispose()
    },
  }
}
