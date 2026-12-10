// 벽걸이 국기 꽂이 — 방의 언어 스위치. 한국어면 태극기, English 면 성조기가 걸려 있다.
// 창 오른쪽 벽의 놋쇠 꽂이에서 나무 깃대가 방 쪽으로 비스듬히 뻗어 나오고, 기는 깃대에 매달려 무게대로 늘어진다
// (실제 벽걸이 국기꽂이처럼 — 깃대가 벽에서 앞 · 오른쪽 위로 나오니 천이 정면을 비스듬히 본다).
// 천: 바탕 그림에 올 · 시접 박음질 · 깃대 쪽 흰 띠와 놋쇠 고리를 얹고, 평직 결의 노멀 · 거칠기 지도를 입힌다.
// 누르면 기가 끝에서부터 깃대 쪽으로 말려 감기고, 다른 기로 바뀌어 펄럭이며 풀린다(약 1.3초).
// 천은 CPU 로 정점을 옮겨 그림자 · 음영이 함께 굽이친다 — 가만히 있을 땐 멈춘 주름, 포인터가 오면 일렁인다.

import * as THREE from 'three'

export type FlagId = 'ko' | 'en'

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
  /** 움직였으면 true */
  step(dt: number, hovered: boolean, reduced: boolean): boolean
  dispose(): void
}

/** 기의 세로(cm) — 깃대를 따라 붙는 쪽 */
const FLAG_H = 20
/** 깃대: 길이 · 수평에서 든 각 · 벽의 법선에서 오른쪽으로 돈 각 */
const POLE_L = 62
const POLE_ELEV = 1.01
const POLE_YAW = 1.05
/** 가로세로비 — 성조기 1.9 : 1(규정), 태극기 3 : 2 */
const RATIO: Record<FlagId, number> = { en: 1.9, ko: 1.5 }
const SEG_X = 40
const SEG_Y = 18
/** 말기 · 풀기(초) */
const FURL_S = 0.48
const UNFURL_S = 0.8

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
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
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
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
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
function drawWeave(n = 64, threads = 8) {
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
  const normal = document.createElement('canvas')
  const rough = document.createElement('canvas')
  normal.width = normal.height = rough.width = rough.height = n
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
}

// ── 꽂이 · 깃대 · 천 ─────────────────────────────────────────

const easeIn = (t: number) => t * t * t
const easeOut = (t: number) => 1 - Math.pow(1 - t, 3)

export function buildFlagpole(initial: FlagId, anisotropy: number): Flagpole {
  const root = new THREE.Group()
  const pick: THREE.Object3D[] = []
  const brass = new THREE.MeshPhysicalMaterial({ color: '#c39a4a', roughness: 0.28, metalness: 1, clearcoat: 0.3 })
  const wood = new THREE.MeshPhysicalMaterial({ color: '#5a3a22', roughness: 0.42, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.3 })
  const put = (m: THREE.Mesh, cast = true) => {
    m.castShadow = cast
    m.receiveShadow = true
    pick.push(m)
    return m
  }

  // 깃대 방향(벽에서 앞 · 오른쪽 위로) · 천이 늘어지는 방향(깃대에 수직이면서 가장 아래) · 천의 앞면
  const dir = new THREE.Vector3(Math.cos(POLE_ELEV) * Math.sin(POLE_YAW), Math.sin(POLE_ELEV), Math.cos(POLE_ELEV) * Math.cos(POLE_YAW))
  const down = new THREE.Vector3(0, -1, 0)
  const fly = down.clone().addScaledVector(dir, -down.dot(dir)).normalize()
  const face = new THREE.Vector3().crossVectors(fly, dir).normalize()

  // 벽판 · 나사 두 개
  const plate = put(new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.5, 0.6, 32), brass))
  plate.rotation.x = Math.PI / 2
  plate.position.z = 0.3
  root.add(plate)
  for (const sy of [-1.9, 1.9]) {
    const screw = put(new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 8), brass), false)
    screw.scale.z = 0.5
    screw.position.set(0, sy, 0.62)
    root.add(screw)
  }

  // 깃대 — 벽판의 꽂이 통에서 나온다. pole 의 +y 가 깃대 방향
  const pole = new THREE.Group()
  pole.position.z = 0.5
  pole.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
  root.add(pole)
  // 꽂이 통이 벽판에 붙는 목(짧은 구)
  const knuckle = put(new THREE.Mesh(new THREE.SphereGeometry(1.7, 20, 14), brass))
  knuckle.position.z = 0.9
  root.add(knuckle)
  const socket = put(new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.2, 7, 20), brass))
  socket.position.y = 3.5
  pole.add(socket)
  const shaft = put(new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.85, POLE_L, 16), wood))
  shaft.position.y = POLE_L / 2
  pole.add(shaft)
  const ferrule = put(new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 1.6, 16), brass))
  ferrule.position.y = POLE_L
  pole.add(ferrule)
  // 꼭지 — 창끝 모양
  const spear = put(
    new THREE.Mesh(
      new THREE.LatheGeometry(
        [
          [0, 0],
          [0.9, 0],
          [0.6, 0.8],
          [1.5, 2.6],
          [0.4, 5.6],
          [0, 6.2],
        ].map(([x, y]) => new THREE.Vector2(x, y)),
        24,
      ),
      brass,
    ),
  )
  spear.position.y = POLE_L + 0.8
  pole.add(spear)

  // 천 — 깃대 쪽 변(u = 0)이 깃대에 붙고, 위 모서리는 꼭지 아래에 묶인다
  const tex: Record<FlagId, THREE.CanvasTexture> = {
    en: new THREE.CanvasTexture(clothify(drawUS(1024))),
    ko: new THREE.CanvasTexture(clothify(drawKR(1024))),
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
    t.repeat.set(30, 16)
    t.anisotropy = anisotropy
  }
  const cloth = new THREE.MeshPhysicalMaterial({
    map: tex[initial],
    normalMap: weaveN,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: weaveR,
    roughness: 0.95,
    sheen: 0.45,
    sheenRoughness: 0.55,
    sheenColor: new THREE.Color('#b9b2a6'),
    side: THREE.DoubleSide,
  })
  const geo = new THREE.PlaneGeometry(1, 1, SEG_X, SEG_Y)
  geo.translate(0.5, -0.5, 0)
  const uv0 = Float32Array.from(geo.attributes.position.array)
  const flag = new THREE.Mesh(geo, cloth)
  flag.castShadow = true
  flag.receiveShadow = true
  // 천의 자리: 깃대 꼭대기 조금 아래, 깃대 둘레 바깥. 축 = (늘어지는 쪽, 깃대 쪽, 앞면)
  const flagFrame = new THREE.Group()
  flagFrame.matrixAutoUpdate = false
  flagFrame.matrix.makeBasis(fly, dir, face).setPosition(
    pole.position
      .clone()
      .addScaledVector(dir, POLE_L - 1.4)
      .addScaledVector(fly, 0.8),
  )
  flagFrame.add(flag)
  root.add(flagFrame)
  pick.push(flag)
  for (const m of pick) m.userData.action = 'flag'

  let shown: FlagId = initial
  let want: FlagId = initial
  /** 0 걸림 · 1 말아 감음 · 2 풀림 */
  let stage = 0
  let t = 0
  /** 말린 정도(0 펼침 · 1 다 감김) */
  let roll = 0
  let phase = 0
  let amp = 0.8
  /** 풀릴 때의 펄럭임(서서히 잦아든다) */
  let flutter = 0
  let dirty = true

  // 천의 끝은 무게로 깃대 아래쪽으로 조금 처진다 — 천 좌표에서 중력의 깃대 방향 성분
  const sag = new THREE.Vector2(0, down.dot(dir))

  function shape() {
    const p = geo.attributes.position
    const a = p.array as Float32Array
    const W = FLAG_H * RATIO[shown]
    const H = FLAG_H
    const s = (1 - roll) * W
    const r0 = 0.9
    const k = amp + flutter
    for (let i = 0; i < p.count; i++) {
      const u = uv0[i * 3]
      const v = -uv0[i * 3 + 1]
      const x = u * W
      // 펼친 천: 끝으로 갈수록 크게 일렁이고 아래로 처진다(위 모서리는 묶여 덜 처진다)
      const free = Math.pow(u, 1.1)
      const wave = (Math.sin(u * 7 - phase + v * 1.1) * 0.75 + Math.sin(u * 12.5 - phase * 1.6 + 1.3) * 0.25) * k * free
      const droop = Math.pow(u, 2) * (0.35 + 0.65 * v) * 5.5 * (1 - roll)
      let px = x + sag.x * droop
      let py = -v * H + sag.y * droop
      let pz = wave * (1 - roll * 0.8)
      if (x > s) {
        // 말린 부분 — 깃대 쪽으로 감기는 나선(겹이 겹치지 않게 반지름이 조금씩 커진다)
        const d = x - s
        const r = r0 + d * 0.045
        const th = d / r
        px = s + r * Math.sin(th)
        py = -v * H
        pz = r * (1 - Math.cos(th))
      }
      a[i * 3] = px
      a[i * 3 + 1] = py
      a[i * 3 + 2] = pz
    }
    p.needsUpdate = true
    geo.computeVertexNormals()
    geo.computeBoundingSphere()
  }
  shape()

  const tagLocal = new THREE.Vector3()
  root.updateMatrix()
  pole.updateMatrix()
  tagLocal
    .copy(pole.position)
    .addScaledVector(dir, POLE_L + 4)
    .add(new THREE.Vector3(0, 10, 0))

  return {
    root,
    pick,
    tagAt: tagLocal,
    aimAt(out) {
      flag.updateWorldMatrix(true, false)
      return out.set((FLAG_H * RATIO[shown]) / 2, -FLAG_H / 2, 0).applyMatrix4(flag.matrixWorld)
    },
    set(id, animate) {
      want = id
      if (!animate) {
        stage = 0
        shown = id
        cloth.map = tex[id]
        cloth.needsUpdate = true
        roll = 0
        flutter = 0
        dirty = true
        return
      }
      if (stage === 0 && id !== shown) {
        stage = 1
        t = 0
      }
    },
    step(dt, hovered, reduced) {
      let moved = dirty
      dirty = false
      if (stage) {
        moved = true
        t += reduced ? 1e3 : dt
        if (stage === 1) {
          const k = Math.min(1, t / FURL_S)
          roll = easeIn(k) * 0.97 + 0.03 * k
          if (k >= 1) {
            shown = want
            cloth.map = tex[shown]
            cloth.needsUpdate = true
            stage = 2
            t = 0
            flutter = reduced ? 0 : 2.6
          }
        } else {
          const k = Math.min(1, t / UNFURL_S)
          roll = 1 - easeOut(k)
          if (k >= 1) {
            roll = 0
            // 푸는 사이 또 바뀌었으면 한 번 더
            stage = want !== shown ? 1 : 0
            t = 0
          }
        }
      }
      // 일렁임 — 포인터가 오거나 감고 푸는 동안 · 펄럭임이 남은 동안만 흐른다(멈추면 그 자리 주름으로 굳는다)
      const goal = hovered ? 1.8 : 0.8
      const before = amp + flutter
      amp += (goal - amp) * (reduced ? 1 : 1 - Math.exp(-4 * dt))
      if (Math.abs(goal - amp) < 0.002) amp = goal
      flutter = reduced ? 0 : flutter * Math.exp(-2.6 * dt)
      if (flutter < 0.01) flutter = 0
      const flowing = !reduced && (hovered || stage !== 0 || flutter > 0)
      if (flowing) phase += dt * (3 + flutter * 2.2)
      if (flowing || amp + flutter !== before || moved) {
        shape()
        return true
      }
      return false
    },
    dispose() {
      for (const x of [...Object.values(tex), weaveN, weaveR]) x.dispose()
    },
  }
}
