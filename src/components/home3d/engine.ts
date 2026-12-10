// Home 3D 엔진 — 사진 스튜디오 바닥에 놓인 헤어라인 강판 한 장과, 그 위에 한 뼘 떠 있는 두꺼운 유리 키 다섯.
//
// 연출은 제품 사진이다: 카메라는 비스듬히 내려다보고(판은 바닥에 누워 대각선으로 놓였다), 오른쪽 아래 앞에서 드는
// 스포트가 바닥에 밝은 웅덩이를, 판 그림자를 왼쪽 위로 드리운다. 켜진 유리 키는 제 색으로 물들고 그 빛이 강판과
// 바닥에 고인다(블룸이 유리의 빛 번짐을 맡는다). 히어로 글자는 화면의 진짜 글자(HTML)이고, 판이 놓일 자리는
// React 쪽의 무대 요소(stage)가 CSS 로 정한다 — 엔진은 그 상자 안에 판이 들어오도록 투영해서 크기를 맞춘다.
//
// 키를 누르면 원본(실시간 성형 시뮬레이션)의 조절판 ⇄ 스튜디오 뒤집기와 같은 문법으로 판이 「휙」 돈다: 뒤집기 값
// 하나(0..1, 시간상수 0.16초)를 앞 · 뒤 두 판이 나눠 쥐고, 반쯤(옆으로 선 때) 보이는 쪽이 바뀐다. 여기서는 도는
// 동안 판이 바닥에서 들려 일어서서 정면을 본다 — 뒷면은 TV 이고, 다 돌면 TV 가 켜져 실제 페이지가 돈다
// (CSS3DRenderer 가 iframe 을 화면 자리에 붙인다).
//
// 접근성은 React 쪽의 실제 링크 · 단추가 맡는다. 키보드 포커스가 오면 해당 키에 불이 들어온다(setFocus).
import * as THREE from 'three'
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { TV_FRAME_NAME } from '@/lib/tv-embed'
import { THEMES, type HomeTheme, type ThemeId } from './theme'
import { drawLegend, drawModulePrint, drawPrint, type KeyFace, type ModuleLayout, type ModuleMeta, type PrintCopy, type PrintLayout } from './draw'
import {
  createPaneMaterials,
  createResinMaterial,
  createStudioEnvironment,
  createSteelKeyUniforms,
  disposeBrushed,
  MAX_PANE_KEYS,
  resinUniforms,
  roundedShape,
  type KeyUniforms,
  type SteelKeyUniforms,
} from './materials'
import { createFloor, MAX_FLOOR_SHADOWS } from './floor'

export interface KeySpec extends KeyFace {
  id: string
  /** 켜진 유리의 색(화면 값 hex) */
  tone: string
}

export interface EngineOptions {
  theme: ThemeId
  reducedMotion: boolean
  nav: KeySpec[]
  util: KeySpec[]
  copy: PrintCopy
  onActivate: (id: string) => void
  /** 모듈(TV)이 열리고 닫힐 때 — 열린 모듈 id, 닫히면 null */
  onModule?: (id: string | null) => void
  /** 모듈 판의 키(뒤로 · 크게 열기) */
  moduleKeys: KeySpec[]
  /** 판이 놓일 화면 상자(이 요소의 크기 · 자리에 맞춘다). 없으면 화면 가운데 */
  stage?: HTMLElement | null
}

export interface HomeEngine {
  setTheme(theme: ThemeId): void
  setContent(nav: KeySpec[], util: KeySpec[], copy: PrintCopy): void
  setFocus(id: string | null): void
  /** 키 쪽으로 카메라가 빨려 들어간다 — 끝나면 resolve(덮개는 React 가 함께 올린다). */
  leave(id: string): Promise<void>
  /** 판을 뒤집어 모듈(TV)을 연다. */
  openModule(meta: ModuleMeta): void
  /** TV 를 끄고 판을 바닥에 되눕힌다. `replay` 면 판이 처음처럼 다시 내려앉는다(필름이 끝났을 때). */
  closeModule(replay?: boolean): void
  /** TV 안의 지금 주소(같은 출처면 경로, 아니면 처음 연 주소). */
  modulePath(): string | null
  dispose(): void
}

const FOV = 30
/** 강판 두께 · 둘레 모따기(거울 연마) */
const SHEET = 10
const SHEET_BEVEL = 2.5
/** 유리 키 두께 · 강판에서 떠 있는 높이 · 둥근 모서리 */
const KEY_DEPTH = 24
const FLOAT_GAP = 10
const KEY_BEVEL = 6.5
const SINK = 3.5
const PRESSED_H = 0.45
const HOVER_LIFT = 5
const THEME_DUR = 0.7
/** 뒤집기 시간상수(초) — 원본 조절판 ⇄ 스튜디오와 같은 값. 도는 동안 카메라 쪽으로 나오는 깊이(판 px) */
const FLIP_TAU = 0.16
const FLIP_Z = 140
/** 바닥에 누운 자세: 윗변이 멀어지게 눕히고(X), 판 자체는 대각선으로 돌려 놓는다(Z).
 *  폰은 세로로 좁아 덜 돌리고 덜 눕힌다 — 키 글자가 읽힐 만큼 판이 화면 폭을 쓰게 */
const LIE = { wide: { tilt: -0.78, yaw: 0.6 }, narrow: { tilt: -0.66, yaw: 0.2 } }
/** TV 가 켜지는 · 꺼지는 시간(ms) */
const TV_ON_MS = 420
const TV_OFF_MS = 260

type Mode = 'wide' | 'narrow'
type Rect = { x: number; y: number; w: number; h: number }

interface Key {
  spec: KeySpec
  w: number
  h: number
  /** 모서리 반지름 · 판 좌표의 가운데 */
  r: number
  cx: number
  cy: number
  group: THREE.Group
  body: THREE.Mesh
  u: KeyUniforms
  canvas: HTMLCanvasElement
  tex: THREE.CanvasTexture
  z0: number
  /** 판이 내려앉은 뒤 몇 초에 솟는지 */
  delay: number
  on: number
  press: number
}

interface Pose {
  pos: THREE.Vector3
  scale: number
}

interface Pane {
  root: THREE.Group
  w: number
  h: number
  r: number
  slab: THREE.Mesh
  faceMat: THREE.MeshPhysicalMaterial
  edgeMat: THREE.MeshPhysicalMaterial
  /** 강판이 그리는 키 그림자 · 빛 웅덩이 */
  steelU: SteelKeyUniforms
  print: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial> | null
  printCanvas: HTMLCanvasElement | null
  printTex: THREE.CanvasTexture | null
  layout: PrintLayout | null
  keys: Key[]
  /** 뒤집기에서 맡는 쪽: front = 0 에서 보임(누운 판), back = 1 에서 보임(선 TV), none = 뒤집지 않음 */
  side: 'front' | 'back' | 'none'
  /** 처음 내려앉는 시각(초) — 다시 세우면(replay) 바뀐다 */
  introAt: number
  /** 누운 자세 · 선 자세(뒤집기 값으로 사이를 잇는다) */
  lie: Pose
  up: Pose
  /** 포인터 기울기 배율 */
  tiltK: number
}

interface ThemeColors {
  floorNear: THREE.Color
  floorFar: THREE.Color
  hot: THREE.Color
  resin: THREE.Color
  glyph: THREE.Color
  pane: THREE.Color
}

const colorsOf = (t: HomeTheme): ThemeColors => ({
  floorNear: new THREE.Color(t.floorNear),
  floorFar: new THREE.Color(t.floorFar),
  hot: new THREE.Color(t.hot),
  resin: new THREE.Color(t.resin),
  glyph: new THREE.Color(t.glyph),
  pane: new THREE.Color(t.pane),
})
const THEME_COLORS: Record<ThemeId, ThemeColors> = { light: colorsOf(THEMES.light), dark: colorsOf(THEMES.dark) }

const smooth = (k: number) => k * k * (3 - 2 * k)
const easeOut = (k: number) => 1 - Math.pow(1 - k, 3)
const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const approach = (v: number, target: number, rate: number, dt: number) => v + (target - v) * (1 - Math.exp(-rate * dt))

/**
 * 큰 판(앞면) — 알약 꼴 유리 키 다섯이 나란히 누운 강판. 아래 가장자리에 각인 한 줄.
 * 참고: Glass Buttons(Spline community) 의 「쟁반 위 유리 알약」.
 */
function deckLayout(n: number) {
  const pad = 40
  const pw = 440
  const ph = 88
  const gap = 20
  const bottom = 58
  const W = pw + pad * 2
  const H = pad + n * ph + (n - 1) * gap + bottom
  const rects: Rect[] = Array.from({ length: n }, (_, i) => ({ x: pad, y: pad + i * (ph + gap), w: pw, h: ph }))
  const layout: PrintLayout = { w: W, h: H, r: 46, pad, engraveY: H - bottom / 2 + 4 }
  return { W, H, r: 46, rects, layout }
}

function utilLayout(n: number) {
  const k = 54
  const pad = 11
  const gap = 10
  const W = n * k + (n - 1) * gap + pad * 2
  const H = k + pad * 2
  const rects = Array.from({ length: n }, (_, i) => ({ x: pad + i * (k + gap), y: pad, w: k, h: k }))
  return { W, H, r: 22, rects }
}

/** 모듈 판(뒷면): 위에 TV 화면, 아래 띠에 제목 · 스피커 · 키 둘(뒤로 · 크게 열기). */
function moduleLayout(mode: Mode) {
  const wide = mode === 'wide'
  const W = wide ? 1040 : 360
  const pad = wide ? 28 : 14
  const k = wide ? 62 : 52
  const gap = wide ? 12 : 8
  const stripH = k + (wide ? 4 : 2)
  const sw = W - pad * 2
  const sh = wide ? Math.round((sw * 9) / 16) : 540
  const H = pad + sh + (wide ? 18 : 12) + stripH + pad
  const stripY = pad + sh + (wide ? 18 : 12)
  const keysX = W - pad - k * 2 - gap
  const rects = [
    { x: keysX, y: stripY + (stripH - k) / 2, w: k, h: k },
    { x: keysX + k + gap, y: stripY + (stripH - k) / 2, w: k, h: k },
  ]
  const layout: ModuleLayout = {
    w: W,
    h: H,
    r: wide ? 30 : 26,
    screen: { x: pad, y: pad, w: sw, h: sh },
    strip: { x: pad + 4, y: stripY, w: sw, h: stripH },
    keysX,
    narrow: !wide,
  }
  // iframe 은 데스크톱 · 폰 페이지 폭으로 그려 화면 크기로 줄인다
  const frameW = wide ? 1280 : 390
  return { W, H, r: layout.r, rects, layout, frameW }
}

export async function createHomeEngine(canvas: HTMLCanvasElement, opts: EngineOptions): Promise<HomeEngine> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance' })
  const pixelRatio = Math.min(window.devicePixelRatio || 1, 2)
  renderer.setPixelRatio(pixelRatio)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.NeutralToneMapping
  renderer.toneMappingExposure = 1
  renderer.transmissionResolutionScale = 1

  const scene = new THREE.Scene()
  const env = createStudioEnvironment(renderer)
  scene.environment = env

  const camera = new THREE.PerspectiveCamera(FOV, 1, 10, 80000)
  // 오른쪽 아래 앞에서 드는 스포트(바닥 웅덩이와 같은 쪽) — 유리 · 강판 모서리의 반짝임만 보탠다
  const sun = new THREE.DirectionalLight(0xfff4e6, 0.3)
  sun.position.set(0.7, -0.25, 1)
  scene.add(sun)

  // 후처리: 장면(멀티샘플) → 블룸(빛나는 유리 · 반짝임만) → 톤매핑 · sRGB
  const composerTarget = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 })
  const composer = new EffectComposer(renderer, composerTarget)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.5, 0, 0.98)
  // 넓은 단계(작은 밉)의 몫을 깎는다 — 그대로 두면 어두운 테마에서 켜진 키 빛이 화면 전체를 물들인다
  bloom.compositeMaterial.uniforms.bloomFactors.value = [1.0, 0.7, 0.3, 0.08, 0.02]
  composer.addPass(bloom)
  composer.addPass(new OutputPass())

  const floor = createFloor()
  scene.add(floor.mesh)

  // 자세
  const qLie = new THREE.Quaternion()
  const qFloor = new THREE.Quaternion()
  const qFloorInv = new THREE.Quaternion()
  const nFloor = new THREE.Vector3()
  let lieYaw = LIE.wide.yaw
  function setLie(m: Mode) {
    const L = LIE[m]
    lieYaw = L.yaw
    qLie.setFromEuler(new THREE.Euler(L.tilt, 0, L.yaw, 'XYZ'))
    qFloor.setFromEuler(new THREE.Euler(L.tilt, 0, 0, 'XYZ'))
    qFloorInv.copy(qFloor).invert()
    nFloor.set(0, 0, 1).applyQuaternion(qFloor)
  }
  setLie('wide')
  const qUp = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.05, -0.035, 0, 'XYZ'))
  const qUtil = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.42, 0.12, 0, 'XYZ'))
  const Y_AXIS = new THREE.Vector3(0, 1, 0)

  // ── 테마 상태 ─────────────────────────────────────────────
  let themeFrom: ThemeId = opts.theme
  let themeTo: ThemeId = opts.theme
  let themeK = 1
  let printTheme: ThemeId = opts.theme
  const themeValue = (pick: (t: HomeTheme) => number, e: number) =>
    pick(THEMES[themeFrom]) + (pick(THEMES[themeTo]) - pick(THEMES[themeFrom])) * e
  let haloIdle = THEMES[opts.theme].haloIdle

  // ── 판 · 키 ───────────────────────────────────────────────
  let copy = opts.copy
  let navSpecs = opts.nav
  let utilSpecs = opts.util
  const moduleKeySpecs = opts.moduleKeys
  const reduced = opts.reducedMotion
  let mode: Mode = 'wide'
  let deck: Pane | null = null
  let util: Pane | null = null
  let mod: Pane | null = null
  let modLayout: ReturnType<typeof moduleLayout> | null = null
  let modMeta: ModuleMeta | null = null
  let modPower = 0
  const keyMeshes: THREE.Object3D[] = []
  let flip = 0
  let flipGoal = 0

  function buildKey(spec: KeySpec, rect: Rect, paneW: number, paneH: number, parent: THREE.Group, delay: number): Key {
    const { w, h } = rect
    const b = KEY_BEVEL
    // 길쭉하면 알약(끝이 반원), 아니면 둥근 네모
    const r = w / h > 2 ? h / 2 : Math.min(w, h) * 0.24
    const geo = new THREE.ExtrudeGeometry(roundedShape(w - b * 2, h - b * 2, r - b), {
      depth: KEY_DEPTH - b * 2,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 10,
      curveSegments: 24,
    })
    geo.translate(0, 0, b) // 바닥 = z 0, 윗면 = z KEY_DEPTH
    const cw = w - b * 2
    const ch = h - b * 2
    const kc = document.createElement('canvas')
    drawLegend(kc, cw, ch, spec)
    const tex = new THREE.CanvasTexture(kc)
    tex.colorSpace = THREE.NoColorSpace
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping
    tex.repeat.set(1 / cw, 1 / ch)
    tex.offset.set(0.5, 0.5)
    tex.anisotropy = renderer.capabilities.getMaxAnisotropy()
    const u: KeyUniforms = {
      uTone: { value: new THREE.Color(spec.tone) },
      uOn: { value: 0 },
      uHalf: { value: new THREE.Vector2(cw / 2, ch / 2) },
    }
    const body = new THREE.Mesh(geo, [createResinMaterial(u, tex), createResinMaterial(u, null)])
    body.userData.keyId = spec.id
    body.userData.paneRoot = parent
    const group = new THREE.Group()
    group.add(body)
    const cx = rect.x + w / 2 - paneW / 2
    const cy = paneH / 2 - (rect.y + h / 2)
    group.position.set(cx, cy, FLOAT_GAP)
    parent.add(group)
    keyMeshes.push(body)
    return { spec, w, h, r, cx, cy, group, body, u, canvas: kc, tex, z0: FLOAT_GAP, delay, on: 0, press: 0 }
  }

  function buildPane(w: number, h: number, r: number, layout: PrintLayout | ModuleLayout | null, side: Pane['side']): Pane {
    const root = new THREE.Group()
    const b = SHEET_BEVEL
    const geo = new THREE.ExtrudeGeometry(roundedShape(w - b * 2, h - b * 2, r - b), {
      depth: SHEET - b * 2,
      bevelEnabled: true,
      bevelThickness: b,
      bevelSize: b,
      bevelSegments: 4,
      curveSegments: 32,
    })
    // 윗면 = z -0.5, 바닥 = z -SHEET-0.5
    geo.translate(0, 0, -(SHEET - b) - 0.5)
    const steelU = createSteelKeyUniforms()
    steelU.uShadowK.value = haloIdle
    const [faceMat, edgeMat] = createPaneMaterials(steelU)
    faceMat.color.copy(THEME_COLORS[themeTo].pane)
    edgeMat.color.copy(faceMat.color).offsetHSL(0, 0, 0.06)
    const slab = new THREE.Mesh(geo, [faceMat, edgeMat])
    slab.raycast = () => {}
    root.add(slab)
    let print: Pane['print'] = null
    let printCanvas: HTMLCanvasElement | null = null
    let printTex: THREE.CanvasTexture | null = null
    if (layout) {
      printCanvas = document.createElement('canvas')
      printTex = new THREE.CanvasTexture(printCanvas)
      printTex.colorSpace = THREE.SRGBColorSpace
      printTex.anisotropy = renderer.capabilities.getMaxAnisotropy()
      print = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        new THREE.MeshBasicMaterial({ map: printTex, transparent: true, depthWrite: false, opacity: 0 }),
      )
      print.position.z = 0.6
      print.renderOrder = 3
      print.raycast = () => {}
      root.add(print)
    }
    scene.add(root)
    return {
      root,
      w,
      h,
      r,
      slab,
      faceMat,
      edgeMat,
      steelU,
      print,
      printCanvas,
      printTex,
      layout: layout && 'engraveY' in layout ? layout : null,
      keys: [],
      side,
      introAt: 0,
      lie: { pos: new THREE.Vector3(), scale: 1 },
      up: { pos: new THREE.Vector3(), scale: 1 },
      tiltK: 1,
    }
  }

  const printScale = () => Math.min(window.devicePixelRatio || 1, 2) * 2

  function redrawPrint(p: Pane, theme: ThemeId) {
    if (!p.printCanvas || !p.printTex || !p.layout) return
    const t = THEMES[theme]
    drawPrint(p.printCanvas, p.layout, copy, { ink: t.ink, muted: t.muted, accent: t.accent, rim: t.rim }, printScale())
    p.printTex.needsUpdate = true
  }

  function disposePane(p: Pane | null) {
    if (!p) return
    scene.remove(p.root)
    p.root.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mat = m.material as THREE.Material | THREE.Material[] | undefined
      ;(Array.isArray(mat) ? mat : mat ? [mat] : []).forEach((x) => x.dispose())
    })
    p.printTex?.dispose()
    p.keys.forEach((k) => k.tex.dispose())
    for (const k of p.keys) {
      const i = keyMeshes.indexOf(k.body)
      if (i >= 0) keyMeshes.splice(i, 1)
    }
  }

  function buildDeck() {
    const L = deckLayout(navSpecs.length)
    deck = buildPane(L.W, L.H, L.r, L.layout, 'front')
    deck.keys = navSpecs.map((s, i) => buildKey(s, L.rects[i], L.W, L.H, deck!.root, 0.5 + i * 0.08))
    redrawPrint(deck, printTheme)
  }

  // ── 모듈 판(TV) ────────────────────────────────────────────
  // TV 화면에 띄울 실제 페이지: CSS3D 층의 iframe. 화면 메시(검은 유리) 바로 앞에 붙는다
  const cssRenderer = new CSS3DRenderer()
  const cssEl = cssRenderer.domElement
  cssEl.style.position = 'absolute'
  cssEl.style.inset = '0'
  cssEl.style.pointerEvents = 'none'
  canvas.parentElement?.insertBefore(cssEl, canvas.nextSibling)
  const tvWrap = document.createElement('div')
  const tvInner = document.createElement('div')
  const tvFrame = document.createElement('iframe')
  tvFrame.name = TV_FRAME_NAME
  tvFrame.title = 'TV'
  tvFrame.allow = 'autoplay; fullscreen'
  tvInner.appendChild(tvFrame)
  tvWrap.appendChild(tvInner)
  Object.assign(tvWrap.style, { pointerEvents: 'auto', borderRadius: '10px', overflow: 'hidden', background: '#000' })
  Object.assign(tvInner.style, {
    width: '100%',
    height: '100%',
    transformOrigin: '50% 50%',
    transform: 'scale(1, 0.004)',
    opacity: '0',
    filter: 'brightness(3)',
  })
  Object.assign(tvFrame.style, { width: '100%', height: '100%', border: '0', display: 'block', background: '#000' })
  const tvObject = new CSS3DObject(tvWrap)
  tvObject.visible = false
  let tvOn = false
  /** 끄는 중 — 그동안 프레임 루프가 TV 를 다시 켜지 않게 */
  let tvClosing = false
  let tvTimer = 0

  function tvPower(on: boolean, after?: () => void) {
    window.clearTimeout(tvTimer)
    tvOn = on
    if (reduced) {
      tvInner.style.transition = 'none'
      tvInner.style.transform = on ? 'none' : 'scale(1, 0.004)'
      tvInner.style.opacity = on ? '1' : '0'
      tvInner.style.filter = 'none'
      after?.()
      return
    }
    if (on) {
      // 브라운관처럼: 가로 한 줄이 밝게 서고 → 위아래로 펼쳐지며 밝기가 가라앉는다
      tvInner.style.transition = 'none'
      tvInner.style.transform = 'scale(0.6, 0.004)'
      tvInner.style.opacity = '1'
      tvInner.style.filter = 'brightness(4)'
      void tvInner.offsetWidth
      tvInner.style.transition = `transform ${TV_ON_MS}ms cubic-bezier(.2,.9,.25,1), filter ${TV_ON_MS + 280}ms ease-out`
      tvInner.style.transform = 'scale(1, 1)'
      tvInner.style.filter = 'brightness(1)'
      tvTimer = window.setTimeout(() => after?.(), TV_ON_MS)
    } else {
      tvInner.style.transition = `transform ${TV_OFF_MS}ms cubic-bezier(.6,0,.9,.4), opacity ${TV_OFF_MS}ms ease-in ${TV_OFF_MS * 0.6}ms, filter ${TV_OFF_MS}ms`
      tvInner.style.transform = 'scale(0.02, 0.004)'
      tvInner.style.filter = 'brightness(3)'
      tvInner.style.opacity = '0'
      tvTimer = window.setTimeout(() => after?.(), TV_OFF_MS + 60)
    }
  }

  function redrawModule() {
    if (!mod || !modLayout || !modMeta || !mod.printCanvas || !mod.printTex) return
    const t = THEMES[printTheme]
    // 강판 위 작은 글자는 흐린 색이면 결에 묻혀 — 먹색에 가깝게
    drawModulePrint(mod.printCanvas, modLayout.layout, modMeta, { ink: t.ink, muted: t.ink, accent: t.accent, rim: t.rim }, printScale() * 0.75, modPower)
    mod.printTex.needsUpdate = true
  }

  function buildModule() {
    if (mod) {
      mod.root.remove(tvObject)
      disposePane(mod)
    }
    const L = moduleLayout(mode)
    modLayout = L
    mod = buildPane(L.W, L.H, L.r, L.layout, 'back')
    mod.tiltK = 0.3
    mod.root.visible = false
    mod.keys = moduleKeySpecs.map((s, i) => buildKey(s, L.rects[i], L.W, L.H, mod!.root, 0))
    // 검은 유리 화면 — 꺼져 있을 땐 스튜디오 소프트박스가 비친다
    const S = L.layout.screen
    const screen = new THREE.Mesh(
      new THREE.ShapeGeometry(roundedShape(S.w, S.h, 10), 8),
      new THREE.MeshPhysicalMaterial({ color: 0x07080a, roughness: 0.16, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.3 }),
    )
    screen.position.set(S.x + S.w / 2 - L.W / 2, L.H / 2 - (S.y + S.h / 2), 0.9)
    screen.raycast = () => {}
    mod.root.add(screen)
    // iframe: 페이지 폭(frameW)으로 그려 화면 크기로 줄인다
    const k = S.w / L.frameW
    tvWrap.style.width = `${L.frameW}px`
    tvWrap.style.height = `${Math.round(S.h / k)}px`
    tvObject.scale.setScalar(k)
    tvObject.position.set(screen.position.x, screen.position.y, 1.4)
    mod.root.add(tvObject)
    redrawModule()
  }

  function buildUtil() {
    const L = utilLayout(utilSpecs.length)
    util = buildPane(L.W, L.H, L.r, null, 'none')
    util.tiltK = 0.5
    util.keys = utilSpecs.map((s, i) => buildKey(s, L.rects[i], L.W, L.H, util!.root, 0.4 + i * 0.08))
  }

  // ── 크기 · 자리 맞추기 ─────────────────────────────────────
  let vw = 1
  let vh = 1
  let camZ = 1000
  const vA = new THREE.Vector3()
  const vB = new THREE.Vector3()
  const floorPoint = new THREE.Vector3()

  /** 판(w × h, 키 높이까지)을 자세 q · 크기 s · 자리 pos 로 놓았을 때 화면에 차지하는 상자(px). */
  function projectBox(w: number, h: number, q: THREE.Quaternion, s: number, pos: THREE.Vector3) {
    let x0 = Infinity
    let y0 = Infinity
    let x1 = -Infinity
    let y1 = -Infinity
    for (const zx of [-SHEET, FLOAT_GAP + KEY_DEPTH])
      for (const sx of [-1, 1])
        for (const sy of [-1, 1]) {
          vA.set((sx * w) / 2, (sy * h) / 2, zx).applyQuaternion(q).multiplyScalar(s).add(pos).project(camera)
          const px = (vA.x * 0.5 + 0.5) * vw
          const py = (-vA.y * 0.5 + 0.5) * vh
          x0 = Math.min(x0, px)
          x1 = Math.max(x1, px)
          y0 = Math.min(y0, py)
          y1 = Math.max(y1, py)
        }
    return { x0, y0, x1, y1 }
  }

  /** 화면 상자 안에 꼭 맞게 — 원근 때문에 몇 번 고쳐 맞춘다. */
  function fit(w: number, h: number, q: THREE.Quaternion, box: Rect, maxScale: number): Pose {
    const pos = new THREE.Vector3(box.x + box.w / 2 - vw / 2, vh / 2 - (box.y + box.h / 2), 0)
    let s = 1
    for (let i = 0; i < 5; i++) {
      let b = projectBox(w, h, q, s, pos)
      s = Math.min(maxScale, s * Math.min(box.w / Math.max(1, b.x1 - b.x0), box.h / Math.max(1, b.y1 - b.y0)))
      b = projectBox(w, h, q, s, pos)
      pos.x += box.x + box.w / 2 - (b.x0 + b.x1) / 2
      pos.y -= box.y + box.h / 2 - (b.y0 + b.y1) / 2
    }
    return { pos, scale: s }
  }

  function stageBox(): Rect {
    const host = (canvas.parentElement ?? canvas).getBoundingClientRect()
    const r = opts.stage?.getBoundingClientRect()
    if (r && r.width > 10 && r.height > 10) return { x: r.left - host.left, y: r.top - host.top, w: r.width, h: r.height }
    return { x: vw * 0.15, y: vh * 0.15, w: vw * 0.7, h: vh * 0.7 }
  }

  function resize() {
    const rect = canvas.parentElement?.getBoundingClientRect() ?? canvas.getBoundingClientRect()
    vw = Math.max(1, rect.width)
    vh = Math.max(1, rect.height)
    renderer.setSize(vw, vh, false)
    composer.setPixelRatio(pixelRatio)
    composer.setSize(vw, vh)
    cssRenderer.setSize(vw, vh)
    camera.aspect = vw / vh
    camZ = vh / 2 / Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    camera.position.set(0, 0, camZ)
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()

    const nextMode: Mode = vw < 760 ? 'narrow' : 'wide'
    if (nextMode !== mode || !mod) {
      mode = nextMode
      setLie(mode)
      buildModule()
    }
    if (!deck) buildDeck()
    if (!util) buildUtil()

    // 누운 판: 무대 상자에 맞춘다
    deck!.lie = fit(deck!.w, deck!.h, qLie, stageBox(), 1.25)
    // 선 TV: 화면을 거의 다 쓴다
    const upBox: Rect =
      mode === 'narrow' ? { x: 10, y: 70, w: vw - 20, h: vh - 86 } : { x: 48, y: 84, w: vw - 96, h: vh - 120 }
    mod!.up = fit(mod!.w, mod!.h, qUp, upBox, 1.3)
    // 두 판은 서로의 자세를 이어받는다 — 앞판은 일어서며 TV 크기로 커지고, TV 는 누운 판 크기에서 출발한다
    mod!.lie = { pos: deck!.lie.pos.clone(), scale: (deck!.lie.scale * deck!.w) / mod!.w }
    deck!.up = { pos: mod!.up.pos.clone(), scale: (mod!.up.scale * mod!.w) / deck!.w }
    // 오른쪽 위의 작은 리모컨(테마 · 언어)
    const m = mode === 'narrow' ? 12 : 22
    const uw = mode === 'narrow' ? 96 : 112
    util!.lie = fit(util!.w, util!.h, qUtil, { x: vw - m - uw, y: m, w: uw, h: uw * 0.6 }, 1)
    util!.up = util!.lie

    // 바닥: 누운 판의 바닥면을 지난다
    floorPoint.copy(deck!.lie.pos).addScaledVector(nFloor, -(SHEET + 0.5) * deck!.lie.scale - 0.5)
    floor.mesh.position.copy(floorPoint)
    floor.mesh.quaternion.copy(qFloor)
    const s = deck!.lie.scale
    floor.uniforms.uSpan.value = 700 * s
    floor.uniforms.uHotR.value = 820 * s
    // 스포트 웅덩이: 판의 오른쪽 아래 앞
    toFloor(vB.copy(deck!.lie.pos), vA)
    floor.uniforms.uHotPos.value.set(vA.x + 360 * s, vA.y - 260 * s)
  }

  /** 세계 좌표 → 바닥 자기 좌표(px) */
  function toFloor(world: THREE.Vector3, out: THREE.Vector3) {
    return out.copy(world).sub(floorPoint).applyQuaternion(qFloorInv)
  }

  // ── 입력 ───────────────────────────────────────────────────
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2(9, 9)
  const pointer = new THREE.Vector2(0, 0) // 기울기용 -1..1
  let pointerDirty = false
  let hover: string | null = null
  let focus: string | null = null
  let pressed: string | null = null
  let leaving: string | null = null

  function pick(): string | null {
    raycaster.setFromCamera(ndc, camera)
    const live = keyMeshes.filter((m) => (m.userData.paneRoot as THREE.Object3D | undefined)?.visible !== false)
    const hit = raycaster.intersectObjects(live, false)[0]
    return (hit?.object.userData.keyId as string | undefined) ?? null
  }
  function setPointer(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    if (e.pointerType === 'mouse') pointer.copy(ndc)
    pointerDirty = true
  }
  const onMove = (e: PointerEvent) => setPointer(e)
  const onDown = (e: PointerEvent) => {
    if (leaving) return
    setPointer(e)
    hover = pick()
    pressed = hover
    if (pressed) canvas.setPointerCapture?.(e.pointerId)
  }
  const onUp = (e: PointerEvent) => {
    setPointer(e)
    const over = pick()
    const was = pressed
    pressed = null
    if (e.pointerType !== 'mouse') hover = null
    if (was && was === over && !leaving) opts.onActivate(was)
  }
  const onLeave = () => {
    ndc.set(9, 9)
    pointer.set(0, 0)
    pointerDirty = true
  }
  const onCancel = () => {
    pressed = null
  }
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointercancel', onCancel)
  canvas.addEventListener('pointerleave', onLeave)

  const ro = new ResizeObserver(() => resize())
  ro.observe(canvas.parentElement ?? canvas)
  if (opts.stage) ro.observe(opts.stage)
  resize()

  // ── 프레임 ─────────────────────────────────────────────────
  let t = 0
  let last = performance.now()
  let raf = 0
  let leaveT = -1
  let leaveDone: (() => void) | null = null
  const camFrom = new THREE.Vector3()
  const camTo = new THREE.Vector3()
  const lookAt = new THREE.Vector3()
  const tmp = new THREE.Vector3()
  const qA = new THREE.Quaternion()
  const qFlip = new THREE.Quaternion()
  const qTilt = new THREE.Quaternion()
  const eTilt = new THREE.Euler()

  function applyTheme(dt: number) {
    if (themeK >= 1) return
    themeK = Math.min(1, themeK + dt / THEME_DUR)
    const e = smooth(themeK)
    const a = THEME_COLORS[themeFrom]
    const b = THEME_COLORS[themeTo]
    const fu = floor.uniforms
    fu.uNear.value.lerpColors(a.floorNear, b.floorNear, e)
    fu.uFar.value.lerpColors(a.floorFar, b.floorFar, e)
    fu.uHot.value.lerpColors(a.hot, b.hot, e)
    fu.uHotK.value = themeValue((x) => x.hotK, e)
    fu.uShadowK.value = themeValue((x) => x.shadow, e)
    resinUniforms.uResin.value.lerpColors(a.resin, b.resin, e)
    resinUniforms.uGlyph.value.lerpColors(a.glyph, b.glyph, e)
    for (const p of [deck, util, mod]) {
      if (!p) continue
      p.faceMat.color.lerpColors(a.pane, b.pane, e)
      p.edgeMat.color.copy(p.faceMat.color).offsetHSL(0, 0, 0.06)
    }
    scene.environmentIntensity = themeValue((x) => x.env, e)
    sun.intensity = 0.1 + 0.2 * themeValue((x) => x.env, e)
    haloIdle = themeValue((x) => x.haloIdle, e)
    // 인쇄 글자는 전환 한가운데서 한 번 바꾼다(캔버스 업로드가 매 프레임 몰리지 않게)
    const want = e >= 0.5 ? themeTo : themeFrom
    if (want !== printTheme) {
      printTheme = want
      if (deck) redrawPrint(deck, printTheme)
      redrawModule()
    }
  }

  function placePane(p: Pane, dt: number) {
    const k = clamp01((t - p.introAt) / 1.2)
    const e = reduced ? 1 : easeOut(k)
    const f = p.side === 'none' ? 0 : flip
    const up = smooth(f)
    // 자세: 누움 → 섬(뒤집기와 함께), 그 위에 판 자기 세로축 뒤집기, 맨 앞에 포인터 기울기
    qA.slerpQuaternions(qLie, qUp, up)
    if (p.side === 'none') qA.copy(qUtil)
    const ang = p.side === 'front' ? f * Math.PI : p.side === 'back' ? (f - 1) * Math.PI : 0
    qFlip.setFromAxisAngle(Y_AXIS, ang)
    const ud = p.root.userData as { ty?: number; tx?: number }
    ud.ty = approach(ud.ty ?? 0, reduced ? 0 : pointer.x * 0.07 * p.tiltK, 4, dt)
    ud.tx = approach(ud.tx ?? 0, reduced ? 0 : -pointer.y * 0.05 * p.tiltK, 4, dt)
    qTilt.setFromEuler(eTilt.set(ud.tx, ud.ty, 0))
    p.root.quaternion.copy(qTilt).multiply(qA).multiply(qFlip)
    const scale = p.lie.scale + (p.up.scale - p.lie.scale) * up
    tmp.lerpVectors(p.lie.pos, p.up.pos, up)
    tmp.z += Math.sin(f * Math.PI) * FLIP_Z * scale
    // 처음: 위에서 바닥으로 내려앉는다
    tmp.addScaledVector(nFloor, (1 - e) * 260 * scale)
    p.root.position.copy(tmp)
    p.root.scale.setScalar(scale)
    if (p.side !== 'none') p.root.visible = p.side === 'front' ? f < 0.5 : f >= 0.5
    if (p.print) p.print.material.opacity = reduced ? 1 : clamp01((t - p.introAt - 0.6) / 0.6)

    const su = p.steelU
    su.uShadowK.value = haloIdle
    su.uKeyCount.value = Math.min(p.keys.length, MAX_PANE_KEYS)
    p.keys.forEach((key, i) => {
      if (i >= MAX_PANE_KEYS) return
      const ke = reduced ? 1 : easeOut(clamp01((t - p.introAt - key.delay) / 0.6))
      const lit = key.spec.id === hover || key.spec.id === focus || key.spec.id === leaving ? 1 : 0
      const down = key.spec.id === pressed || key.spec.id === leaving ? 1 : 0
      key.on = approach(key.on, lit, 10, dt)
      key.press = approach(key.press, down, 22, dt)
      key.u.uOn.value = key.on
      key.group.position.z = key.z0 + HOVER_LIFT * key.on * (1 - key.press) - SINK * key.press + (1 - ke) * 40
      key.body.scale.z = 1 - key.press * (1 - PRESSED_H)
      // 강판에 드리운 흔적: 뜬 높이가 그림자의 퍼짐 · 밀림을, 켜짐이 빛 웅덩이를 정한다
      su.uKeyRect.value[i].set(key.cx, key.cy, key.w / 2, key.h / 2)
      su.uKeyMeta.value[i].set(key.r, Math.max(0, key.group.position.z) / FLOAT_GAP, Math.max(key.on, key.press * 0.6), ke)
      su.uKeyTone.value[i].copy(key.u.uTone.value)
    })
  }

  /** 바닥이 받는 판 그림자 · 켜진 키 빛 */
  function updateFloor() {
    const fu = floor.uniforms
    fu.uBoxMeta.value.forEach((v) => v.set(0, 0, 0, 0))
    const main = flip >= 0.5 ? mod : deck
    if (!main || MAX_FLOOR_SHADOWS < 1) return
    const s = main.root.scale.x
    const lying = 1 - smooth(flip)
    toFloor(main.root.position, vA)
    // 판 바닥면이 바닥에서 얼마나 떠 있나(누워 있으면 0)
    const lift = Math.max(0, vA.z - (SHEET + 0.5) * s)
    fu.uBox.value[0].set(vA.x, vA.y, (main.w / 2) * s * (0.6 + 0.4 * lying), (main.h / 2) * s * (0.3 + 0.7 * lying))
    fu.uBoxMeta.value[0].set(main.r * s, flip >= 0.5 ? 0 : lieYaw, lift, 0.35 + 0.65 * lying)
    // 가장 밝게 켜진 키의 빛
    let best: Key | null = null
    for (const k of deck?.keys ?? []) if (!best || k.on > best.on) best = k
    if (best && best.on > 0.01 && deck && flip < 0.5) {
      best.group.getWorldPosition(vB)
      toFloor(vB, vB)
      fu.uGlow.value.set(vB.x, vB.y, 150 * s, best.on * lying)
      fu.uGlowTone.value.copy(best.u.uTone.value)
    } else fu.uGlow.value.w = 0
  }

  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    t += dt

    if (pointerDirty && !leaving) {
      pointerDirty = false
      hover = pick()
      canvas.style.cursor = hover ? 'pointer' : ''
    }
    applyTheme(dt)
    // 뒤집기: 시간상수 FLIP_TAU 로 다가간다(원본 approach 와 같은 꼴). 붙을 만큼 가까우면 붙인다
    flip = reduced ? flipGoal : flip + (flipGoal - flip) * (1 - Math.exp(-dt / FLIP_TAU))
    if (Math.abs(flipGoal - flip) < 0.002) flip = flipGoal
    if (flipGoal === 1 && flip > 0.985 && !tvOn && !tvClosing && modMeta) {
      tvObject.visible = true
      tvPower(true)
      modPower = 1
      redrawModule()
    }
    if (deck) placePane(deck, dt)
    if (mod) placePane(mod, dt)
    if (util) placePane(util, dt)
    updateFloor()

    // 카메라: 아주 작은 시차, 떠날 때는 키 쪽으로 빨려 든다
    if (leaveT >= 0) {
      leaveT += dt
      const k = clamp01(leaveT / 0.7)
      camera.position.lerpVectors(camFrom, camTo, k * k * k)
      lookAt.lerpVectors(new THREE.Vector3(), camTo, k * k * k).setZ(0)
      camera.lookAt(lookAt)
      if (k >= 1 && leaveDone) {
        const done = leaveDone
        leaveDone = null
        done()
      }
    } else {
      if (!reduced) {
        camera.position.x = approach(camera.position.x, pointer.x * 10, 3, dt)
        camera.position.y = approach(camera.position.y, pointer.y * 6, 3, dt)
      }
      camera.position.z = camZ
      camera.lookAt(0, 0, 0)
    }

    composer.render(dt)
    cssRenderer.render(scene, camera)
  }

  // 첫 테마 값 즉시 적용
  themeK = 0
  applyTheme(THEME_DUR)
  await renderer.compileAsync(scene, camera)
  raf = requestAnimationFrame(frame)

  function findKey(id: string): Key | undefined {
    return [...(deck?.keys ?? []), ...(util?.keys ?? []), ...(mod?.keys ?? [])].find((k) => k.spec.id === id)
  }

  function relabel(p: Pane | null, specs: KeySpec[]) {
    if (!p) return
    p.keys.forEach((k, i) => {
      const s = specs[i]
      if (!s) return
      k.spec = s
      k.body.userData.keyId = s.id
      k.u.uTone.value.set(s.tone)
      drawLegend(k.canvas, k.w - KEY_BEVEL * 2, k.h - KEY_BEVEL * 2, s)
      k.tex.needsUpdate = true
    })
  }

  return {
    setTheme(theme) {
      if (theme === themeTo && themeK >= 1) return
      // 섞는 중이면 지금 보이는 쪽에서 다시 출발(짧은 역전)
      themeFrom = themeK >= 0.5 ? themeTo : themeFrom
      themeTo = theme
      themeK = 0
    },
    setContent(nav, utilNext, copyNext) {
      navSpecs = nav
      utilSpecs = utilNext
      copy = copyNext
      relabel(deck, nav)
      relabel(util, utilNext)
      if (deck) redrawPrint(deck, printTheme)
    },
    setFocus(id) {
      focus = id
    },
    leave(id) {
      leaving = id
      hover = null
      canvas.style.cursor = ''
      const key = findKey(id)
      camFrom.copy(camera.position)
      if (key) {
        key.body.getWorldPosition(tmp)
        camTo.set(tmp.x, tmp.y, tmp.z + camZ * 0.3)
      } else camTo.set(0, 0, camZ * 0.5)
      if (reduced) camTo.copy(camFrom)
      leaveT = 0
      return new Promise<void>((resolve) => {
        leaveDone = resolve
      })
    },
    openModule(meta) {
      if (leaving) return
      modMeta = meta
      modPower = 0
      redrawModule()
      // 주소는 뒤집기 시작과 함께 걸어 둔다 — 도는 동안 받아 오고, 다 돌면 TV 가 켜진다
      if (tvFrame.getAttribute('src') !== meta.src) tvFrame.src = meta.src
      tvObject.visible = false
      tvOn = false
      tvClosing = false
      window.clearTimeout(tvTimer)
      flipGoal = 1
      hover = null
      opts.onModule?.(meta.id)
    },
    closeModule(replay = false) {
      if (flipGoal === 0 || tvClosing) return
      tvClosing = true
      const back = () => {
        tvClosing = false
        tvObject.visible = false
        tvFrame.removeAttribute('src')
        tvFrame.src = 'about:blank'
        modPower = 0
        redrawModule()
        flipGoal = 0
        // 필름이 끝나 돌아왔으면 판이 처음처럼 다시 내려앉는다
        if (replay && deck) deck.introAt = t + 0.3
        opts.onModule?.(null)
      }
      if (tvOn) tvPower(false, back)
      else back()
    },
    modulePath() {
      if (!modMeta) return null
      try {
        const loc = tvFrame.contentWindow?.location
        if (loc && loc.origin === window.location.origin && loc.pathname !== 'blank') return loc.pathname + loc.search
      } catch {
        /* 다른 출처 */
      }
      return modMeta.src
    },
    dispose() {
      window.clearTimeout(tvTimer)
      cssEl.remove()
      cancelAnimationFrame(raf)
      ro.disconnect()
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
      canvas.removeEventListener('pointercancel', onCancel)
      disposePane(deck)
      disposePane(util)
      disposePane(mod)
      floor.mesh.geometry.dispose()
      floor.mesh.material.dispose()
      env.dispose()
      composer.dispose()
      composerTarget.dispose()
      disposeBrushed()
      renderer.dispose()
    },
  }
}
