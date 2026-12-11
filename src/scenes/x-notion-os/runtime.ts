// 런타임 — build · model · timeline 을 엮어 매 프레임을 t 에서 결정적으로 계산한다.
// 상호작용(모듈 클릭 → 앞으로 당겨 핵심 항목 표시)만 dt 감쇠로 부드럽게 따라간다. HUD 는 [data-hud] 에 직접 쓴다.

import type { Resolved } from '../_host/copy'
import { roomEnvironment } from '../_host/three/env'
import { easeInOutCubic, placeLabel, projectToScreen, seg, setData, setStyle } from '../_host/three/helpers'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { AMBER, TEAL, WHITE_TEAL, buildCore, buildFragments, buildHaze, buildLinks, buildModules, buildOrbitRing, buildPackets, buildTextures, loadRoundedBox } from './build'
import type { COPY } from './copy'
import { BG, CAMERA, CORE_LAYER_GAP, CORE_LAYERS, FRAGMENTS, LINK, PACKET_TRAIL, PACKETS_PER_LINK, PICK_RADIUS, SUBSYSTEMS } from './data'
import { type Vec3, coreLayer, fragmentPoint, linkPoint, nextSelection, orbitPoint } from './model'
import { type FragPhase, TIMELINE, cameraPose, fade, fragmentArrive, fragmentPhase, inOut, labelIn, linkDraw, moduleEmit, orbitAngle, packetPhase } from './timeline'

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x)

export async function setupNotionOs(ctx: ThreeContext, copy: Resolved<typeof COPY>): Promise<ThreeSetupResult> {
  const { THREE: T3, scene, camera, container } = ctx
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const [RB, env] = await Promise.all([loadRoundedBox(), roomEnvironment(ctx)])

  // ── 조명 · 안개 ──
  scene.environment = env.texture
  scene.environmentIntensity = 0.45
  const key = new T3.DirectionalLight(0xe8eef2, 1.1)
  key.position.set(-6, 10, 12)
  const rim = new T3.DirectionalLight(0x4ab3cc, 0.9)
  rim.position.set(7, 2, -10)
  scene.add(key, rim, new T3.HemisphereLight(0x1a2630, 0x050608, 0.6))
  scene.fog = new T3.FogExp2(new T3.Color(BG).getHex(), 0.018)

  // ── 오브젝트 ──
  const tex = buildTextures(ctx)
  const frags = buildFragments(ctx, tex)
  const core = buildCore(ctx, RB, tex)
  const modules = buildModules(ctx, RB, tex)
  const ring = buildOrbitRing(ctx)
  const links = buildLinks(ctx)
  const PACKET_COUNT = SUBSYSTEMS * PACKETS_PER_LINK * PACKET_TRAIL
  const packets = buildPackets(ctx, tex, PACKET_COUNT)
  const haze = buildHaze(ctx, tex)
  scene.add(frags.mesh, core.group, ring.line, packets.pts, haze)
  for (const m of modules) scene.add(m.group)
  for (const l of links) scene.add(l.line)

  // ── HUD ──
  const root = container.parentElement?.querySelector<HTMLElement>('[data-hud="root"]') ?? null
  const q = (k: string) => root?.querySelector<HTMLElement>(`[data-hud="${k}"]`) ?? null
  const elCore = q('core')
  const elScattered = q('scattered')
  const elHero = q('hero')
  const elHint = q('hint')
  const elMods = Array.from({ length: SUBSYSTEMS }, (_, i) => root?.querySelector<HTMLElement>(`[data-hud="mod"][data-i="${i}"]`) ?? null)
  // '분산 문서' 라벨은 가장 왼쪽 위 조각에 붙인다.
  let scatterIdx = 0
  frags.start.forEach((p, i) => {
    const s = frags.start[scatterIdx]
    if (p.x - p.y < s.x - s.y && p.z > -2) scatterIdx = i
  })

  // ── 상호작용 상태(React 밖) ──
  const ui = { sel: -1, hover: -1, blend: new Float32Array(SUBSYSTEMS), lastT: 0, lastWall: 0 }

  // ── 스크래치 ──
  const coreTop: Vec3 = { x: 0, y: ((CORE_LAYERS - 1) / 2) * CORE_LAYER_GAP, z: 0 }
  const camTarget = new T3.Vector3(...CAMERA.target)
  const WORLD_UP = new T3.Vector3(0, 1, 0)
  const dir = new T3.Vector3()
  const right = new T3.Vector3()
  const upv = new T3.Vector3()
  const front: Vec3 = { x: 0, y: 0, z: 0 }
  const orb: Vec3 = { x: 0, y: 0, z: 0 }
  const fp: Vec3 = { x: 0, y: 0, z: 0 }
  const lp: Vec3 = { x: 0, y: 0, z: 0 }
  const modPos: Vec3[] = modules.map(() => ({ x: 0, y: 0, z: 0 }))
  const modScale = new Float32Array(SUBSYSTEMS)
  const ph: FragPhase = { vis: 0, e: 0, gone: true, since: -1 }
  const mtx = new T3.Matrix4()
  const qa = new T3.Quaternion()
  const qb = new T3.Quaternion()
  const flat = new T3.Quaternion()
  const axis = new T3.Vector3()
  const pos = new T3.Vector3()
  const scl = new T3.Vector3()
  const col = new T3.Color()
  const v3 = new T3.Vector3()
  const scr = { x: 0, y: 0, visible: false }
  const ZERO = new T3.Matrix4().makeScale(0, 0, 0)
  const project = (p: Vec3) => projectToScreen(ctx, v3.set(p.x, p.y, p.z), scr)

  const update = (t: number, dt: number) => {
    const tt = reduced ? Math.max(t, TIMELINE.settle) : t
    ui.lastT = t
    ui.lastWall = performance.now()

    // ── 카메라 ──
    const cp = cameraPose(tt)
    camera.position.set(camTarget.x + Math.sin(cp.az) * cp.dist, camTarget.y + cp.elev, camTarget.z + Math.cos(cp.az) * cp.dist)
    camera.lookAt(camTarget)
    camera.updateMatrixWorld()
    dir.subVectors(camTarget, camera.position).normalize()
    right.crossVectors(dir, WORLD_UP).normalize()
    upv.crossVectors(right, dir)
    const F = CAMERA.front
    front.x = camera.position.x + dir.x * F.dist + right.x * F.right + upv.x * F.up
    front.y = camera.position.y + dir.y * F.dist + right.y * F.right + upv.y * F.up
    front.z = camera.position.z + dir.z * F.dist + right.z * F.right + upv.z * F.up

    // ── 선택 블렌드: 상호작용만 dt 감쇠, 정지 프레임은 목표값 ──
    let anySel = 0
    for (let i = 0; i < SUBSYSTEMS; i++) {
      const target = ui.sel === i ? 1 : 0
      ui.blend[i] = dt > 0 ? ui.blend[i] + (target - ui.blend[i]) * (1 - Math.exp(-dt * 4.2)) : target
      anySel = Math.max(anySel, ui.blend[i])
    }

    // ── 문서 조각: 흩어짐 → 나선 수렴 → 흡수 ──
    let absorbed = 0
    let pulse = 0
    flat.setFromAxisAngle(axis.set(1, 0, 0), -Math.PI / 2)
    for (let i = 0; i < FRAGMENTS; i++) {
      if (tt >= fragmentArrive(frags.order[i])) absorbed++
      fragmentPhase(i, frags.order[i], frags.fade[i], tt, ph)
      if (ph.since >= 0 && ph.since < 0.8) pulse += Math.exp(-ph.since * 6)
      if (ph.gone || ph.vis <= 0.001) {
        frags.mesh.setMatrixAt(i, ZERO)
        frags.mesh.setColorAt(i, col.setRGB(0, 0, 0))
        continue
      }
      const s0 = frags.start[i]
      const w = frags.phase[i]
      const drift = 1 - ph.e
      fragmentPoint(s0, frags.swirl[i], frags.target[i], ph.e, fp)
      pos.set(fp.x + Math.sin(tt * 0.4 + w) * 0.25 * drift, fp.y + Math.cos(tt * 0.33 + w) * 0.2 * drift, fp.z + Math.sin(tt * 0.27 + w) * 0.2 * drift)
      const sp = frags.spin[i]
      qa.setFromAxisAngle(axis.set(sp.x, sp.y, sp.z), w + tt * sp.w)
      qb.copy(flat)
      qa.slerp(qb, ph.e * ph.e)
      const s = (0.85 + 0.15 * ph.vis) * (1 - 0.55 * seg(ph.e, 0.72, 1))
      scl.setScalar(s)
      mtx.compose(pos, qa, scl)
      frags.mesh.setMatrixAt(i, mtx)
      const k = ph.vis * (0.2 + 0.6 * ph.e + 0.9 * seg(ph.e, 0.85, 1))
      col.setRGB(TEAL[0] * k, TEAL[1] * k, TEAL[2] * k)
      frags.mesh.setColorAt(i, col)
    }
    frags.mesh.instanceMatrix.needsUpdate = true
    if (frags.mesh.instanceColor) frags.mesh.instanceColor.needsUpdate = true

    // ── 코어: 흡수 비율만큼 페이지가 쌓인다 ──
    const a = absorbed / FRAGMENTS
    const pl = Math.min(1.5, pulse * 0.12)
    core.stack.rotation.y = tt * 0.08
    core.layers.forEach((L, k) => {
      const c = coreLayer(k, a)
      L.mesh.visible = c > 0.001
      L.mesh.scale.set(0.72 + 0.28 * c, Math.max(0.001, c), 0.72 + 0.28 * c)
      const top = k === Math.min(CORE_LAYERS - 1, Math.floor(a * CORE_LAYERS)) ? 0.5 : 0
      const I = c * (0.35 + 0.45 * c + top + pl * 0.4)
      L.edgeMat.color.setRGB(TEAL[0] * I, TEAL[1] * I, TEAL[2] * I)
    })
    core.mat.emissiveIntensity = 0.05 + 0.18 * pl
    core.glowMat.opacity = Math.min(1, 0.16 + 0.3 * a + 0.35 * pl) * (1 - 0.35 * anySel)
    core.glow.scale.setScalar(4 + 2.2 * a + 0.6 * pl)

    // ── 모듈: 코어에서 방출 → 궤도 → (선택 시) 카메라 앞으로 ──
    for (let i = 0; i < SUBSYSTEMS; i++) {
      const m = modules[i]
      const e = moduleEmit(i, tt)
      const b = easeInOutCubic(ui.blend[i])
      m.group.visible = e > 0.001
      orbitPoint(orbitAngle(i, tt), orb)
      const bx = orb.x * e
      const by = orb.y * e
      const bz = orb.z * e
      const p = modPos[i]
      p.x = bx + (front.x - bx) * b
      p.y = by + (front.y - by) * b
      p.z = bz + (front.z - bz) * b
      modScale[i] = (0.25 + 0.75 * e) * (1 + 0.25 * b)
      m.group.position.set(p.x, p.y, p.z)
      m.group.scale.setScalar(modScale[i])
      m.stack.rotation.set(0.12 + 0.38 * b, tt * 0.22 * (1 - 0.7 * b) + i * 0.9, 0)
      const dim = 1 - 0.65 * anySel * (1 - ui.blend[i])
      const hov = ui.hover === i && ui.sel !== i ? 0.35 : 0
      const I = e * dim * (0.6 + 0.9 * b + hov)
      const c = b > 0.01 ? WHITE_TEAL : TEAL
      for (const s of m.slabs) s.edgeMat.color.setRGB(c[0] * I, c[1] * I, c[2] * I)
      m.mat.emissiveIntensity = (0.05 + 0.14 * b) * dim
      m.glowMat.opacity = e * dim * (0.18 + 0.3 * b + 0.15 * hov)
    }

    // ── 궤도 링 ──
    ring.mat.opacity = 0.2 * fade(tt, [TIMELINE.emit.start, TIMELINE.emit.start + 1.2]) * (1 - 0.5 * anySel)

    // ── 링크 ──
    for (let i = 0; i < SUBSYSTEMS; i++) {
      const L = links[i]
      const d = linkDraw(i, tt)
      const dim = 1 - 0.7 * anySel * (1 - ui.blend[i])
      const boost = 1 + 1.4 * ui.blend[i]
      for (let j = 0; j <= LINK.segs; j++) {
        const s = j / LINK.segs
        linkPoint(coreTop, modPos[i], s, lp)
        L.pos[j * 3] = lp.x
        L.pos[j * 3 + 1] = lp.y
        L.pos[j * 3 + 2] = lp.z
        const head = clamp01((d - s) * 14)
        const I = head * (0.1 + 0.08 * Math.pow(Math.abs(2 * s - 1), 2)) * dim * boost
        L.col[j * 3] = TEAL[0] * I
        L.col[j * 3 + 1] = TEAL[1] * I
        L.col[j * 3 + 2] = TEAL[2] * I
      }
      L.pa.needsUpdate = true
      L.ca.needsUpdate = true
    }

    // ── 작업 패킷: 짝수 = 코어→모듈(정본에서 배포), 홀수 = 모듈→코어(결정 · 산출물 귀속) ──
    const flow = fade(tt, TIMELINE.flow)
    let n = 0
    for (let i = 0; i < SUBSYSTEMS; i++) {
      const dim = 1 - 0.75 * anySel * (1 - ui.blend[i])
      const sel = ui.blend[i]
      for (let k = 0; k < PACKETS_PER_LINK; k++) {
        const u = packetPhase(i, k, PACKETS_PER_LINK, tt)
        const out = k % 2 === 0
        const s = out ? u : 1 - u
        const env1 = Math.sin(Math.PI * u)
        for (let tr = 0; tr < PACKET_TRAIL; tr++, n++) {
          const ss = clamp01(s + (out ? -1 : 1) * tr * 0.025)
          linkPoint(coreTop, modPos[i], ss, lp)
          packets.positions[n * 3] = lp.x
          packets.positions[n * 3 + 1] = lp.y
          packets.positions[n * 3 + 2] = lp.z
          const I = flow * dim * env1 * (tr === 0 ? 1.3 : 0.55 / tr) * (1 + 0.6 * sel)
          const r = TEAL[0] + (AMBER[0] * 1.6 - TEAL[0]) * sel
          const g = TEAL[1] + (AMBER[1] * 1.6 - TEAL[1]) * sel
          const bl = TEAL[2] + (AMBER[2] * 1.6 - TEAL[2]) * sel
          packets.colors[n * 3] = r * I
          packets.colors[n * 3 + 1] = g * I
          packets.colors[n * 3 + 2] = bl * I
        }
      }
    }
    packets.pa.needsUpdate = true
    packets.ca.needsUpdate = true

    haze.rotation.y = tt * 0.01

    // ── HUD ──
    const cs = project({ x: 0, y: -((CORE_LAYERS - 1) / 2) * CORE_LAYER_GAP - 0.55, z: 0 })
    placeLabel(elCore, cs.x, cs.y, fade(tt, TIMELINE.core) * (1 - 0.7 * anySel))
    const sf = frags.start[scatterIdx]
    const ss = project(sf)
    placeLabel(elScattered, ss.x, ss.y, inOut(tt, TIMELINE.scattered))
    const h = fade(tt, TIMELINE.hero)
    if (elHero) {
      setStyle(elHero, 'opacity', h.toFixed(3))
      setStyle(elHero, 'transform', `translate3d(0, ${((1 - h) * 10).toFixed(1)}px, 0)`)
    }
    setStyle(elHint, 'opacity', (fade(tt, TIMELINE.hint) * (1 - 0.6 * anySel) * 0.8).toFixed(3))
    for (let i = 0; i < SUBSYSTEMS; i++) {
      const el = elMods[i]
      if (!el) continue
      const b = easeInOutCubic(ui.blend[i])
      const p = modPos[i]
      const sc = modScale[i]
      // 궤도에선 모듈 위, 선택되면 모듈 오른쪽.
      const ax = p.x + right.x * 1.0 * sc * b
      const ay = p.y + 0.7 * sc * (1 - b) + right.y * 1.0 * sc * b
      const az = p.z + right.z * 1.0 * sc * b
      const s = project({ x: ax, y: ay, z: az })
      const o = labelIn(i, tt) * (1 - 0.6 * anySel * (1 - ui.blend[i])) * (s.visible ? 1 : 0)
      placeLabel(el, s.x, s.y, o)
      setData(el, 'on', ui.blend[i] > 0.5 ? '1' : '0')
      setStyle(el, 'pointerEvents', o > 0.3 ? 'auto' : 'none')
    }
  }

  // ── 상호작용: 모듈 클릭(캔버스 레이캐스트 · 라벨 버튼) ──
  const raycaster = new T3.Raycaster()
  const ndc = new T3.Vector2()
  const pick = (ev: PointerEvent | MouseEvent): number => {
    const r = container.getBoundingClientRect()
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    let best = -1
    let bestD = Infinity
    for (let i = 0; i < SUBSYSTEMS; i++) {
      if (modScale[i] < 0.6) continue
      const p = modPos[i]
      v3.set(p.x, p.y, p.z)
      if (raycaster.ray.distanceToPoint(v3) > PICK_RADIUS * modScale[i]) continue
      const d = v3.distanceTo(camera.position)
      if (d < bestD) {
        bestD = d
        best = i
      }
    }
    return best
  }
  // 루프가 돌지 않을 때(감소된 모션 · 일시정지) 상호작용 결과를 직접 한 장 그린다.
  let redrawRaf = 0
  const redraw = () => {
    cancelAnimationFrame(redrawRaf)
    redrawRaf = requestAnimationFrame(() => {
      if (performance.now() - ui.lastWall < 60) return
      update(ui.lastT, 0)
      scene.updateMatrixWorld()
      update(ui.lastT, 0)
      if (ctx.composer) ctx.composer.render(0)
      else ctx.renderer.render(scene, camera)
    })
  }
  const select = (hit: number) => {
    ui.sel = nextSelection(ui.sel, hit)
    redraw()
  }
  const onClick = (ev: MouseEvent) => select(pick(ev))
  const onMove = (ev: PointerEvent) => {
    const hit = pick(ev)
    if (hit === ui.hover) return
    ui.hover = hit
    container.style.cursor = hit >= 0 ? 'pointer' : ''
    // 작은 카드에선 모듈 라벨이 숨으므로 이름을 툴팁으로 준다.
    container.title = hit >= 0 ? copy.modules[hit].name : ''
    redraw()
  }
  const onLeave = () => {
    ui.hover = -1
    container.style.cursor = ''
    container.title = ''
  }
  const onLabel = (ev: MouseEvent) => {
    const el = (ev.target as HTMLElement | null)?.closest<HTMLElement>('[data-hud="mod"]')
    if (!el) return
    ev.stopPropagation()
    select(Number(el.dataset.i))
  }
  container.addEventListener('click', onClick)
  container.addEventListener('pointermove', onMove)
  container.addEventListener('pointerleave', onLeave)
  root?.addEventListener('click', onLabel)

  return {
    update,
    dispose() {
      cancelAnimationFrame(redrawRaf)
      container.removeEventListener('click', onClick)
      container.removeEventListener('pointermove', onMove)
      container.removeEventListener('pointerleave', onLeave)
      root?.removeEventListener('click', onLabel)
      container.style.cursor = ''
      container.title = ''
      tex.dot.dispose()
      tex.page.dispose()
      env.dispose()
      scene.environment = null
      scene.fog = null
    },
  }
}
