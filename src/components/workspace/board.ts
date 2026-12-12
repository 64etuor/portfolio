// 벽의 코르크 보드(장면) — 진짜 게시판처럼: 결이 도는 원목 틀(모서리 45° 맞춤) · 벽에 지는 접지 그늘,
// 가장자리가 틀 그늘로 어두운 코르크(예전에 꽂았던 핀 자국 · 해에 바랜 종이 자국), 그 위에 핀으로 꽂힌 것들 —
// 필름 장면 폴라로이드 · 제목 색인 카드 · 포스트잇 · 귀퉁이가 들린 콘티 인쇄물 · 영화표, 그리고 핀 사이 붉은 실.
//
// 둘러볼 땐 이 3D 물건들이 보이고, 다가가면 엔진이 실제 페이지 사진(미리보기)을 그 위로 스미게 한다.
// 그래서 내용 평면(anchor)은 핀 머리보다 앞, 틀 앞면과 같은 높이에 둔다 — 사진 · 구멍 · iframe 이 모든 물건을 덮는다.
import * as THREE from 'three'
import '@fontsource/reenie-beanie/latin-400.css'
import { drawCork, drawWood, tex } from './textures'
import { canvas, HAND, rng } from '@/lib/desk/canvas'
import { BOARD_ITEMS, BOARD_STRING, drawItem, onItem, pinOf, PX, tacksOf } from '@/lib/desk/boardArt'
import { PHOTO_TIMEOUT_MS } from './room/kit'

/** 깊이(벽 = 0, 앞 = +z) — 코르크 면 · 종이 · 내용 평면(핀 머리보다 앞) · 틀 두께 */
const CORK_Z = 0.9
const ITEM_Z = CORK_Z + 0.08
const ANCHOR_Z = 3.2
const FRAME_W = 3.4
const BEVEL = 0.35

type Keep = <T extends { dispose(): void }>(x: T) => T
type Photo = (url: string, srgb: boolean, set: (t: THREE.Texture) => void, opts?: { repeat?: [number, number]; rotation?: number }, fallback?: () => void) => void

export interface CorkBoard {
  group: THREE.Group
  /** 내용 평면의 자리(가운데 원점, +z 앞) */
  anchor: THREE.Object3D
  /** 코르크 재질(미리보기 사진이 없을 때의 바탕 결) */
  corkMat: THREE.MeshStandardMaterial
  /** 누르면 보드로 다가가는 것들 */
  pick: THREE.Object3D[]
  /** 실제 페이지가 켜지면 숨길 것(꽂힌 물건 · 핀 · 실) */
  extras: THREE.Object3D[]
  /** 장면 사진 · 손글씨 글꼴이 다 앉았다 */
  ready: Promise<void>
}

function canvasTex(c: HTMLCanvasElement, keep: Keep) {
  return keep(tex(c, true, undefined, 8))
}

/** 흐린 둥근 사각형 그늘(검정 + 알파) — 안쪽 사각형 크기 · 흐림 반경(px) */
function softRect(w: number, h: number, pad: number, blur: number, alpha = 1) {
  const c = canvas(w, h)
  const ctx = c.getContext('2d')!
  // 그림자만 남기려고 사각형은 캔버스 밖에 그리고 그림자를 안으로 민다(ctx.filter 없이도 어디서나 흐림)
  ctx.shadowColor = `rgba(0,0,0,${alpha})`
  ctx.shadowBlur = blur
  ctx.shadowOffsetX = w * 2
  ctx.fillStyle = '#000'
  ctx.beginPath()
  ctx.roundRect(pad - w * 2, pad, w - pad * 2, h - pad * 2, blur * 0.3)
  ctx.fill()
  return c
}

/** 종이 한 장의 판 — 귀퉁이(또는 아래 변)가 들리고 전체가 아주 살짝 물결친다 */
function sheet(w: number, h: number, curl: { x: number; y: number; lift: number; edge?: boolean }, seed: number) {
  const g = new THREE.PlaneGeometry(w, h, 10, 10)
  const p = g.attributes.position
  const r = rng(seed)
  const ph = r() * 6
  const reach = Math.min(w, h) * (curl.edge ? 0.55 : 0.5)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    const y = p.getY(i)
    // 들림: 귀퉁이(x, y 는 -1 | 1)에서 멀어질수록 0 — 아래 변 전체가 들릴 땐 변에서의 거리만 본다
    const d = curl.edge ? Math.abs(y - (curl.y * h) / 2) : Math.hypot(x - (curl.x * w) / 2, y - (curl.y * h) / 2)
    const t = Math.max(0, 1 - d / reach)
    // 물결은 위로만(아래로 꺼지면 바로 밑 그늘 판이 비쳐 얼룩이 진다)
    const wave = (1 + Math.sin(x * 0.55 + ph) * Math.sin(y * 0.4 + ph * 0.7)) * 0.012
    p.setZ(i, curl.lift * t * t + wave)
  }
  g.computeVertexNormals()
  return g
}

/** 코르크 위 덧칠 — 틀이 드리운 안쪽 그늘 · 고르지 않은 색 · 예전 핀 자국 · 해에 바랜 종이 자국 */
function drawCorkWear(w: number, h: number) {
  const s = 16
  const c = canvas(Math.round(w * s), Math.round(h * s))
  const W = c.width
  const H = c.height
  const ctx = c.getContext('2d')!
  const r = rng(404)
  // 고르지 않은 색(큰 얼룩)
  for (let i = 0; i < 18; i++) {
    const x = r() * W
    const y = r() * H
    const rad = 60 + r() * 180
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad)
    const dark = r() > 0.4
    g.addColorStop(0, dark ? `rgba(40,20,5,${0.06 + r() * 0.08})` : `rgba(255,225,180,${0.05 + r() * 0.06})`)
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2)
  }
  // 해에 바랜 자국 — 예전에 붙어 있던 종이 자리만 조금 짙다(둘레는 바랬다)
  for (const [x, y, ww, hh] of [
    [0.62, 0.5, 0.12, 0.16],
    [0.08, 0.36, 0.1, 0.13],
    [0.44, 0.78, 0.16, 0.12],
  ]) {
    ctx.fillStyle = 'rgba(60,30,8,0.07)'
    ctx.fillRect(x * W, y * H, ww * W, hh * H)
  }
  // 예전 핀 자국
  for (let i = 0; i < 70; i++) {
    const x = r() * W
    const y = r() * H
    ctx.fillStyle = `rgba(25,12,4,${0.45 + r() * 0.35})`
    ctx.beginPath()
    ctx.arc(x, y, 1.2 + r() * 1.3, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = 'rgba(255,230,190,0.18)'
    ctx.beginPath()
    ctx.arc(x - 1, y - 1, 2.6, 0, Math.PI * 2)
    ctx.fill()
  }
  // 틀이 드리운 안쪽 그늘 — 위(빛이 위에서 온다)가 가장 깊고, 아래가 가장 얕다
  const edge = (x0: number, y0: number, x1: number, y1: number, depth: number, a: number) => {
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    g.addColorStop(0, `rgba(20,10,2,${a})`)
    g.addColorStop(0.35, `rgba(20,10,2,${a * 0.35})`)
    g.addColorStop(1, 'rgba(20,10,2,0)')
    ctx.fillStyle = g
    if (y0 === y1) ctx.fillRect(Math.min(x0, x1), 0, depth, H)
    else ctx.fillRect(0, Math.min(y0, y1), W, depth)
  }
  edge(0, 0, 0, 2.6 * s, 2.6 * s, 0.6)
  edge(0, H, 0, H - 1.4 * s, 1.4 * s, 0.4)
  edge(0, 0, 2 * s, 0, 2 * s, 0.5)
  edge(W, 0, W - 1.6 * s, 0, 1.6 * s, 0.45)
  return c
}

// ── 핀 ───────────────────────────────────────────────────────
interface PinKit {
  head: THREE.SphereGeometry
  needle: THREE.CylinderGeometry
  tack: THREE.LatheGeometry
  steel: THREE.MeshStandardMaterial
  brass: THREE.MeshPhysicalMaterial
  colors: Record<string, THREE.MeshPhysicalMaterial>
  dot: THREE.PlaneGeometry
  dotMat: THREE.MeshBasicMaterial
}

/** 지도 핀 — 강철 바늘이 비스듬히 꽂히고 그 끝에 반짝이는 구슬. 아래 종이에 작은 그늘. 돌아온 값: 바늘 밑 자리(실을 걸 곳) */
function mapPin(k: PinKit, parent: THREE.Object3D, out: THREE.Object3D[], x: number, y: number, z: number, color: string, tilt: [number, number]) {
  const g = new THREE.Group()
  const needle = new THREE.Mesh(k.needle, k.steel)
  needle.rotation.x = Math.PI / 2
  needle.position.z = 0.3
  const head = new THREE.Mesh(k.head, k.colors[color])
  head.position.z = 0.8
  head.castShadow = true
  g.add(needle, head)
  g.position.set(x, y, z)
  g.rotation.set(tilt[0], tilt[1], 0)
  const dot = new THREE.Mesh(k.dot, k.dotMat)
  // 빛이 위 왼쪽에서 — 구슬의 그늘은 오른쪽 아래로, 기운 쪽으로 더 멀리
  dot.position.set(x + 0.55 + tilt[1] * 1.2, y - 0.7 - tilt[0] * 1.2, z + 0.02)
  parent.add(g, dot)
  out.push(g, dot)
  return new THREE.Vector3(x, y, z + 0.3)
}

/** 납작한 황동 압정 */
function tack(k: PinKit, parent: THREE.Object3D, out: THREE.Object3D[], x: number, y: number, z: number) {
  const t = new THREE.Mesh(k.tack, k.brass)
  t.rotation.x = Math.PI / 2
  t.position.set(x, y, z)
  t.castShadow = true
  const dot = new THREE.Mesh(k.dot, k.dotMat)
  dot.scale.setScalar(1.2)
  dot.position.set(x + 0.25, y - 0.3, z + 0.01)
  parent.add(t, dot)
  out.push(t, dot)
}

export function buildCorkBoard(KW: number, KH: number, kit: { keep: Keep; photo: Photo; blank: { white: THREE.Texture }; late: () => void }): CorkBoard {
  const { keep, photo, blank, late } = kit
  const group = new THREE.Group()
  const pick: THREE.Object3D[] = []
  const extras: THREE.Object3D[] = []

  // ── 틀: 네 쪽 각재를 45° 로 맞춘다(결이 각재를 따라 돈다) ─────
  // 사진이 올 자리는 1×1 흰 텍스처로(맵 조합이 그대로라 사진이 들어와도 셰이더를 다시 짓지 않는다)
  const woodMat = new THREE.MeshPhysicalMaterial({
    color: '#ffffff',
    map: blank.white,
    roughness: 0.5,
    clearcoat: 0.3,
    clearcoatRoughness: 0.45,
  })
  // 실사 오크(결은 세로 사진 — 돌려서 각재를 따라 눕힌다). UV 는 cm 단위라 사진 한 장 = 40cm
  photo(
    '/textures/oak_diff.webp',
    true,
    (t) => {
      woodMat.map = t
      woodMat.needsUpdate = true
    },
    { repeat: [1 / 40, 1 / 40], rotation: Math.PI / 2 },
    () => {
      // 사진이 없으면 캔버스 결(그때에만 그린다)
      const woodTex = canvasTex(drawWood(1024, 256, '#c29a6c', '#6b4a2a', 29), keep)
      woodTex.wrapS = woodTex.wrapT = THREE.RepeatWrapping
      woodTex.repeat.set(1 / 60, 1 / 14)
      woodMat.map = woodTex
      woodMat.needsUpdate = true
    },
  )
  const depth = ANCHOR_Z - BEVEL
  for (const [len, rot, px, py, seed] of [
    [KW, 0, 0, KH / 2, 0],
    [KW, Math.PI, 0, -KH / 2, 17],
    [KH, -Math.PI / 2, KW / 2, 0, 31],
    [KH, Math.PI / 2, -KW / 2, 0, 47],
  ] as const) {
    const li = len / 2 + BEVEL
    const lo = len / 2 + FRAME_W - BEVEL
    const s = new THREE.Shape()
    s.moveTo(-li, BEVEL)
    s.lineTo(li, BEVEL)
    s.lineTo(lo, FRAME_W - BEVEL)
    s.lineTo(-lo, FRAME_W - BEVEL)
    s.closePath()
    const geo = new THREE.ExtrudeGeometry(s, {
      depth,
      bevelEnabled: true,
      bevelThickness: BEVEL,
      bevelSize: BEVEL,
      bevelSegments: 3,
      curveSegments: 4,
    })
    // 각재마다 결의 자리를 달리(같은 무늬가 네 번 반복되지 않게)
    const uv = geo.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + seed * 3.7, uv.getY(i) + seed * 0.9)
    const rail = new THREE.Mesh(geo, woodMat)
    rail.castShadow = rail.receiveShadow = true
    rail.rotation.z = rot
    rail.position.set(px, py, BEVEL)
    group.add(rail)
    pick.push(rail)
  }
  // 맞춤 자리의 가는 틈(네 귀퉁이)
  const seamMat = new THREE.MeshBasicMaterial({
    color: '#2a1606',
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
  })
  const seamGeo = new THREE.PlaneGeometry(0.07, FRAME_W * Math.SQRT2 * 0.8)
  for (const [sx, sy] of [
    [1, 1],
    [-1, 1],
    [1, -1],
    [-1, -1],
  ]) {
    const seam = new THREE.Mesh(seamGeo, seamMat)
    seam.position.set(sx * (KW / 2 + FRAME_W / 2), sy * (KH / 2 + FRAME_W / 2), ANCHOR_Z + BEVEL + 0.01)
    seam.rotation.z = sx * sy > 0 ? -Math.PI / 4 : Math.PI / 4
    group.add(seam)
  }
  // 벽에 지는 접지 그늘(틀 둘레, 아래 오른쪽으로 조금 더)
  const ow = KW + FRAME_W * 2
  const oh = KH + FRAME_W * 2
  const wallShadowTex = canvasTex(softRect(512, Math.round((512 * (oh + 10)) / (ow + 10)), (512 * 5) / (ow + 10), 26, 0.85), keep)
  const wallShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(ow + 10, oh + 10),
    new THREE.MeshBasicMaterial({
      map: wallShadowTex,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
    }),
  )
  wallShadow.position.set(0.6, -0.9, 0.04)
  group.add(wallShadow)

  // ── 코르크 ──────────────────────────────────────────────
  // 캔버스 코르크는 늘 그린다 — 보드 미리보기 평면의 바탕 결로도 쓴다(wall.ts). 사진의 요철(bump)이 올 자리는 평평한 1×1 로 먼저 채운다
  const corkMat = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    roughness: 0.95,
    map: canvasTex(drawCork(1024, 736), keep),
    bumpMap: blank.white,
    bumpScale: 1.2,
  })
  photo(
    '/textures/cork.webp',
    true,
    (t) => {
      corkMat.map = t
      corkMat.bumpMap = t
      corkMat.needsUpdate = true
    },
    { repeat: [1.6, 1.15] },
    () => {
      corkMat.bumpMap = null
      corkMat.needsUpdate = true
    },
  )
  const cork = new THREE.Mesh(new THREE.PlaneGeometry(KW + 0.4, KH + 0.4), corkMat)
  cork.receiveShadow = true
  cork.position.z = CORK_Z
  group.add(cork)
  pick.push(cork)
  const wear = new THREE.Mesh(
    new THREE.PlaneGeometry(KW, KH),
    new THREE.MeshStandardMaterial({
      map: canvasTex(drawCorkWear(KW, KH), keep),
      transparent: true,
      roughness: 1,
      depthWrite: false,
    }),
  )
  wear.receiveShadow = true
  wear.position.z = CORK_Z + 0.02
  group.add(wear)

  // ── 핀 재료(모두 함께 쓴다) ──────────────────────────────
  const dotC = canvas(64, 64)
  {
    const ctx = dotC.getContext('2d')!
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
    g.addColorStop(0, 'rgba(0,0,0,0.85)')
    g.addColorStop(0.5, 'rgba(0,0,0,0.35)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  }
  const glossy = (color: string) =>
    new THREE.MeshPhysicalMaterial({
      color,
      roughness: 0.28,
      clearcoat: 1,
      clearcoatRoughness: 0.12,
    })
  const pins: PinKit = {
    head: new THREE.SphereGeometry(0.6, 16, 12),
    needle: new THREE.CylinderGeometry(0.045, 0.03, 0.6, 6),
    tack: new THREE.LatheGeometry(
      [
        new THREE.Vector2(0.001, 0),
        new THREE.Vector2(0.55, 0),
        new THREE.Vector2(0.58, 0.05),
        new THREE.Vector2(0.5, 0.12),
        new THREE.Vector2(0.2, 0.17),
        new THREE.Vector2(0.001, 0.2),
      ],
      18,
    ),
    steel: new THREE.MeshStandardMaterial({
      color: '#cfd3da',
      metalness: 1,
      roughness: 0.25,
    }),
    brass: new THREE.MeshPhysicalMaterial({
      color: '#d3ab55',
      metalness: 1,
      roughness: 0.32,
      clearcoat: 0.4,
    }),
    colors: {
      red: glossy('#c92e26'),
      blue: glossy('#2c5fd0'),
      yellow: glossy('#efb81f'),
      green: glossy('#2f9a57'),
      white: glossy('#f2efe8'),
    },
    dot: new THREE.PlaneGeometry(1.5, 1.5),
    dotMat: new THREE.MeshBasicMaterial({
      map: canvasTex(dotC, keep),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    }),
  }

  // ── 꽂힌 것들 ────────────────────────────────────────────
  const shadowTex = canvasTex(softRect(128, 128, 26, 14), keep)
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.62,
    depthWrite: false,
  })
  const shadowGeo = new THREE.PlaneGeometry(1, 1)
  const redraws: (() => void)[] = []
  let fontsOk = false
  /** 처음 다 그렸다(ready) — 그 뒤에 온 사진 · 글꼴은 그 자리에서 다시 그린다 */
  let built = false
  let layer = 0
  /** 종이 한 장을 꽂는다 — 그림 · 크기(cm) · 자리 · 기울기 · 들림. 돌아온 값: 그 종이 위 z */
  const place = (
    c: HTMLCanvasElement,
    draw: () => void,
    w: number,
    h: number,
    x: number,
    y: number,
    rz: number,
    curl: { x: number; y: number; lift: number; edge?: boolean },
    seed: number,
    rough = 0.82,
  ) => {
    const t = canvasTex(c, keep)
    draw()
    redraws.push(() => {
      draw()
      t.needsUpdate = true
    })
    const z = ITEM_Z + layer++ * 0.05
    const m = new THREE.Mesh(
      sheet(w, h, curl, seed),
      new THREE.MeshStandardMaterial({
        map: t,
        roughness: rough,
        alphaTest: 0.5,
      }),
    )
    // 그림자 지도로는 종이 두께의 그늘이 안 잡힌다(얼룩만 진다) — 받기만 하고, 바닥 그늘은 아래 판으로
    m.receiveShadow = true
    m.position.set(x, y, z)
    m.rotation.z = rz
    // 바닥 그늘: 오른쪽 아래로 · 들린 쪽이 클수록 넓게
    const sh = new THREE.Mesh(shadowGeo, shadowMat)
    const grow = 1 + curl.lift * 0.12
    sh.scale.set(w * (128 / 76) * grow, h * (128 / 76) * grow, 1)
    sh.position.set(x + 0.4, y - 0.65, z - 0.025)
    sh.rotation.z = rz
    group.add(sh, m)
    extras.push(sh, m)
    pick.push(m)
    return z
  }

  const r = rng(9)
  const tilt = (): [number, number] => [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5]
  const loads: Promise<unknown>[] = []
  // 자리 · 그림은 boardArt 의 표 하나 — 실제 페이지(/scenes)도 같은 표로 같은 자리에 그린다
  const pinAt: (THREE.Vector3 | null)[] = []
  for (const it of BOARD_ITEMS) {
    const c = canvas(Math.round(it.w * PX), Math.round(it.h * PX))
    let img: HTMLImageElement | null = null
    const z = place(c, () => drawItem(c, it, fontsOk, img), it.w, it.h, it.x, it.y, it.rz, it.curl, it.seed, it.kind === 'polaroid' ? 0.6 : it.kind === 'ticket' ? 0.75 : 0.82)
    const redraw = redraws[redraws.length - 1]
    if (it.kind === 'polaroid') {
      const im = new Image()
      im.decoding = 'async'
      loads.push(
        new Promise<void>((done) => {
          im.onload = () => {
            img = im
            // 시한을 넘겨 방이 이미 섰으면 이 한 장만 다시 그린다
            if (built) {
              redraw()
              late()
            }
            done()
          }
          im.onerror = () => done()
          // 걸린 요청이 방이 서는 것을 붙잡지 않게 — 시한이 지나면 사진 없이 먼저 그리고, 늦게 오면 그때 다시 그린다
          window.setTimeout(done, PHOTO_TIMEOUT_MS)
          im.src = `/stills/${it.file}.ko.webp`
        }),
      )
    }
    const pin = pinOf(it)
    pinAt.push(pin && 'pin' in it ? mapPin(pins, group, extras, ...onItem(it, ...pin), z, it.pin, tilt()) : null)
    for (const t of tacksOf(it)) tack(pins, group, extras, ...onItem(it, ...t), z)
  }
  const knots = BOARD_STRING.map((i) => pinAt[i]).filter((v): v is THREE.Vector3 => !!v)

  // ── 핀 사이 붉은 실: 제목 카드 → 첫 폴라로이드 → 엔딩 폴라로이드(조금 처진다) ─────
  {
    const pts: THREE.Vector3[] = []
    for (let i = 0; i < knots.length - 1; i++) {
      const a = knots[i]
      const b = knots[i + 1]
      for (let k = 0; k < 6; k++) {
        const t = k / 6
        const sag = Math.sin(t * Math.PI) * Math.min(2.2, a.distanceTo(b) * 0.07)
        pts.push(
          new THREE.Vector3(THREE.MathUtils.lerp(a.x, b.x, t), THREE.MathUtils.lerp(a.y, b.y, t) - sag, Math.max(ITEM_Z + 0.5, THREE.MathUtils.lerp(a.z, b.z, t) - sag * 0.12)),
        )
      }
    }
    pts.push(knots[knots.length - 1].clone())
    const yarnGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, 0.07, 5, false)
    const yarn = new THREE.Mesh(yarnGeo, new THREE.MeshStandardMaterial({ color: '#b3231d', roughness: 0.95 }))
    yarn.castShadow = true
    // 그늘: 같은 실을 종이 위로 납작하게 눌러 오른쪽 아래로
    const yarnShadow = new THREE.Mesh(
      yarnGeo,
      new THREE.MeshBasicMaterial({
        color: '#000000',
        transparent: true,
        opacity: 0.28,
        depthWrite: false,
      }),
    )
    yarnShadow.scale.z = 0.02
    yarnShadow.position.set(0.3, -0.45, ITEM_Z + layer * 0.05)
    group.add(yarn, yarnShadow)
    extras.push(yarn, yarnShadow)
  }

  // ── 내용 평면: 핀 머리보다 앞, 틀 앞면과 같은 높이 ──────────
  const anchor = new THREE.Object3D()
  anchor.position.z = ANCHOR_Z
  group.add(anchor)

  // 손글씨 글꼴 · 장면 사진이 오면 한 번 다시 그린다
  // 글꼴도 사진과 같은 시한 — 걸린 요청이 방이 서는 것을 붙잡지 않게. 늦게 오면 그때 모두 다시 그린다
  const fontLoad = document.fonts?.load(`400 32px ${HAND}`, 'SCENES').catch(() => []) ?? Promise.resolve([])
  const fonts = Promise.race([fontLoad, new Promise((r) => window.setTimeout(r, PHOTO_TIMEOUT_MS))])
  const ready = Promise.all([fonts, ...loads]).then(() => {
    fontsOk = true
    built = true
    for (const f of redraws) f()
  })
  void fontLoad.then(() => {
    if (!built) return
    for (const f of redraws) f()
    late()
  })

  return { group, anchor, corkMat, pick, extras, ready }
}
