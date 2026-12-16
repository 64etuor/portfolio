// x-devops 런타임 — build · delivery · fleet · model · timeline 을 잇는다. update(t) 는 한 프레임 전체를 t 로만 결정한다(정지 프레임 · 스틸 동일).
// 상호작용(재배포 · 결함 배포 · 장애 주입)은 World 에 막 하나를 넣을 뿐이고, 움직임 줄이기에선 그 막이 끝난 화면을 바로 다시 그린다.

import { roomEnvironment } from '../_host/three/env'
import { easeInOutCubic, easeOutCubic, seg } from '../_host/three/helpers'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { fractHash } from '../_host/random'
import type { Resolved } from '../_host/copy'
import type { COPY } from './copy'
import { AMBER, DIM, LAYOUT, LINE, RED, STEEL, TEAL, buildLights, buildSite, haloTexture, loadRoundedBox, regX, slotX, tierTop } from './build'
import { buildDelivery, pipeX } from './delivery'
import { FLEET, buildFleet } from './fleet'
import { collectHud, measureHud, writeHud, type Frame, type Hud } from './hud'
import { NAT_AZ, SERVICE, TF_IDX, type ActKind, type Az } from './data'
import {
  INF,
  actAt,
  ciAt,
  createWorld,
  dbAt,
  ensure,
  hcAt,
  hcShow,
  impair,
  metricsAt,
  oldK,
  prevAct,
  shelf,
  stStart,
  taskSt,
  trigger,
  weight,
  type CiSnap,
  type DbSnap,
  type Task,
  type TaskSt,
  type World,
} from './model'
import { DEPLOY, TASK, TIMELINE, intro, mixShot, shotAt, type Shot } from './timeline'

type Look = { led: number; ledK: number; edge: number; edgeOp: number; emis: number; emisK: number }

export async function setupDevops(ctx: ThreeContext, c: Resolved<typeof COPY>): Promise<ThreeSetupResult> {
  const { THREE, scene, camera, renderer } = ctx

  const env = await roomEnvironment(ctx)
  scene.environment = env.texture
  scene.environmentIntensity = 0.32
  if (ctx.bloom) {
    ctx.bloom.strength = 0.62
    ctx.bloom.radius = 0.45
    ctx.bloom.threshold = 0.62
  }
  renderer.localClippingEnabled = true

  const RoundedBox = await loadRoundedBox()
  const halo = haloTexture(THREE)
  const site = buildSite(ctx, RoundedBox)
  const del = buildDelivery(ctx, RoundedBox)
  const { fleet, tex } = buildFleet(ctx, RoundedBox, halo)
  scene.add(site.group, del.group, fleet.group)
  buildLights(ctx)

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const stillT = new URLSearchParams(window.location.search).has('holo') ? TIMELINE.firstAct + DEPLOY.launch + 0.4 : TIMELINE.settle
  const state: { world: World; lastT: number; stillT: number } = { world: createWorld(), lastT: 0, stillT }
  let hud: Hud | null = null
  const getHud = () => (hud ??= collectHud(ctx.container))
  // HUD 를 피한 구도 — 위 · 아래 HUD 사이 띠의 가운데로 화면을 옮긴다(setViewOffset). 크기가 바뀔 때만 잰다
  const frameBand = () => {
    const h = getHud()
    if (!h) return
    measureHud(h)
    const { w, h: H } = ctx.size
    const dy = Math.round((H - h.band.bottom - h.band.top) / 2)
    camera.setViewOffset(w, H, 0, dy, w, H)
  }

  // 스크래치 — 매 프레임 할당 없음
  const col = new THREE.Color()
  const colB = new THREE.Color()
  const shot: Shot = { x: 0, y: 0, z: 0, r: 0, az: 0, el: 0 }
  const shotB: Shot = { x: 0, y: 0, z: 0, r: 0, az: 0, el: 0 }
  const portGlow = [0, 0]
  const db: DbSnap = { primary: 0, from: 0, to: 0, crown: 1, link: 1, repl: 1, node: ['standby', 'primary'], health: [1, 1] }
  const ci: CiSnap = { act: null, st: ['q', 'q', 'q', 'q', 'q'], p: [0, 0, 0, 0, 0], pos: -1, morph: 0, vis: 0, lit: 0, mig: 0, migVis: 0 }
  const occ: (Task | null)[] = new Array(FLEET.slots).fill(null)
  const share: number[] = new Array(FLEET.slots).fill(0)
  const frame: Frame = {
    t: 0,
    w: state.world,
    occ,
    share,
    db,
    ci,
    shelf: [],
    imp: [0, 0],
    pres: new Array(FLEET.slots).fill(0),
    anchors: site.reveals.map((r) => r.anchor),
  }
  const B = LAYOUT.box
  const floorY = tierTop(1)
  const A = LAYOUT.alb
  const dbTop = tierTop(2) + LAYOUT.db.h

  const look = (st: TaskSt, base: number, t: number, k: Task, sick: number): Look => {
    if (sick > 0 && st === 'up') return { led: RED, ledK: 1.2 + 0.5 * Math.sin(t * 9 + k.id), edge: RED, edgeOp: 0.75, emis: RED, emisK: 0.06 }
    switch (st) {
      case 'prov':
        return { led: DIM, ledK: 0, edge: AMBER, edgeOp: 0.85, emis: TEAL, emisK: 0 }
      case 'pend':
        return { led: AMBER, ledK: 0.7, edge: AMBER, edgeOp: 0.7, emis: TEAL, emisK: 0 }
      case 'run':
        return { led: AMBER, ledK: 1.4, edge: k.bad ? AMBER : base, edgeOp: 0.6, emis: TEAL, emisK: 0 }
      case 'up':
        return { led: base, ledK: 1.6, edge: base, edgeOp: 0.5, emis: base, emisK: 0 }
      case 'drain':
        return { led: STEEL, ledK: 0.55, edge: STEEL, edgeOp: 0.3, emis: STEEL, emisK: 0 }
      case 'fail':
        return { led: RED, ledK: 1.7, edge: RED, edgeOp: 0.8, emis: RED, emisK: 0.14 }
      default:
        return { led: DIM, ledK: 0, edge: DIM, edgeOp: 0.2, emis: DIM, emisK: 0 }
    }
  }

  function update(tIn: number) {
    const t = reduced ? state.stillT : tIn
    state.lastT = t
    state.world = ensure(state.world, t)
    const w = state.world
    const act = actAt(w, t)
    const bk = intro.base(t)

    // ── 카메라 — 막마다 컷을 천천히 잇고, 아주 느린 숨. 막이 바뀌면 앞 막의 구도에서 이어 붙인다(앞지른 막이 중간에 끊겨도 튀지 않게) ──
    shotAt(act.kind, t - act.start, act.az === 1 ? 1 : -1, shot)
    const pa = prevAct(w, act)
    const cb = seg(t, act.start, act.start + TIMELINE.camBlend)
    if (pa && cb < 1) mixShot(shotAt(pa.kind, t - pa.start, pa.az === 1 ? 1 : -1, shotB), shot, easeInOutCubic(cb), shot)
    const az = shot.az + 0.035 * Math.sin(t * 0.12)
    const el = shot.el + 0.012 * Math.sin(t * 0.09 + 1)
    camera.position.set(shot.x + shot.r * Math.cos(el) * Math.sin(az), shot.y + shot.r * Math.sin(el), shot.z + shot.r * Math.cos(el) * Math.cos(az))
    camera.lookAt(shot.x, shot.y, shot.z)
    camera.updateMatrixWorld()

    // ── 받침 · 유리 ──
    site.floor.uO.value = bk
    site.plinth.transparent = bk < 1
    site.plinth.opacity = bk
    site.plinthEdge.opacity = 0.55 * bk
    site.glass.opacity = 0.045 * bk
    site.glassEdge.opacity = 0.34 * bk
    for (const m of site.pre) {
      m.transparent = bk < 1
      m.opacity = bk
    }

    // ── terraform — 자원마다 클리핑 면 · 스캔 테 ──
    site.reveals.forEach((r, i) => {
      const a = intro.tfAt(i)
      const k = intro.tf(t, i)
      const span = r.to - r.from + 0.004
      const opCol = r.op === '+' ? TEAL : r.op === '~' ? AMBER : RED
      let h: number
      if (r.op === '-') {
        h = r.to + 0.002 - span * k
        r.root.visible = k < 1
        r.edges.color.set(k > 0 ? RED : LINE)
        r.edges.opacity = (k > 0 ? 0.9 : 0.5) * bk
      } else {
        h = r.from - 0.002 + span * k
        r.root.visible = t >= a
        const settle = seg(t, a + TIMELINE.tf.len, a + TIMELINE.tf.len + 0.9)
        r.edges.color.set(opCol).lerp(colB.set(LINE), settle)
        r.edges.opacity = easeOutCubic(seg(t, a, a + 0.15)) * (0.95 - 0.5 * settle)
      }
      r.plane.constant = h
      r.scan.position.setComponent(r.axis, h)
      r.scanMat.color.set(opCol)
      r.scanMat.opacity = k > 0 && k < 1 ? 0.95 * Math.pow(Math.sin(Math.PI * k), 0.4) : 0
    })

    // ── AZ 장애 ──
    for (const a of [0, 1] as Az[]) {
      const k = impair(w, t, a)
      frame.imp[a] = k
      const glow = k * (0.016 + 0.006 * Math.sin(t * 2.4))
      for (const m of site.bays[a].slabs) m.emissiveIntensity = glow
      site.bays[a].outline.opacity = 0.55 * k
    }
    // NAT 가 있는 AZ 가 끊기면 NAT 도 붉게 — egress 만 잃는다
    site.nat.emissiveIntensity = 0.14 * frame.imp[NAT_AZ]

    // ── RDS — 노드 역할 · 왕관 · 복제 ──
    dbAt(w, t, db)
    const standby0 = (1 - SERVICE.dbPrimary) as Az
    const sbRev = intro.tf(t, TF_IDX.db)
    for (const a of [0, 1] as Az[]) {
      const n = site.db[a]
      const role = db.node[a]
      const rc = role === 'primary' ? TEAL : role === 'standby' ? STEEL : role === 'down' ? RED : AMBER
      const pulse = role === 'down' || role === 'promote' || role === 'rebuild' ? 0.75 + 0.25 * Math.sin(t * 4) : 1
      n.ring.color.set(rc)
      n.ring.opacity = 0.9 * pulse * (a === standby0 ? sbRev : bk)
      n.body.emissive.set(role === 'down' ? RED : TEAL)
      n.body.emissiveIntensity = role === 'down' ? 0.1 * pulse : role === 'primary' ? 0.05 : 0
      n.body.transparent = a !== standby0 && bk < 1
      n.body.opacity = a !== standby0 ? bk : 1
    }
    const warn = db.node[db.from] === 'down' && db.crown < 1 ? 1 - db.link : 0
    const cx0 = LAYOUT.bay.cx[db.from]
    const cx1 = LAYOUT.bay.cx[db.to]
    site.crown.position.set(cx0 + (cx1 - cx0) * db.crown, dbTop + 0.16 + 0.55 * Math.sin(Math.PI * db.crown) + 0.025 * Math.sin(t * 1.3), LAYOUT.db.z)
    site.crownMat.color.set(TEAL).lerp(colB.set(RED), warn)
    site.crownMat.opacity = 0.85 * bk * (1 - 0.55 * warn)
    site.repl.opacity = 0.32 * db.repl * sbRev

    // ── CI · 레지스트리 ──
    ciAt(w, t, ci)
    del.rail.opacity = 0.9 * bk
    del.shelf.opacity = bk
    del.shelf.transparent = bk < 1
    del.stations.forEach((s, i) => {
      const st = ci.st[i]
      const on = st === 'q' ? 0 : ci.lit
      const sc = st === 'run' ? AMBER : TEAL
      s.lamp.color.set(DIM).lerp(col.set(sc).multiplyScalar(st === 'run' ? 1.5 : 1.2), on)
      s.frame.emissive.set(sc)
      s.frame.emissiveIntensity = (st === 'run' ? 0.2 : 0.05) * on
      s.bar.scale.x = Math.max(0.0001, st === 'run' ? ci.p[i] : 1)
      s.barMat.color.set(sc)
      s.barMat.opacity = (st === 'run' ? 0.95 : 0.45) * on
    })
    const morph = ci.morph
    const frac = ci.pos - Math.floor(ci.pos)
    const cube = LAYOUT.reg.cube
    del.token.visible = ci.vis > 0.001
    del.token.scale.set(0.52 + (cube - 0.52) * morph, 0.1 + (cube - 0.1) * morph, 0.36 + (cube - 0.36) * morph)
    // 정거장 사이 — 낮은 홉(문틀 안으로 들어갈 만큼만)
    del.token.position.set(pipeX(ci.pos), 0.04 + del.token.scale.y / 2 + 0.12 * Math.sin(Math.PI * frac), LAYOUT.pipe.z)
    del.tokenMat.opacity = ci.vis
    del.tokenMat.emissive.set(0xffe2bd).lerp(colB.set(TEAL), morph)
    del.tokenMat.emissiveIntensity = 0.6 - 0.45 * morph
    // migrate — 선반의 새 이미지로 띄운 일회성 태스크가 migrate 정거장으로 가 DB 에 스키마를 건다
    const mx0 = regX(0)
    const mx1 = LAYOUT.pipe.x[4]
    del.mig.visible = ci.migVis > 0.001
    del.mig.position.set(mx0 + (mx1 - mx0) * ci.mig, 0.1 + cube / 2 + (0.24 - 0.1 - cube / 2 + cube * 0.4) * ci.mig + 0.35 * Math.sin(Math.PI * ci.mig), LAYOUT.pipe.z)
    del.migMat.opacity = ci.migVis * Math.min(1, ci.mig * 4 + 0.4)
    del.migMat.emissive.set(TEAL).lerp(colB.set(AMBER), ci.st[4] === 'run' ? 1 : 0)
    const sh = shelf(w, t)
    frame.shelf = sh
    del.cubes.forEach((cb, j) => {
      const e = sh[j]
      cb.mesh.visible = !!e && e.vis > 0.001
      if (!e) return
      // 롤백된 이미지 — 선반 앞으로 굴러떨어진다(수평은 일정한 속도, 수직은 포물선, 일정한 각속도로 한 면 넘어감)
      const d = e.drop
      cb.mesh.position.set(regX(e.pos), 0.1 + cube / 2 + 0.45 * d - 0.55 * d * d, LAYOUT.reg.z + 0.78 * d)
      cb.mesh.rotation.x = (Math.PI / 2) * d
      cb.mat.opacity = e.vis * bk
      cb.mat.emissive.set(TEAL).lerp(colB.set(RED), e.bad)
      cb.mat.emissiveIntensity = 0.12 + 0.18 * e.bad
      cb.edge.color.set(TEAL).lerp(colB.set(RED), e.bad)
      cb.edge.opacity = (0.5 + 0.4 * e.bad) * e.vis * bk
    })

    // ── 태스크 컨테이너 — 자리마다 그 시각의 태스크 ──
    occ.fill(null)
    for (const k of w.tasks) if (t >= k.launch && t < k.stop + TASK.leave) occ[k.az * 4 + k.slot] = k
    let wsum = 0
    for (let i = 0; i < FLEET.slots; i++) {
      const k = occ[i]
      share[i] = k ? weight(k, t) : 0
      wsum += share[i]
    }
    for (let i = 0; i < FLEET.slots; i++) share[i] = wsum > 0 ? share[i] / wsum : 0

    const pp = fleet.pos.array as Float32Array
    const pc = fleet.col.array as Float32Array
    const lp = fleet.lpos.array as Float32Array
    const lc = fleet.lcol.array as Float32Array
    pc.fill(0)
    lc.fill(0)
    const primX = LAYOUT.bay.cx[db.primary]
    let p = 0
    portGlow[0] = portGlow[1] = 0

    for (let i = 0; i < FLEET.slots; i++) {
      const b = fleet.boxes[i]
      const fl = fleet.flights[i]
      const k = occ[i]
      frame.pres[i] = 0
      if (!k) {
        b.group.visible = false
        fl.mesh.visible = false
        p += FLEET.req + FLEET.query
        continue
      }
      const azi = k.az
      const x = slotX(azi, k.slot)
      const z = LAYOUT.slot.z
      const st = taskSt(k, t)
      const sick = t < k.fail && k.healthy <= t ? frame.imp[azi] : 0
      const drop = 1 - easeOutCubic(seg(t, k.launch, k.launch + k.prov))
      const sink = easeInOutCubic(seg(t, k.stop, k.stop + TASK.leave))
      const y = floorY + 1.5 * drop * drop - (B.h + 0.14) * sink
      const fillK = easeInOutCubic(seg(t, k.launch + k.prov, k.launch + k.prov + k.pend))
      // 실패 — 한 번 크게 맞고 잦아드는 떨림(감쇠 진동)
      const tau = t - k.fail
      const knock = tau >= 0 && tau < 0.8 ? 0.05 * Math.exp(-tau * 7) * Math.sin(tau * 26) : 0
      b.group.visible = true
      b.group.position.set(x + knock, y, z)
      b.fill.constant = y + B.h * fillK + (fillK >= 1 ? 1 : 0)
      b.floor.constant = -floorY
      frame.pres[i] = (1 - drop) * (1 - sink)

      const ok = oldK(w, k, t)
      const base = col.set(TEAL).lerp(colB.set(STEEL), ok).getHex()
      const cur = look(st, base, t, k, sick)
      const t0 = stStart(k, t)
      const bl = t0 === k.launch || t0 === -INF ? 1 : easeOutCubic(seg(t, t0, t0 + TASK.blend))
      const prev = bl < 1 ? look(taskSt(k, t0 - 1e-4), base, t, k, 0) : cur
      const mix = (u: number, v: number) => u + (v - u) * bl
      b.edges.color.set(prev.edge).lerp(colB.set(cur.edge), bl)
      b.edges.opacity = mix(prev.edgeOp, cur.edgeOp) * easeOutCubic(seg(t, k.launch, k.launch + 0.18))
      col.set(prev.led).multiplyScalar(prev.ledK).lerp(colB.set(cur.led).multiplyScalar(cur.ledK), bl)
      b.body.emissive.set(prev.emis).lerp(colB.set(cur.emis), bl)
      b.body.emissiveIntensity = mix(prev.emisK, cur.emisK)
      // 상태등 — 헬스체크 동안은 두 칸이 하나씩 결과를 보이고, 그 밖엔 한 줄로 상태색
      const hc = hcAt(k, t)
      const show = hcShow(k, t)
      b.leds.forEach((m, j) => {
        colB.set(hc[j] > 0 ? TEAL : hc[j] < 0 ? RED : AMBER).multiplyScalar(hc[j] === 0 ? 0.5 + 0.35 * Math.sin(t * 6) : 1.6)
        m.color.copy(col).lerp(colB, show)
      })
      col.set(base)

      // 이미지 비행 — 레지스트리의 그 리비전 상자에서 이 AZ 의 VPC 엔드포인트를 지나 이 자리로(NAT 를 거치지 않는다).
      // 2차 베지어 — 가운데(q = 0.5)에서 정확히 엔드포인트를 지나게 조절점을 잡는다
      const land = k.launch + k.prov
      const f0 = land - TASK.fly
      if (k.pull && t >= f0 && t < land + 0.3) {
        const from = sh.find((e) => e.img.rev === k.rev)
        const x0 = regX(from ? from.pos : 0)
        const y0 = 0.1 + cube / 2
        const z0 = LAYOUT.reg.z
        const ex = LAYOUT.vpce.x[azi]
        const ey = LAYOUT.vpce.y
        const ez = LAYOUT.vpc.z0 + LAYOUT.vpce.d / 2 + 0.02
        const top = floorY + B.h + 0.22
        const cx = 2 * ex - 0.5 * (x0 + x)
        const cy = 2 * ey - 0.5 * (y0 + top)
        const cz = 2 * ez - 0.5 * (z0 + z)
        const q = easeInOutCubic(seg(t, f0, land))
        const u = 1 - q
        const s = seg(t, land, land + 0.3)
        fl.mesh.visible = true
        fl.mesh.position.set(u * u * x0 + 2 * u * q * cx + q * q * x, u * u * y0 + 2 * u * q * cy + q * q * top - 0.3 * s, u * u * z0 + 2 * u * q * cz + q * q * z)
        fl.mesh.scale.setScalar(1 - easeInOutCubic(s))
        fl.mat.opacity = seg(t, f0, f0 + 0.1)
        portGlow[azi] = Math.max(portGlow[azi], Math.exp(-(((q - 0.5) / 0.14) ** 2)))
      } else fl.mesh.visible = false

      // 요청 — 사용자 → ALB 노드(이 AZ) → 컨테이너 앞
      const sh2 = share[i]
      const nx = LAYOUT.bay.cx[azi]
      const ny = tierTop(0) + A.h + 0.04
      const fy = floorY + B.h * 0.45
      const fz = z + B.d / 2 + 0.06
      const [ix, iy, iz] = LAYOUT.ingress
      col.set(sick > 0.3 ? RED : base)
      // 몫이 곧 밀도와 밝기 — 롤링 배포에서 리비전 사이로 옮겨 가는 트래픽이 글자 없이 읽히게
      const dens = Math.min(1, sh2 * 3.4)
      const bright = 0.3 + 0.7 * Math.min(1, sh2 * 4)
      for (let q = 0; q < FLEET.req; q++, p++) {
        const vis = Math.max(0, Math.min(1, (dens - fractHash(q, i + 40)) / 0.12))
        if (vis <= 0) continue
        const u = (t * 0.34 + q / FLEET.req + 0.04 * fractHash(q, i * 7 + 3)) % 1
        const o = p * 3
        const j = (fractHash(q, i + 9) - 0.5) * 0.3
        if (u < 0.55) {
          const v = u / 0.55
          pp[o] = ix + j + (nx - ix - j) * v
          pp[o + 1] = iy + (ny - iy) * v
          pp[o + 2] = iz + (A.z - iz) * v
        } else {
          const v = easeInOutCubic((u - 0.55) / 0.45)
          pp[o] = nx + (x - nx) * v
          pp[o + 1] = ny + (fy - ny) * v
          pp[o + 2] = A.z + (fz - A.z) * v
        }
        const a = vis * bright * seg(u, 0, 0.08) * (1 - seg(u, 0.93, 1)) * 0.95
        pc[o] = col.r * a
        pc[o + 1] = col.g * a
        pc[o + 2] = col.b * a
      }
      // 쿼리 — 컨테이너 → DB primary(연결 풀)
      const conn =
        (st === 'up' || st === 'drain' ? easeOutCubic(seg(t, k.healthy, k.healthy + 0.4)) : 0) * (1 - seg(t, k.stop - 0.2, k.stop)) * (1 - Math.min(1, sick * 2)) * db.link
      const bx = x
      const by = y + B.h * 0.8
      const bz = z - B.d / 2
      for (let q = 0; q < FLEET.query; q++, p++) {
        if (conn <= 0) continue
        const u = (t * 0.55 + fractHash(q, i * 3 + 61)) % 1
        const o = p * 3
        pp[o] = bx + (primX - bx) * u
        pp[o + 1] = by + (dbTop - by) * u + 0.35 * Math.sin(Math.PI * u)
        pp[o + 2] = bz + (LAYOUT.db.z - bz) * u
        const a = conn * Math.sin(Math.PI * u) * 0.55
        pc[o] = col.r * a
        pc[o + 1] = col.g * a
        pc[o + 2] = col.b * a
      }

      // 선 — ALB 노드 → 대상(타깃 그룹 등록 상태) · 컨테이너 → DB
      const lo = i * 12
      const reg = st === 'up' ? 0.1 + 0.45 * Math.min(1, sh2 * 4) : st === 'run' ? 0.16 : st === 'fail' ? 0.42 * (1 - seg(t, k.stop, k.stop + 0.3)) : st === 'drain' ? 0.1 : 0
      const rc = sick > 0.3 || st === 'fail' ? RED : st === 'run' ? AMBER : base
      lp.set([nx, ny - 0.04, A.z - A.d / 2, x, floorY + 0.03, fz - 0.04], lo)
      colB.set(rc).multiplyScalar(reg * frame.pres[i])
      lc.set([colB.r, colB.g, colB.b, colB.r, colB.g, colB.b], lo)
      lp.set([bx, by, bz, primX, dbTop, LAYOUT.db.z], lo + 6)
      colB.set(base).multiplyScalar(0.08 * conn)
      lc.set([colB.r, colB.g, colB.b, colB.r * 0.4, colB.g * 0.4, colB.b * 0.4], lo + 6)
    }
    // 동기 복제 — primary → standby
    const rx0 = LAYOUT.bay.cx[db.primary]
    const rx1 = LAYOUT.bay.cx[1 - db.primary]
    const ry = tierTop(2) + LAYOUT.db.h * 0.62
    for (let q = 0; q < FLEET.repl; q++, p++) {
      const o = p * 3
      const a = db.repl * sbRev * 0.7
      if (a <= 0) continue
      const u = (t * 0.32 + q / FLEET.repl) % 1
      const sx = rx0 + Math.sign(rx1 - rx0) * LAYOUT.db.r
      const ex = rx1 - Math.sign(rx1 - rx0) * LAYOUT.db.r
      pp[o] = sx + (ex - sx) * u
      pp[o + 1] = ry
      pp[o + 2] = LAYOUT.db.z
      const e = a * Math.sin(Math.PI * u)
      col.set(TEAL)
      pc[o] = col.r * e
      pc[o + 1] = col.g * e
      pc[o + 2] = col.b * e
    }
    fleet.pos.needsUpdate = true
    fleet.col.needsUpdate = true
    site.vpce.forEach((m, a) => (m.emissiveIntensity = 0.05 * intro.tf(t, TF_IDX.vpce) + 0.5 * portGlow[a]))

    // ── ALB 노드 · 사용자 → 노드 안내선 · 알람 등 ──
    const m = metricsAt(w, t)
    for (const a of [0, 1] as Az[]) {
      let s = 0
      for (let i = a * 4; i < a * 4 + 4; i++) s += share[i]
      const lo = FLEET.slots * 12 + a * 6
      const [ix, iy, iz] = LAYOUT.ingress
      lp.set([ix, iy, iz, LAYOUT.bay.cx[a], tierTop(0) + A.h, A.z + A.d / 2], lo)
      colB.set(frame.imp[a] > 0.3 ? RED : TEAL).multiplyScalar(0.16 * Math.min(1, s * 2))
      lc.set([0, 0, 0, colB.r, colB.g, colB.b], lo)
      site.albNodes[a].emissive.set(frame.imp[a] > 0.3 ? RED : TEAL)
      site.albNodes[a].emissiveIntensity = frame.imp[a] > 0.3 ? 0.12 * frame.imp[a] : 0.12 * Math.min(1, s * 2)
    }
    site.lamps[0].color
      .set(TEAL)
      .multiplyScalar(0.6)
      .lerp(colB.set(RED).multiplyScalar(1.6 + 0.5 * Math.sin(t * 5)), m.alarm)
    // 사용자 → 옛 EC2 — 새 대상이 받기 시작하면(DNS 전환) 꺼진다
    {
      const lo = FLEET.slots * 12 + 12
      const [ix, iy, iz] = LAYOUT.ingress
      const L = LAYOUT.legacy
      lp.set([ix, iy, iz, L.x, tierTop(0) + L.h * 0.55, L.z + L.d / 2], lo)
      colB.set(STEEL).multiplyScalar(0.22 * bk * (1 - Math.min(1, wsum / (SERVICE.perAz * 2))) * (1 - intro.tf(t, TF_IDX.legacy)))
      lc.set([0, 0, 0, colB.r, colB.g, colB.b], lo)
    }
    // migrate → DB primary — 스키마를 거는 동안
    {
      const lo = FLEET.slots * 12 + 18
      lp.set([LAYOUT.pipe.x[4], 0.3, LAYOUT.pipe.z, primX, dbTop, LAYOUT.db.z], lo)
      colB.set(ci.st[4] === 'run' ? AMBER : TEAL).multiplyScalar(0.34 * ci.migVis * Math.min(1, ci.mig * 2) * (ci.st[4] === 'run' ? 1 : 0.35))
      lc.set([colB.r, colB.g, colB.b, colB.r, colB.g, colB.b], lo)
    }
    fleet.lpos.needsUpdate = true
    fleet.lcol.needsUpdate = true
    const slow = seg(m.p95, 280, 320)
    site.lamps[1].color.set(TEAL).multiplyScalar(0.6).lerp(colB.set(AMBER).multiplyScalar(1.5), slow)

    // ── HUD ──
    const h = getHud()
    if (!h) return
    if (!h.rects.length) frameBand()
    frame.t = t
    frame.w = w
    writeHud(h, c, frame, ctx, reduced)
  }

  // ── 버튼 — 다음 프레임부터 반영. 움직임 줄이기에선 막이 끝난 화면을 바로 다시 그린다 ──
  const redraw = () => {
    update(state.stillT)
    if (ctx.composer) ctx.composer.render()
    else renderer.render(scene, camera)
  }
  const act = (kind: Exclude<ActKind, 'apply'>) => () => {
    const t = state.lastT
    const next = trigger(state.world, kind, t)
    if (next === state.world) return
    state.world = next
    if (reduced) {
      const a = state.world.acts[state.world.acts.length - 1]
      state.stillT = a.end + 0.2
      state.world = { ...state.world, autoAt: INF }
      redraw()
    }
  }
  const on = { deploy: act('deploy'), bad: act('bad'), fail: act('incident') }
  const h0 = getHud()
  h0?.btn.deploy?.addEventListener('click', on.deploy)
  h0?.btn.bad?.addEventListener('click', on.bad)
  h0?.btn.fail?.addEventListener('click', on.fail)

  return {
    update,
    resize: frameBand,
    dispose() {
      h0?.btn.deploy?.removeEventListener('click', on.deploy)
      h0?.btn.bad?.removeEventListener('click', on.bad)
      h0?.btn.fail?.removeEventListener('click', on.fail)
      renderer.localClippingEnabled = false
      env.dispose()
      halo.dispose()
      tex.dispose()
    },
  }
}
