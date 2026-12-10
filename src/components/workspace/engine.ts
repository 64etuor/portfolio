// 작업실 엔진 — 책상과 벽이 있는 방 하나. 메뉴(또는 물건)를 고르면 카메라가 그 물건으로 다가가 정면으로 서고,
// 그 자리에 실제 페이지가 켜진다.
//
// 실제 페이지는 CSS3D 층의 iframe 이다. 그 층을 WebGL 캔버스 「뒤」에 두고, 캔버스는 페이지 자리만 투명하게
// 뚫는다(room.ts 의 hole: 색 0 · 알파 0 을 섞지 않고 쓴다). 그래서 펜 · 핀처럼 앞에 놓인 물건은 깊이대로 페이지를
// 정상적으로 가린다 — 벽에 걸린 포스터가 정말 방 안에 있는 것처럼 보인다. 다가가 서면 캔버스는 포인터를
// 내려놓고(pointer-events: none) iframe 이 직접 스크롤 · 클릭을 받는다.
import * as THREE from 'three'
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { TV_FRAME_NAME } from '@/lib/tv-embed'
import { PREVIEW_FRAMES, previewUrl, type PreviewQuality } from '@/lib/desk/previews'
import { buildRoom, SCREEN_R_FRAC, type Surface, type ZoneId } from './room'
import type { FlagId } from './flag'
import type { KnobId } from './knobs'
import { drawChecklist, drawGantt, drawOnePager, drawResume, drawScreen } from './textures'
import { clamp01, damp, easeInOut, Spring } from './anim'
import { createDeck, type DeckKeySpec, type DeckRect } from './deck'
import type { PrintCopy } from '../home3d/draw'
import { LIGHTING, type Lighting, type ThemeId } from './theme'

export type { ZoneId } from './room'
export type { DeckKeySpec, DeckRect } from './deck'
/** 포인터가 올라간 것 — 물건(영역) · 창 · 유리 키 */
export type HoverTarget = ZoneId | 'window' | 'shelf' | 'flag' | 'stack'

export interface PreviewLabels {
  filmTitle: string
  filmHint: string
  ganttTitle: string
  ganttKicker: string
  name: string
  resumeHeading: string
  skillsHeading: string
}

export interface WorkspaceOptions {
  theme: ThemeId
  reducedMotion: boolean
  labels: PreviewLabels
  /** 영역마다 켤 페이지 주소 */
  src: Record<ZoneId, string>
  /**
   * 어느 물건 앞에서 시작하나(페이지에서 「작업실」로 돌아옴 · 필름이 끝남) — 그 앞에서 뒤로 물러나며 시작한다.
   * film 이면 화면이 꺼진 채로 시작해 물러나는 동안 다시 켜진다.
   */
  start: { zone: ZoneId; film: boolean } | null
  /** 물건 위 이름표(엔진이 자리를 옮긴다) */
  tag?: HTMLElement | null
  onHover?: (target: HoverTarget | null) => void
  onSelect?: (zone: ZoneId) => void
  /** 창을 눌렀다 — 낮 ⇄ 밤 */
  onDayNight?: () => void
  /** 책장(블로그 책)을 눌렀다 — 사용자 동작 안에서 새 탭을 연다 */
  onShelf?: () => void
  /** 프린터 옆 전체 이력서 더미를 눌렀다 */
  onStack?: () => void
  /** 지금 언어 — 게양대에 걸린 기 */
  locale: FlagId
  /** 게양대를 눌렀다 — 언어를 바꾼다(기는 setLocale 로 따라 바뀐다) */
  onFlag?: () => void
  /** 컴퓨터 턱의 다이얼을 눌렀다(다가가 서 있을 때만) */
  onKnob?: (id: KnobId) => void
  /** 유리 키 판: 메뉴 키(id = 영역) · 작은 판 키 · 판 각인 */
  deck: { nav: DeckKeySpec[]; util: DeckKeySpec[]; copy: PrintCopy }
  /** 유리 키 판이 놓일 화면 상자(px) */
  deckRects: () => { nav: DeckRect; util: DeckRect; narrow: boolean }
  /** 유리 키를 눌렀다(영역 키는 엔진이 직접 다가간다) */
  onDeck?: (id: string) => void
  /** 카메라가 영역에 다가가기 시작(arrived = false) · 다 섰을 때(true) · 둘러보기로 돌아옴(null) */
  onZone?: (zone: ZoneId | null, arrived: boolean) => void
  /** 화면에서 비워 둘 자리(px) — 위 막대 · 아래 여백 · 왼쪽 글자 칸 */
  insets: () => { top: number; bottom: number; left: number; right: number; overviewLeft: number; overviewTop: number; overviewBottom: number }
}

export interface WorkspaceEngine {
  setTheme(theme: ThemeId): void
  setLabels(labels: PreviewLabels): void
  /** 게양대의 기를 바꿔 단다(내렸다 올린다) */
  setLocale(locale: FlagId): void
  /** 필름 상태 → 다이얼 자리 · 상태 등 */
  setTransport(s: { on: boolean; paused: boolean; sound: boolean }): void
  /** 키보드로 고른 다이얼을 밝힌다 · 누른 것처럼 움직인다 */
  focusKnob(id: KnobId | null): void
  pressKnob(id: KnobId): void
  /** 유리 키 판의 글자(언어 · 테마가 바뀔 때) */
  setDeck(nav: DeckKeySpec[], util: DeckKeySpec[], copy: PrintCopy): void
  /** 메뉴 포커스 · 호버 — 물건 위 이름표만 띄운다 */
  highlight(zone: ZoneId | null): void
  /** 그 물건으로 다가간다 */
  focus(zone: ZoneId): void
  /** 둘러보기로 물러난다 */
  overview(): void
  /** 페이지(iframe) 창 */
  frameWindow(zone: ZoneId): Window | null
  /** iframe 안의 지금 주소(같은 출처면 경로) */
  framePath(zone: ZoneId): string
  /** 페이지 속으로 파고든다(전체 화면으로 열기 직전) */
  dive(zone: ZoneId): Promise<void>
  dispose(): void
}

const FOV = 32
/** 영역별 iframe 폭(px) — 넓은 화면(미리보기 사진과 같은 크기) · 폰. 높이는 면의 비율을 따른다 */
const FRAME_W: Record<ZoneId, [number, number]> = {
  computer: [PREVIEW_FRAMES.computer.w, 640],
  poster: [PREVIEW_FRAMES.poster.w, 960],
  board: [PREVIEW_FRAMES.board.w, 640],
  clipboard: [PREVIEW_FRAMES.clipboard.w, 430],
  paper: [PREVIEW_FRAMES.paper.w, 430],
}
/** 실제 페이지가 그려진 뒤 미리보기 사진에서 넘어가는 빠르기(감쇠 계수) */
const LIVE_FADE = 5
/** 둘러보기 시점: 정면에서 조금 오른쪽 위 */
const VIEW_DIR = new THREE.Vector3(0.1, 0.3, 1).normalize()

interface Pose {
  pos: THREE.Vector3
  quat: THREE.Quaternion
}

interface Frame {
  obj: CSS3DObject
  wrap: HTMLDivElement
  iframe: HTMLIFrameElement
  loaded: boolean
  w: number
  h: number
}

export async function createWorkspace(canvas: HTMLCanvasElement, cssHost: HTMLElement, opts: WorkspaceOptions): Promise<WorkspaceEngine> {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  const narrowDevice = Math.min(window.innerWidth, window.innerHeight) < 600
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, narrowDevice ? 1.75 : 2))
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  // 프린터에서 나오는 종이: 출구 뒤(속)는 잘라 그리지 않는다
  renderer.localClippingEnabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  // 빛 · 물건이 움직이지 않으니 그림자 지도는 필요할 때만 다시 굽는다
  renderer.shadowMap.autoUpdate = false

  const scene = new THREE.Scene()
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  pmrem.dispose()
  scene.environment = envTex

  const camera = new THREE.PerspectiveCamera(FOV, 1, 5, 3000)
  scene.add(camera)
  // 유리 키 판(카메라에 붙은 조작판)
  const deck = createDeck(renderer, camera, opts.reducedMotion)
  deck.setContent(opts.deck.nav, opts.deck.util, opts.deck.copy)

  const room = buildRoom()
  // 이력서는 처음엔 프린터 속 — 크게 보기에서 이력서로 돌아온 길이면 이미 뽑혀 책상에 있다
  room.printer.set(opts.start?.zone === 'paper' ? 1 : 0)
  /** 조상까지 다 보이는가(숨은 것은 맞히지 않는다) */
  const shown = (o: THREE.Object3D | null): boolean => {
    for (let x = o; x; x = x.parent) if (!x.visible) return false
    return true
  }
  room.flag.set(opts.locale, false)
  scene.add(room.root)

  // ── 빛 ────────────────────────────────────────────────────
  const hemi = new THREE.HemisphereLight('#ffffff', '#000000', 1)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight('#ffffff', 1)
  sun.position.set(-420, 320, 250)
  sun.target.position.set(10, 90, 30)
  sun.castShadow = true
  // 해 그림자는 방 전체를 덮어 텍셀이 크다 — 넓은 화면에선 4096 으로 창살 그림자 가장자리를 또렷하게
  sun.shadow.mapSize.setScalar(narrowDevice ? 2048 : 4096)
  sun.shadow.bias = -0.0004
  sun.shadow.normalBias = 0.8
  {
    const c = sun.shadow.camera
    c.left = -260
    c.right = 260
    c.top = 260
    c.bottom = -200
    c.near = 100
    c.far = 1200
  }
  scene.add(sun, sun.target)
  const fill = new THREE.DirectionalLight('#ffffff', 0.25)
  fill.position.set(300, 120, 400)
  scene.add(fill)
  const lamp = new THREE.SpotLight('#ffd6a0', 0, 0, 0.78, 0.7, 0)
  room.lampHead.getWorldPosition(lamp.position)
  lamp.target = room.lampTarget
  lamp.castShadow = true
  lamp.shadow.mapSize.setScalar(narrowDevice ? 1024 : 2048)
  lamp.shadow.bias = -0.0006
  lamp.shadow.normalBias = 0.5
  lamp.shadow.camera.near = 2
  lamp.shadow.camera.far = 400
  scene.add(lamp)
  // 모니터 불빛 — 거리 제곱으로 사라진다(cm 단위라 세기가 크다): 키보드 · 책상 앞만 푸르게 적신다
  const glow = new THREE.PointLight('#9cc8ff', 0, 0, 2)
  glow.position.copy(room.screenGlowAt)
  scene.add(glow)

  // ── 테마 ──────────────────────────────────────────────────
  /** 0 = 낮, 1 = 밤 — 창 밖이 노을을 지나 천천히 넘어가도록 한 값으로 모든 빛을 잇는다 */
  let dayNight = opts.theme === 'dark' ? 1 : 0
  let dayNightGoal = dayNight
  const DAYNIGHT_S = 1.2
  const cA = new THREE.Color()
  const cB = new THREE.Color()
  const mixC = (target: THREE.Color, a: string, b: string, k: number) => target.copy(cA.set(a)).lerp(cB.set(b), k)
  const mixN = (a: number, b: number, k: number) => a + (b - a) * k
  /** 블라인드: 낮 · 밤이 정한 길이 + 창에 포인터가 오면 살짝 흔들려 내려오는 몫 */
  let blindBase = 0
  const winHover = new Spring(0, 180, 0.35)
  /** 스탠드: 낮 · 밤이 정한 밝기 — 호버 하이라이트는 그 위에 얹는다(frame) */
  let lampBase = 0
  /** 0 낮 · 1 밤 — 낮엔 햇빛을 이겨야 하니 하이라이트를 더 세게 */
  let nightE = 0
  let bulbBase = 0
  function applyLighting() {
    const a = LIGHTING.light
    const b = LIGHTING.dark
    const k = dayNight
    const e = k * k * (3 - 2 * k)
    // 창 밖이 먼저 저물고(노을), 방 안 불은 조금 늦게 켜진다
    room.sky.uniforms.uT.value = k
    room.steam.setNight(e)
    room.setPaperNight(e)
    blindBase = 0.06 + 0.34 * e
    deck.setDark(e)
    mixC(sun.color, a.sun, b.sun, e)
    sun.intensity = mixN(a.sunK, b.sunK, e)
    mixC(hemi.color, a.sky, b.sky, e)
    mixC(hemi.groundColor, a.ground, b.ground, e)
    hemi.intensity = mixN(a.hemiK, b.hemiK, e)
    fill.intensity = mixN(a.hemiK, b.hemiK, e) * 0.25
    scene.environmentIntensity = mixN(a.envK, b.envK, e)
    lampBase = mixN(a.lampK, b.lampK, e) * 3
    nightE = e
    bulbBase = mixN(a.bulbK, b.bulbK, e)
    glow.intensity = mixN(a.screenK, b.screenK, e) * 900
    renderer.toneMappingExposure = mixN(a.exposure, b.exposure, e)
    const sp = room.surfaces.computer.preview.material as THREE.MeshPhysicalMaterial
    sp.emissiveIntensity = (0.75 + 0.35 * e) * screenPower
  }
  let screenPower = opts.start?.film ? 0 : 1

  // ── 미리보기 인쇄물 ─────────────────────────────────────────
  let labels = opts.labels
  function drawPreviews() {
    const S = room.surfaces
    drawScreen(S.computer.previewCanvas, labels.filmTitle, labels.filmHint)
    drawGantt(S.poster.previewCanvas, labels.ganttTitle, labels.ganttKicker)
    drawOnePager(S.paper.previewCanvas, labels.name, labels.resumeHeading)
    drawResume(room.stack.canvas, labels.name, labels.resumeHeading)
    room.stack.tex.needsUpdate = true
    drawChecklist(S.clipboard.previewCanvas, labels.skillsHeading)
    for (const s of Object.values(S)) s.previewTex.needsUpdate = true
  }
  drawPreviews()

  // ── 미리보기 사진: 실제 페이지를 그 iframe 크기로 찍어 둔 것(scripts/capture-previews.ts) ─────
  // 저화질이 먼저 앉고 고화질이 오면 바뀐다. 다가가면 같은 자리 · 같은 크기의 iframe 이 그 위로 겹쳐 켜지므로
  // 사진 → 실물이 이어진다. 사진이 없으면(아직 안 찍음 · 실패) 캔버스 인쇄물이 남는다.
  const shotLoader = new THREE.TextureLoader()
  const shotCache = new Map<string, Promise<THREE.Texture | null>>()
  /** 영역마다 지금 붙은 사진(열쇠 · 화질) */
  const shotShown: Partial<Record<ZoneId, { key: string; q: PreviewQuality }>> = {}
  let shotKey = ''
  let shotTheme = opts.theme
  let shotLocale = opts.locale
  function loadShot(url: string) {
    let p = shotCache.get(url)
    if (!p) {
      p = shotLoader.loadAsync(url).then(
        (t) => {
          t.colorSpace = THREE.SRGBColorSpace
          t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy())
          return t
        },
        () => null,
      )
      shotCache.set(url, p)
    }
    return p
  }
  let shotFade = 0
  /**
   * 보드: 둘러볼 땐 3D 로 꽂힌 물건(폴라로이드 · 핀 · 실)이 보이고, 보드로 다가가는 동안 실제 페이지 사진이
   * 그 위로 스민다(0 = 물건 · 1 = 사진). 사진 평면은 핀 머리보다 앞에 있어 물건을 모두 덮는다.
   */
  let boardShot = 0
  const shotGhosts: { z: ZoneId; mesh: THREE.Mesh; mat: THREE.Material & { opacity: number }; t: number; dur: number }[] = []
  function dropShotGhost(g: (typeof shotGhosts)[number]) {
    g.mesh.parent?.remove(g.mesh)
    g.mat.dispose()
  }
  function shotGhost(z: ZoneId, dur: number) {
    if (dur <= 0 || opts.reducedMotion || (z === 'board' && boardShot < 0.999)) return
    for (let i = shotGhosts.length - 1; i >= 0; i--)
      if (shotGhosts[i].z === z) {
        dropShotGhost(shotGhosts[i])
        shotGhosts.splice(i, 1)
      }
    const src = room.surfaces[z].preview
    const mat = (src.material as THREE.MeshStandardMaterial).clone()
    mat.transparent = true
    mat.depthWrite = false
    mat.polygonOffset = true
    mat.polygonOffsetFactor = -2
    mat.polygonOffsetUnits = -2
    const mesh = new THREE.Mesh(src.geometry, mat)
    mesh.renderOrder = src.renderOrder + 1
    mesh.raycast = () => {}
    src.add(mesh)
    shotGhosts.push({ z, mesh, mat, t: 0, dur })
  }
  function stepShotGhosts(dt: number) {
    for (let i = shotGhosts.length - 1; i >= 0; i--) {
      const g = shotGhosts[i]
      g.t = Math.min(1, g.t + dt / g.dur)
      g.mat.opacity = 1 - g.t * g.t * (3 - 2 * g.t)
      if (g.t >= 1) {
        dropShotGhost(g)
        shotGhosts.splice(i, 1)
      }
    }
    return shotGhosts.length > 0
  }
  function applyShot(z: ZoneId, t: THREE.Texture) {
    const m = room.surfaces[z].preview.material
    if (z === 'computer') m.emissiveMap = t
    else m.map = t
    m.needsUpdate = true
    setLiveVisuals(z, live[z])
    dirty = true
  }
  function syncShots() {
    const key = `${shotTheme}.${shotLocale}`
    if (key === shotKey) return
    shotKey = key
    for (const z of Object.keys(room.surfaces) as ZoneId[])
      for (const q of ['lo', 'hi'] as const)
        void loadShot(previewUrl(z, shotTheme, shotLocale, q)).then((t) => {
          if (!t || shotKey !== key) return
          const cur = shotShown[z]
          if (q === 'lo' && cur?.key === key && cur.q === 'hi') return
          // 낮밤 · 언어가 바뀌어 다른 사진이 오면, 이전 사진을 위에 얹어 흐려 없앤다(화질만 오르면 그냥 바꾼다)
          if (cur && cur.key !== key) shotGhost(z, shotFade)
          shotShown[z] = { key, q }
          applyShot(z, t)
        })
  }

  // ── 실제 페이지 층(CSS3D, 캔버스 뒤) ─────────────────────────
  const css = new CSS3DRenderer()
  const cssEl = css.domElement
  cssEl.style.position = 'absolute'
  cssEl.style.inset = '0'
  cssEl.style.pointerEvents = 'none'
  cssHost.appendChild(cssEl)
  const frames: Partial<Record<ZoneId, Frame>> = {}
  let narrow = false

  function ensureFrame(zone: ZoneId): Frame {
    const have = frames[zone]
    const s = room.surfaces[zone]
    const fw = FRAME_W[zone][narrow ? 1 : 0]
    const fh = Math.round((fw * s.h) / s.w)
    if (have && have.w === fw) return have
    if (have) {
      s.anchor.remove(have.obj)
      have.wrap.remove()
    }
    const wrap = document.createElement('div')
    Object.assign(wrap.style, {
      width: `${fw}px`,
      height: `${fh}px`,
      overflow: 'hidden',
      background: zone === 'computer' ? '#000' : '#fbfaf6',
      pointerEvents: 'none',
      borderRadius: zone === 'computer' ? `${(fw * SCREEN_R_FRAC).toFixed(1)}px` : '0',
    })
    const iframe = document.createElement('iframe')
    iframe.name = TV_FRAME_NAME
    iframe.title = zone
    iframe.allow = 'autoplay; fullscreen'
    Object.assign(iframe.style, { width: '100%', height: '100%', border: '0', display: 'block', background: 'transparent' })
    wrap.appendChild(iframe)
    // 브라운관: 둘레가 가라앉고 위 왼쪽에 유리 반사 · 아주 옅은 주사선
    if (zone === 'computer') {
      const crt = document.createElement('div')
      Object.assign(crt.style, {
        position: 'absolute',
        inset: '0',
        pointerEvents: 'none',
        borderRadius: 'inherit',
        background:
          'radial-gradient(ellipse 85% 80% at 50% 50%, transparent 62%, rgba(0,0,0,0.38) 100%), linear-gradient(155deg, rgba(255,255,255,0.10) 0%, rgba(255,255,255,0) 32%), repeating-linear-gradient(0deg, rgba(0,0,0,0.07) 0 1px, transparent 1px 3px)',
        boxShadow: 'inset 0 0 60px rgba(0,0,0,0.55)',
      })
      wrap.style.position = 'relative'
      wrap.appendChild(crt)
    }
    const obj = new CSS3DObject(wrap)
    obj.scale.setScalar(s.w / fw)
    obj.position.z = 0.03
    obj.visible = false
    s.anchor.add(obj)
    const f: Frame = { obj, wrap, iframe, loaded: false, w: fw, h: fh }
    if (process.env.NODE_ENV !== 'production' && !narrow && fh !== PREVIEW_FRAMES[zone].h)
      console.warn(`[workspace] ${zone} iframe ${fw}×${fh} ≠ preview ${PREVIEW_FRAMES[zone].w}×${PREVIEW_FRAMES[zone].h} — src/lib/desk/previews.ts 를 맞추고 다시 찍으세요`)
    // 불러온 뒤에도 글꼴 · 첫 그림이 앉을 때까지 기다렸다가 사진 위로 겹친다(덜 그린 페이지가 비치지 않게)
    iframe.addEventListener('load', () => {
      if (!iframe.getAttribute('src') || iframe.src === 'about:blank') return
      const src = iframe.src
      let fonts: Promise<unknown> = Promise.resolve()
      try {
        fonts = iframe.contentDocument?.fonts.ready ?? fonts
      } catch {
        /* 다른 출처 */
      }
      const settle = new Promise((r) => window.setTimeout(r, 1200))
      void Promise.race([fonts.then(() => new Promise((r) => window.setTimeout(r, 180))), settle]).then(() => {
        if (iframe.src === src) f.loaded = true
      })
    })
    frames[zone] = f
    return f
  }

  // 포스터 앞에 멈춰 서면 iframe 을 원근(matrix3d) 대신 화면에 납작한 2D 변환으로 같은 자리에 편다.
  // 원근이 낀 층은 Chrome 이 화면 배율을 몰라 기본 배율로 그려 둔 뒤 0.97 배쯤으로 다시 늘이고 줄여(반 픽셀 위치까지) 글자가 뿌옇다.
  // 2D 배율이면 그 배율 그대로 다시 그리고, 왼쪽 위를 기기 픽셀에 맞춘다. 카메라가 움직이기 전에 CSS3D 의 원래 변환으로 되돌린다.
  let flat: { wrap: HTMLDivElement; cam: HTMLElement; wrapT: string; camT: string } | null = null
  function unflattenPoster() {
    if (!flat) return
    flat.cam.style.transform = flat.camT
    flat.wrap.style.transform = flat.wrapT
    flat.wrap.style.transformOrigin = ''
    flat = null
  }
  function flattenPoster() {
    const f = frames.poster
    const cam = f?.wrap.parentElement
    if (!f?.obj.visible || !cam) return
    const r = f.wrap.getBoundingClientRect()
    if (r.width < 1) return
    flat = { wrap: f.wrap, cam, wrapT: f.wrap.style.transform, camT: cam.style.transform }
    cam.style.transform = 'none'
    const o = cam.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    const snap = (v: number) => Math.round(v * dpr) / dpr
    f.wrap.style.transformOrigin = '0 0'
    f.wrap.style.transform = `translate(${snap(r.left) - o.left}px, ${snap(r.top) - o.top}px) scale(${r.width / f.w})`
  }

  /** 면의 상태: 0 = 미리보기, 1 = 실제 페이지(구멍 + iframe) */
  const live: Record<ZoneId, number> = { computer: 0, poster: 0, board: 0, clipboard: 0, paper: 0 }
  const liveGoal: Record<ZoneId, number> = { computer: 0, poster: 0, board: 0, clipboard: 0, paper: 0 }

  function load(zone: ZoneId) {
    const f = ensureFrame(zone)
    if (!f.iframe.getAttribute('src')) {
      f.loaded = false
      f.iframe.src = opts.src[zone]
    }
    f.obj.visible = true
  }
  function unload(zone: ZoneId) {
    const f = frames[zone]
    if (!f) return
    f.loaded = false
    f.iframe.removeAttribute('src')
    f.iframe.src = 'about:blank'
    f.obj.visible = false
  }
  /** 실제 페이지가 다 사그라든 뒤에야 내린다 — 그 전에 내리면 구멍(알파)으로 빈 화면이 비친다 */
  function settle(z: ZoneId) {
    if (liveGoal[z] || live[z] > 0) return
    if (z === 'computer') unload(z)
    else if (frames[z]) frames[z]!.obj.visible = false
  }

  // ── 카메라 자세 ────────────────────────────────────────────
  /** 다시 그릴 일이 있나(움직임이 없으면 그리지 않는다) · 그림자 지도를 다시 구울 일이 있나 */
  let dirty = true
  let shadowsDirty = true
  // 실사 재질이 들어오면 한 번 다시 그린다(그림자 맵 포함)
  room.ready.then(() => {
    dirty = true
    shadowsDirty = true
  })
  let vw = 1
  let vh = 1
  const tmpV = new THREE.Vector3()
  const tmpM = new THREE.Matrix4()

  function lookPose(eye: THREE.Vector3, target: THREE.Vector3, up: THREE.Vector3): Pose {
    tmpM.lookAt(eye, target, up)
    return { pos: eye.clone(), quat: new THREE.Quaternion().setFromRotationMatrix(tmpM) }
  }

  /** 둘러보기: 방 상자를 화면의 비운 자리(오른쪽 칸) 안에 맞춘다. */
  function overviewPose(): Pose {
    const ins = opts.insets()
    const box = room.overview.clone()
    if (narrow) {
      box.min.x = -78
      box.max.x = 52
      box.min.y = 70
    }
    const center = box.getCenter(new THREE.Vector3())
    const rect = { x0: ins.overviewLeft, x1: vw - ins.right, y0: ins.overviewTop, y1: vh - ins.overviewBottom }
    const corners: THREE.Vector3[] = []
    for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z))
    const target = center.clone()
    let dist = 400
    let pose = lookPose(target.clone().addScaledVector(VIEW_DIR, dist), target, new THREE.Vector3(0, 1, 0))
    const cam = camera.clone()
    for (let i = 0; i < 8; i++) {
      cam.position.copy(pose.pos)
      cam.quaternion.copy(pose.quat)
      cam.updateMatrixWorld()
      let x0 = Infinity
      let x1 = -Infinity
      let y0 = Infinity
      let y1 = -Infinity
      for (const c of corners) {
        tmpV.copy(c).project(cam)
        const px = (tmpV.x * 0.5 + 0.5) * vw
        const py = (-tmpV.y * 0.5 + 0.5) * vh
        x0 = Math.min(x0, px)
        x1 = Math.max(x1, px)
        y0 = Math.min(y0, py)
        y1 = Math.max(y1, py)
      }
      const k = Math.max((x1 - x0) / (rect.x1 - rect.x0), (y1 - y0) / (rect.y1 - rect.y0))
      dist *= k
      // 상자 가운데를 비운 자리 가운데로: 화면 오른쪽 · 아래로 옮기려면 카메라를 왼쪽 · 위로
      const wpp = (2 * dist * Math.tan(THREE.MathUtils.degToRad(FOV / 2))) / vh
      const right = new THREE.Vector3(1, 0, 0).applyQuaternion(pose.quat)
      const up = new THREE.Vector3(0, 1, 0).applyQuaternion(pose.quat)
      const dx = (rect.x0 + rect.x1) / 2 - (x0 + x1) / 2
      const dy = (rect.y0 + rect.y1) / 2 - (y0 + y1) / 2
      target.addScaledVector(right, -dx * wpp).addScaledVector(up, dy * wpp)
      pose = lookPose(target.clone().addScaledVector(VIEW_DIR, dist), target, new THREE.Vector3(0, 1, 0))
    }
    return pose
  }

  /** 영역: 면을 정면으로, 위 막대 · 여백을 뺀 자리에 꼭 맞게. */
  /**
   * 영역 앞 자세. `cover` = 크게 보기로 파고드는 끝 — 정면에서 면이 화면을 꽉 덮는 거리(위 막대 · 여백 무시).
   * 면에 `view`(비낀 각)가 있으면 그만큼 옆 · 위에서 본다 — 정면으로 붙으면 겹겹의 판이 납작해 보이므로.
   */
  function zonePose(zone: ZoneId, scale = 1, cover = false): Pose {
    // 이력서는 프린터에서 나오는 중일 수 있다 — 다가갈 자리는 종이가 앉을 자리
    if (zone === 'paper' && room.printer.k < 1) return room.printer.rest(() => zonePose(zone, scale, cover))
    const s = room.surfaces[zone]
    s.anchor.updateWorldMatrix(true, false)
    const center = new THREE.Vector3().setFromMatrixPosition(s.anchor.matrixWorld)
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().extractRotation(s.anchor.matrixWorld))
    const t0 = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    if (cover) {
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(q)
      const u = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
      const d = Math.min(s.h / 2 / t0, s.w / 2 / (t0 * (vw / vh))) * 0.97
      const eye = center.clone().addScaledVector(n, d)
      return lookPose(eye, center, u)
    }
    if (s.view) {
      // 비낀 각: 면의 위축(세상 위)으로 돌고, 면의 오른축으로 내려다본다
      const r0 = new THREE.Vector3(1, 0, 0).applyQuaternion(q)
      q.premultiply(new THREE.Quaternion().setFromAxisAngle(r0, -s.view.pitch)).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.view.yaw))
    }
    const ins = opts.insets()
    const normal = new THREE.Vector3(0, 0, 1).applyQuaternion(q)
    const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q)
    const t = Math.tan(THREE.MathUtils.degToRad(FOV / 2))
    const availW = vw - ins.left - ins.right
    const availH = vh - ins.top - ins.bottom
    // 화면 아래까지 함께 담을 물건(컴퓨터 턱의 다이얼) — 담는 높이를 늘리고 가운데를 그만큼 내린다
    const below = s.frameBelow ?? 0
    center.addScaledVector(up, -below / 2)
    // 옆에 함께 담을 물건(이력서 옆 전체 이력서 더미) — 담는 폭을 늘리고 가운데를 그만큼 오른쪽으로
    const side = s.frameRight ?? 0
    center.addScaledVector(new THREE.Vector3(1, 0, 0).applyQuaternion(q), side / 2)
    const dH = (s.h + below) / 2 / t / (availH / vh)
    const dW = (s.w + side) / 2 / (t * (vw / vh)) / (availW / vw)
    const d = Math.max(dH, dW) * scale * (s.view ? 1.2 : 1)
    const wpp = (2 * d * t) / vh
    const right = new THREE.Vector3(1, 0, 0).applyQuaternion(q)
    // 비운 자리의 가운데에 오도록 카메라를 비낀다(위 막대가 있으면 화면이 조금 아래로)
    const shiftY = ((ins.top - ins.bottom) / 2) * wpp
    const shiftX = ((ins.left - ins.right) / 2) * wpp
    const eye = center.clone().addScaledVector(normal, d).addScaledVector(up, shiftY).addScaledVector(right, -shiftX)
    const target = eye.clone().addScaledVector(normal, -d)
    return lookPose(eye, target, up)
  }

  // ── 카메라 비행 ────────────────────────────────────────────
  const cur: Pose = { pos: new THREE.Vector3(), quat: new THREE.Quaternion() }
  let fly: { from: Pose; to: () => Pose; t: number; dur: number; arc: number; done?: () => void } | null = null
  let zone: ZoneId | null = null
  let arrived = false
  const parallax = new THREE.Vector2()
  const parallaxGoal = new THREE.Vector2()
  // 둘러볼 때 배경을 끌면 방을 조금 돌려 본다(가로 · 세로 각, 라디안) — 물건 앞으로 다가가면 제자리로
  const orbit = new THREE.Vector2()
  const orbitGoal = new THREE.Vector2()
  const ORBIT_YAW = 0.32
  const ORBIT_PITCH = 0.12
  const orbitPivot = room.overview.getCenter(new THREE.Vector3())
  const orbitQ = new THREE.Quaternion()
  const orbitQ2 = new THREE.Quaternion()
  const Y_AXIS = new THREE.Vector3(0, 1, 0)

  function flyTo(to: () => Pose, dur: number, done?: () => void) {
    const from = { pos: cur.pos.clone(), quat: cur.quat.clone() }
    const end = to()
    const dist = from.pos.distanceTo(end.pos)
    fly = { from, to, t: 0, dur: opts.reducedMotion ? 0.001 : dur * (0.75 + Math.min(0.5, dist / 900)), arc: Math.min(40, dist * 0.12), done }
  }

  function resize() {
    const r = cssHost.getBoundingClientRect()
    vw = Math.max(1, r.width)
    vh = Math.max(1, r.height)
    renderer.setSize(vw, vh, false)
    css.setSize(vw, vh)
    camera.aspect = vw / vh
    camera.updateProjectionMatrix()
    const nextNarrow = vw < 760
    if (nextNarrow !== narrow) {
      narrow = nextNarrow
      for (const z of Object.keys(frames) as ZoneId[]) {
        const had = frames[z]?.iframe.getAttribute('src')
        ensureFrame(z)
        if (had && liveGoal[z]) load(z)
      }
    }
    if (!fly) {
      const p = zone ? zonePose(zone) : overviewPose()
      cur.pos.copy(p.pos)
      cur.quat.copy(p.quat)
    }
    resizeDeck()
    dirty = true
  }
  function resizeDeck() {
    const r = opts.deckRects()
    deck.layout(r.nav, r.util, r.narrow)
    dirty = true
  }

  // ── 입력 ───────────────────────────────────────────────────
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2(9, 9)
  const pickables: THREE.Object3D[] = []
  room.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.userData.zone) pickables.push(o)
  })
  for (const o of [...room.windowPick, ...room.shelf.pick, ...room.flag.pick, ...room.stack.pick]) o.traverse((x) => (x as THREE.Mesh).isMesh && pickables.push(x))
  /** 포인터 아래: 물건(영역) · 창 — 그리고 판 위의 유리 키(따로) */
  let hover: HoverTarget | null = null
  let deckHover: string | null = null
  let highlighted: ZoneId | null = null
  let downAt: { x: number; y: number; hit: string | null } | null = null
  /** 끌기 — 8px 넘게 움직이면 누름이 아니라 방 돌리기 */
  let drag: { x: number; y: number; ox: number; oy: number; on: boolean } | null = null
  const isZone = (id: string | null): id is ZoneId => !!id && id in room.surfaces

  /** 'deck:<id>' · 'window' · 영역 id */
  function pick(): string | null {
    raycaster.setFromCamera(ndc, camera)
    const key = deck.pick(raycaster)
    if (key) return `deck:${key}`
    // 숨은 것(아직 프린터 속의 종이)은 맞히지 않는다
    const hit = raycaster.intersectObjects(pickables, false).find((h) => shown(h.object))
    if (!hit) return null
    if (hit.object.userData.action === 'daynight') return 'window'
    if (hit.object.userData.action === 'shelf') return 'shelf'
    if (hit.object.userData.action === 'flag') return 'flag'
    if (hit.object.userData.action === 'stack') return 'stack'
    return (hit.object.userData.zone as ZoneId | undefined) ?? null
  }
  function setNdc(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    if (e.pointerType === 'mouse') {
      parallaxGoal.copy(ndc)
      deck.setPointer(ndc.x, ndc.y)
    }
  }
  function syncLit() {
    // 메뉴 포커스 > 포인터가 올라간 물건 > 지금 다가가 있는 물건 — 그 키에 불이 든다
    deck.setLit(highlighted ?? (isZone(hover) ? hover : null) ?? zone)
    dirty = true
  }
  function setHoverHit(h: string | null) {
    const key = h?.startsWith('deck:') ? h.slice(5) : null
    const target: HoverTarget | null = key ? (isZone(key) ? key : null) : (h as HoverTarget | null)
    if (key !== deckHover) {
      deckHover = key
      deck.setHover(key)
    }
    canvas.style.cursor = h ? 'pointer' : ''
    if (target !== hover) {
      hover = target
      opts.onHover?.(target)
    }
    syncLit()
  }
  const onMove = (e: PointerEvent) => {
    setNdc(e)
    if (zone) return
    if (drag) {
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (!drag.on && Math.hypot(dx, dy) > 8) {
        drag.on = true
        deck.press(null)
        setHoverHit(null)
        try {
          canvas.setPointerCapture(e.pointerId)
        } catch {}
      }
      if (drag.on) {
        // 끄는 쪽으로 방이 따라 돈다(손으로 미는 느낌) — 화면 폭 하나를 끌면 가로 끝까지
        const k = (Math.PI * 0.55) / Math.max(600, vw)
        orbitGoal.x = THREE.MathUtils.clamp(drag.ox - dx * k, -ORBIT_YAW, ORBIT_YAW)
        orbitGoal.y = THREE.MathUtils.clamp(drag.oy - dy * k * 0.6, -ORBIT_PITCH, ORBIT_PITCH)
        canvas.style.cursor = 'grabbing'
        dirty = true
        return
      }
    }
    // 키를 누르고 있는 동안은 그 키에 빛을 둔다 — 눌려 가라앉은 키는 광선이 비껴가 호버가 풀려 버린다
    if (downAt?.hit?.startsWith('deck:')) return
    setHoverHit(pick())
  }
  const onDown = (e: PointerEvent) => {
    setNdc(e)
    const hit = zone ? null : pick()
    downAt = { x: e.clientX, y: e.clientY, hit }
    if (!zone && !fly && e.button === 0 && !hit?.startsWith('deck:')) drag = { x: e.clientX, y: e.clientY, ox: orbitGoal.x, oy: orbitGoal.y, on: false }
    if (hit?.startsWith('deck:')) deck.press(hit.slice(5))
  }
  const onUp = (e: PointerEvent) => {
    setNdc(e)
    const d = downAt
    downAt = null
    deck.press(null)
    const dragged = drag?.on
    drag = null
    if (dragged) {
      try {
        canvas.releasePointerCapture(e.pointerId)
      } catch {}
      setHoverHit(zone ? null : pick())
      return
    }
    // 다가가 선 동안엔 방의 물건을 누르지 않는다 — 단 이력서 옆 전체 이력서 더미는 그 자리에서 집는다
    if (!d || !d.hit || (zone && d.hit !== 'stack')) return
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return
    if (pick() !== d.hit) return
    if (d.hit === 'window') opts.onDayNight?.()
    else if (d.hit === 'shelf') {
      opts.onShelf?.()
      pullBook()
    } else if (d.hit === 'flag') opts.onFlag?.()
    else if (d.hit === 'stack') opts.onStack?.()
    else if (d.hit.startsWith('deck:')) {
      const id = d.hit.slice(5)
      if (isZone(id)) opts.onSelect?.(id)
      else opts.onDeck?.(id)
    } else if (isZone(d.hit)) opts.onSelect?.(d.hit)
  }
  const onLeave = () => {
    if (drag?.on) return
    drag = null
    ndc.set(9, 9)
    parallaxGoal.set(0, 0)
    deck.setPointer(0, 0)
    deck.press(null)
    setHoverHit(null)
  }
  // 컴퓨터 앞에 서 있으면 캔버스는 포인터를 놓는다(iframe 이 받도록) — 그때 턱의 다이얼은 뒤의 무대 층에서 직접 맞힌다
  const knobHit = (e: PointerEvent | MouseEvent): KnobId | null => {
    if (zone !== 'computer' || !arrived) return null
    const r = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const hit = raycaster.intersectObjects(room.knobs.pick, false)[0]
    return (hit?.object.userData.knob as KnobId | undefined) ?? null
  }
  let knobHover: KnobId | null = null
  const onStageMove = (e: PointerEvent) => {
    const k = knobHit(e)
    if (k === knobHover) return
    knobHover = k
    cssHost.style.cursor = k ? 'pointer' : ''
    room.knobs.setHover(k)
  }
  const onStageClick = (e: MouseEvent) => {
    const k = knobHit(e)
    if (!k) return
    // 무대를 누르면 물러나는 동작(Workspace)까지 가지 않게
    e.stopPropagation()
    room.knobs.press(k)
    opts.onKnob?.(k)
  }
  cssHost.addEventListener('pointermove', onStageMove)
  cssHost.addEventListener('click', onStageClick)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointerleave', onLeave)

  const ro = new ResizeObserver(() => resize())
  ro.observe(cssHost)
  resize()

  // ── 시작 자세 ──────────────────────────────────────────────
  {
    const end = overviewPose()
    if (opts.reducedMotion) {
      cur.pos.copy(end.pos)
      cur.quat.copy(end.quat)
      screenPower = 1
    } else if (opts.start) {
      // 방금 보던 물건 바로 앞(크게 열기로 파고든 자리)에서 뒤로 물러난다. 필름이면 화면이 꺼졌다 다시 켜진다
      const { zone: from, film } = opts.start
      const start = zonePose(from, film ? 0.62 : 0.45)
      cur.pos.copy(start.pos)
      cur.quat.copy(start.quat)
      deck.setShown(false, true)
      window.setTimeout(
        () => {
          flyTo(overviewPose, film ? 2.4 : 1.5)
          deck.setShown(true)
        },
        film ? 500 : 160,
      )
    } else {
      const start = { pos: end.pos.clone(), quat: end.quat.clone() }
      start.pos.addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(end.quat), -70).add(new THREE.Vector3(0, 14, 0))
      tmpM.lookAt(start.pos, end.pos.clone().addScaledVector(new THREE.Vector3(0, 0, -1).applyQuaternion(end.quat), 300), new THREE.Vector3(0, 1, 0))
      start.quat.setFromRotationMatrix(tmpM)
      cur.pos.copy(start.pos)
      cur.quat.copy(start.quat)
      flyTo(overviewPose, 1.8)
    }
  }

  // ── 책장: 블로그 책 — 호버면 윗머리를 손가락으로 걸어 살짝 기울여 꺼내고, 누르면 쑥 뽑혔다가 제자리로 ─────
  // 축은 책의 앞 · 아래 모서리(room.ts). 기울기와 미끄러짐을 따로 둔다: 기울기가 먼저 빠르게, 몸통은 조금 늦게 나온다.
  const book = room.shelf.book
  const bookHome = book.position.clone()
  const bookTilt = new Spring(0, 200, 0.62)
  const bookSlide = new Spring(0, 140, 0.72)
  let bookPulledUntil = 0
  function pullBook() {
    bookPulledUntil = clockT + 0.9
  }
  function stepBook(dt: number) {
    const pulled = clockT < bookPulledUntil
    const hovered = !zone && hover === 'shelf'
    // 호버: 윗머리를 손가락으로 걸어 당긴 듯 앞으로 젖히며 몸통도 반쯤 빠져나온다(앞 · 아래 모서리가 축).
    //   0.17rad ≈ 10° — 뒤쪽 윗모서리가 윗칸 판(틈 4cm)에 닿지 않는 만큼.
    // 누름: 더 젖힌 채로 몸통이 더 나왔다가 제자리로.
    bookTilt.target = pulled ? 0.2 : hovered ? 0.17 : 0
    bookSlide.target = pulled ? 14 : hovered ? 7 : 0
    const a = bookTilt.step(dt, opts.reducedMotion)
    const b = bookSlide.step(dt, opts.reducedMotion)
    if (!a && !b) return false
    book.position.set(bookHome.x, bookHome.y, bookHome.z + bookSlide.x)
    book.rotation.x = bookTilt.x
    shadowsDirty = true
    return true
  }

  // ── 스탠드: 고른 것 쪽으로 팔 전체가 움직여 비춘다 ──────────────
  // 포인터가 물건 · 창 · 책장 · 유리 키에 걸리면 받침이 그쪽으로 돌고, 팔이 펴지거나 접혀 손목이 그 앞으로 가고,
  // 갓이 마지막에 겨눈다. 각 관절은 무게가 다른 스프링이라 받침 → 팔 → 갓 순으로 살짝 늦게 따라온다.
  // 빛은 좁고 밝아진다(낮엔 그때만 켜진다).
  const rig = room.lampRig
  const head = rig.head
  const restAim = room.lampTarget.position.clone()
  const aimGoal = new THREE.Vector3()
  const aimQ = new THREE.Quaternion()
  const parentQ = new THREE.Quaternion()
  const headW = new THREE.Vector3()
  const dirL = new THREE.Vector3()
  const localT = new THREE.Vector3()
  const DOWN = new THREE.Vector3(0, -1, 0)
  const spotK = new Spring(0, 90, 0.8)
  // 받침(무겁다) · 팔 · 높이 — 겨냥점에서 손목 자리를 정한다
  const yawS = new Spring(0, 34, 0.82)
  const reachS = new Spring(0, 42, 0.78)
  const liftS = new Spring(0, 42, 0.78)
  function armGoal(target: THREE.Vector3) {
    rig.root.updateWorldMatrix(true, false)
    localT.copy(target)
    rig.root.worldToLocal(localT)
    const R = Math.hypot(localT.x, localT.z)
    let yaw = Math.atan2(-localT.z, localT.x)
    // 가장 가까운 쪽으로 돈다(한 바퀴 돌아가지 않게)
    while (yaw - yawS.x > Math.PI) yaw -= Math.PI * 2
    while (yaw - yawS.x < -Math.PI) yaw += Math.PI * 2
    const dy = localT.y - rig.shoulderY
    yawS.target = yaw
    // 멀리 있는 것은 팔을 뻗고, 벽 높은 곳은 손목을 들어 올린다
    reachS.target = THREE.MathUtils.clamp(R * 0.45, 12, 38)
    liftS.target = THREE.MathUtils.clamp(38 + dy * 0.3, 28, 50)
  }
  function aimHead(target: THREE.Vector3) {
    rig.root.updateMatrixWorld(true)
    head.getWorldPosition(headW)
    head.parent!.getWorldQuaternion(parentQ).invert()
    dirL.subVectors(target, headW).normalize().applyQuaternion(parentQ)
    aimQ.setFromUnitVectors(DOWN, dirL)
  }
  // 첫 자세: 쉬는 겨냥점(책상 앞 종이 쪽)
  armGoal(restAim)
  yawS.x = yawS.target
  reachS.x = reachS.target
  liftS.x = liftS.target
  rig.pose(yawS.x, reachS.x, liftS.x)
  aimHead(restAim)
  head.quaternion.copy(aimQ)
  rig.root.updateMatrixWorld(true)
  room.lampHead.getWorldPosition(lamp.position)
  function aimPoint(t: HoverTarget, out: THREE.Vector3) {
    if (t === 'window') return out.copy(windowTop).setY(windowTop.y - 40)
    if (t === 'shelf') return book.getWorldPosition(out)
    if (t === 'flag') return room.flag.aimAt(out)
    if (t === 'stack') return room.stack.top.getWorldPosition(out)
    const s = room.surfaces[t]
    s.anchor.updateWorldMatrix(true, false)
    return out.setFromMatrixPosition(s.anchor.matrixWorld)
  }
  function stepLamp(dt: number) {
    const t = zone ? null : (highlighted ?? hover)
    spotK.target = t ? 1 : 0
    let moved = spotK.step(dt, opts.reducedMotion)
    if (t) aimPoint(t, aimGoal)
    else aimGoal.copy(restAim)
    armGoal(aimGoal)
    const armMoved = [yawS.step(dt, opts.reducedMotion), reachS.step(dt, opts.reducedMotion), liftS.step(dt, opts.reducedMotion)].some(Boolean)
    if (armMoved) {
      rig.pose(yawS.x, reachS.x, liftS.x)
      moved = true
    }
    // 빛의 겨냥점은 팔보다 조금 빨리, 갓은 손목이 자리 잡는 동안 따라 돈다
    const k = opts.reducedMotion ? 1 : 1 - Math.exp(-6 * dt)
    if (room.lampTarget.position.distanceToSquared(aimGoal) > 0.01) {
      room.lampTarget.position.lerp(aimGoal, k)
      room.lampTarget.updateMatrixWorld()
      moved = true
    }
    if (moved) {
      aimHead(room.lampTarget.position)
      const kh = opts.reducedMotion ? 1 : 1 - Math.exp(-9 * dt)
      head.quaternion.slerp(aimQ, kh)
    } else {
      aimHead(room.lampTarget.position)
      if (head.quaternion.angleTo(aimQ) > 1e-4) {
        head.quaternion.slerp(aimQ, opts.reducedMotion ? 1 : 1 - Math.exp(-9 * dt))
        moved = true
      }
    }
    if (moved) {
      rig.root.updateMatrixWorld(true)
      room.lampHead.getWorldPosition(lamp.position)
      shadowsDirty = true
    }
    const s = spotK.x
    lamp.intensity = lampBase + (9 - 4.5 * nightE) * s
    lamp.angle = 0.78 - 0.36 * s
    lamp.penumbra = 0.7 - 0.2 * s
    room.bulb.emissiveIntensity = Math.max(bulbBase, 2.6 * s)
    return moved
  }

  // ── 프레임 ─────────────────────────────────────────────────
  let raf = 0
  let last = performance.now()
  const camPos = new THREE.Vector3()
  const right = new THREE.Vector3()
  const upV = new THREE.Vector3()
  const tagAt = new THREE.Vector3()
  let clockT = 0
  const windowTop = new THREE.Box3().setFromObject(room.windowPick[0]).getCenter(new THREE.Vector3())
  windowTop.y = new THREE.Box3().setFromObject(room.windowPick[0]).max.y + 1

  function setLiveVisuals(z: ZoneId, k: number) {
    const s: Surface = room.surfaces[z]
    const m = s.preview.material
    m.opacity = (1 - k) * (z === 'board' ? boardShot : 1)
    m.transparent = true
    s.preview.visible = m.opacity > 0.001
    s.hole.visible = k > 0.001
    for (const x of s.extras) x.visible = k < 0.5
  }

  /** 이력서 출력 — 처음 이력서로 갈 때 한 번, 프린터에서 뽑혀 나와 책상에 앉는다 */
  const PRINT_S = 2.6
  let printing = false
  let printT = 0
  /** 출력을 지켜보는 자리 — 프린터와 종이가 앉을 자리를 함께 내려다본다 */
  function printWatchPose(): Pose {
    const target = new THREE.Vector3(32, 77, 34)
    const dir = new THREE.Vector3(0, 0.95, 1).normalize()
    const d = 92 * Math.max(1, 16 / 9 / (vw / vh))
    return lookPose(target.clone().addScaledVector(dir, d), target, new THREE.Vector3(0, 1, 0))
  }
  function startPrint() {
    if (room.printer.k >= 1 || printing) return
    if (opts.reducedMotion) {
      room.printer.set(1)
      return
    }
    printing = true
    // 카메라가 프린터 앞에 거의 다다랐을 즈음 첫 장이 밀려 나오기 시작한다
    printT = -0.75
  }

  let steamAcc = 0
  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    const dt = Math.min(0.05, (now - last) / 1000)
    last = now
    let moving = false

    clockT += dt
    if (dayNight !== dayNightGoal) {
      const step = opts.reducedMotion ? 1 : dt / DAYNIGHT_S
      dayNight = dayNightGoal > dayNight ? Math.min(dayNightGoal, dayNight + step) : Math.max(dayNightGoal, dayNight - step)
      applyLighting()
      // 블라인드가 움직이는 동안은 그림자도 따라 굽는다
      shadowsDirty = true
      moving = true
    }
    if (screenPower < 1 && (!opts.start?.film || fly)) {
      screenPower = Math.min(1, screenPower + dt / 1.2)
      applyLighting()
      moving = true
    }
    if (deck.update(dt, clockT)) moving = true
    if (printing) {
      printT += dt
      room.printer.set(Math.max(0, printT / PRINT_S))
      shadowsDirty = true
      moving = true
      if (room.printer.k >= 1) {
        printing = false
        // 다 앉았다 — 이제 종이 앞으로 다가가 페이지를 켠다
        if (zone === 'paper')
          window.setTimeout(
            () =>
              zone === 'paper' &&
              !arrived &&
              flyTo(
                () => zonePose('paper'),
                1.0,
                () => arrive('paper'),
              ),
            250,
          )
      }
    }
    if (shotGhosts.length) {
      stepShotGhosts(dt)
      moving = true
    }

    // 포인터가 올라간 물건은 살짝 들리고(벽 것은 앞으로), 창은 블라인드가 흔들린다
    winHover.target = !zone && hover === 'window' ? 1 : 0
    if (winHover.step(dt, opts.reducedMotion)) {
      shadowsDirty = true
      moving = true
    }
    room.setBlind(blindBase + 0.035 * winHover.x)
    if (stepBook(dt)) moving = true
    // 머그의 김 — 둘러볼 때만, 초당 30장으로(그 밖엔 멈춰 있어 다시 그리지 않는다)
    if (!zone && !fly && !opts.reducedMotion) {
      steamAcc += dt
      if (steamAcc >= 1 / 30) {
        room.steam.step(steamAcc, camera)
        steamAcc = 0
        moving = true
      }
    }
    if (room.knobs.step(dt, opts.reducedMotion)) moving = true
    if (room.flag.step(dt, !zone && hover === 'flag', opts.reducedMotion)) {
      moving = true
      shadowsDirty = true
    }
    if (stepLamp(dt)) moving = true

    if (fly) {
      fly.t += dt
      const k = clamp01(fly.t / fly.dur)
      const e = easeInOut(k)
      const to = fly.to()
      cur.pos.lerpVectors(fly.from.pos, to.pos, e)
      cur.pos.y += Math.sin(Math.PI * e) * fly.arc
      cur.quat.slerpQuaternions(fly.from.quat, to.quat, e)
      moving = true
      if (k >= 1) {
        const done = fly.done
        fly = null
        done?.()
      }
    }

    // 둘러볼 때만: 포인터를 따라 아주 조금 시차
    const pgx = zone ? 0 : parallaxGoal.x
    const pgy = zone ? 0 : parallaxGoal.y
    const px0 = parallax.x
    const py0 = parallax.y
    parallax.x = damp(parallax.x, opts.reducedMotion ? 0 : pgx, 2.5, dt)
    parallax.y = damp(parallax.y, opts.reducedMotion ? 0 : pgy, 2.5, dt)
    if (Math.abs(parallax.x - px0) + Math.abs(parallax.y - py0) > 1e-5) moving = true
    right.set(1, 0, 0).applyQuaternion(cur.quat)
    upV.set(0, 1, 0).applyQuaternion(cur.quat)
    camPos
      .copy(cur.pos)
      .addScaledVector(right, parallax.x * 6)
      .addScaledVector(upV, parallax.y * 3)
    camera.quaternion.copy(cur.quat)
    // 끌어 돌린 각: 방 가운데를 축으로 카메라를 돌린다(가로는 세계 위축, 세로는 카메라 오른축)
    if (zone && !drag) orbitGoal.set(0, 0)
    const ox0 = orbit.x
    const oy0 = orbit.y
    orbit.x = damp(orbit.x, orbitGoal.x, opts.reducedMotion ? 30 : 7, dt)
    orbit.y = damp(orbit.y, orbitGoal.y, opts.reducedMotion ? 30 : 7, dt)
    if (Math.abs(orbit.x - ox0) + Math.abs(orbit.y - oy0) > 1e-5) moving = true
    if (Math.abs(orbit.x) + Math.abs(orbit.y) > 1e-5) {
      orbitQ.setFromAxisAngle(Y_AXIS, orbit.x)
      orbitQ2.setFromAxisAngle(right, orbit.y)
      orbitQ.multiply(orbitQ2)
      camPos.sub(orbitPivot).applyQuaternion(orbitQ).add(orbitPivot)
      camera.quaternion.premultiply(orbitQ)
    }
    camera.position.copy(camPos)
    camera.updateMatrixWorld()

    // 페이지 켜짐 · 꺼짐
    for (const z of Object.keys(live) as ZoneId[]) {
      const goal = liveGoal[z] && frames[z]?.loaded ? 1 : 0
      if (Math.abs(live[z] - goal) > 0.001) {
        live[z] = opts.reducedMotion ? goal : damp(live[z], goal, LIVE_FADE, dt)
        if (Math.abs(live[z] - goal) < 0.002) live[z] = goal
        setLiveVisuals(z, live[z])
        if (live[z] === 0) settle(z)
        moving = true
      }
    }

    const boardGoal = zone === 'board' ? 1 : 0
    if (boardShot !== boardGoal) {
      boardShot = opts.reducedMotion ? boardGoal : damp(boardShot, boardGoal, 3.5, dt)
      if (Math.abs(boardShot - boardGoal) < 0.002) boardShot = boardGoal
      setLiveVisuals('board', live.board)
      moving = true
    }

    // 이름표
    const tagZone = zone ? null : (highlighted ?? hover)
    if (opts.tag) {
      if (tagZone) {
        if (tagZone === 'window') tagAt.copy(windowTop).project(camera)
        else if (tagZone === 'shelf') tagAt.copy(room.shelf.tagAt).project(camera)
        else if (tagZone === 'flag') tagAt.copy(room.flag.tagAt).project(camera)
        else if (tagZone === 'stack') tagAt.copy(room.stack.tagAt).project(camera)
        else {
          const s = room.surfaces[tagZone]
          s.anchor.updateWorldMatrix(true, false)
          tagAt
            .set(0, s.id === 'paper' ? s.h * 0.5 : s.h * 0.5 + 2, 0)
            .applyMatrix4(s.anchor.matrixWorld)
            .project(camera)
        }
        const x = (tagAt.x * 0.5 + 0.5) * vw
        const y = (-tagAt.y * 0.5 + 0.5) * vh
        opts.tag.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`
        opts.tag.dataset.on = '1'
      } else opts.tag.dataset.on = '0'
    }

    if (moving || dirty) {
      if (shadowsDirty) {
        renderer.shadowMap.needsUpdate = true
        shadowsDirty = false
      }
      renderer.render(scene, camera)
      unflattenPoster()
      css.render(scene, camera)
      if (zone === 'poster' && !fly) flattenPoster()
      dirty = false
    }
  }

  applyLighting()
  syncShots()
  await renderer.compileAsync(scene, camera)
  raf = requestAnimationFrame(frame)

  function arrive(z: ZoneId) {
    arrived = true
    liveGoal[z] = 1
    const f = frames[z]
    if (f) f.wrap.style.pointerEvents = 'auto'
    canvas.style.pointerEvents = 'none'
    opts.onZone?.(z, true)
  }

  return {
    setTheme(theme) {
      dayNightGoal = theme === 'dark' ? 1 : 0
      shotTheme = theme
      shotFade = DAYNIGHT_S
      syncShots()
      dirty = true
    },
    setDeck(nav, util, copy) {
      deck.setContent(nav, util, copy)
      resizeDeck()
    },
    setTransport(st) {
      room.knobs.setState(st)
      dirty = true
    },
    focusKnob(id) {
      room.knobs.setHover(id)
      dirty = true
    },
    pressKnob(id) {
      room.knobs.press(id)
      dirty = true
    },
    setLocale(next) {
      room.flag.set(next, true)
      shotLocale = next
      shotFade = 0.6
      syncShots()
    },
    setLabels(next) {
      labels = next
      drawPreviews()
      dirty = true
    },
    highlight(z) {
      highlighted = z
      syncLit()
    },
    focus(z) {
      if (zone === z && (arrived || fly)) return
      const prev = zone
      if (prev && prev !== z) leaveZone(prev)
      zone = z
      arrived = false
      setHoverHit(null)
      deck.setShown(false)
      syncLit()
      load(z)
      opts.onZone?.(z, false)
      if (z === 'paper' && room.printer.k < 1) {
        // 처음 이력서로 갈 때: 먼저 프린터를 내려다보며 뽑혀 나오는 것을 보여 준다(다 나오면 다가간다)
        startPrint()
        if (room.printer.k < 1) {
          flyTo(printWatchPose, 1.0)
          return
        }
      }
      flyTo(
        () => zonePose(z),
        1.05,
        () => arrive(z),
      )
    },
    overview() {
      if (!zone) return
      leaveZone(zone)
      zone = null
      arrived = false
      canvas.style.pointerEvents = ''
      deck.setShown(true)
      syncLit()
      opts.onZone?.(null, false)
      flyTo(overviewPose, 1.0)
    },
    frameWindow(z) {
      return frames[z]?.iframe.contentWindow ?? null
    },
    framePath(z) {
      try {
        const loc = frames[z]?.iframe.contentWindow?.location
        if (loc && loc.origin === window.location.origin && loc.pathname !== 'blank') return loc.pathname + loc.search
      } catch {
        /* 다른 출처 */
      }
      return opts.src[z]
    },
    dive(z) {
      // 크게 보기로: 비낀 각에서 정면으로 돌아서며 면이 화면을 꽉 덮을 때까지 다가간다(끝에서 검게 덮여 페이지로 이어진다)
      return new Promise<void>((resolve) => {
        flyTo(() => zonePose(z, 1, true), 0.85, resolve)
      })
    },
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      cssHost.removeEventListener('pointermove', onStageMove)
      cssHost.removeEventListener('click', onStageClick)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
      cssEl.remove()
      deck.dispose()
      room.dispose()
      envTex.dispose()
      for (const p of shotCache.values()) void p.then((t) => t?.dispose())
      renderer.dispose()
    },
  }

  /**
   * 영역을 떠난다 — 면은 다시 미리보기로 돌아간다(iframe 은 방 조명을 받지 않아 밤에 혼자 뜬다).
   * 필름은 소리 · 연산 때문에 아예 내리고, 나머지 페이지는 다시 들어올 때 바로 보이도록 불러 둔 채 숨긴다.
   */
  function leaveZone(z: ZoneId) {
    const f = frames[z]
    if (f) f.wrap.style.pointerEvents = 'none'
    liveGoal[z] = 0
    // 내리는 건 사그라든 뒤(settle) — 아직 켜지지 않았으면 바로
    if (live[z] === 0) settle(z)
  }
}

export type { Lighting }
