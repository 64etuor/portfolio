// x-mrp — 시간 바닥 한 프레임 그리기: 표시 상태(disp) + 드러남(reveal)을 받아 인스턴스 행렬 · 색을 쓴다.
// 상태 보간 · 시각 계산은 runtime 몫. 여기는 그 값을 좌표와 밝기로 옮기기만 한다.

import type * as THREE_NS from 'three'
import type { Three } from '../_host/three/types'
import { clamp, lerp } from '../_host/math'
import { CELL, COL, PILLAR, ROWS, TODAY_X, xOf, xRel, zOf, type Beams, type Floor, type Grid, type Pillars } from './build'
import { ITEMS, MPS_MAX, WEEKS } from './data'
import { SCALE } from './model'

/** 표시 상태 — 품목 × 주 슬롯(오더는 입고 주 슬롯에 산다) */
export interface Disp {
  poh: Float32Array
  q: Float32Array
  net: Float32Array
  vis: Float32Array
  /** 발주 주(실수, -1 = PD) */
  rel: Float32Array
  late: Float32Array
  exp: Float32Array
  mps: Float32Array
  sel: Float32Array
}

export const newDisp = (): Disp => {
  const n = ROWS * WEEKS
  const f = (k: number) => new Float32Array(k)
  return { poh: f(n), q: f(n), net: f(n), vis: f(n), rel: f(n), late: f(n), exp: f(n), mps: f(WEEKS), sel: f(WEEKS) }
}

/** 한 프레임 드러남 — 슬롯별(0..1) 재고 · 오더 솟음 · 핀 미끄럼 */
export interface Reveal {
  floor: number
  labels: number
  stock: Float32Array
  grow: Float32Array
  slide: Float32Array
  mps: Float32Array
  /** 행 밝기(초점 밖 행은 물러난다) */
  row: Float32Array
  /** 레코드 패널이 보고 있는 행 — 안전재고 선을 그 행만 또렷이 */
  focus: number
  /** 슬롯 강조(페깅에 걸린 오더) 0..1 · 강조 색(0 = 빨강, 1 = 청록) */
  hot: Float32Array
  hotOk: number
  pulse: number
}

export const newReveal = (): Reveal => {
  const n = ROWS * WEEKS
  return {
    floor: 0,
    labels: 0,
    stock: new Float32Array(n),
    grow: new Float32Array(n),
    slide: new Float32Array(n),
    mps: new Float32Array(WEEKS),
    row: new Float32Array(ROWS),
    focus: 0,
    hot: new Float32Array(n),
    hotOk: 0,
    pulse: 1,
  }
}

/** 수량 → 행 높이 */
const hOf = (i: number, v: number) => (clamp(v, 0, SCALE[i] * 1.3) / SCALE[i]) * CELL.h
/** 로트 타일 수(L4L 은 1) */
const tilesOf = (i: number, q: number) => (ITEMS[i].min > 0 ? q / ITEMS[i].mult : q > 0 ? 1 : 0)
/** 브래킷 줄(같은 주에 발주가 겹쳐도 보이게 입고 주로 엇갈림) */
const brOff = (w: number) => (w % 2) * 0.05
/** 핀 높이 */
const PIN_Y = 0.15

export function floorPainter(THREE: Three, floor: Floor, grid: Grid, pillars: Pillars, beams: Beams) {
  const m4 = new THREE.Matrix4()
  const v3 = new THREE.Vector3()
  const s3 = new THREE.Vector3()
  const q0 = new THREE.Quaternion()
  const col = new THREE.Color()
  const c = {
    stock: new THREE.Color(COL.blue),
    pale: new THREE.Color(COL.pale),
    buy: new THREE.Color(COL.teal),
    make: new THREE.Color(COL.make),
    red: new THREE.Color(COL.red),
    amber: new THREE.Color(COL.amber),
    exp: new THREE.Color(COL.exp),
    ss: new THREE.Color(COL.ss),
    white: new THREE.Color(0xffffff),
  }
  const hide = (im: THREE_NS.InstancedMesh, k: number) => im.setMatrixAt(k, m4.makeScale(0, 0, 0))
  const put = (im: THREE_NS.InstancedMesh, k: number, x: number, y: number, z: number, sx: number, sy: number, sz: number) =>
    im.setMatrixAt(k, m4.compose(v3.set(x, y, z), q0, s3.set(sx, sy, sz)))
  const paint = (im: THREE_NS.InstancedMesh, k: number, base: THREE_NS.Color, gain: number) => im.setColorAt(k, col.copy(base).multiplyScalar(gain))
  /** 오더 색 — 구매 · 생산 → 지연이면 빨강, 대체 리드타임이면 맑은 호박 */
  const orderCol = (i: number, late: number, exp: number) =>
    col
      .copy(ITEMS[i].buy ? c.buy : c.make)
      .lerp(c.exp, exp)
      .lerp(c.red, late)

  function paintFloor(d: Disp, r: Reveal) {
    const f = r.floor
    floor.lanes.forEach((m, i) => (m.material.opacity = (i % 2 ? 0.05 : 0.02) * f * r.row[i]))
    floor.grid.material.opacity = 0.08 * f
    floor.curtain.material.opacity = 0.16 * r.labels
    floor.todayLine.material.opacity = 0.85 * r.labels
    let anyLate = 0
    for (let k = 0; k < d.late.length; k++) anyLate = Math.max(anyLate, d.late[k] * d.vis[k] * r.slide[k])
    floor.pd.material.opacity = (0.05 + 0.2 * anyLate * r.pulse) * f

    // MPS 기둥
    for (let w = 0; w < WEEKS; w++) {
      const p = r.mps[w] * f
      const h = Math.max(0.002, (d.mps[w] / MPS_MAX) * PILLAR.h * p)
      const body = pillars.bodies[w]
      body.scale.set(PILLAR.w, h, PILLAR.d)
      body.material.opacity = (0.12 + 0.3 * d.sel[w]) * p
      body.material.emissiveIntensity = 0.12 + 0.45 * d.sel[w]
      pillars.caps[w].position.y = h
      pillars.caps[w].material.opacity = (0.3 + 0.6 * d.sel[w]) * p
    }

    for (let i = 0; i < ROWS; i++) {
      const it = ITEMS[i]
      const z = zOf(i)
      const dim = r.row[i]
      // ── 안전재고: 행마다 한 줄, 스윕을 따라 자란다 — 보고 있는 행만 또렷이 ──
      let sweep = 0
      for (let w = 0; w < WEEKS; w++) sweep += r.stock[i * WEEKS + w]
      sweep = (sweep / WEEKS) * f
      if (it.ss <= 0 || sweep < 0.002) hide(grid.ss, i)
      else {
        const len = sweep * WEEKS * (xOf(1) - xOf(0))
        put(grid.ss, i, xOf(0) - (xOf(1) - xOf(0)) / 2 + len / 2, hOf(i, it.ss), z + CELL.stockZ, len, 0.006, 0.014)
        paint(grid.ss, i, c.ss, (i === r.focus ? 0.55 : 0.16) * dim)
      }
      for (let w = 0; w < WEEKS; w++) {
        const k = i * WEEKS + w
        const x = xOf(w)
        // ── 예상재고: 뒤쪽 몸통 + 수위선 ──
        const sp = r.stock[k] * f
        const h = hOf(i, d.poh[k]) * sp
        if (sp < 0.002) {
          hide(grid.stock, k)
          hide(grid.level, k)
        } else {
          put(grid.stock, k, x, h / 2, z + CELL.stockZ, CELL.stockW, Math.max(0.002, h), CELL.stockD)
          paint(grid.stock, k, c.stock, 0.04 * dim * sp)
          put(grid.level, k, x, h, z + CELL.stockZ, CELL.stockW, 0.008, 0.02)
          paint(grid.level, k, c.pale, 0.5 * dim * sp)
        }

        // ── 계획오더: 입고 주의 로트 타일 · 순소요선 · 리드타임 브래킷 · 발주 핀 ──
        const g = r.grow[k] * d.vis[k] * f
        const tiles = tilesOf(i, d.q[k])
        const unitH = it.min > 0 ? hOf(i, it.mult) : hOf(i, d.q[k])
        const hot = r.hot[k]
        for (let j = 0; j < CELL.maxTiles; j++) {
          const tk = k * CELL.maxTiles + j
          const part = clamp(tiles - j, 0, 1)
          if (g < 0.002 || part <= 0) {
            hide(grid.tiles, tk)
            continue
          }
          const th = Math.max(0.002, (unitH * part - CELL.gap) * g)
          put(grid.tiles, tk, x, (j * unitH + CELL.gap / 2) * g + th / 2, z + CELL.ordZ, CELL.ordW, th, CELL.ordD)
          orderCol(i, d.late[k] * r.slide[k], d.exp[k])
          // 페깅 강조 — 해결되면 대체 리드타임 칸은 호박 그대로(청록과 섞으면 흙빛이 된다)
          if (hot > 0) col.lerp(r.hotOk > 0.5 ? (d.exp[k] > 0.5 ? c.exp : c.buy) : c.red, hot * 0.6)
          grid.tiles.setColorAt(tk, col.multiplyScalar((0.2 + 0.3 * hot + 0.45 * d.exp[k]) * (0.3 + 0.7 * dim)))
        }
        const lotted = it.min > 0 && d.q[k] - d.net[k] > 1
        if (g < 0.002 || !lotted) hide(grid.netLine, k)
        else {
          put(grid.netLine, k, x, hOf(i, d.net[k]) * g, z + CELL.ordZ + CELL.ordD / 2 + 0.004, CELL.ordW + 0.05, 0.007, 0.01)
          paint(grid.netLine, k, c.white, 0.75 * dim * g)
        }

        const sl = r.slide[k]
        if (g < 0.002) {
          hide(grid.bracket, k)
          hide(grid.pins, k)
          hide(grid.stems, k)
          continue
        }
        const xr = x
        const xp = lerp(xr, xRel(d.rel[k]), sl)
        // 핀이 오늘 선을 넘는 순간부터 붉어진다
        const late = d.late[k] * clamp((TODAY_X + 0.05 - xp) / 0.12, 0, 1)
        const bz = z + CELL.brZ + brOff(w)
        const len = Math.max(0.001, xr - xp)
        put(grid.bracket, k, xp + len / 2, 0.005, bz, len, 1, CELL.brD)
        orderCol(i, late, d.exp[k])
        grid.bracket.setColorAt(k, col.multiplyScalar((0.32 + 0.5 * late * r.pulse + 0.4 * hot) * dim * g))
        const pg = g * clamp(sl * 3, 0, 1)
        put(grid.pins, k, xp, PIN_Y, bz, pg, pg, pg)
        orderCol(i, late, d.exp[k])
        grid.pins.setColorAt(k, col.multiplyScalar((0.6 + 0.7 * late * r.pulse) * dim * pg))
        put(grid.stems, k, xp, PIN_Y / 2, bz, 0.018 * pg, PIN_Y, 0.018 * pg)
        grid.stems.setColorAt(k, col.multiplyScalar(0.5))
      }
    }
    for (const im of [grid.stock, grid.level, grid.ss, grid.tiles, grid.netLine, grid.bracket, grid.pins, grid.stems]) {
      im.instanceMatrix.needsUpdate = true
      if (im.instanceColor) im.instanceColor.needsUpdate = true
    }
  }

  /** 빔 — 진행 k(0..1, 머리 위치) · 잦아듦 fade 로 꼭짓점 밝기를 칠한다 */
  const SEG = beams.colors.count / 2 / beams.beams.length
  function paintBeams(k: Float32Array, fade: Float32Array, gain: number) {
    const arr = beams.colors.array as Float32Array
    beams.beams.forEach((b, bi) => {
      const base = b.from < 0 ? c.pale : ITEMS[b.from].buy ? c.buy : c.make
      const kk = k[bi]
      const a = (1 - fade[bi]) * gain
      for (let s = 0; s <= SEG * 2 - 1; s++) {
        const seg = s >> 1
        const pos = (seg + (s & 1)) / SEG
        let br = 0
        if (a > 0.001 && kk > 0 && pos <= kk + 1e-4) br = (0.18 + 0.82 * Math.exp(-(kk - pos) * 7)) * a
        const o = (bi * SEG * 2 + s) * 3
        arr[o] = base.r * br
        arr[o + 1] = base.g * br
        arr[o + 2] = base.b * br
      }
    })
    beams.colors.needsUpdate = true
  }

  return { paintFloor, paintBeams }
}

/** 오더 꼭대기 높이(라벨 · 페깅 시작점) */
export const stackTop = (i: number, q: number) => (ITEMS[i].min > 0 ? Math.ceil(q / ITEMS[i].mult - 1e-6) * hOf(i, ITEMS[i].mult) : hOf(i, q))
