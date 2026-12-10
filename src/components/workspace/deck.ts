// 유리 키 판 — 첫 홈의 헤어라인 강판 위 유리 알약 키를 작업실로 그대로 옮겨 온 조작면.
//
// 판은 카메라에 붙어 있다(화면 왼쪽 글자 칸 · 폰은 아래 띠). 방은 카메라가 날아다니며 보지만 판은 손 앞에 놓인
// 조작판처럼 늘 같은 자리에 있고, 방과 같은 빛 · 같은 렌더러를 쓴다 — 그래서 유리는 뒤의 방을 굴절해 보여 주고
// 낮 · 밤 전환도 함께 받는다. 반사는 방(RoomEnvironment)이 아니라 첫 홈의 스튜디오 환경을 재질에 직접 물려
// 금속 · 유리의 결이 그대로 산다.
//
// 키를 누르면 엔진이 그 물건으로 다가간다. 다가가 있는 동안 판은 화면 밖으로 내려가 비켜 선다.
import * as THREE from 'three'
import { clamp01, damp, smooth, Spring } from './anim'
import { drawHeroEngrave, drawLegend, drawPrint, type KeyFace, type PrintCopy, type PrintLayout } from '../home3d/draw'
import {
  createPaneMaterials,
  createResinMaterial,
  createStudioEnvironment,
  createSteelKeyUniforms,
  disposeBrushed,
  resinUniforms,
  roundedShape,
  type KeyUniforms,
  type SteelKeyUniforms,
} from '../home3d/materials'
import { THEMES } from '../home3d/theme'

export interface DeckKeySpec extends KeyFace {
  id: string
  /** 켜진 유리의 색(화면 값 hex) */
  tone: string
  /** 폰에서만 보이는 키(넓은 화면에선 방의 창이 같은 일을 한다) */
  narrowOnly?: boolean
}

export type DeckRect = { x: number; y: number; w: number; h: number }

const SHEET = 10
const SHEET_BEVEL = 2.5
const KEY_DEPTH = 24
const FLOAT_GAP = 10
const KEY_BEVEL = 6.5
const SINK = 3.5
const HOVER_LIFT = 5
/** 카메라에서 판까지(cm) — 방(수백 cm)보다 훨씬 앞, 가까운 면(5)보다는 뒤 */
const DIST = 130

type Rect = { x: number; y: number; w: number; h: number }

interface Key {
  spec: DeckKeySpec
  w: number
  h: number
  r: number
  cx: number
  cy: number
  group: THREE.Group
  body: THREE.Mesh
  u: KeyUniforms
  canvas: HTMLCanvasElement
  tex: THREE.CanvasTexture
  delay: number
  on: number
  /** 키 높이(판 위 px) — 들림 · 눌림 · 놓았을 때 튀어 오름을 한 스프링이 맡는다 */
  z: Spring
}

interface Pane {
  root: THREE.Group
  /** 자세(기울기)를 쥔 안쪽 묶음 — root 는 자리 · 크기만 */
  tilt: THREE.Group
  w: number
  h: number
  faceMat: THREE.MeshPhysicalMaterial
  edgeMat: THREE.MeshPhysicalMaterial
  steelU: SteelKeyUniforms
  print: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null
  printCanvas: HTMLCanvasElement | null
  printTex: THREE.CanvasTexture | null
  /** 판 위쪽에 새긴 히어로 — 새기는 동안 이것만 다시 그리도록 따로 둔 얇은 면 */
  heroCanvas: HTMLCanvasElement | null
  heroTex: THREE.CanvasTexture | null
  layout: PrintLayout | null
  keys: Key[]
  /** 자리(화면 px 상자) · 기울기 */
  rect: DeckRect | null
  rot: THREE.Euler
  /** 기본 자세(rot) — 포인터 기울기 · 비켜 서기는 그 위에 얹는다 */
  base: THREE.Quaternion
  /** 비켜 설 때 움직이는 방향(화면 px, 1 = 상자 높이만큼) */
  away: THREE.Vector2
}

/** 세로 판: 위쪽엔 히어로 각인(이름 · 한 줄), 그 아래 알약 키가 한 줄씩. 아래 가장자리에 각인 한 줄. */
const HERO_H = 318
function tallLayout(n: number) {
  const pad = 40
  const pw = 440
  const ph = 88
  const gap = 20
  const bottom = 58
  const head = HERO_H + 26
  const W = pw + pad * 2
  const H = pad + head + n * ph + (n - 1) * gap + bottom
  const rects: Rect[] = Array.from({ length: n }, (_, i) => ({ x: pad, y: pad + head + i * (ph + gap), w: pw, h: ph }))
  const layout: PrintLayout = { w: W, h: H, r: 46, pad, engraveY: H - bottom / 2 + 4, hero: { x: pad + 6, y: pad - 2, w: pw - 12, h: HERO_H } }
  return { W, H, r: 46, rects, layout }
}

/** 가로 띠: 네모 키가 나란히(폰 · 작은 판). */
function rowLayout(n: number, k: number, pad: number, gap: number, r: number) {
  const W = n * k + (n - 1) * gap + pad * 2
  const H = k + pad * 2
  const rects = Array.from({ length: n }, (_, i) => ({ x: pad + i * (k + gap), y: pad, w: k, h: k }))
  return { W, H, r, rects }
}

/** 살짝 넘쳤다 자리 잡는 등장 곡선 */
const easeOutBack = (k: number) => {
  const c = 1.4
  return 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2)
}

export interface Deck {
  /** 메뉴 키 · 작은 판(테마 · 언어) 키 · 판 각인 */
  setContent(nav: DeckKeySpec[], util: DeckKeySpec[], copy: PrintCopy): void
  /** 판이 놓일 화면 상자 — 넓은 화면은 세로 판, 좁으면 가로 띠 */
  layout(nav: DeckRect, util: DeckRect, narrow: boolean): void
  /** 0 = 낮, 1 = 밤 */
  setDark(k: number): void
  /** 포인터 아래의 키 id */
  pick(raycaster: THREE.Raycaster): string | null
  setHover(id: string | null): void
  /** 메뉴 포커스 · 지금 다가가 있는 물건 — 켜 둘 키 */
  setLit(id: string | null): void
  press(id: string | null): void
  /** 포인터(화면 -1..1) — 판이 아주 조금 따라 기운다 */
  setPointer(x: number, y: number): void
  /** 판을 보일지(다가가 있는 동안은 비켜 선다) — instant 면 움직이지 않고 그 자리로 */
  setShown(on: boolean, instant?: boolean): void
  /** 한 프레임 — 움직였으면 true */
  update(dt: number, time: number): boolean
  dispose(): void
}

/** 키에 드는 빛 — 키마다 다른 색 대신 진짜 전구 같은 주황빛 하나: 호버 · 누름 · 지금 자리 모두 이 빛으로 켜진다 */
const KEY_LIGHT = new THREE.Color('#ff9a3d')

export function createDeck(renderer: THREE.WebGLRenderer, camera: THREE.PerspectiveCamera, reduced: boolean): Deck {
  const env = createStudioEnvironment(renderer)
  const maxAniso = renderer.capabilities.getMaxAnisotropy()
  const keyMeshes: THREE.Mesh[] = []
  let dark = 0
  let nav: Pane | null = null
  let util: Pane | null = null
  let navSpecs: DeckKeySpec[] = []
  let utilSpecs: DeckKeySpec[] = []
  let copy: PrintCopy | null = null
  let narrow = false
  let navRect: DeckRect = { x: 0, y: 0, w: 1, h: 1 }
  let utilRect: DeckRect = { x: 0, y: 0, w: 1, h: 1 }
  let hover: string | null = null
  let lit: string | null = null
  let pressed: string | null = null
  /** 보임(1) ⇄ 비켜 섬(0) — 조금 넘쳤다 자리 잡는다 */
  const show = new Spring(1, 90, 0.78)
  /** 키가 판 위로 솟기 시작하는 시각(처음 · 다시 돌아올 때) */
  let introAt = 0
  const tiltX = new Spring(0, 70, 0.9)
  const tiltY = new Spring(0, 70, 0.9)
  const qTilt = new THREE.Quaternion()
  const eTilt = new THREE.Euler()
  let clock = 0
  let dirty = true

  const cL = new THREE.Color()
  const cD = new THREE.Color()
  const mix = (target: THREE.Color, a: string, b: string) => target.copy(cL.set(a)).lerp(cD.set(b), smooth(dark))
  const themeNum = (pick: (t: (typeof THEMES)['light']) => number) => pick(THEMES.light) + (pick(THEMES.dark) - pick(THEMES.light)) * smooth(dark)

  function buildKey(spec: DeckKeySpec, rect: Rect, paneW: number, paneH: number, parent: THREE.Group, delay: number): Key {
    const { w, h } = rect
    const b = KEY_BEVEL
    const r = w / h > 2 ? h / 2 : Math.min(w, h) * 0.24
    const geo = new THREE.ExtrudeGeometry(roundedShape(w - b * 2, h - b * 2, r - b), {
      depth: KEY_DEPTH - b * 2,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 8,
      curveSegments: 20,
    })
    geo.translate(0, 0, b)
    const cw = w - b * 2
    const ch = h - b * 2
    const kc = document.createElement('canvas')
    drawLegend(kc, cw, ch, spec)
    const tex = new THREE.CanvasTexture(kc)
    tex.colorSpace = THREE.NoColorSpace
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
    tex.repeat.set(1 / cw, 1 / ch)
    tex.offset.set(0.5, 0.5)
    tex.anisotropy = maxAniso
    const u: KeyUniforms = {
      uTone: { value: KEY_LIGHT.clone() },
      uOn: { value: 0 },
      uHalf: { value: new THREE.Vector2(cw / 2, ch / 2) },
    }
    const top = createResinMaterial(u, tex)
    const side = createResinMaterial(u, null)
    top.envMap = env
    side.envMap = env
    top.clearcoat = 0.45
    const body = new THREE.Mesh(geo, [top, side])
    body.userData.deckKey = spec.id
    const group = new THREE.Group()
    group.add(body)
    const cx = rect.x + w / 2 - paneW / 2
    const cy = paneH / 2 - (rect.y + h / 2)
    group.position.set(cx, cy, FLOAT_GAP)
    parent.add(group)
    keyMeshes.push(body)
    return { spec, w, h, r, cx, cy, group, body, u, canvas: kc, tex, delay, on: 0, z: new Spring(FLOAT_GAP, 520, 0.42) }
  }

  function buildPane(w: number, h: number, r: number, layout: PrintLayout | null): Pane {
    const root = new THREE.Group()
    const tilt = new THREE.Group()
    root.add(tilt)
    const b = SHEET_BEVEL
    const geo = new THREE.ExtrudeGeometry(roundedShape(w - b * 2, h - b * 2, r - b), {
      depth: SHEET - b * 2,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 4,
      curveSegments: 28,
    })
    geo.translate(0, 0, -(SHEET - b) - 0.5)
    const steelU = createSteelKeyUniforms()
    const [faceMat, edgeMat] = createPaneMaterials(steelU)
    faceMat.envMap = env
    edgeMat.envMap = env
    const slab = new THREE.Mesh(geo, [faceMat, edgeMat])
    slab.raycast = () => {}
    tilt.add(slab)
    let print: Pane['print'] = null
    let printCanvas: HTMLCanvasElement | null = null
    let printTex: THREE.CanvasTexture | null = null
    if (layout) {
      printCanvas = document.createElement('canvas')
      printTex = new THREE.CanvasTexture(printCanvas)
      printTex.colorSpace = THREE.SRGBColorSpace
      printTex.anisotropy = maxAniso
      print = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: printTex, transparent: true, depthWrite: false, toneMapped: false }))
      print.position.z = 0.6
      print.renderOrder = 3
      print.raycast = () => {}
      tilt.add(print)
    }
    let heroCanvas: HTMLCanvasElement | null = null
    let heroTex: THREE.CanvasTexture | null = null
    if (layout?.hero) {
      const hb = layout.hero
      heroCanvas = document.createElement('canvas')
      heroTex = new THREE.CanvasTexture(heroCanvas)
      heroTex.colorSpace = THREE.SRGBColorSpace
      heroTex.anisotropy = maxAniso
      const hero = new THREE.Mesh(new THREE.PlaneGeometry(hb.w, hb.h), new THREE.MeshBasicMaterial({ map: heroTex, transparent: true, depthWrite: false, toneMapped: false }))
      hero.position.set(-w / 2 + hb.x + hb.w / 2, h / 2 - hb.y - hb.h / 2, 0.7)
      hero.renderOrder = 3
      hero.raycast = () => {}
      tilt.add(hero)
    }
    camera.add(root)
    return {
      root,
      tilt,
      w,
      h,
      faceMat,
      edgeMat,
      steelU,
      print,
      printCanvas,
      printTex,
      heroCanvas,
      heroTex,
      layout,
      keys: [],
      rect: null,
      rot: new THREE.Euler(),
      base: new THREE.Quaternion(),
      away: new THREE.Vector2(),
    }
  }

  function disposePane(p: Pane | null) {
    if (!p) return
    camera.remove(p.root)
    p.root.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      ;(Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose())
    })
    p.printTex?.dispose()
    p.heroTex?.dispose()
    for (const k of p.keys) {
      k.tex.dispose()
      const i = keyMeshes.indexOf(k.body)
      if (i >= 0) keyMeshes.splice(i, 1)
    }
  }

  const printScale = () => Math.min(window.devicePixelRatio || 1, 2) * 2
  let printDark = -1
  /** 바뀌기 전 인쇄를 사진처럼 떠서 새 인쇄 위에 얹고 흐려 없앤다 — 낮밤 · 언어가 툭 바뀌지 않게 */
  const ghosts: { mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; t: number; dur: number }[] = []
  function ghost(canvas: HTMLCanvasElement | null, tex: THREE.CanvasTexture | null, dur: number) {
    if (!nav || !canvas || !tex || !canvas.width || dur <= 0 || reduced) return
    const src = nav.tilt.children.find((o) => (o as THREE.Mesh).isMesh && ((o as THREE.Mesh).material as THREE.MeshBasicMaterial).map === tex) as
      | THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
      | undefined
    if (!src) return
    const snap = document.createElement('canvas')
    snap.width = canvas.width
    snap.height = canvas.height
    snap.getContext('2d')?.drawImage(canvas, 0, 0)
    const t = new THREE.CanvasTexture(snap)
    t.colorSpace = THREE.SRGBColorSpace
    const mesh = new THREE.Mesh(src.geometry, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false }))
    mesh.position.copy(src.position)
    mesh.position.z += 0.02
    mesh.renderOrder = src.renderOrder + 1
    mesh.raycast = () => {}
    nav.tilt.add(mesh)
    ghosts.push({ mesh, t: 0, dur })
  }
  /** 키 윗면 글자는 수지 재질 안에 들어 있어 위에 얹을 수 없다 — 그 캔버스에서 옛 글자와 새 글자를 섞어 넘긴다 */
  const legendFades: { k: Key; from: HTMLCanvasElement; to: HTMLCanvasElement; t: number }[] = []
  function copyCanvas(c: HTMLCanvasElement) {
    if (!c.width || !c.height) return null
    const out = document.createElement('canvas')
    out.width = c.width
    out.height = c.height
    out.getContext('2d')?.drawImage(c, 0, 0)
    return out
  }
  function dropGhost(g: (typeof ghosts)[number]) {
    g.mesh.parent?.remove(g.mesh)
    g.mesh.material.map?.dispose()
    g.mesh.material.dispose()
  }
  function redrawPrint(fade = 0) {
    if (!nav?.printCanvas || !nav.printTex || !nav.layout || !copy) return
    if (fade > 0) {
      ghost(nav.printCanvas, nav.printTex, fade)
      if (heroDone) ghost(nav.heroCanvas, nav.heroTex, fade)
    }
    const t = dark > 0.5 ? THEMES.dark : THEMES.light
    printDark = dark > 0.5 ? 1 : 0
    drawPrint(nav.printCanvas, nav.layout, copy, { ink: t.ink, muted: t.muted, accent: t.accent, rim: t.rim }, printScale())
    nav.printTex.needsUpdate = true
    redrawHero()
  }
  /** 히어로 각인 — 처음 한 번은 레이저로 새기듯(heroAt 부터), 그 뒤로는 다 새겨진 모습 */
  let heroAt = -1
  let heroDone = reduced
  const heroScale = () => Math.min(window.devicePixelRatio || 1, 2) * 1.5
  function redrawHero() {
    if (!nav?.heroCanvas || !nav.heroTex || !nav.layout?.hero || !copy) return true
    const t = dark > 0.5 ? THEMES.dark : THEMES.light
    const reveal = heroDone || heroAt < 0 ? (heroDone ? Infinity : 0) : clock - heroAt
    const done = drawHeroEngrave(nav.heroCanvas, nav.layout.hero, copy, { ink: t.ink, muted: t.muted, accent: t.accent, rim: t.rim }, heroScale(), reveal)
    nav.heroTex.needsUpdate = true
    return done
  }

  function build() {
    for (const g of ghosts.splice(0)) dropGhost(g)
    legendFades.length = 0
    disposePane(nav)
    disposePane(util)
    nav = null
    util = null
    if (!navSpecs.length) return
    if (narrow) {
      const L = rowLayout(navSpecs.length, 92, 16, 12, 30)
      nav = buildPane(L.W, L.H, L.r, null)
      nav.keys = navSpecs.map((s, i) => buildKey({ ...s, index: undefined }, L.rects[i], L.W, L.H, nav!.tilt, 0.35 + i * 0.06))
      nav.rot.set(-0.42, 0, 0)
      nav.away.set(0, 1.4)
    } else {
      const L = tallLayout(navSpecs.length)
      nav = buildPane(L.W, L.H, L.r, L.layout)
      nav.keys = navSpecs.map((s, i) => buildKey(s, L.rects[i], L.W, L.H, nav!.tilt, 0.35 + i * 0.07))
      // 화면 왼쪽에 선 안내판처럼: 얼굴이 오른쪽 아래(책상 · 방 쪽)를 보게 — 오른쪽으로 돌리고(Y) 위를 앞으로 숙인다(X)
      nav.rot.set(0.2, 0.42, 0)
      nav.away.set(-1.2, 0.5)
    }
    const utilShown = shownUtil()
    if (utilShown.length) {
      const L = rowLayout(utilShown.length, 54, 11, 10, 22)
      util = buildPane(L.W, L.H, L.r, null)
      util.keys = utilShown.map((s, i) => buildKey(s, L.rects[i], L.W, L.H, util!.tilt, 0.2 + i * 0.06))
      util.rot.set(0.2, -0.38, 0)
      util.away.set(0, -1.6)
    }
    redrawPrint()
    applyTheme()
    place()
  }

  /** 판이 서서 정면을 보니, 첫 홈(누운 판)처럼 위 앞의 소프트박스가 비치도록 반사 환경을 숙여 준다 */
  const ENV_TILT = new THREE.Euler(0.75, 0, 0)
  const shownUtil = () => utilSpecs.filter((s) => narrow || !s.narrowOnly)
  function applyTheme() {
    const L = THEMES.light
    const D = THEMES.dark
    mix(resinUniforms.uResin.value, L.resin, D.resin)
    mix(resinUniforms.uGlyph.value, L.glyph, D.glyph)
    resinUniforms.uDay.value = 1 - smooth(dark)
    const envK = themeNum((t) => t.env)
    for (const p of [nav, util]) {
      if (!p) continue
      mix(p.faceMat.color, L.pane, D.pane)
      p.edgeMat.color.copy(p.faceMat.color).offsetHSL(0, 0, 0.06)
      p.faceMat.envMapRotation.copy(ENV_TILT)
      p.edgeMat.envMapRotation.copy(ENV_TILT)
      p.faceMat.envMapIntensity = 1.15 * envK
      p.edgeMat.envMapIntensity = 1.5 * envK
      p.steelU.uShadowK.value = themeNum((t) => t.haloIdle)
      for (const k of p.keys) {
        const ms = k.body.material as THREE.MeshPhysicalMaterial[]
        // 방 안은 스튜디오보다 사방이 밝다 — 윗면 반사를 줄여야 먹 글자가 씻겨 나가지 않는다
        for (const m of ms) {
          m.envMapIntensity = 1.5 * envK
          m.envMapRotation.copy(ENV_TILT)
        }
      }
    }
    if ((dark > 0.5 ? 1 : 0) !== printDark) redrawPrint(printDark < 0 ? 0 : 0.9)
    dirty = true
  }

  // ── 자리 맞추기: 판의 네 모서리를 투영해 화면 상자 안에 꼭 맞게 ─────────
  const corner = new THREE.Vector3()
  const qTmp = new THREE.Quaternion()
  function fit(p: Pane, rect: DeckRect, align: 'center' | 'right' | 'bottom') {
    p.rect = rect
    const vh = renderer.domElement.clientHeight || window.innerHeight
    const vw = renderer.domElement.clientWidth || window.innerWidth
    const f = vh / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    qTmp.setFromEuler(p.rot)
    let s = 0.05
    let x = 0
    let y = 0
    for (let it = 0; it < 6; it++) {
      let x0 = Infinity
      let x1 = -Infinity
      let y0 = Infinity
      let y1 = -Infinity
      for (const cx of [-p.w / 2, p.w / 2])
        for (const cy of [-p.h / 2, p.h / 2])
          for (const cz of [-SHEET, KEY_DEPTH + FLOAT_GAP]) {
            corner.set(cx, cy, cz).applyQuaternion(qTmp).multiplyScalar(s)
            corner.x += x
            corner.y += y
            corner.z -= DIST
            const px = vw / 2 + (corner.x / -corner.z) * f
            const py = vh / 2 - (corner.y / -corner.z) * f
            x0 = Math.min(x0, px)
            x1 = Math.max(x1, px)
            y0 = Math.min(y0, py)
            y1 = Math.max(y1, py)
          }
      const k = Math.min(rect.w / (x1 - x0), rect.h / (y1 - y0))
      s *= k
      const bw = (x1 - x0) * k
      const bh = (y1 - y0) * k
      const tx = align === 'right' ? rect.x + rect.w - bw / 2 : rect.x + rect.w / 2
      const ty = align === 'bottom' ? rect.y + rect.h - bh / 2 : rect.y + rect.h / 2
      x += ((tx - (x0 + x1) / 2) * DIST) / f
      y -= ((ty - (y0 + y1) / 2) * DIST) / f
    }
    p.root.scale.setScalar(s)
    p.root.userData.home = new THREE.Vector3(x, y, -DIST)
    p.root.userData.awayPx = new THREE.Vector2(((p.away.x * rect.h) * DIST) / f, ((-p.away.y * rect.h) * DIST) / f)
    p.base.copy(qTmp)
    p.tilt.quaternion.copy(qTmp)
  }

  function place() {
    if (nav) fit(nav, navRect, narrow ? 'bottom' : 'center')
    if (util) fit(util, utilRect, 'right')
    dirty = true
  }

  function keyOn(k: Key) {
    if (k.spec.disabled) return 0
    return k.spec.id === hover || k.spec.id === lit ? 1 : 0
  }

  return {
    setContent(nextNav, nextUtil, nextCopy) {
      const same =
        nav &&
        nextNav.length === navSpecs.length &&
        nextUtil.filter((s) => narrow || !s.narrowOnly).length === (util?.keys.length ?? 0) &&
        nextNav.every((s, i) => s.id === navSpecs[i].id)
      navSpecs = nextNav
      utilSpecs = nextUtil
      copy = nextCopy
      if (!same) {
        build()
        return
      }
      // 글자만 바뀜 — 각인 · 키 윗면만 다시 찍는다
      for (const [p, specs] of [
        [nav, nextNav],
        [util, shownUtil()],
      ] as const)
        p?.keys.forEach((k, i) => {
          const before = JSON.stringify(k.spec) === JSON.stringify(specs[i]) ? null : copyCanvas(k.canvas)
          k.spec = specs[i]
          drawLegend(k.canvas, k.w - KEY_BEVEL * 2, k.h - KEY_BEVEL * 2, narrow && p === nav ? { ...specs[i], index: undefined } : specs[i])
          if (!reduced && before) legendFades.push({ k, from: before, to: copyCanvas(k.canvas)!, t: 0 })
          k.tex.needsUpdate = true
        })
      redrawPrint(0.55)
      dirty = true
    },
    layout(n, u, nextNarrow) {
      navRect = n
      utilRect = u
      if (nextNarrow !== narrow) {
        narrow = nextNarrow
        build()
      } else place()
    },
    setDark(k) {
      if (Math.abs(k - dark) < 1e-4) return
      dark = k
      applyTheme()
    },
    pick(raycaster) {
      if (show.x < 0.9 || show.target < 1) return null
      const hit = raycaster.intersectObjects(keyMeshes, false)[0]
      return (hit?.object.userData.deckKey as string | undefined) ?? null
    },
    setHover(id) {
      if (hover === id) return
      hover = id
      dirty = true
    },
    setLit(id) {
      if (lit === id) return
      lit = id
      dirty = true
    },
    press(id) {
      pressed = id
      dirty = true
    },
    setPointer(x, y) {
      tiltX.target = x
      tiltY.target = y
    },
    setShown(on, instant) {
      const goal = on ? 1 : 0
      if (instant) {
        show.x = show.target = goal
        show.v = 0
        dirty = true
        return
      }
      if (show.target === goal) return
      show.target = goal
      // 돌아오면 키가 다시 한 개씩 솟는다(판이 거의 자리 잡을 즈음)
      if (on) introAt = clock + 0.12
      dirty = true
    },
    update(dt, time) {
      clock = time
      let moving = dirty
      dirty = false
      if (show.step(dt, reduced)) moving = true
      if (tiltX.step(dt, reduced)) moving = true
      if (tiltY.step(dt, reduced)) moving = true
      for (let i = legendFades.length - 1; i >= 0; i--) {
        const f = legendFades[i]
        f.t = Math.min(1, f.t + dt / 0.5)
        const ctx = f.k.canvas.getContext('2d')
        if (ctx) {
          const e = f.t * f.t * (3 - 2 * f.t)
          ctx.save()
          ctx.setTransform(1, 0, 0, 1, 0, 0)
          ctx.clearRect(0, 0, f.k.canvas.width, f.k.canvas.height)
          ctx.globalAlpha = 1 - e
          ctx.drawImage(f.from, 0, 0)
          ctx.globalAlpha = e
          ctx.drawImage(f.to, 0, 0)
          ctx.restore()
          f.k.tex.needsUpdate = true
        }
        moving = true
        if (f.t >= 1) legendFades.splice(i, 1)
      }
      for (let i = ghosts.length - 1; i >= 0; i--) {
        const g = ghosts[i]
        g.t = Math.min(1, g.t + dt / g.dur)
        g.mesh.material.opacity = 1 - g.t * g.t * (3 - 2 * g.t)
        moving = true
        if (g.t >= 1) {
          dropGhost(g)
          ghosts.splice(i, 1)
        }
      }
      // 히어로 새기기 — 판이 처음 보이면 시작, 다 새기면 키가 솟는다
      if (!heroDone && nav?.layout?.hero && copy) {
        if (heroAt < 0) {
          heroAt = clock + 0.35
          introAt = Math.max(introAt, clock + 1.55)
        }
        if (redrawHero()) heroDone = true
        moving = true
      }
      const e = show.x
      for (const p of [nav, util]) {
        if (!p || !p.root.userData.home) continue
        const home = p.root.userData.home as THREE.Vector3
        const away = p.root.userData.awayPx as THREE.Vector2
        // 비켜 설 때: 바깥으로 미끄러지며 살짝 돌아 눕는다
        const off = 1 - e
        p.root.position.set(home.x + away.x * off, home.y + away.y * off, home.z - off * 30)
        p.root.visible = e > 0.002
        eTilt.set(-tiltY.x * 0.07 + off * 0.35 * Math.sign(away.y || 1), tiltX.x * 0.09 - off * 0.25 * Math.sign(away.x || 0), 0)
        p.tilt.quaternion.copy(qTilt.setFromEuler(eTilt)).multiply(p.base)
        p.steelU.uKeyCount.value = p.keys.length
        p.keys.forEach((k, i) => {
          // 판 위로 한 개씩 솟는다(처음 · 다시 돌아올 때) — 살짝 넘쳤다 앉는다
          const t = clamp01((clock - introAt - k.delay) / 0.5)
          const intro = reduced ? 1 : t <= 0 ? 0 : easeOutBack(t)
          const hov = k.spec.id === hover ? 1 : 0
          const prs = k.spec.id === pressed ? 1 : 0
          // 누르면 전구가 한 단 더 밝아진다
          const on = keyOn(k) * (prs ? 1.45 : 1)
          const k0 = k.on
          k.on = reduced ? on : damp(k.on, on, 10, dt)
          k.z.target = FLOAT_GAP + hov * HOVER_LIFT - prs * (FLOAT_GAP - SINK)
          if (k.z.step(dt, reduced)) moving = true
          if (Math.abs(k.on - k0) > 1e-4 || t < 1) moving = true
          const z = k.z.x * intro - (1 - Math.min(1, intro)) * KEY_DEPTH
          k.group.position.z = z
          k.group.visible = intro > 0.01
          k.u.uOn.value = k.on
          p.steelU.uKeyRect.value[i].set(k.cx, k.cy, k.w / 2, k.h / 2)
          p.steelU.uKeyMeta.value[i].set(k.r, Math.max(0, z) / FLOAT_GAP, k.on, clamp01(intro))
          // 판에 번지는 빛 — 밝은 낮의 강철 위에선 더 세게 비춰야 보인다
          p.steelU.uKeyTone.value[i].copy(KEY_LIGHT).multiplyScalar(1 + 1.2 * (1 - smooth(dark)))
        })
      }
      return moving
    },
    dispose() {
      disposePane(nav)
      disposePane(util)
      env.dispose()
      disposeBrushed()
    },
  }
}
