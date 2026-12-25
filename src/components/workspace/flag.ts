// 벽걸이 국기 꽂이 — 방의 언어 스위치. 한국어면 태극기, English 면 성조기가 걸려 있다.
// 창 오른쪽 위 벽의 놋쇠 꽂이(45° 남짓)에서 나무 깃대가 방 쪽 오른쪽 위로 뻗고, 기는 깃대에 꿰인 채 무게대로 늘어진다.
// 천: 바탕 그림에 올 · 시접 박음질 · 깃대 쪽 흰 띠와 놋쇠 고리를 얹고, 평직 결의 노멀 · 거칠기 지도를 입힌다.
// 천의 모양은 정해 둔 물결이 아니라 동역학으로 구한다 — 실 · 대각 · 굽힘을 거리 조건으로 묶고 무게 · 바람을 준다.
// 가만히 있을 땐 늘어진 주름 그대로 멈추고, 포인터가 오면 바람이 불어 펴지며 펄럭인다.
// 누르면 깃대를 돌려 감듯 깃대 쪽부터 나선으로 감기고, 다른 기로 바뀌어 바람에 풀린다(약 1.8초).

import * as THREE from 'three'
import { canvas } from '@/lib/desk/canvas'
import { dampK } from './anim'
import { once } from './textures'
import { createCloth, FLY, H_STEP, POLE_BASE, POLE_DIR, POLE_L, POLE_R, RATIO, SEG_X, SEG_Y, SETTLE, type FlagId } from './flagCloth'
import { bakedDrape } from './flagDrape'

export type { FlagId }

export interface Flagpole {
  /** 원점 = 벽의 꽂이(벽면 위). 방이 벽에 붙여 놓는다 */
  root: THREE.Group
  pick: THREE.Object3D[]
  /** 이름표 자리(root 기준 — 방이 세계 좌표로 옮긴다) */
  tagAt: THREE.Vector3
  /** 스탠드가 비출 곳(세계 좌표) */
  aimAt(out: THREE.Vector3): THREE.Vector3
  /** 걸 기 — animate 면 말아 감았다 바꿔 푼다(도중에 또 바뀌면 마지막 것으로) */
  set(id: FlagId, animate: boolean): void
  /** 처음 늘어뜨리기를 budget(ms) 만큼 — 다 됐으면 true(그 뒤엔 곧바로 true). 미리 데우는 동안 나눠 부른다 */
  warm(budget: number): boolean
  /** 움직였으면 true */
  step(dt: number, hovered: boolean, reduced: boolean): boolean
  dispose(): void
}

/** 감기 · 풀기(초) */
const FURL_S = 0.75
const UNFURL_S = 1.05
/** 바람(cm/s) — 포인터가 오면 · 풀리는 동안 */
const WIND_HOVER = 38
const WIND_UNFURL = 45
/** 바람이 잦아든 뒤 흐르게 둘 시간(초) */
const SETTLE_S = 2.6

function star(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  g.beginPath()
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5
    const rr = i % 2 ? r * 0.382 : r
    g.lineTo(cx + Math.cos(a) * rr, cy + Math.sin(a) * rr)
  }
  g.closePath()
  g.fill()
}

/** 성조기 — 미 연방 규격(4 U.S.C. §1, E.O. 10834)의 비례 그대로 */
function drawUS(W: number) {
  const H = Math.round(W / RATIO.en)
  const c = canvas(W, H)
  const g = c.getContext('2d')!
  const stripe = H / 13
  for (let i = 0; i < 13; i++) {
    g.fillStyle = i % 2 ? '#ffffff' : '#b22234'
    g.fillRect(0, Math.floor(i * stripe), W, Math.ceil(stripe) + 1)
  }
  const cw = 0.76 * H
  const ch = stripe * 7
  g.fillStyle = '#3c3b6e'
  g.fillRect(0, 0, cw, ch)
  g.fillStyle = '#ffffff'
  const r = (0.0616 * H) / 2
  for (let row = 0; row < 9; row++) for (let k = row % 2; k < 11; k += 2) star(g, 0.063 * H * (k + 1), 0.054 * H * (row + 1), r)
  return c
}

/** 태극기 — 국기법 시행령의 비례(태극 지름 = 세로의 1/2, 괘 길이 = 지름의 1/2, 효 너비 = 지름의 1/12) */
function drawKR(W: number) {
  const H = Math.round(W / RATIO.ko)
  const c = canvas(W, H)
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'
  g.fillRect(0, 0, W, H)
  const D = H / 2
  const R = D / 2
  // 태극: 대각선(왼쪽 위 → 오른쪽 아래)을 축으로, 위는 빨강 · 아래는 파랑, 빨강 머리가 왼쪽
  g.save()
  g.translate(W / 2, H / 2)
  g.rotate(Math.atan2(H, W))
  g.fillStyle = '#0047a0'
  g.beginPath()
  g.arc(0, 0, R, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#cd2e3a'
  g.beginPath()
  g.arc(0, 0, R, Math.PI, Math.PI * 2)
  g.fill()
  g.beginPath()
  g.arc(-R / 2, 0, R / 2, 0, Math.PI * 2)
  g.fill()
  g.fillStyle = '#0047a0'
  g.beginPath()
  g.arc(R / 2, 0, R / 2, 0, Math.PI * 2)
  g.fill()
  g.restore()
  // 4괘: 건(☰ 왼쪽 위) · 감(☵ 오른쪽 위) · 리(☲ 왼쪽 아래) · 곤(☷ 오른쪽 아래). 효는 중심 쪽에서부터 센다.
  const L = D / 2
  const b = D / 12
  const gap = D / 24
  const span = b * 3 + gap * 2
  const dist = R + D / 4 + span / 2
  const trigrams: [number, number, boolean[]][] = [
    [-1, -1, [false, false, false]],
    [1, -1, [true, false, true]],
    [-1, 1, [false, true, false]],
    [1, 1, [true, true, true]],
  ]
  g.fillStyle = '#000000'
  for (const [sx, sy, broken] of trigrams) {
    const a = Math.atan2(sy * H, sx * W)
    g.save()
    g.translate(W / 2 + Math.cos(a) * dist, H / 2 + Math.sin(a) * dist)
    g.rotate(a)
    broken.forEach((br, i) => {
      const x = -span / 2 + i * (b + gap)
      if (br) {
        g.fillRect(x, -L / 2, b, L / 2 - gap / 2)
        g.fillRect(x, gap / 2, b, L / 2 - gap / 2)
      } else g.fillRect(x, -L / 2, b, L)
    })
    g.restore()
  }
  return c
}

// ── 천의 결 ─────────────────────────────────────────────────

/** 인쇄된 기 그림 위에 천의 흔적을 얹는다 — 올의 얼룩 · 가장자리 시접과 박음질 · 깃대 쪽 흰 띠와 놋쇠 고리 */
function clothify(c: HTMLCanvasElement) {
  const g = c.getContext('2d')!
  const W = c.width
  const H = c.height
  // 올: 가로 · 세로로 아주 옅은 실 자국(염색이 고르지 않은 결)
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 900; i++) {
    const vertical = rnd() > 0.5
    g.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.05)' : 'rgba(255,255,255,0.06)'
    if (vertical) g.fillRect(rnd() * W, 0, 1, H)
    else g.fillRect(0, rnd() * H, W, 1)
  }
  // 시접: 가장자리를 접어 박은 띠(조금 진하다)와 박음질 점선
  const hem = Math.round(H * 0.022)
  g.fillStyle = 'rgba(0,0,0,0.07)'
  g.fillRect(0, 0, W, hem)
  g.fillRect(0, H - hem, W, hem)
  g.fillRect(W - hem, 0, hem, H)
  g.strokeStyle = 'rgba(40,30,20,0.32)'
  g.lineWidth = Math.max(1, H * 0.003)
  g.setLineDash([H * 0.012, H * 0.008])
  g.strokeRect(hem, hem, W - hem * 2, H - hem * 2)
  g.setLineDash([])
  // 깃대 쪽 흰 띠(헤딩) · 놋쇠 고리 둘
  const band = Math.round(W * 0.045)
  g.fillStyle = '#f1ede4'
  g.fillRect(0, 0, band, H)
  g.fillStyle = 'rgba(0,0,0,0.12)'
  g.fillRect(band - 2, 0, 3, H)
  for (const y of [H * 0.1, H * 0.9]) {
    g.beginPath()
    g.arc(band * 0.5, y, band * 0.28, 0, Math.PI * 2)
    g.fillStyle = '#b08a3e'
    g.fill()
    g.beginPath()
    g.arc(band * 0.5, y, band * 0.15, 0, Math.PI * 2)
    g.fillStyle = '#3a3128'
    g.fill()
  }
  return c
}

/** 평직(씨실 · 날실이 한 올씩 엇갈림)의 높이 → 노멀 지도 · 거칠기 지도 */
const drawWeave = once('weave', (n: number = 64, threads: number = 8) => {
  const h = new Float32Array(n * n)
  const p = n / threads
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const tx = Math.floor(x / p)
      const ty = Math.floor(y / p)
      const fx = (x % p) / p
      const fy = (y % p) / p
      // 위로 올라온 실이 어느 쪽인가 — 칸마다 엇갈린다
      const warpUp = (tx + ty) % 2 === 0
      const warp = Math.sin(fx * Math.PI) * (warpUp ? 1 : 0.45)
      const weft = Math.sin(fy * Math.PI) * (warpUp ? 0.45 : 1)
      h[y * n + x] = Math.max(warp, weft)
    }
  const normal = canvas(n, n)
  const rough = canvas(n, n)
  const ng = normal.getContext('2d')!
  const rg = rough.getContext('2d')!
  const ni = ng.createImageData(n, n)
  const ri = rg.createImageData(n, n)
  const at = (x: number, y: number) => h[((y + n) % n) * n + ((x + n) % n)]
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * 1.6
      const dy = (at(x, y + 1) - at(x, y - 1)) * 1.6
      const len = Math.hypot(dx, dy, 1)
      const i = (y * n + x) * 4
      ni.data[i] = ((-dx / len) * 0.5 + 0.5) * 255
      ni.data[i + 1] = ((dy / len) * 0.5 + 0.5) * 255
      ni.data[i + 2] = (1 / len) * 255
      ni.data[i + 3] = 255
      // 실 사이 골은 조금 더 거칠다
      const r = 200 + (1 - at(x, y)) * 55
      ri.data[i] = ri.data[i + 1] = ri.data[i + 2] = r
      ri.data[i + 3] = 255
    }
  ng.putImageData(ni, 0, 0)
  rg.putImageData(ri, 0, 0)
  return { normal, rough }
})

/** 기 그림 + 천의 결 — 탭에 한 번(clothify 가 그림 위에 덧그리므로 둘을 함께 묶는다) */
const flagCloth = once('flag', (id: FlagId) => clothify(id === 'en' ? drawUS(1024) : drawKR(1024)))

const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

export function buildFlagpole(initial: FlagId, anisotropy: number): Flagpole {
  const root = new THREE.Group()
  const pick: THREE.Object3D[] = []
  const brass = new THREE.MeshPhysicalMaterial({ color: '#b8924a', roughness: 0.32, metalness: 1, clearcoat: 0.25 })
  const wood = new THREE.MeshPhysicalMaterial({ color: '#4e3320', roughness: 0.45, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.35 })
  const put = (m: THREE.Mesh, cast = true) => {
    m.castShadow = cast
    m.receiveShadow = true
    pick.push(m)
    return m
  }

  const dir = POLE_DIR
  const fly = FLY

  // 꽂이 — 벽에 나사 둘로 박은 주물 판, 그 위에 깃대 각도로 기운 꽂이 통 · 깃대를 죄는 나비 나사
  const plate = put(new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.7, 28), brass))
  plate.scale.set(2.6, 1, 4.4)
  plate.rotation.x = Math.PI / 2
  plate.position.set(0, -1.2, 0.35)
  root.add(plate)
  for (const sy of [-4.6, 2.2]) {
    const screw = put(new THREE.Mesh(new THREE.SphereGeometry(0.45, 12, 8), brass), false)
    screw.scale.z = 0.45
    screw.position.set(0, sy, 0.72)
    root.add(screw)
  }
  const pole = new THREE.Group()
  pole.position.copy(POLE_BASE)
  pole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
  root.add(pole)
  // 판에서 꽂이 통으로 이어지는 목
  const neck = put(new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.6, 2.6, 20), brass))
  neck.position.set(0, 0, 0.9)
  neck.rotation.x = Math.PI / 2
  root.add(neck)
  const socket = put(new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.45, 8, 24), brass))
  socket.position.y = 3.2
  pole.add(socket)
  const lip = put(new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.22, 8, 24), brass), false)
  lip.rotation.x = Math.PI / 2
  lip.position.y = 7.2
  pole.add(lip)
  // 나비 나사 — 천의 반대쪽에서 깃대를 죈다
  const away = fly.clone().applyQuaternion(pole.quaternion.clone().invert()).negate().normalize()
  const thumb = put(new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.8, 10), brass), false)
  thumb.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), away)
  thumb.position.set(0, 4.6, 0).addScaledVector(away, 2.2)
  pole.add(thumb)
  const wing = put(new THREE.Mesh(new THREE.BoxGeometry(2, 0.3, 0.8), brass), false)
  wing.quaternion.copy(thumb.quaternion)
  wing.position.copy(thumb.position).addScaledVector(away, 1)
  pole.add(wing)
  const shaft = put(new THREE.Mesh(new THREE.CylinderGeometry(POLE_R, POLE_R * 1.08, POLE_L, 20), wood))
  shaft.position.y = POLE_L / 2
  pole.add(shaft)
  const ferrule = put(new THREE.Mesh(new THREE.CylinderGeometry(POLE_R + 0.18, POLE_R + 0.18, 1.8, 20), brass))
  ferrule.position.y = POLE_L
  pole.add(ferrule)
  // 꼭지 — 놋쇠 창끝
  const spear = put(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0, 0],
          [1.15, 0],
          [0.75, 0.9],
          [1.8, 3],
          [0.45, 6.6],
          [0, 7.4],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        28,
      ),
      brass,
    ),
  )
  spear.position.y = POLE_L + 0.9
  pole.add(spear)
  pole.updateMatrix()

  // 천 — 그림 · 결
  const tex: Record<FlagId, THREE.CanvasTexture> = {
    en: new THREE.CanvasTexture(flagCloth('en')),
    ko: new THREE.CanvasTexture(flagCloth('ko')),
  }
  for (const t of Object.values(tex)) {
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = anisotropy
  }
  const weave = drawWeave()
  const weaveN = new THREE.CanvasTexture(weave.normal)
  const weaveR = new THREE.CanvasTexture(weave.rough)
  for (const t of [weaveN, weaveR]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.repeat.set(36, 22)
    t.anisotropy = anisotropy
  }
  const cloth = new THREE.MeshPhysicalMaterial({
    map: tex[initial],
    normalMap: weaveN,
    normalScale: new THREE.Vector2(0.5, 0.5),
    roughnessMap: weaveR,
    roughness: 0.95,
    sheen: 0.5,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#b9b2a6'),
    side: THREE.DoubleSide,
  })
  const geo = new THREE.PlaneGeometry(1, 1, SEG_X, SEG_Y)
  const flag = new THREE.Mesh(geo, cloth)
  flag.castShadow = true
  flag.receiveShadow = true
  flag.frustumCulled = false
  root.add(flag)
  pick.push(flag)
  for (const m of pick) m.userData.action = 'flag'

  // ── 천 ─────────────────────────────────────────────
  const sim = createCloth()
  const { p, q } = sim
  /** 가만히 늘어진 모양 — 미리 구해 실은 것(flagDrape.ts)을 쓰고, 치수가 바뀌어 맞지 않으면 걸음을 나눠(warm · step) 구한다 */
  const rest: Partial<Record<FlagId, Float32Array>> = {}
  /** 가라앉히는 중인 기 · 남은 걸음 */
  let settling: FlagId | null = null
  let settleLeft = 0
  function settle(id: FlagId) {
    sim.resize(id)
    sim.release()
    const hit = (rest[id] ??= bakedDrape(id) ?? undefined)
    if (hit) {
      p.set(hit)
      q.set(hit)
      settling = null
      settleLeft = 0
      return
    }
    sim.layFlat()
    settling = id
    settleLeft = SETTLE.steps
  }
  /** 남은 걸음을 budget(ms) 안에서 — 다 가라앉았으면 true */
  function settleSome(budget: number) {
    if (!settling) return true
    const t0 = performance.now()
    while (settleLeft > 0) {
      const n = Math.min(8, settleLeft)
      sim.settleSteps(n)
      settleLeft -= n
      if (performance.now() - t0 > budget) break
    }
    if (settleLeft > 0) return false
    q.set(p)
    rest[settling] = Float32Array.from(p)
    settling = null
    return true
  }

  function upload() {
    const a = geo.attributes.position.array as Float32Array
    a.set(p)
    geo.attributes.position.needsUpdate = true
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
  }

  let shown: FlagId = initial
  let want: FlagId = initial
  /** 0 걸림 · 1 감음 · 2 풀림 */
  let stage = 0
  let t = 0
  let acc = 0
  /** 바람이 잦아든 뒤 천이 멎을 때까지 흐르게 둔다(초) */
  let calm = SETTLE_S
  let dirty = true
  settle(initial)

  // 이름표 · 아이콘 자리 — 깃대 가운데쯤 바로 위. 깃대 끝 너머(방 오른쪽 위 구석)에 두면 화면이 좁거나 낮을 때 잘려 안 보인다
  const tagLocal = new THREE.Vector3()
    .copy(pole.position)
    .addScaledVector(dir, POLE_L * 0.42)
    .add(new THREE.Vector3(0, 8, 0))

  return {
    root,
    pick,
    tagAt: tagLocal,
    aimAt(out) {
      // 늘어진 모양의 천 가운데쯤(가운데 줄 · 가운데 칸) — 펄럭이는 지금 자리를 따라가면 스탠드가 쉬지 않고 고개를 돌리며
      // 그림자 지도를 매 프레임 다시 굽는다. 기마다 고정된 한 점을 비춘다
      const k = (((SEG_Y / 2) | 0) * (SEG_X + 1) + ((SEG_X / 2) | 0)) * 3
      const r = rest[shown] ?? p
      flag.updateWorldMatrix(true, false)
      return out.set(r[k], r[k + 1], r[k + 2]).applyMatrix4(flag.matrixWorld)
    },
    warm(budget) {
      const done = settleSome(budget)
      if (done) upload()
      return done
    },
    set(id, animate) {
      want = id
      if (!animate) {
        stage = 0
        shown = id
        cloth.map = tex[id]
        cloth.needsUpdate = true
        settle(id)
        dirty = true
        return
      }
      if (stage === 0 && id !== shown) {
        stage = 1
        t = 0
      }
    },
    step(dt, hovered, reduced) {
      if (reduced) {
        // 움직임 줄이기 — 바로 바꿔 건다
        if (stage || want !== shown) {
          stage = 0
          shown = want
          cloth.map = tex[shown]
          cloth.needsUpdate = true
          settle(shown)
          dirty = true
        }
        sim.wind = 0
        if (settling) settleSome(Infinity)
        if (dirty) {
          dirty = false
          upload()
          return true
        }
        return false
      }
      dt = Math.min(dt, 1 / 20)
      // 아직 다 늘어뜨리지 못했으면(미리 데우기 전에 그리게 됐으면) 이 자리에서 마저
      if (settling) {
        settleSome(Infinity)
        upload()
        dirty = false
        return true
      }
      // 늘어진 채 바뀌기만 했으면(처음 · 바로 바꿔 걸기) 올리기만
      if (dirty && !stage && !hovered && sim.wind === 0 && calm >= SETTLE_S) {
        dirty = false
        upload()
        return true
      }
      let active = dirty
      dirty = false
      if (stage) {
        active = true
        t += dt
        if (stage === 1) {
          const k = Math.min(1, t / FURL_S)
          sim.wrapped = easeInOut(k) * sim.W
          if (k >= 1) {
            shown = want
            cloth.map = tex[shown]
            cloth.needsUpdate = true
            // 새 기의 길이로 — 다 감긴 채 바꿔 단다
            sim.resize(shown)
            sim.wrapped = sim.W
            stage = 2
            t = 0
          }
        } else {
          const k = Math.min(1, t / UNFURL_S)
          sim.wrapped = (1 - easeInOut(k)) * sim.W
          if (k >= 1) {
            sim.wrapped = 0
            stage = want !== shown ? 1 : 0
            t = 0
            calm = 0
          }
        }
      }
      // 바람 — 포인터가 오면 불고, 풀리는 동안 한 번 세게 분다. 떠나면 잦아든다
      const goal = hovered ? WIND_HOVER : stage === 2 ? WIND_UNFURL : 0
      let wind = sim.wind
      wind += (goal - wind) * dampK(goal > wind ? 2.2 : 1.4, dt)
      if (wind < 1 && goal === 0) wind = 0
      sim.wind = wind
      if (wind > 0 || stage) calm = 0
      else calm += dt
      const flowing = active || wind > 0 || calm < SETTLE_S
      if (!flowing) return false
      sim.time += dt
      acc += dt
      let n = 0
      while (acc >= H_STEP && n < 2) {
        acc -= H_STEP
        n++
        if (stage || sim.wrapped > 0) sim.wrapTargets()
        // 바람이 잦아든 뒤엔 조금 더 감쇠시켜 스르르 멎게 한다
        sim.step(H_STEP, wind > 0 ? 0.992 : 0.97)
      }
      // 프레임이 느리면 천이 조금 느리게 흐른다(밀린 걸음을 몰아 하면 더 느려진다)
      if (n === 2) acc = Math.min(acc, H_STEP)
      if (n) upload()
      return true
    },
    dispose() {
      for (const x of [...Object.values(tex), weaveN, weaveR]) x.dispose()
      geo.dispose()
    },
  }
}
