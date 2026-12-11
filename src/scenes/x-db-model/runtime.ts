// DB 모델링 씬 런타임 — build + model + timeline 을 엮어 매 프레임을 t 에서 결정적으로 계산한다.
// dt 는 사용자 선택(호버/고정)의 감쇠 보간에만 쓴다. HUD 는 data-hud 요소에 헬퍼로만 쓴다.

import type * as THREE from 'three'
import type { Resolved } from '../_host/copy'
import { clamp, lerp } from '../_host/math'
import { roomEnvironment } from '../_host/three/env'
import { easeInOutCubic, placeLabel, seg, setData, setStyle, setText } from '../_host/three/helpers'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { COL, SLAT, buildFloor, buildHaze, buildRelations, buildStrips, buildTables, loadAddons, makeDotTexture, makeStripTexture, stackHeight, tableBaseY } from './build'
import type { COPY } from './copy'
import { BG, BLOCK, SHEETS, SHEET_POSE, STRIP } from './data'
import { activeTable, buildModel, clickTable, hoverTable, initialSelection } from './model'
import { TIMELINE, arrivalFlash, phase, pulseHead, relProgress, sheetIn, slatGrow, stripFlight, stripStart, tableAppear, tour } from './timeline'

export async function setupDbModel(ctx: ThreeContext, copy: Resolved<typeof COPY>): Promise<ThreeSetupResult> {
  const { THREE: T3, scene, camera } = ctx
  const [A, envRT] = await Promise.all([loadAddons(), roomEnvironment(ctx)])
  const reduced = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

  // ── 조명 · 환경 ──
  scene.environment = envRT.texture
  scene.environmentIntensity = 0.4
  const key = new T3.DirectionalLight(0xe8eef2, 1.15)
  key.position.set(-6, 10, 9)
  const rim = new T3.DirectionalLight(0x4ab3cc, 0.9)
  rim.position.set(7, 3, -10)
  scene.add(key, rim, new T3.HemisphereLight(0x1a2630, 0x050608, 0.55))
  scene.fog = new T3.Fog(BG, 15, 36)

  // ── 구성 ──
  const m = buildModel()
  const appear = tableAppear(m)
  const tables = buildTables(T3, A, m)
  const stripTex = makeStripTexture(T3)
  const strips = buildStrips(T3, m, stripTex)
  const rels = buildRelations(A, m)
  const floor = buildFloor(A, m)
  const dot = makeDotTexture(T3)
  const haze = buildHaze(T3, dot)
  scene.add(floor.lines, rels.lines, tables.slats, tables.hit, strips, haze)
  const fatMats = [rels.mat, floor.mat]

  // ── HUD ──
  const root = ctx.container.parentElement?.querySelector<HTMLElement>('[data-hud="root"]') ?? null
  const q = (k: string) => root?.querySelector<HTMLElement>(`[data-hud="${k}"]`) ?? null
  const hud = {
    hero: q('hero'),
    count: q('count'),
    dup: q('dup'),
    hint: q('hint'),
    sheets: SHEET_POSE.map((_, i) => q(`sheet${i}`)),
    domains: copy.domains.map((_, i) => q(`domain${i}`)),
    labels: m.tables.map((t) => q(`tl${t.index}`)),
    panels: m.tables.map((t) => q(`panel${t.index}`)),
  }

  // ── 열 띠: 시트 자세(혼돈) → 테이블 상판(평평) ──
  const sheetQ = SHEET_POSE.map((p) => new T3.Quaternion().setFromEuler(new T3.Euler(p.pitch, p.yaw, p.roll, 'YXZ')))
  const flatQ = new T3.Quaternion().setFromEuler(new T3.Euler(-Math.PI / 2, 0, 0))
  const stripLocal = m.strips.map((s) => new T3.Vector3((s.slot - (s.slots - 1) / 2) * (STRIP.w + STRIP.gap), 0, 0))
  const stripTarget = m.strips.map((s) => {
    const t = m.tables[s.table]
    return new T3.Vector3(t.x, tableBaseY(s.table) + stackHeight(t.cols.length) + 0.02, t.z)
  })
  const flatScale = new T3.Vector3(BLOCK.w / STRIP.w, BLOCK.d / STRIP.h, 1)
  const one = new T3.Vector3(1, 1, 1)

  /** 시트 i 의 혼돈 위치(부유) — t 의 함수. */
  const sheetPos = (i: number, t: number, out: THREE.Vector3) => {
    const p = SHEET_POSE[i]
    const ph = i * 1.7
    const rise = 1 - sheetIn(t, i)
    return out.set(p.x + Math.sin(t * 0.37 + ph) * 0.14, p.y + Math.sin(t * 0.51 + ph) * 0.1 - rise * 0.6, p.z + Math.cos(t * 0.29 + ph) * 0.12)
  }

  // ── 상호작용 상태(React 밖) ──
  let sel = initialSelection()
  const userHl = new Float32Array(m.tables.length)
  let userW = 0
  const selS = new Float32Array(m.tables.length)
  const relS = new Float32Array(m.tables.length)
  let lastT = 0
  let lastUpdateAt = 0

  // ── 스크래치 ──
  const mtx = new T3.Matrix4()
  const pos = new T3.Vector3()
  const scl = new T3.Vector3()
  const quat = new T3.Quaternion()
  const p0 = new T3.Vector3()
  const p1 = new T3.Vector3()
  const p2 = new T3.Vector3()
  const p3 = new T3.Vector3()
  const col = new T3.Color()
  const camTarget = new T3.Vector3(-0.25, 0.15, -0.35)
  const v3 = new T3.Vector3()
  let aspect = ctx.size.w / ctx.size.h
  const proj = (x: number, y: number, z: number) => {
    v3.set(x, y, z).project(camera)
    return { x: (v3.x * 0.5 + 0.5) * ctx.size.w, y: (-v3.y * 0.5 + 0.5) * ctx.size.h }
  }
  const relProg = new Float32Array(m.relations.length)
  const relH = new Float32Array(m.relations.length)
  const relHead = new Float32Array(m.relations.length)

  const update = (tIn: number, dt: number) => {
    const t = reduced ? TIMELINE.settle : tIn
    lastT = t
    lastUpdateAt = performance.now()
    const ph = phase(t)

    // ── 카메라: 진입 돌리 → 느린 궤도. 좁은 화면이면 물러난다 ──
    const fit = Math.max(1, 1.62 / aspect) ** 0.85
    const az = lerp(0.58, 0.16, ph.cam) - 0.24 * ph.orbit
    const dist = lerp(17.5, 13.6, ph.cam) * fit
    const elev = lerp(8.2, 6.6, ph.cam) + 0.45 * ph.orbitSin
    camera.position.set(camTarget.x + Math.sin(az) * dist, camTarget.y + elev, camTarget.z + Math.cos(az) * dist)
    camera.lookAt(camTarget)
    camera.updateMatrixWorld()

    // ── 선택 세기: 사용자(감쇠) 우선, 없으면 자동 투어(t 결정) ──
    const active = activeTable(sel)
    const k = dt > 0 ? 1 - Math.exp(-dt * 9) : 1
    userW += ((active >= 0 ? 1 : 0) - userW) * k
    const tr = tour(t, m.tour.length)
    const tourTable = m.tour[tr.slot]
    let maxSel = 0
    for (let i = 0; i < m.tables.length; i++) {
      userHl[i] += ((i === active ? 1 : 0) - userHl[i]) * k
      const live = seg(t, appear[i], appear[i] + 0.3)
      selS[i] = Math.max(userHl[i], i === tourTable ? tr.env * (1 - userW) : 0) * live
      maxSel = Math.max(maxSel, selS[i])
    }
    for (let i = 0; i < m.tables.length; i++) {
      let r = 0
      for (const j of m.neighbors[i]) r = Math.max(r, selS[j])
      relS[i] = r
    }

    // ── 테이블 슬랫 ──
    for (let s = 0; s < tables.slatTable.length; s++) {
      const i = tables.slatTable[s]
      const L = tables.slatLevel[s]
      const g = slatGrow(t, appear[i], L)
      const tb = m.tables[i]
      if (g <= 0.001) {
        mtx.makeScale(0, 0, 0)
        tables.slats.setMatrixAt(s, mtx)
        continue
      }
      const pitch = BLOCK.pitch * (1 + (BLOCK.spread - 1) * selS[i])
      pos.set(tb.x, tableBaseY(i) + L * pitch + BLOCK.slat / 2 + (1 - g) * 0.32, tb.z)
      scl.set(0.86 + 0.14 * g, g, 0.86 + 0.14 * g)
      mtx.compose(pos, quat.identity(), scl)
      tables.slats.setMatrixAt(s, mtx)

      const kind = tables.slatKind[s]
      const sl = selS[i]
      const rl = relS[i]
      const dim = 1 - 0.45 * maxSel * (1 - Math.max(sl, rl))
      const fl = arrivalFlash(t, appear[i] + L * 0.035) * 1.6
      const c = kind === SLAT.fk ? COL.cyan : COL.teal
      const I = kind === SLAT.pk ? 0.2 + 1.1 * sl + 0.4 * rl : kind === SLAT.fk ? 0.045 + 0.85 * sl + 0.18 * rl : 0.018 + 0.2 * sl
      col.setRGB((c[0] * I + COL.pale[0] * fl) * dim, (c[1] * I + COL.pale[1] * fl) * dim, (c[2] * I + COL.pale[2] * fl) * dim)
      tables.slats.setColorAt(s, col)
    }
    tables.slats.instanceMatrix.needsUpdate = true
    if (tables.slats.instanceColor) tables.slats.instanceColor.needsUpdate = true

    // ── 시트 열 띠: 혼돈 부유 → 곡선 비행 → 테이블 상판으로 접혀 사라짐 ──
    for (let i = 0; i < m.strips.length; i++) {
      const s = m.strips[i]
      const p = stripFlight(t, s, i)
      const vis = sheetIn(t, s.sheet) * (1 - seg(p, 0.86, 1))
      if (vis <= 0.001) {
        mtx.makeScale(0, 0, 0)
        strips.setMatrixAt(i, mtx)
        continue
      }
      sheetPos(s.sheet, Math.min(t, stripStart(s, i)), p0).add(v3.copy(stripLocal[i]).applyQuaternion(sheetQ[s.sheet]))
      const e = easeInOutCubic(p)
      p3.copy(stripTarget[i])
      p1.copy(p0).y += 0.9
      p2.copy(p3).y += 1.9
      const u = 1 - e
      pos
        .copy(p0)
        .multiplyScalar(u * u * u)
        .addScaledVector(p1, 3 * u * u * e)
        .addScaledVector(p2, 3 * u * e * e)
        .addScaledVector(p3, e * e * e)
      quat.copy(sheetQ[s.sheet]).slerp(flatQ, easeInOutCubic(seg(p, 0.35, 0.95)))
      scl.copy(one).lerp(flatScale, easeInOutCubic(seg(p, 0.5, 1)))
      mtx.compose(pos, quat, scl)
      strips.setMatrixAt(i, mtx)

      // 중복 컬럼은 호박색으로 맥동, 비행 중에는 청록으로 식어 도착 직전 밝아진다.
      const pulse = 0.5 + 0.5 * Math.sin(t * 5.2 + s.sheet * 1.3)
      const dupK = s.dup ? ph.dup : 0
      const cool = seg(p, 0.1, 0.6)
      const hot = seg(p, 0.6, 0.9)
      const base = s.dup ? 0.42 + 0.5 * pulse * ph.dup : 0.3 * (1 - 0.45 * ph.dup)
      const mixA = s.dup ? 1 - cool : 0
      const I = base * (1 - cool) + (0.3 + 0.9 * hot) * cool
      col.setRGB(
        lerp(COL.pale[0], COL.amber[0] * (1 + dupK), mixA) * I * vis,
        lerp(COL.pale[1], COL.amber[1] * (1 + dupK), mixA) * I * vis,
        lerp(COL.pale[2], COL.amber[2] * (1 + dupK), mixA) * I * vis,
      )
      strips.setColorAt(i, col)
    }
    strips.instanceMatrix.needsUpdate = true
    if (strips.instanceColor) strips.instanceColor.needsUpdate = true

    // ── FK 곡선: 자식 → 부모로 그려지고, 정착 후 맥동이 N → 1 로 흐른다 ──
    const ambient = seg(t, TIMELINE.settle - 0.6, TIMELINE.settle + 0.6)
    m.relations.forEach((r, ri) => {
      relProg[ri] = relProgress(t, appear[r.child], appear[r.parent])
      relH[ri] = Math.max(selS[r.child], selS[r.parent])
      relHead[ri] = pulseHead(t, ri)
    })
    const C = rels.colors
    for (let sgi = 0; sgi < rels.segRel.length; sgi++) {
      const ri = rels.segRel[sgi]
      const prog = relProg[ri]
      const h = relH[ri]
      for (let end = 0; end < 2; end++) {
        const s = rels.segS[sgi * 2 + end]
        const mask = clamp((prog * 1.06 - s) * 14, 0, 1)
        let I = 0
        if (mask > 0) {
          const dh = (relHead[ri] - s) * 6
          const pulse = Math.exp(-dh * dh) * ambient * (0.1 + 0.9 * h)
          const dd = (prog - s) * 9
          const drawHead = prog < 1 ? Math.exp(-dd * dd) * 0.9 : 0
          I = mask * (0.075 * (1 - 0.6 * maxSel * (1 - h)) + 0.62 * h + pulse) + drawHead
        }
        const o = sgi * 6 + end * 3
        C[o] = lerp(COL.teal[0], COL.pale[0], h) * I
        C[o + 1] = lerp(COL.teal[1], COL.pale[1], h) * I
        C[o + 2] = lerp(COL.teal[2], COL.pale[2], h) * I
      }
    }
    rels.buf.needsUpdate = true

    floor.mat.opacity = 0.55 * ph.floor
    haze.rotation.y = t * 0.01

    // ── HUD ──
    let count = 0
    for (const a of appear) if (t >= a) count++
    setText(hud.count, String(count))
    setStyle(hud.hero, 'opacity', ph.hero.toFixed(3))
    setStyle(hud.hint, 'opacity', (0.7 * seg(t, TIMELINE.settle, TIMELINE.settle + 0.8)).toFixed(3))

    SHEET_POSE.forEach((_, i) => {
      sheetPos(i, t, p0).add(v3.set(-(SHEETS[i].length / 2) * (STRIP.w + STRIP.gap), STRIP.h / 2 + 0.08, 0).applyQuaternion(sheetQ[i]))
      const s = proj(p0.x, p0.y, p0.z)
      const leave = seg(t, TIMELINE.flyStart + i * TIMELINE.flySheet - 0.1, TIMELINE.flyStart + i * TIMELINE.flySheet + 0.35)
      placeLabel(hud.sheets[i], s.x, s.y, 0.85 * sheetIn(t, i) * (1 - leave))
    })
    {
      sheetPos(2, t, p0)
      const s = proj(p0.x, p0.y + STRIP.h / 2 + 0.45, p0.z)
      placeLabel(hud.dup, s.x, s.y, ph.dup)
    }
    floor.labelAt.forEach((a, d) => {
      const s = proj(a.x, a.y, a.z)
      placeLabel(hud.domains[d], s.x, s.y, ph.floor)
    })
    for (const tb of m.tables) {
      const i = tb.index
      const live = seg(t, appear[i] + 0.1, appear[i] + 0.6)
      const s = proj(tb.x, tableBaseY(i) - 0.04, tb.z + BLOCK.d / 2 + 0.04)
      placeLabel(hud.labels[i], s.x, s.y, live * (0.42 + 0.5 * relS[i]) * (1 - selS[i]) * (1 - 0.5 * maxSel * (1 - relS[i])))
      const el = hud.panels[i]
      if (selS[i] < 0.002) {
        setStyle(el, 'opacity', '0')
        continue
      }
      const top = tableBaseY(i) + stackHeight(tb.cols.length) * BLOCK.spread
      const left = proj(tb.x, top, tb.z).x > ctx.size.w * 0.6
      const a = proj(tb.x + (left ? -1 : 1) * (BLOCK.w / 2 + 0.14), top, tb.z)
      setData(el, 'side', left ? 'l' : 'r')
      const slide = (1 - selS[i]) * 10
      placeLabel(el, a.x + (left ? -slide : slide), clamp(a.y, 70, ctx.size.h - 40), selS[i])
    }
  }

  // ── 포인터: 히트 박스 레이캐스트 → 호버 / 클릭 고정 ──
  const ray = new T3.Raycaster()
  const ndc = new T3.Vector2()
  const pick = (e: PointerEvent | MouseEvent) => {
    const r = ctx.container.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObject(tables.hit, false)[0]
    const i = hit?.instanceId ?? -1
    return i >= 0 && lastT >= appear[i] ? i : -1
  }
  /** 루프가 돌지 않을 때(reduced-motion · 정지) 상호작용 결과를 한 프레임 그린다. */
  const kick = () => {
    if (performance.now() - lastUpdateAt < 200) return
    update(lastT, 0)
    if (ctx.composer) ctx.composer.render(0)
    else ctx.renderer.render(scene, camera)
  }
  const onMove = (e: PointerEvent) => {
    const i = pick(e)
    sel = hoverTable(sel, i)
    ctx.container.style.cursor = i >= 0 ? 'pointer' : ''
    kick()
  }
  const onLeave = () => {
    sel = hoverTable(sel, -1)
    ctx.container.style.cursor = ''
    kick()
  }
  const onClick = (e: MouseEvent) => {
    sel = clickTable(sel, pick(e))
    kick()
  }
  ctx.container.addEventListener('pointermove', onMove)
  ctx.container.addEventListener('pointerleave', onLeave)
  ctx.container.addEventListener('click', onClick)

  return {
    update,
    resize(w, h) {
      aspect = w / h
      for (const mt of fatMats) mt.resolution.set(w, h)
    },
    dispose() {
      ctx.container.removeEventListener('pointermove', onMove)
      ctx.container.removeEventListener('pointerleave', onLeave)
      ctx.container.removeEventListener('click', onClick)
      ctx.container.style.cursor = ''
      stripTex.dispose()
      dot.dispose()
      envRT.dispose()
      scene.environment = null
      scene.fog = null
    },
  }
}
