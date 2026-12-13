// 국기 천의 동역학 — DOM 없이 도는 순수 계산(브라우저 · 빌드 스크립트가 함께 쓴다).
// 위치 기반 동역학(PBD): 깃대를 따라 꿴 쪽(u = 0)은 깃대에 묶이고, 나머지는 무게대로 늘어진다. 실 · 대각 · 굽힘을 거리
// 조건으로 잡고, 늘어짐은 깃대에서의 거리 한도(LRA)로 막는다. 바람은 천의 면에 수직으로 미는 힘(면과 바람이 이루는 각만큼)으로 준다.
// 감기: 깃대를 돌려 감듯 깃대 쪽부터 나선으로 감긴다 — 감긴 데까지만 잡고 나머지는 계속 늘어진다.
//
// 가만히 늘어진 모양(rest)은 무게만으로 오래 가라앉혀야 나온다 — 첫 화면에서 그 계산을 하지 않도록
// scripts/gen-flag-drape.ts 가 미리 구해 flagDrape.ts 에 싣는다. 아래 치수 · 계산을 바꾸면 그 스크립트를 다시 돌린다
// (DRAPE_KEY 가 어긋나면 브라우저가 그 자리에서 나눠 구한다 — 틀리진 않고 느릴 뿐).

import * as THREE from 'three'

export type FlagId = 'ko' | 'en'

/** 기의 세로(cm) — 깃대를 따라 꿰는 쪽. 깃대 길이의 4할 남짓(집에 다는 국기 60cm · 깃대 150cm 의 비례) */
export const FLAG_H = 30
/** 깃대: 길이 · 반지름 · 수평에서 든 각(국기꽂이의 45° 남짓) · 벽의 법선에서 오른쪽으로 돈 각 */
export const POLE_L = 68
export const POLE_R = 1.05
export const POLE_ELEV = 0.74
export const POLE_YAW = 0.98
/** 꼭지 밑에서 천의 위 모서리까지(cm) */
const HOIST_FROM_TIP = 2.2
/** 가로세로비 — 성조기 1.9 : 1(규정), 태극기 3 : 2 */
export const RATIO: Record<FlagId, number> = { en: 1.9, ko: 1.5 }
export const SEG_X = 28
export const SEG_Y = 18
/** 바람 — 천 면에 수직인 몫 · 나란한 몫의 끌림(1/s) */
const DRAG_N = 7
const DRAG_T = 0.6
/** 늘어뜨리기 — 걸음 수 · 걸음 · 감쇠 · 반복 */
export const SETTLE = { steps: 120, h: 1 / 60, damp: 0.9, iters: 6 }
/** 꽂이 통의 자리(벽판 앞) */
export const POLE_BASE = new THREE.Vector3(0, 0, 1.2)

export const NX = SEG_X + 1
export const NY = SEG_Y + 1
export const N = NX * NY
/** 고정 시간 걸음(초) · 한 걸음의 반복 */
export const H_STEP = 1 / 60
const ITER = 6
const GRAVITY = 981
/** 벽(z = 0) 앞으로 천이 떨어져 있어야 할 거리 */
const WALL_GAP = 0.45

/** 미리 구한 모양이 맞는 치수 · 계산인지 — 바꾸면 이 문자열도 바뀐다(계산 자체를 바꿨으면 끝의 판 번호를 올린다) */
export const DRAPE_KEY = [
  FLAG_H,
  POLE_L,
  POLE_R,
  POLE_ELEV,
  POLE_YAW,
  HOIST_FROM_TIP,
  RATIO.ko,
  RATIO.en,
  SEG_X,
  SEG_Y,
  WALL_GAP,
  SETTLE.steps,
  SETTLE.h,
  SETTLE.damp,
  SETTLE.iters,
  'v1',
].join('|')

/** 깃대 방향(벽에서 앞 · 오른쪽 위로) · 천이 늘어지는 쪽(깃대에 수직이면서 가장 아래) · 천의 앞면 */
export const POLE_DIR = new THREE.Vector3(Math.cos(POLE_ELEV) * Math.sin(POLE_YAW), Math.sin(POLE_ELEV), Math.cos(POLE_ELEV) * Math.cos(POLE_YAW))
export const FLY = new THREE.Vector3(0, -1, 0).addScaledVector(POLE_DIR, Math.sin(POLE_ELEV)).normalize()
export const FACE = new THREE.Vector3().crossVectors(FLY, POLE_DIR).normalize()

export type Cloth = ReturnType<typeof createCloth>

export function createCloth() {
  const dir = POLE_DIR
  const fly = FLY
  const face = FACE
  // ── 입자 ─────────────────────────────────────────────
  // i = iy * NX + ix — PlaneGeometry 의 정점 순서와 같다(iy = 0 이 위 = 꼭지 쪽, ix = 0 이 깃대 쪽)
  const p = new Float32Array(N * 3)
  const q = new Float32Array(N * 3) // 앞 걸음의 자리
  const pinned = new Uint8Array(N)
  /** 깃대의 축 위, 각 줄(iy)의 높이 — 천의 깃대 쪽 변이 꿰인 자리 */
  const axisAt = (iy: number, out: THREE.Vector3) => out.copy(POLE_BASE).addScaledVector(dir, POLE_L - HOIST_FROM_TIP - (iy / SEG_Y) * FLAG_H)
  const pinAt = (iy: number, out: THREE.Vector3) => axisAt(iy, out).addScaledVector(fly, POLE_R + 0.25)

  let W = FLAG_H * RATIO.ko
  // 거리 조건 — 두 입자 · 길이 · 굳기
  const MAX_E = N * 6
  const ea = new Uint16Array(MAX_E)
  const eb = new Uint16Array(MAX_E)
  const el = new Float32Array(MAX_E)
  const ek = new Float32Array(MAX_E)
  let ne = 0
  /** 각 입자가 깃대(같은 줄의 고정점)에서 떨어질 수 있는 최대 거리 */
  const reach = new Float32Array(N)
  function buildEdges() {
    const dx = W / SEG_X
    const dy = FLAG_H / SEG_Y
    const dd = Math.hypot(dx, dy)
    ne = 0
    const add = (a: number, b: number, len: number, k: number) => {
      ea[ne] = a
      eb[ne] = b
      el[ne] = len
      ek[ne] = k
      ne++
    }
    for (let iy = 0; iy < NY; iy++)
      for (let ix = 0; ix < NX; ix++) {
        const i = iy * NX + ix
        if (ix + 1 < NX) add(i, i + 1, dx, 1)
        if (iy + 1 < NY) add(i, i + NX, dy, 1)
        if (ix + 1 < NX && iy + 1 < NY) {
          add(i, i + NX + 1, dd, 0.7)
          add(i + 1, i + NX, dd, 0.7)
        }
        if (ix + 2 < NX) add(i, i + 2, dx * 2, 0.1)
        if (iy + 2 < NY) add(i, i + NX * 2, dy * 2, 0.1)
        reach[i] = ix * dx
      }
  }

  const tmp = new THREE.Vector3()
  const tmp2 = new THREE.Vector3()
  /** 처음 놓는 자리 — 깃대에 수직으로 편다(여기서 무게로 늘어뜨린다) */
  function layFlat() {
    for (let iy = 0; iy < NY; iy++) {
      pinAt(iy, tmp)
      for (let ix = 0; ix < NX; ix++) {
        const i = (iy * NX + ix) * 3
        tmp2.copy(tmp).addScaledVector(fly, (ix / SEG_X) * W)
        p[i] = q[i] = tmp2.x
        p[i + 1] = q[i + 1] = tmp2.y
        p[i + 2] = q[i + 2] = tmp2.z
      }
    }
  }

  // 바람 — 깃대가 뻗은 수평 쪽(천이 펴질 쪽)으로, 세기는 겹친 사인으로 일렁인다
  const windDir = new THREE.Vector3(dir.x, 0, dir.z)
    .normalize()
    .add(new THREE.Vector3(0.35, 0.12, 0))
    .normalize()
  let wind = 0
  let time = 0
  const nrm = new Float32Array(N * 3)

  /** 각 입자의 면 방향(격자의 이웃 차로) — 바람의 힘에 쓴다 */
  function normals() {
    for (let iy = 0; iy < NY; iy++)
      for (let ix = 0; ix < NX; ix++) {
        const i = iy * NX + ix
        const l = (iy * NX + Math.max(0, ix - 1)) * 3
        const r = (iy * NX + Math.min(SEG_X, ix + 1)) * 3
        const u = (Math.max(0, iy - 1) * NX + ix) * 3
        const d = (Math.min(SEG_Y, iy + 1) * NX + ix) * 3
        const ax = p[r] - p[l]
        const ay = p[r + 1] - p[l + 1]
        const az = p[r + 2] - p[l + 2]
        const bx = p[d] - p[u]
        const by = p[d + 1] - p[u + 1]
        const bz = p[d + 2] - p[u + 2]
        let nx = ay * bz - az * by
        let ny = az * bx - ax * bz
        let nz = ax * by - ay * bx
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1
        nx /= len
        ny /= len
        nz /= len
        nrm[i * 3] = nx
        nrm[i * 3 + 1] = ny
        nrm[i * 3 + 2] = nz
      }
  }

  /** 한 걸음 — damp: 속도에 곱할 값(1 = 감쇠 없음) */
  function stepSim(h: number, damp: number, iters = ITER) {
    const h2 = h * h
    const blowing = wind > 0.002
    if (blowing) normals()
    for (let i = 0; i < N; i++) {
      if (pinned[i]) continue
      const k = i * 3
      const vx = (p[k] - q[k]) * damp
      const vy = (p[k + 1] - q[k + 1]) * damp
      const vz = (p[k + 2] - q[k + 2]) * damp
      let ax = 0
      let ay = -GRAVITY
      let az = 0
      if (blowing) {
        const ix = i % NX
        const iy = (i / NX) | 0
        // 돌풍 — 끝 쪽으로 흐르는 물결 · 느린 숨
        const g = wind * (1 + 0.32 * Math.sin(time * 1.7 - ix * 0.33 + iy * 0.12) + 0.18 * Math.sin(time * 4.3 - ix * 0.71) + 0.12 * Math.sin(time * 0.6 + 1.1))
        const wx = windDir.x * g - vx / h
        const wy = windDir.y * g - vy / h
        const wz = windDir.z * g - vz / h
        const dn = (wx * nrm[k] + wy * nrm[k + 1] + wz * nrm[k + 2]) * DRAG_N
        ax += nrm[k] * dn + wx * DRAG_T
        ay += nrm[k + 1] * dn + wy * DRAG_T
        az += nrm[k + 2] * dn + wz * DRAG_T
      }
      q[k] = p[k]
      q[k + 1] = p[k + 1]
      q[k + 2] = p[k + 2]
      p[k] += vx + ax * h2
      p[k + 1] += vy + ay * h2
      p[k + 2] += vz + az * h2
    }
    for (let it = 0; it < iters; it++) {
      for (let j = 0; j < ne; j++) {
        const wa = pinned[ea[j]] ? 0 : 1
        const wb = pinned[eb[j]] ? 0 : 1
        const ws = wa + wb
        if (!ws) continue
        const a = ea[j] * 3
        const b = eb[j] * 3
        const dx = p[b] - p[a]
        const dy = p[b + 1] - p[a + 1]
        const dz = p[b + 2] - p[a + 2]
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6
        const c = ((d - el[j]) / d / ws) * ek[j]
        p[a] += dx * c * wa
        p[a + 1] += dy * c * wa
        p[a + 2] += dz * c * wa
        p[b] -= dx * c * wb
        p[b + 1] -= dy * c * wb
        p[b + 2] -= dz * c * wb
      }
      // 늘어짐 한도 · 벽
      for (let iy = 0; iy < NY; iy++) {
        const o = iy * NX * 3
        const ox = p[o]
        const oy = p[o + 1]
        const oz = p[o + 2]
        for (let ix = 1; ix < NX; ix++) {
          const i = iy * NX + ix
          if (pinned[i]) continue
          const k = i * 3
          const dx = p[k] - ox
          const dy = p[k + 1] - oy
          const dz = p[k + 2] - oz
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz)
          const m = reach[i]
          if (d > m) {
            const s = m / d
            p[k] = ox + dx * s
            p[k + 1] = oy + dy * s
            p[k + 2] = oz + dz * s
          }
          if (p[k + 2] < WALL_GAP) p[k + 2] = WALL_GAP
        }
      }
    }
  }

  // ── 감고 풀기 — 깃대를 돌려 감듯, 깃대 쪽부터 나선으로 감긴다. 감긴 데까지만 잡고 나머지는 계속 늘어진다 ──
  /** 감긴 길이(깃대 쪽 변에서부터, cm) */
  let wrapped = 0
  const ROLL_R0 = POLE_R + 0.25
  const ROLL_C = 0.16 / (Math.PI * 2) // 한 바퀴에 천 두께만큼 굵어진다
  function wrapTargets() {
    const dx = W / SEG_X
    for (let ix = 0; ix < NX; ix++) {
      const s = ix * dx
      const on = s <= wrapped + 1e-6
      for (let iy = 0; iy < NY; iy++) {
        const i = iy * NX + ix
        if (ix === 0) {
          pinned[i] = 1
        } else if (!on) {
          if (pinned[i]) {
            // 풀려난 자리 — 지금 자리에서 멈춘 채로 떨어진다
            pinned[i] = 0
            const k = i * 3
            q[k] = p[k]
            q[k + 1] = p[k + 1]
            q[k + 2] = p[k + 2]
          }
          continue
        } else pinned[i] = 1
        // 나선: r(θ) = R0 + Cθ, 호의 길이 s ≈ R0θ + Cθ²/2
        const th = (-ROLL_R0 + Math.sqrt(ROLL_R0 * ROLL_R0 + 2 * ROLL_C * s)) / ROLL_C
        const r = ROLL_R0 + ROLL_C * th
        axisAt(iy, tmp)
          .addScaledVector(fly, Math.cos(th) * r)
          .addScaledVector(face, Math.sin(th) * r)
        const k = i * 3
        q[k] = p[k]
        q[k + 1] = p[k + 1]
        q[k + 2] = p[k + 2]
        p[k] = tmp.x
        p[k + 1] = tmp.y
        p[k + 2] = tmp.z
      }
    }
    // 깃대 쪽 변
    for (let iy = 0; iy < NY; iy++) {
      pinAt(iy, tmp)
      const k = iy * NX * 3
      p[k] = q[k] = tmp.x
      p[k + 1] = q[k + 1] = tmp.y
      p[k + 2] = q[k + 2] = tmp.z
    }
  }

  /** 깃대 쪽 변만 잡는다(감긴 데 없음) */
  function release() {
    wrapped = 0
    for (let i = 0; i < N; i++) pinned[i] = i % NX === 0 ? 1 : 0
  }

  return {
    p,
    q,
    get W() {
      return W
    },
    get wrapped() {
      return wrapped
    },
    set wrapped(v: number) {
      wrapped = v
    },
    get wind() {
      return wind
    },
    set wind(v: number) {
      wind = v
    },
    get time() {
      return time
    },
    set time(v: number) {
      time = v
    },
    /** 기를 바꾼다(가로 길이 · 거리 조건) — 자리는 그대로 */
    resize(id: FlagId) {
      W = FLAG_H * RATIO[id]
      buildEdges()
    },
    release,
    layFlat,
    step: stepSim,
    wrapTargets,
    /** 무게만으로 n 걸음 */
    settleSteps(n: number) {
      const w0 = wind
      wind = 0
      for (let s = 0; s < n; s++) stepSim(SETTLE.h, SETTLE.damp, SETTLE.iters)
      wind = w0
    },
  }
}
