// 창고물류 이관 — 순수 계산: 랙 칸 좌표, 상자 배치·경로, 블렌드(개선 전↔후) 리듀서, 창고별 재고 집계.
// three.js · DOM · 시계 없음(시간은 인자로만 받는다).

import { smooth01 } from '../_host/math'
import { mulberry32 } from '../_host/random'
import { seg } from '../_host/three/helpers'
import {
  BELT_Y,
  BOX,
  COLS,
  CONV_X0,
  CONV_X1,
  CONV_Z,
  FLOOR_BASE,
  LEVELS,
  MFG_X,
  MOVE_SPAN,
  PITCH_X,
  PITCH_Y,
  ROW_Z,
  SALES_BEFORE,
  SALES_X,
  SHELF_Y0,
  SHIP_X,
  STOCK,
  ZONE,
  type Crate,
  type Place,
  type V3,
} from './data'

export const shelfY = (lvl: number) => SHELF_Y0 + lvl * PITCH_Y
export const beltTop = () => BELT_Y + BOX.h / 2 + 0.02

/** 랙 칸 중심(상자 중심). row 0 = 뒤, 1 = 앞. */
export function slot(cx: number, col: number, lvl: number, row: number): V3 {
  return [cx + (col - (COLS - 1) / 2) * PITCH_X, shelfY(lvl) + 0.02 + BOX.h / 2, ROW_Z[row]]
}

/** 출발지 → 컨베이어 → 목적지 경유점. 랙에서는 앞으로 빼고, 바닥에서는 들어 올린다. */
function pathFor(c: Pick<Crate, 'from' | 'to' | 'fromAt' | 'toAt'>): V3[] {
  const [fx, fy, fz] = c.from
  const [tx, ty, tz] = c.to
  const belt = beltTop()
  const pts: V3[] = [c.from]
  if (c.fromAt === 'mfg') {
    pts.push([fx, fy, 1.0])
    pts.push([Math.min(fx, CONV_X0 - 0.2), belt, CONV_Z])
    pts.push([CONV_X0 + 0.1, belt, CONV_Z])
  } else {
    // 바닥 적치: 들어 올려 바로 앞 벨트 위에 내려놓는다(흐름 방향을 거스르지 않게).
    const bx = Math.max(CONV_X0 + 0.1, Math.min(fx, CONV_X1 - 0.4))
    pts.push([fx, Math.max(fy, belt) + 0.18, fz])
    pts.push([bx, belt + 0.18, CONV_Z])
    pts.push([bx, belt, CONV_Z])
  }
  pts.push([CONV_X1, belt, CONV_Z])
  if (c.toAt === 'sales') {
    pts.push([tx, belt, CONV_Z])
    pts.push([tx, ty, 1.0])
  }
  pts.push([tx, ty, tz])
  return pts
}

function lensOf(path: V3[]) {
  const lens = [0]
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1]
    const b = path[i]
    lens.push(lens[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]))
  }
  return lens
}

/**
 * 개선 전: 제조창고 34 + 바닥 적치 12 + 영업창고 4 = 50
 * 개선 후: 제조창고 22 + 영업창고 21 = 43, 7 은 출하로 빠진다.
 */
export function buildCrates(): Crate[] {
  const rnd = mulberry32(20230301)
  const crates: Crate[] = []
  const stay = (at: Place, p: V3) => crates.push({ from: p, to: p, fromAt: at, toAt: at, yaw: 0, start: -1, path: [p], lens: [0] })

  // 제조창고: 0~1단(20) + 2단 앞줄 2 칸은 그대로. 2단 나머지 8 + 3단 4 는 과잉 → 이관.
  const mfgMovers: V3[] = []
  for (let lvl = 0; lvl < LEVELS; lvl++)
    for (let col = 0; col < COLS; col++)
      for (let row = 0; row < 2; row++) {
        const p = slot(MFG_X, col, lvl, row)
        if (lvl < 2 || (lvl === 2 && row === 0 && col < 2)) stay('mfg', p)
        else if (lvl === 2 || (lvl === 3 && ((col % 2 === 0 && row === 1) || (col === 1 && row === 0)))) mfgMovers.push(p)
      }

  // 앞줄부터 뺀다(뒷줄이 앞 칸을 뚫고 나오지 않게).
  mfgMovers.sort((a, b) => b[2] - a[2] || b[1] - a[1] || a[0] - b[0])

  // 바닥 적치 — 면책 구역 자리에 어지럽게 1~2단.
  const floor: V3[] = []
  for (let i = 0; i < STOCK.before.floor; i++) {
    const base = i >= FLOOR_BASE ? floor[(i - FLOOR_BASE) * 2 + 1] : null
    const x = base ? base[0] + (rnd() - 0.5) * 0.1 : ZONE.x0 + 0.12 + i * 0.53 + (rnd() - 0.5) * 0.1
    const z = base ? base[2] + (rnd() - 0.5) * 0.1 : ZONE.z0 + 0.3 + rnd() * 0.55
    floor.push([x, BOX.h / 2 + (base ? BOX.h + 0.01 : 0), z])
  }

  // 영업창고: 개선 전 0단 4 칸(부족), 개선 후 0~1단 20 + 2단 1 = 21.
  const before = new Set<string>(SALES_BEFORE)
  const targets: V3[] = []
  for (let lvl = 0; lvl < 3; lvl++)
    for (let col = 0; col < COLS; col++)
      for (let row = 0; row < 2; row++) {
        const p = slot(SALES_X, col, lvl, row)
        if (before.has(`${col}-${lvl}-${row}`)) stay('sales', p)
        else if (lvl < 2 || (lvl === 2 && col === 2 && row === 1)) targets.push(p)
      }
  // 아래 단 · 뒷줄부터 채운다(앞줄이 뒤를 가리지 않게).
  targets.sort((a, b) => a[1] - b[1] || a[2] - b[2] || a[0] - b[0])

  // 이관 순서: 바닥 적치 → 제조 과잉. 3번째마다 출하.
  // 오른쪽 더미부터 벨트에 올린다 — 뒤에 오른 상자가 앞 상자를 추월하지 않게. 같은 더미는 위 단 먼저.
  const colOf = (i: number) => (i < FLOOR_BASE ? i : (i - FLOOR_BASE) * 2 + 1)
  const piled = floor
    .map((p, i) => ({ p, c: colOf(i) }))
    .sort((a, b) => b.c - a.c || b.p[1] - a.p[1])
    .map((f) => f.p)
  const sources = [...piled.map((p) => ({ p, at: 'floor' as Place, yaw: (rnd() - 0.5) * 0.7 })), ...mfgMovers.map((p) => ({ p, at: 'mfg' as Place, yaw: 0 }))]
  let ti = 0
  let shipped = 0
  sources.forEach((s, i) => {
    const ship = i % 3 === 2 && shipped < STOCK.after.shipped
    if (ship) shipped++
    const to: V3 = ship ? [SHIP_X, beltTop(), CONV_Z] : targets[ti++]
    const c = { from: s.p, to, fromAt: s.at, toAt: (ship ? 'ship' : 'sales') as Place }
    const path = pathFor(c)
    crates.push({ ...c, yaw: s.yaw, start: (i / (sources.length - 1)) * (1 - MOVE_SPAN), path, lens: lensOf(path) })
  })
  return crates
}

/** 블렌드 p(0 = 개선 전, 1 = 개선 후)에서 상자의 경로 진행도 0..1. */
export const crateU = (c: Crate, p: number) => (c.start < 0 ? 0 : smooth01(seg(p, c.start, c.start + MOVE_SPAN)))

export type Pos = { x: number; y: number; z: number }

/** 경로 위 위치(u: 0..1, 길이 기준). */
export function along(c: Crate, u: number, out: Pos): Pos {
  const total = c.lens[c.lens.length - 1]
  const at = u <= 0 || total <= 0 ? c.from : u >= 1 ? c.to : null
  if (at) {
    out.x = at[0]
    out.y = at[1]
    out.z = at[2]
    return out
  }
  const d = u * total
  let i = 1
  while (i < c.lens.length - 1 && c.lens[i] < d) i++
  const a = c.path[i - 1]
  const b = c.path[i]
  const k = (d - c.lens[i - 1]) / Math.max(1e-6, c.lens[i] - c.lens[i - 1])
  out.x = a[0] + (b[0] - a[0]) * k
  out.y = a[1] + (b[1] - a[1]) * k
  out.z = a[2] + (b[2] - a[2]) * k
  return out
}

/** 창고별 재고(바닥 적치는 제조 재고). 경로 중간(컨베이어 위)은 어느 쪽에도 세지 않는다. */
export function countStock(crates: readonly Crate[], p: number) {
  let mfg = 0
  let sales = 0
  for (const c of crates) {
    const u = crateU(c, p)
    const at = u < 0.25 ? c.fromAt : u > 0.8 ? c.toAt : null
    if (at === 'mfg' || at === 'floor') mfg++
    else if (at === 'sales') sales++
  }
  return { mfg, sales }
}

// ── 개선 전/후 전환 리듀서 ──

export type Blend = {
  /** null = 사용자 입력 전(자동 타임라인). */
  target: 0 | 1 | null
  from: number
  at: number
  dur: number
}

export const initialBlend = (): Blend => ({ target: null, from: 0, at: 0, dur: 0 })

/** 전체 전환(0↔1) 소요 시간(초). */
export const BLEND_DUR = 2.6

/** 현재 블렌드 값. auto = 자동 타임라인 값. */
export const blendAt = (b: Blend, auto: number, t: number) => (b.target === null ? auto : b.dur <= 0 ? b.target : b.from + (b.target - b.from) * seg(t, b.at, b.at + b.dur))

/** 전환 요청 — 지금 값에서 출발. instant 면 즉시(감속 모션 설정). */
export function requestBlend(b: Blend, target: 0 | 1, current: number, t: number, instant: boolean): Blend {
  if (b.target === target && b.target !== null) return b
  return { target, from: current, at: t, dur: instant ? 0 : BLEND_DUR * Math.abs(target - current) }
}
