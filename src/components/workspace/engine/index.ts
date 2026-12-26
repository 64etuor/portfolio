// 작업실 엔진 — 책상과 벽이 있는 방 하나. 메뉴(또는 물건)를 고르면 카메라가 그 물건으로 다가가 정면으로 서고,
// 그 자리에 실제 페이지가 켜진다.
//
// 실제 페이지는 CSS3D 층의 iframe 이다. 그 층을 WebGL 캔버스 「뒤」에 두고, 캔버스는 페이지 자리만 투명하게
// 뚫는다(room 의 hole: 색 0 · 알파 0 을 섞지 않고 쓴다). 그래서 펜 · 핀처럼 앞에 놓인 물건은 깊이대로 페이지를
// 정상적으로 가린다 — 벽에 걸린 포스터가 정말 방 안에 있는 것처럼 보인다. 다가가 서면 캔버스는 포인터를
// 내려놓고(pointer-events: none) iframe 이 직접 스크롤 · 클릭을 받는다.
//
// 조각: lighting(빛 · 낮밤) · shots(미리보기) · frames(실제 페이지 층) · camera(자세 · 비행) · input(포인터) ·
// book · lamp · print · tag. 모두 같은 ctx 를 쥐고, 프레임마다 아래 frame() 이 정해진 차례로 한 걸음씩 민다.
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { buildRoom, type ZoneId } from '../room'
import type { HoloItem } from '../room/holo'
import type { FlagId } from '../flag'
import { createDeck, type DeckKeySpec, type DeckRect } from '../deck'
import type { PrintCopy } from '../keys/draw'
import type { Lighting, ThemeId } from '../theme'
import type { Weather } from '../weather'
import { getBgm } from '../bgm'
import { FLY_S, FOV, MAX_DT, STEAM_DT } from './constants'
import { DECK_BACK_MS } from './timing'
import type { Ctx } from './ctx'
import { createLighting } from './lighting'
import { createFrames } from './frames'
import { createShots } from './shots'
import { createCamera } from './camera'
import { createBook } from './book'
import { createInput } from './input'
import { createLamp } from './lamp'
import { createPrint } from './print'
import { createTag } from './tag'
import { createNotes } from './notes'
import { createMarks } from './marks'
import { createPin } from './pin'
import { createDof } from './dof'
import { OPENING_DOF, isOpeningCapture } from '@/lib/desk/opening'
import { compileTransmission, gpuIdle } from './gpu'
import { exposeCapture } from './capture'

export type { ZoneId } from '../room'
export type { DeckKeySpec, DeckRect } from '../deck'
/** 방을 세우는 단계 — 첫 화면(커피 오프닝)이 이 박자에 맞춰 잔을 채운다. built = 방을 다 짓고 첫 셰이더를 엮는 중 ·
 *  photos = 실사 재질이 다 들어옴 · compiled = 데우기의 셰이더 짓기 끝 · ready = 다 데워 그리기 시작 */
export type EngineStage = 'built' | 'photos' | 'compiled' | 'ready'
/** 포인터가 올라간 것 — 물건(영역) · 창 · 유리 키 */
export type HoverTarget = ZoneId | 'window' | 'p1s' | 'poem' | 'mumu' | 'organizer' | 'shelf' | 'flag' | 'music' | 'phone' | 'card' | 'note'
/** 방 안에서 따로 펼쳐 보이는 카드 — 전화기 옆 연락 카드 · 꽂이에서 뽑은 명함 */
export type Popup = 'phone' | 'card'

import { forgetDrawings } from '../textures'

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
  /**
   * 돌아온 물건이 없을 때의 시작 — mug: 첫 화면(커피 오프닝)과 같은 머그 클로즈업에서 물러난다(play 를 기다린다) ·
   * none: 첫 방문이 아니다(lib/desk/entry.ts return · revisit) — 돌아온 물건이 없으면 방 전체 자리에 바로 서고 화면도 켜 둔다(덮개가 걷히며
   * 드러난다). 어느 쪽이든 판의 이름은 이미 새겨진 채로 선다
   */
  intro?: 'mug' | 'none'
  /** 물건 위 이름표(엔진이 자리를 옮긴다) */
  tag?: HTMLElement | null
  /** 턴테이블 위 음표 층(엔진이 자리를 옮기고 울리는지 알린다) */
  notes?: HTMLElement | null
  /** 전화기 옆 연락 카드 · 명함 꽂이 옆 명함(엔진이 자리를 옮긴다) */
  contact?: HTMLElement | null
  namecard?: HTMLElement | null
  /** 메뉴에 없는 물건 위 작은 아이콘들(자식마다 data-mark = 물건) — 엔진이 자리를 옮기고 보임을 알린다 */
  marks?: HTMLElement | null
  onHover?: (target: HoverTarget | null) => void
  onSelect?: (zone: ZoneId) => void
  /** 창을 눌렀다 — 낮 ⇄ 밤 */
  onDayNight?: () => void
  /** 책장(블로그 책)을 눌렀다 — 사용자 동작 안에서 새 탭을 연다 */
  onShelf?: () => void
  onPoem?: () => void
  /** 스크래치 노트(만든 웹사이트)를 눌렀다 */
  onNote?: () => void
  /** P1S 아래 바인더 */
  onCatalog?: (product: 'mumu' | 'organizer') => void
  /** 책장 위 턴테이블을 켰다 · 껐다(음악은 엔진이 낸다) */
  onMusic?: (on: boolean) => void
  /** 지금 언어 — 게양대에 걸린 기 */
  locale: FlagId
  /** 게양대를 눌렀다 — 언어를 바꾼다(기는 setLocale 로 따라 바뀐다) */
  onFlag?: () => void
  /** 책상 왼쪽 수납장 위 전화기를 눌렀다 — 벨이 울리고(엔진) 연락 카드를 연다 */
  onPhone?: () => void
  /** 수납장 위 명함 꽂이를 눌렀다 — 맨 앞 명함을 뽑아(엔진) 명함을 연다 */
  onCard?: () => void
  /** 펼친 카드의 물건이 화면 밖으로 나갔거나 다른 물건 앞으로 다가갔다(카드를 닫는다) */
  onPopupAway?: () => void
  /** 유리 키 판: 메뉴 키(id = 영역) · 작은 판 키 · 판 각인 */
  deck: { nav: DeckKeySpec[]; util: DeckKeySpec[]; copy: PrintCopy }
  /** 유리 키 판이 놓일 화면 상자(px) */
  deckRects: () => { nav: DeckRect; util: DeckRect; narrow: boolean }
  /** 유리 키를 눌렀다(영역 키는 엔진이 직접 다가간다) */
  onDeck?: (id: string) => void
  /** 카메라가 영역에 다가가기 시작(arrived = false) · 다 섰을 때(true) · 둘러보기로 돌아옴(null) */
  onZone?: (zone: ZoneId | null, arrived: boolean) => void
  /** 다가가면 그대로 크게 보기(페이지)로 이어지는 영역에 꽉 차게 섰다 — 종이(이력서). 받는 쪽이 페이지로 넘어간다 */
  onFull?: (zone: ZoneId) => void
  /** 전체 화면 페이지가 그 물건(종이)을 그릴 자리(px, 왼쪽 위 · 폭) — 카메라가 꼭 그 자리에 서서 이음매 없이 넘어간다 */
  pageRect?: () => { x: number; y: number; w: number }
  /** 방을 세우는 단계가 넘어갔다 */
  onStage?: (stage: EngineStage) => void
  /** WebGL 이 소프트웨어 렌더러(GPU 없음)다 — 화면 합성도 같은 CPU 를 쓰니, 받는 쪽은 로딩 중 끊임없이 움직이는 층을 줄인다 */
  onSoftware?: () => void
  /** 화면에서 비워 둘 자리(px) — 위 막대 · 아래 여백 · 왼쪽 글자 칸 */
  insets: () => { top: number; bottom: number; left: number; right: number; overviewLeft: number; overviewTop: number; overviewBottom: number }
}

export interface WorkspaceEngine {
  /** 실사 재질까지 다 섰다 — 페이지에서 돌아올 때 얹어 둔 화면을 이때 걷는다 */
  ready: Promise<void>
  /** 다 데우기를 더 기다리지 않고 그리기 시작한다(받는 쪽의 안전 시한) — 방(실사 재질 또는 그 대신의 캔버스 결)이 다 지어진 뒤에
   *  그리기 시작하면 풀린다. 덜 지은 방은 그리지 않는다. 보통은 ready 가 오며 저절로 시작한다 */
  reveal(): Promise<void>
  /** 첫 방문의 클로즈업에서 방 전체로 물러나기 시작한다(첫 화면을 걷은 뒤) — 방이 서기 전이면 선 뒤에. 돌아온 길 · 움직임 줄이기엔 쓰지 않는다 */
  play(): void
  /** 김의 시각(초) — 첫 화면의 김 영상이 보여 주던 순간에 맞춰 이어 오르게 */
  setSteamTime(t: number): void
  setTheme(theme: ThemeId): void
  /** 창 밖 날씨(서울) — 몇 초에 걸쳐 스민다 */
  setWeather(w: Weather): void
  setLabels(labels: PreviewLabels): void
  /** 게양대의 기를 바꿔 단다(내렸다 올린다) */
  setLocale(locale: FlagId): void
  /** 클립보드(iframe)에서 고른 장면들을 클립보드 앞 홀로그램에 띄운다 */
  setHolo(items: HoloItem[], focus: number | null): void
  /** 유리 키 판의 글자(언어 · 테마가 바뀔 때) */
  setDeck(nav: DeckKeySpec[], util: DeckKeySpec[], copy: PrintCopy): void
  /** 메뉴 포커스 · 호버 — 물건 위 이름표만 띄운다 */
  highlight(zone: ZoneId | null): void
  /** 전화기 — 벨을 울린다(연락 카드를 열 때) */
  ringPhone(): void
  /** 펼친 카드 — 그 물건의 이름표 · 아이콘을 걷고, 명함이면 맨 앞 한 장을 뽑아 든다(null: 다 접는다) */
  setPopup(open: Popup | null): void
  /** 그 물건으로 다가간다 */
  focus(zone: ZoneId): void
  viewPoem(arrived?: () => void): void
  /** 시화 앞에 섰을 때 탁상시계 몸체가 화면에서 차지하는 둘레(CSS px) — 판독면이 그 자리를 비워 시계가 액자 앞에 보이게 */
  poemCover(): { l: number; t: number; r: number; b: number; radius: number } | null
  /** 스크래치 노트를 내려다본다(arrived = 다 왔다) — 인자 없이 부르면 둘러보기로 물러난다 */
  viewNote(arrived?: () => void): void
  /** 둘러보기로 물러난다 */
  overview(): void
  /** 페이지(iframe) 창 */
  frameWindow(zone: ZoneId): Window | null
  /** iframe 안의 지금 주소(같은 출처면 경로) */
  framePath(zone: ZoneId): string
  /** 페이지 속으로 파고든다(전체 화면으로 열기 직전) */
  dive(zone: Exclude<ZoneId, 'clipboard'>): Promise<void>
  /** 지금 화면을 그대로 떠 둔 2D 캔버스 — 페이지로 넘어가는 동안 위에 얹어 두고 페이지가 그 밑에서 떠오르면 걷는다.
   *  withoutPaper: 책상 위 종이를 숨기고 찍는다(그 페이지의 바탕으로 깔아 배경이 바뀌지 않게) */
  snapshot(opts?: { withoutPaper?: boolean }): HTMLCanvasElement
  /** 그 물건 면의 화면 네 귀(뷰포트 px, 왼위 · 오른위 · 오른아래 · 왼아래)를 지금 한 번, 그 뒤엔 방을 다시 그릴 때마다 알린다 —
   *  돌아오며 얹어 둔 페이지 화면을 물러나는 물건에 태워 같은 프레임에 함께 움직인다. 돌려준 함수로 그만 듣는다 */
  watchZone(zone: ZoneId, cb: (quad: Quad) => void): () => void
  /** 그리는 캔버스 — 멈춰 둔 엔진을 다시 붙일 때 받는 쪽이 제자리에 꽂는다 */
  readonly canvas: HTMLCanvasElement
  /**
   * 작업실을 떠난다 — 치우지 않고 멈춰 둔다(프레임 · 크기 재기를 멈추고, 켜진 페이지를 내리고, 캔버스 · 페이지 층을 문서에서 뗀다).
   * 돌아오면 attach 로 다시 붙여 방을 새로 짓지 않는다
   */
  park(): void
  /**
   * 멈춰 둔 엔진을 새 작업실에 붙인다 — 받는 쪽의 새 손잡이(콜백 · HTML 층)로 바꾸고, opts.start 대로 그 물건 앞에서 물러나기 시작한다.
   * GPU 를 잃었으면 false(받는 쪽이 치우고 새로 짓는다). 캔버스는 받는 쪽이 먼저 문서에 꽂아 둔다
   */
  attach(cssHost: HTMLElement, opts: WorkspaceOptions): boolean
  /** 탭에 담아 둔 재질 그림을 버린다(textures.once) — 멈춰 둔 방을 치울 때 */
  forgetDrawings(): void
  dispose(): void
}

/** 화면 네 귀(px) — 왼위 · 오른위 · 오른아래 · 왼아래 */
export type Quad = [number, number][]

export async function createWorkspace(canvas: HTMLCanvasElement, cssHost: HTMLElement, opts: WorkspaceOptions): Promise<WorkspaceEngine> {
  // preserveDrawingBuffer — 김 · 홀로그램만 움직일 땐 그 둘레만 다시 그린다(나머지 화면은 지난 그림을 그대로 둔다)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true })
  /** 한 번이라도 GPU 를 잃었다 — 멈춰 둔 사이(캔버스가 문서 밖이라 작업실이 못 듣는다) 잃었다가 되살아났어도 환경 · 타깃 · 그림자는 비어 있다 */
  let everLost = false
  canvas.addEventListener('webglcontextlost', () => (everLost = true))
  let software = false
  {
    // 소프트웨어 렌더러면 GPU 프로세스의 한 CPU 가 WebGL 과 화면 합성을 함께 진다 — 첫 화면이 쉼 없이 움직이면(매 프레임 합성) 데우기가 몇 배로 늘어진다
    const gl = renderer.getContext()
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    const name = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '')
    software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name)
    if (software) opts.onSoftware?.()
  }
  const narrowDevice = Math.min(window.innerWidth, window.innerHeight) < 600
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, narrowDevice ? 1.75 : 2))
  renderer.setClearColor(0x000000, 0)
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  // 프린터에서 나오는 종이: 출구 뒤(속)는 잘라 그리지 않는다
  renderer.localClippingEnabled = true
  // r184 은 PCFSoft 를 첫 그림자 굽기 때 PCF 로 바꿔 그린다(WebGLShadowMap) — 처음부터 PCF 로 둬야 그 전에 미리 지은 셰이더
  // (SHADOWMAP_TYPE 정의가 다르다)를 굽는 순간 통째로 다시 짓지 않는다. 그려지는 그림자는 같다
  renderer.shadowMap.type = THREE.PCFShadowMap
  // 빛 · 물건이 움직이지 않으니 그림자 지도는 필요할 때만 다시 굽는다
  renderer.shadowMap.autoUpdate = false

  const scene = new THREE.Scene()
  // 방 환경과 유리 키 판의 스튜디오 환경을 한 생성기로 굽는다 — 흐림 셰이더 · 중간 타깃을 한 번만 짓는다(구운 결과는 따로라 같다)
  const pmrem = new THREE.PMREMGenerator(renderer)
  const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture
  scene.environment = envTex

  const camera = new THREE.PerspectiveCamera(FOV, 1, 5, 3000)
  scene.add(camera)
  // 유리 키 판(카메라에 붙은 조작판)
  // 각인은 첫 방문(커피 오프닝)에만 — 다시 드는 길은 다 새겨진 판으로 선다
  const deck = createDeck(renderer, camera, opts.reducedMotion, pmrem, opts.reducedMotion || opts.intro === 'none')
  pmrem.dispose()
  deck.setContent(opts.deck.nav, opts.deck.util, opts.deck.copy)
  /** 판을 세우고 걷는다 — 물러날 때는 카메라가 반쯤 물러난 뒤에 솟는다(물건 클로즈업 위로 판이 먼저 솟으면 겹쳐 보인다).
   *  걷을 때 · 다시 다가갈 때는 바로 — 기다리던 세움은 지운다 */
  let deckTimer = 0
  const showDeck = (on: boolean) => {
    window.clearTimeout(deckTimer)
    if (!on || opts.reducedMotion) return deck.setShown(on)
    deckTimer = window.setTimeout(() => deck.setShown(true), DECK_BACK_MS)
  }

  const room = buildRoom()
  // 이력서는 처음엔 프린터 속 — 크게 보기에서 이력서로 돌아온 길이면 이미 뽑혀 책상에 있다
  room.printer.set(opts.start?.zone === 'paper' ? 1 : 0)
  room.flag.set(opts.locale, false)
  room.holo.setLocale(opts.locale)
  scene.add(room.root)

  const windowTop = new THREE.Box3().setFromObject(room.windowPick[0]).getCenter(new THREE.Vector3())
  windowTop.y = new THREE.Box3().setFromObject(room.windowPick[0]).max.y + 1
  const ctx: Ctx = {
    opts,
    canvas,
    cssHost,
    renderer,
    scene,
    camera,
    deck,
    room,
    dirty: true,
    shadowsDirty: true,
    vw: 1,
    vh: 1,
    narrow: false,
    zone: null,
    arrived: false,
    hover: null,
    highlighted: null,
    tagMute: null,
    held: false,
    focusing: null,
    clockT: 0,
    boardShot: 0,
    windowTop,
  }

  const lights = createLighting(ctx, narrowDevice)
  const frames = createFrames(ctx)
  const shots = createShots(ctx, frames)
  // 실사 재질이 들어오면 한 번 다시 그린다(그림자 맵 포함)
  room.ready.then(() => {
    ctx.dirty = true
    ctx.shadowsDirty = true
    opts.onStage?.('photos')
  })
  // 시한을 넘겨 늦게 온 사진 · 글꼴이 바꿔 끼워졌다 — 한 번 다시 그린다
  room.onLate(() => {
    ctx.dirty = true
  })
  /** 엔진을 치웠다 — 데우기가 치운 렌더러에 다시 올리고 짓지 않게 await 마다 본다 */
  let disposed = false
  const cam = createCamera(ctx, frames, () => input.hasDrag())
  const dof = createDof(renderer, scene, camera, room.steam.mesh)
  /** 심도가 열려 있나(클로즈업 · 물러나는 동안) */
  const dofOn = () => cam.dof.radius > 1e-4
  /** 심도를 걸고 있나 — 클로즈업(첫 화면)에서 물러나는 동안만. 다 닫히면 타깃을 놓는다 */
  let dofLive = false
  /** 방 전체를 한 장 그린다 — 심도가 열려 있으면 심도를 걸어서 */
  const renderFull = () => {
    if (dofOn()) {
      dofLive = true
      dof.render(cam.dof.radius, cam.dof.focus, OPENING_DOF.band)
      return
    }
    if (dofLive) {
      dofLive = false
      dof.release()
    }
    renderer.render(scene, camera)
  }
  // 실사 재질이 들어온 뒤 첫 그림은 무겁다(텍스처 올리기 · 셰이더 다시 짓기 · 그림자) — 그 일을 미리 다 해 둔 뒤(warm)를 「섰다」로 친다.
  // 그 전엔 프레임을 그리지 않는다 — 데우는 도중에 그리면 한 프레임이 셰이더를 엮고 텍스처를 한꺼번에 올려 나눠 올리기 · compileAsync 가 소용없다.
  // warm 이 끝나거나 받는 쪽이 reveal() 로 먼저 열면 그리기 시작하고, 일단 열면 데우는 중이어도 그린다(연 캔버스가 비지 않게)
  let live = false
  const startLive = () => {
    if (live) return
    live = true
    ctx.dirty = true
  }
  /** 연 뒤 처음으로 방 전체를 그렸다 — reveal() 은 이때 끝난다(빈 캔버스를 보이지 않게) */
  let drewFirst!: () => void
  const firstFrame = new Promise<void>((r) => (drewFirst = r))
  const warm = room.ready
    .then(async () => {
      if (disposed) return
      // 앞서 지은 셰이더(실사 재질 전의 compileAsync)를 GPU 가 다 소화한 뒤에 올린다 — 안 그러면 첫 사진 올리기가 그 밀린 일을 통째로 기다린다
      await gpuIdle(renderer)
      if (disposed) return
      // 텍스처를 GPU 로 미리 올린다 — 한 번에 다 올리면 수백 ms 한 덩어리로 화면이 멈추니, 한 장면에 ~6ms 씩 나눠 올린다
      const texs = new Set<THREE.Texture>()
      scene.traverse((o) => {
        const m = (o as THREE.Mesh).material
        for (const mat of Array.isArray(m) ? m : m ? [m] : []) for (const v of Object.values(mat)) if (v instanceof THREE.Texture) texs.add(v)
      })
      let t0 = performance.now()
      for (const t of texs) {
        renderer.initTexture(t)
        if (performance.now() - t0 > 6) {
          await new Promise((r) => setTimeout(r, 0))
          if (disposed) return
          t0 = performance.now()
        }
      }
      // 국기의 천을 무게대로 늘어뜨린다(동역학 걸음) — 한 장면에 ~6ms 씩
      while (!room.flag.warm(6)) {
        await new Promise((r) => setTimeout(r, 0))
        if (disposed) return
      }
      // 셰이더도 미리 — 숨은 것(유리 키 판 · 키 · 사진 잔상 등)까지. 열기(live) 전엔 프레임을 그리지 않는다
      const hidden: THREE.Object3D[] = []
      scene.traverse((o) => {
        if (!o.visible) hidden.push(o)
      })
      const showHidden = (v: boolean) => {
        for (const o of hidden) o.visible = v
      }
      // compile 은 곧바로 짓고 기다리기만 비동기다 — 숨은 것은 짓는 그 순간에만 켠다(기다리는 사이 프레임이 그려져도 비치지 않게)
      let compiled: Promise<unknown>
      showHidden(true)
      try {
        // 첫 화면이 클로즈업이면 심도 길의 셰이더(옮기기 · 김의 빛 없는 변형)도 — 열자마자 엮지 않게
        compiled = Promise.all([renderer.compileAsync(scene, camera), compileTransmission(renderer, scene, camera), dofOn() ? dof.compile() : null])
      } finally {
        showHidden(false)
      }
      await compiled
      if (disposed) return
      opts.onStage?.('compiled')
      if (!live) {
        // 아직 보이지 않는 캔버스(또는 덮개 · 떠 둔 화면 아래)에 미리 그려 둔다. 시야 밖도 거르지 않고 그려
        // compile 이 못 짓는 변형(그림자 깊이 재질 · 자르는 면 수 · 투과 패스)과 처음 그리는 상태 조합까지 이때 엮는다.
        const culled: THREE.Object3D[] = []
        try {
          // ① 보이는 그대로 — 모든 그림자 지도를 이때 한 번 굽는다(지도가 없으면 그림자를 받는 재질이 통째로 그려지지 않는다).
          // 바르게 구웠으니 첫 프레임에 다시 굽지 않는다(이 뒤에 빛 · 물건이 움직이면 그쪽이 다시 표시한다)
          cam.step(0)
          scene.traverse((o) => {
            if (o.frustumCulled) {
              culled.push(o)
              o.frustumCulled = false
            }
          })
          renderer.shadowMap.needsUpdate = true
          renderer.render(scene, camera)
          ctx.shadowsDirty = false
          // ② 숨은 것까지 켜고 한 번 더(그림자는 굽지 않는다 — 숨은 것이 그림자 지도에 남지 않게). 다음 프레임이 제대로 다시 그린다
          showHidden(true)
          renderer.render(scene, camera)
        } finally {
          showHidden(false)
          for (const o of culled) o.frustumCulled = true
        }
      }
      // GPU 가 이 모든 것을 다 마친 뒤에 연다 — 보이는 첫 프레임들이 밀린 일을 기다리느라 멈추지 않게
      await gpuIdle(renderer)
      if (disposed) return
      startLive()
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      opts.onStage?.('ready')
    })
    .catch((err: unknown) => {
      // 데우다 실패해도(컨텍스트 잃음 등) 방은 그대로 그린다 — 받는 쪽이 첫 화면에 갇히지 않게
      console.warn('[workspace] warm-up failed:', err)
      if (!disposed) startLive()
    })
  const book = createBook(ctx)
  // 책장 위 턴테이블 — 누르면 판이 돌고 팔이 건너가 바늘이 내려앉는 순간 음악이 차오른다(들면 바로 사그라든다)
  // 음악은 창 하나에 하나(bgm.ts) — 작업실을 떠나도 흐른다. 흐르던 채로 돌아오면 판은 이미 돌고 바늘은 앉아 있다
  const bgm = getBgm()
  if (bgm.playing) {
    room.turntable.snap(true)
    opts.onMusic?.(true)
    ctx.shadowsDirty = true
  }
  const toggleMusic = () => {
    const on = !room.turntable.on
    // 오디오는 누른 이 순간(사용자 동작 안)에 깨워야 한다 — 파일도 지금 받기 시작해 팔이 건너가는 동안 다 받는다
    if (on) bgm.prime()
    room.turntable.set(on)
    opts.onMusic?.(on)
    ctx.dirty = true
  }
  const input = createInput(ctx, cam, book.pull, toggleMusic)

  const ro = new ResizeObserver(() => cam.resize())
  ro.observe(cssHost)
  cam.resize()
  // 첫 비행은 방이 보이기 시작할 때 — 다 데웠거나(ready) 받는 쪽이 안전 시한으로 연 때(reveal). 보이지 않는 캔버스에서 먼저 날지 않는다
  let revealed!: () => void
  const revealedP = new Promise<void>((r) => (revealed = r))
  const reveal = () => {
    void room.ready
      .then(() => {
        if (disposed) return
        startLive()
        return firstFrame
      })
      .then(revealed)
    return revealedP
  }
  cam.start(lights.powerOn, Promise.race([warm, revealedP]))
  // 첫 방문의 클로즈업에 서 있는 동안(캔버스는 첫 화면 층 아래)엔 김 · 홀로그램을 멈춰 둔다 — 심도를 건 방 전체를 매 프레임 다시 그리지 않게.
  // 받는 쪽이 김 영상의 시각을 넘겨줄 때(첫 화면이 걷히기 시작) 또는 물러나기 시작할 때 다시 움직인다
  let ambientHeld = dofOn()
  // 소프트웨어 렌더러는 심도를 걸지 않는다 — 방 전체를 두 번(다중 표본 타깃 + 흐림 32 표본) 그리는 한 장이 몇 초씩 걸린다.
  // 첫 화면(심도가 구워진 사진)에서 선명한 캔버스로 스미는 차이는 그 기기에서만 감수한다
  if (software) cam.dof.radius = 0

  const lamp = createLamp(ctx, lights)
  /** 종이는 서는 자리가 곧 전체 화면 — 화면을 꽉 덮도록 다가가 서면 페이지로 넘어간다 */
  const arriveFull = (z: ZoneId) => {
    if (ctx.zone !== z) return
    // iframe 은 켜지 않는다 — 곧 같은 자리 · 같은 크기의 실제 페이지가 이 화면을 이어받는다(사진 → 페이지)
    ctx.arrived = true
    opts.onFull?.(z)
  }
  const print = createPrint(ctx, cam, arriveFull)
  // HTML 층을 따라다니는 것들 — 멈춰 둔 엔진을 다시 붙이면 새 작업실의 층으로 다시 만든다
  const overlays = () => ({
    tag: createTag(ctx),
    notes: createNotes(ctx),
    contactPin: createPin(ctx, opts.contact, room.phone.cardAt, () => ctx.tagMute === 'phone' && opts.onPopupAway?.()),
    cardPin: createPin(ctx, opts.namecard, room.card.cardAt, () => ctx.tagMute === 'card' && opts.onPopupAway?.()),
    marks: createMarks(ctx),
  })
  let { tag, notes, contactPin, cardPin, marks } = overlays()

  // ── 프레임 ─────────────────────────────────────────────────
  let raf = 0
  let last = performance.now()
  let steamAcc = 0

  // ── 부분 다시 그리기 — 방은 그대로이고 김 · 홀로그램만 움직일 때 ─────────
  // 그 물건들이 화면에서 차지하는 네모만 비우고 그린다. 카메라를 그 네모의 부분 시야(setViewOffset)로 좁혀
  // 네모 밖 물건은 시야 절두체에서 걸러진다 — 그리는 호출 수 · 칠하는 화소 수가 함께 준다.
  const frustum = new THREE.Frustum()
  const projection = new THREE.Matrix4()
  /** 투영기 범위 — 첫 전체 그림 뒤 한 번 잰다 */
  const holoBox = new THREE.Box3()
  const box = new THREE.Box3()
  const corner = new THREE.Vector3()
  const full = new THREE.Vector2()
  const rect = { x0: 0, y0: 0, x1: 0, y1: 0 }
  /** 세계 상자 → 화면 네모(장치 화소)에 더한다. 카메라 뒤로 넘어가는 꼭짓점이 있으면 false(그땐 전체를 그린다) */
  function addRect(b: THREE.Box3, W: number, H: number) {
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).applyMatrix4(camera.matrixWorldInverse)
      if (corner.z > -camera.near) return false
      corner.applyMatrix4(camera.projectionMatrix)
      const x = ((corner.x + 1) / 2) * W
      const y = ((1 - corner.y) / 2) * H
      rect.x0 = Math.min(rect.x0, x)
      rect.y0 = Math.min(rect.y0, y)
      rect.x1 = Math.max(rect.x1, x)
      rect.y1 = Math.max(rect.y1, y)
    }
    return true
  }
  /** 부분만 그렸으면 true — 네모가 화면의 절반을 넘거나 잴 수 없으면 false(전체를 그린다) */
  function renderPart(boxes: THREE.Box3[]) {
    const pr = renderer.getPixelRatio()
    renderer.getSize(full)
    const W = Math.round(full.x * pr)
    const H = Math.round(full.y * pr)
    rect.x0 = rect.y0 = Infinity
    rect.x1 = rect.y1 = -Infinity
    for (const b of boxes) if (b.isEmpty() || !addRect(b, W, H)) return false
    // 가장자리 안티에일리어싱 몫으로 2px 넉넉히, 장치 화소 격자에 맞춘다(이음매가 비치지 않게)
    const x0 = Math.max(0, Math.floor(rect.x0) - 2)
    const y0 = Math.max(0, Math.floor(rect.y0) - 2)
    const x1 = Math.min(W, Math.ceil(rect.x1) + 2)
    const y1 = Math.min(H, Math.ceil(rect.y1) + 2)
    const w = x1 - x0
    const h = y1 - y0
    if (w <= 0 || h <= 0) return true
    if (w * h > W * H * 0.5) return false
    camera.setViewOffset(W, H, x0, y0, w, h)
    renderer.setViewport(x0 / pr, (H - y1) / pr, w / pr, h / pr)
    renderer.setScissor(x0 / pr, (H - y1) / pr, w / pr, h / pr)
    renderer.setScissorTest(true)
    renderer.render(scene, camera)
    renderer.setScissorTest(false)
    renderer.setViewport(0, 0, full.x, full.y)
    camera.clearViewOffset()
    return true
  }
  const parts: THREE.Box3[] = []
  const clockBox = new THREE.Box3()
  const glassBox = new THREE.Box3()
  const ttBox = new THREE.Box3()
  let needleWas = room.turntable.needleDown
  let fallAcc = 0
  /** 찍는 스크립트가 프레임을 멈췄다(?opening-capture) */
  let frozen = false
  /** 지금 건 낮 · 밤 · 언어 — 멈춰 둔 엔진을 다시 붙일 때 바뀌었나 본다 */
  let theme = opts.theme
  let locale = opts.locale
  /** watchZone — 방 전체를 다시 그린 뒤에 부른다 */
  let watcher: (() => void) | null = null
  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    if (!live || frozen) return
    const dt = Math.min(MAX_DT, (now - last) / 1000)
    last = now
    let moving = false
    parts.length = 0

    ctx.clockT += dt
    if (lights.step(dt, cam.flying)) moving = true
    if (deck.update(dt, ctx.clockT)) moving = true
    if (print.step(dt)) moving = true
    if (shots.stepGhosts(dt)) moving = true

    // 포인터가 올라간 물건은 살짝 들리고(벽 것은 앞으로), 창은 블라인드가 흔들린다
    if (lights.stepBlind(dt)) moving = true
    if (book.step(dt)) moving = true
    // 클립보드 앞 홀로그램 — 둘러볼 때와 클립보드 앞에 섰을 때(다른 물건 앞이면 멈춘다)
    if (!ambientHeld && (!ctx.zone || ctx.zone === 'clipboard') && room.holo.step(dt, opts.reducedMotion, ctx.zone === 'clipboard')) parts.push(holoBox)
    // 머그의 김 — 둘러볼 때만, 초당 30장으로(그 밖엔 멈춰 있어 다시 그리지 않는다). 둘러보기로 물러나는 비행 중에도 오른다
    // (어차피 방 전체를 다시 그린다 — 첫 클로즈업에서 물러날 때 김이 멈춰 보이지 않게)
    if (!ambientHeld && !ctx.zone && !opts.reducedMotion) {
      steamAcc += dt
      if (steamAcc >= STEAM_DT) {
        frustum.setFromProjectionMatrix(projection.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        if (frustum.intersectsBox(room.catalog.bounds) && room.catalog.step(steamAcc)) {
          parts.push(room.catalog.bounds)
        }
        room.steam.step(steamAcc, camera)
        steamAcc = 0
        parts.push(box.setFromObject(room.steam.mesh))
      }
    }
    // 창 밖 비 · 눈 — 둘러볼 때만, 김처럼 초당 30장으로 창 둘레만(그 밖엔 멈춘 채 걸려 있다)
    if (lights.falling && !ctx.zone && !cam.flying && !opts.reducedMotion) {
      fallAcc += dt
      if (fallAcc >= STEAM_DT) {
        room.sky.uniforms.uTime.value += fallAcc
        fallAcc = 0
        parts.push(glassBox.isEmpty() ? glassBox.setFromObject(room.windowGlass) : glassBox)
      }
    }
    // 탁상시계 — 초가 바뀌면 화면 둘레만(멈춰 있어도 시각은 맞아야 하니 늘 돈다)
    if (room.clock.step()) parts.push(clockBox.setFromObject(room.clock.face))
    // 턴테이블 — 팔이 움직이는 동안은 그림자까지 전체를, 판만 돌 땐 턴테이블 둘레만 다시 그린다
    const tt = room.turntable.step(dt, opts.reducedMotion)
    if (tt.arm) {
      moving = true
      ctx.shadowsDirty = true
    } else if (tt.spin && !cam.flying) parts.push(ttBox.isEmpty() ? ttBox.setFromObject(room.turntable.root) : ttBox)
    if (room.turntable.needleDown !== needleWas) {
      needleWas = room.turntable.needleDown
      if (needleWas) bgm.drop()
      else bgm.lift()
    }
    // 컴퓨터(필름 — 제 음악이 있다) 앞에 서면 잠시 줄인다
    bgm.setLevel('zone', ctx.zone === 'computer' ? 0 : 1)
    if (room.flag.step(dt, !ctx.zone && ctx.hover === 'flag', opts.reducedMotion)) {
      moving = true
      ctx.shadowsDirty = true
    }
    if (room.phone.step(dt, opts.reducedMotion)) {
      moving = true
      ctx.shadowsDirty = true
    }
    if (room.card.step(dt, opts.reducedMotion)) {
      moving = true
      ctx.shadowsDirty = true
    }
    if (lamp.step(dt)) moving = true

    if (cam.step(dt)) moving = true

    if (frames.step(dt)) moving = true
    if (shots.stepBoard(dt)) moving = true

    tag.step(now)
    notes.step()
    contactPin.step()
    cardPin.step()
    marks.step()

    if (moving || ctx.dirty || ctx.shadowsDirty) {
      if (ctx.shadowsDirty) {
        renderer.shadowMap.needsUpdate = true
        ctx.shadowsDirty = false
      }
      renderFull()
      frames.render(cam.flying)
      ctx.dirty = false
      drewFirst()
      watcher?.()
      if (holoBox.isEmpty()) holoBox.setFromObject(room.holo.group)
    } else if (parts.length) {
      // 방은 그대로 — 김 · 홀로그램 둘레만. 홀로그램의 재생 화면(CSS3D 층)이 켜지고 꺼지는 것도 따라 그린다
      if (dofOn() || !renderPart(parts)) renderFull()
      if (parts.includes(holoBox)) frames.render(cam.flying)
    }
  }

  lights.applyLighting()
  shots.syncShots()
  opts.onStage?.('built')
  await renderer.compileAsync(scene, camera)
  raf = requestAnimationFrame(frame)
  if (isOpeningCapture())
    void warm.then(() => {
      if (disposed) return
      // 프레임을 멈춘다 — 찍는 동안 김 · 카메라가 저절로 움직이지 않게
      frozen = true
      exposeCapture(ctx, cam, dof)
    })

  return {
    ready: warm,
    reveal,
    play() {
      ambientHeld = false
      cam.play()
    },
    setSteamTime(t) {
      room.steam.time = t
      ambientHeld = false
      ctx.dirty = true
    },
    setWeather(w) {
      lights.setWeather(w)
      bgm.setWeather(w)
    },
    setTheme(next) {
      theme = next
      lights.setTheme(next)
      shots.setTheme(next)
      ctx.dirty = true
    },
    setDeck(nav, util, copy) {
      deck.setContent(nav, util, copy)
      cam.resizeDeck()
    },
    setHolo(items, focus) {
      room.holo.setItems(items, focus)
      ctx.dirty = true
    },
    setLocale(next) {
      locale = next
      room.flag.set(next, true)
      room.holo.setLocale(next)
      shots.setLocale(next)
    },
    setLabels(next) {
      shots.setLabels(next)
      ctx.dirty = true
    },
    highlight(z) {
      ctx.highlighted = z
      input.syncLit()
    },
    ringPhone() {
      room.phone.ring()
    },
    setPopup(open) {
      ctx.tagMute = open
      room.card.set(open === 'card')
    },
    viewPoem(arrived) {
      input.setHoverHit(null)
      showDeck(!arrived)
      ctx.held = !!arrived
      ctx.focusing = arrived ? 'poem' : null
      cam.viewPoem(
        arrived &&
          (() => {
            ctx.focusing = null
            arrived()
          }),
      )
    },
    poemCover() {
      return cam.poemCover()
    },
    viewNote(arrived) {
      input.setHoverHit(null)
      showDeck(!arrived)
      ctx.held = !!arrived
      ctx.focusing = arrived ? 'note' : null
      cam.viewNote(
        arrived &&
          (() => {
            ctx.focusing = null
            arrived()
          }),
      )
    },
    focus(z) {
      if (ctx.zone === z && (ctx.arrived || cam.flying)) return
      // 클로즈업에 서 있는 채로 불렸다 — 시작 비행은 하지 않는다(확대 · 심도는 이 비행에서 풀린다)
      cam.leaveOpening()
      const prev = ctx.zone
      if (prev && prev !== z) frames.leaveZone(prev)
      ctx.zone = z
      ctx.arrived = false
      input.setHoverHit(null)
      showDeck(false)
      input.syncLit()
      frames.load(z)
      opts.onZone?.(z, false)
      if (z === 'paper' && room.printer.k < 1) {
        // 처음 이력서로 갈 때: 먼저 프린터를 내려다보며 뽑혀 나오는 것을 보여 준다(다 나오면 다가간다)
        print.start()
        if (room.printer.k < 1) {
          cam.flyTo(print.watchPose, FLY_S.printWatch)
          return
        }
      }
      if (z === 'paper') {
        cam.flyTo(
          () => cam.pagePose(z),
          FLY_S.focus,
          () => arriveFull(z),
        )
        return
      }
      cam.flyTo(
        () => cam.zonePose(z),
        FLY_S.focus,
        () => frames.arrive(z),
      )
    },
    overview() {
      if (!ctx.zone) return
      frames.leaveZone(ctx.zone)
      ctx.zone = null
      ctx.arrived = false
      canvas.style.pointerEvents = ''
      showDeck(true)
      input.syncLit()
      opts.onZone?.(null, false)
      cam.flyTo(cam.overviewPose, FLY_S.overview)
    },
    frameWindow(z) {
      return frames.frames[z]?.iframe.contentWindow ?? null
    },
    framePath(z) {
      try {
        const loc = frames.frames[z]?.iframe.contentWindow?.location
        if (loc && loc.origin === window.location.origin && loc.pathname !== 'blank') return loc.pathname + loc.search
      } catch {
        /* 다른 출처 */
      }
      return opts.src[z]
    },
    dive(z) {
      // 크게 보기로: 비낀 각에서 정면으로 돌아서며 면이 화면을 꽉 덮을 때까지 다가간다(끝에서 검게 덮여 페이지로 이어진다)
      return new Promise<void>((resolve) => {
        cam.flyTo(() => cam.zonePose(z, 1, true), FLY_S.dive, resolve)
      })
    },
    snapshot(o) {
      // 그린 직후 같은 작업 안에서 복사해야 버퍼가 남아 있다(preserveDrawingBuffer 없이)
      const hidden = o?.withoutPaper ? room.paperObjects.filter((n) => n.visible) : []
      for (const n of hidden) n.visible = false
      renderer.render(scene, camera)
      for (const n of hidden) n.visible = true
      if (hidden.length) ctx.dirty = true
      const out = document.createElement('canvas')
      out.width = canvas.width
      out.height = canvas.height
      out.getContext('2d')?.drawImage(canvas, 0, 0)
      return out
    },
    watchZone(z, cb) {
      const s = room.surfaces[z]
      const corners = [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([x, y]) => new THREE.Vector3((x * s.w) / 2, (y * s.h) / 2, 0))
      const p = new THREE.Vector3()
      const run = () => {
        // 캔버스가 화면의 어디에 있든(지금은 늘 뷰포트 전체) 뷰포트 px 로 — 그릴 때마다 한 번이라 자리를 다시 잰다
        const r = canvas.getBoundingClientRect()
        s.anchor.updateWorldMatrix(true, false)
        cb(
          corners.map((c) => {
            p.copy(c).applyMatrix4(s.anchor.matrixWorld).project(camera)
            return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height] as [number, number]
          }),
        )
      }
      watcher = run
      run()
      return () => {
        if (watcher === run) watcher = null
      }
    },
    canvas,
    park() {
      watcher = null
      cancelAnimationFrame(raf)
      raf = 0
      ro.disconnect()
      // 떠날 때의 자리 · 손길은 버린다 — 돌아오면 처음 선 방처럼(받는 쪽 React 상태도 새것이다)
      frames.reset()
      ctx.zone = null
      ctx.arrived = false
      ctx.hover = null
      ctx.highlighted = null
      ctx.tagMute = null
      ctx.held = false
      ctx.focusing = null
      input.setHoverHit(null)
      room.card.set(false)
      canvas.style.pointerEvents = ''
      room.holo.rest()
      if (room.turntable.on && !bgm.playing) bgm.drop()
      bgm.setLevel('zone', 1)
      canvas.remove()
      // 떠난 작업실의 HTML 층 · 상태 손잡이를 놓는다(다시 붙일 때 새것으로 채운다) — 그 사이 늦게 오는 알림은 아무 데도 가지 않는다
      Object.assign(opts, {
        tag: null,
        notes: null,
        contact: null,
        namecard: null,
        marks: null,
        onHover: undefined,
        onSelect: undefined,
        onDayNight: undefined,
        onShelf: undefined,
        onPoem: undefined,
        onNote: undefined,
        onCatalog: undefined,
        onMusic: undefined,
        onFlag: undefined,
        onPhone: undefined,
        onCard: undefined,
        onPopupAway: undefined,
        onDeck: undefined,
        onZone: undefined,
        onFull: undefined,
        onStage: undefined,
        onSoftware: undefined,
      } satisfies Partial<WorkspaceOptions>)
    },
    forgetDrawings,
    attach(host, next) {
      if (disposed || everLost || renderer.getContext().isContextLost()) return false
      // 같은 opts 객체를 고쳐 쓴다 — 조각들이 쥔 opts 가 새 콜백 · 층을 보게
      Object.assign(opts, next)
      ctx.cssHost = host
      frames.mount(host)
      ;({ tag, notes, contactPin, cardPin, marks } = overlays())
      ro.observe(host)
      // 그림자 지도는 GPU 에 그대로 남아 있다 — 물건이 옮겨졌을 때만 다시 굽는다(종이가 프린터에서 이미 나와 있게 될 때)
      if (opts.start?.zone === 'paper' && room.printer.k < 1) {
        room.printer.set(1)
        ctx.shadowsDirty = true
      }
      // 멈춰 둔 사이 페이지에서 낮 · 밤 · 언어를 바꿨으면 넘어가는 모습 없이 바로 맞춘다(받는 쪽이 곧 같은 값으로 다시 부른다 — 그땐 그대로다)
      if (next.theme !== theme) {
        theme = next.theme
        lights.setTheme(theme, true)
        shots.setTheme(theme, true)
      }
      if (next.locale !== locale) {
        locale = next.locale
        room.flag.set(locale, false)
        room.holo.setLocale(locale)
        shots.setLocale(locale, true)
      }
      // 떠난 사이 다른 화면으로 옮겼으면(밀도가 다른 모니터) 그 밀도로 — 버퍼를 새로 잡는 건 바뀔 때만
      const ratio = Math.min(window.devicePixelRatio || 1, narrowDevice ? 1.75 : 2)
      if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
      // 음악은 창 하나에 하나(bgm.ts) — 떠난 사이 페이지에서 끄거나 켰을 수 있다. 판 · 바늘과 이름표를 지금 소리에 맞춘다
      if (room.turntable.on !== bgm.playing) {
        room.turntable.snap(bgm.playing)
        ctx.shadowsDirty = true
      }
      opts.onMusic?.(bgm.playing)
      ambientHeld = false
      // 판은 둘러보기 자리에서처럼 보이게 두고 시작한다 — 물건 앞에서 물러나는 길이면 cam.start 가 다시 숨겼다가 띄운다
      deck.setShown(true, true)
      cam.resize()
      cam.start(lights.powerOn, Promise.resolve())
      // 시작 자세를 지금 한 번 그려 둔다 — 다시 꽂은 캔버스의 첫 그림(합성 자원을 다시 잡는다)이 물러나는 첫 프레임에 겹치지 않게.
      // 캔버스는 아직 받는 쪽의 덮개 · 떠 둔 페이지 화면 아래다
      cam.step(0)
      if (ctx.shadowsDirty) renderer.shadowMap.needsUpdate = true
      ctx.shadowsDirty = false
      renderFull()
      frames.render(false)
      ctx.dirty = false
      last = performance.now()
      raf = requestAnimationFrame(frame)
      return true
    },
    dispose() {
      disposed = true
      watcher = null
      cancelAnimationFrame(raf)
      ro.disconnect()
      // 음악은 남긴다 — 켜 놓고 바늘이 앉기 전에 떠나면 바로 틀고, 컴퓨터 앞에서 내렸던 소리는 되돌린다
      if (room.turntable.on && !bgm.playing) bgm.drop()
      bgm.setLevel('zone', 1)
      input.dispose()
      frames.dispose()
      window.clearTimeout(deckTimer)
      deck.dispose()
      room.dispose()
      envTex.dispose()
      shots.dispose()
      dof.dispose()
      renderer.dispose()
    },
  }
}

export type { Lighting }
