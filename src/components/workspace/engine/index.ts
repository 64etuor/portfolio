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
import { createBgm } from '../bgm'
import { FLY_S, FOV, MAX_DT, STEAM_DT } from './constants'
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

export type { ZoneId } from '../room'
export type { DeckKeySpec, DeckRect } from '../deck'
/** 포인터가 올라간 것 — 물건(영역) · 창 · 유리 키 */
export type HoverTarget = ZoneId | 'window' | 'shelf' | 'flag' | 'stack' | 'music'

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
  /** 책장 위 턴테이블을 켰다 · 껐다(음악은 엔진이 낸다) */
  onMusic?: (on: boolean) => void
  /** 지금 언어 — 게양대에 걸린 기 */
  locale: FlagId
  /** 게양대를 눌렀다 — 언어를 바꾼다(기는 setLocale 로 따라 바뀐다) */
  onFlag?: () => void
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
  /** 화면에서 비워 둘 자리(px) — 위 막대 · 아래 여백 · 왼쪽 글자 칸 */
  insets: () => { top: number; bottom: number; left: number; right: number; overviewLeft: number; overviewTop: number; overviewBottom: number }
}

export interface WorkspaceEngine {
  /** 실사 재질까지 다 섰다 — 페이지에서 돌아올 때 얹어 둔 화면을 이때 걷는다 */
  ready: Promise<void>
  setTheme(theme: ThemeId): void
  /** 창 밖 날씨 · 시계의 기온(서울) — 몇 초에 걸쳐 스민다 */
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
  /** 지금 화면을 그대로 떠 둔 2D 캔버스 — 페이지로 넘어가는 동안 위에 얹어 두고 페이지가 그 밑에서 떠오르면 걷는다.
   *  withoutPaper: 책상 위 종이를 숨기고 찍는다(그 페이지의 바탕으로 깔아 배경이 바뀌지 않게) */
  snapshot(opts?: { withoutPaper?: boolean }): HTMLCanvasElement
  dispose(): void
}

export async function createWorkspace(canvas: HTMLCanvasElement, cssHost: HTMLElement, opts: WorkspaceOptions): Promise<WorkspaceEngine> {
  // preserveDrawingBuffer — 김 · 홀로그램만 움직일 땐 그 둘레만 다시 그린다(나머지 화면은 지난 그림을 그대로 둔다)
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true })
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
  })
  const cam = createCamera(ctx, frames, () => input.hasDrag())
  // 실사 재질이 들어온 뒤 첫 그림은 무겁다(텍스처 올리기 · 셰이더 다시 짓기 · 그림자) — 그 일을 미리 다 해 둔 뒤를 「섰다」로 친다.
  // 페이지에서 돌아올 때는 얹어 둔 화면 아래에서 이 일을 끝내고, 그다음에 화면을 걷고 물러난다(끊김 없이)
  let compiling = false
  const warm = room.ready.then(async () => {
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
        t0 = performance.now()
      }
    }
    // 셰이더도 미리 — compile 은 보이는 것만 짓는다. 아직 숨은 것(유리 키 판 · 키 · 사진 잔상 등)도 잠깐 켜서 함께 지어 두면
    // 처음 나타나는 프레임에 셰이더를 엮느라 멈추지 않는다(그리지는 않으니 화면엔 아무것도 비치지 않는다)
    const hidden: THREE.Object3D[] = []
    scene.traverse((o) => {
      if (!o.visible) {
        hidden.push(o)
        o.visible = true
      }
    })
    // 짓는 동안은 그리지 않는다(잠깐 켠 것이 화면에 비치지 않게)
    compiling = true
    try {
      await renderer.compileAsync(scene, camera)
    } finally {
      for (const o of hidden) o.visible = false
      compiling = false
    }
    ctx.dirty = true
    ctx.shadowsDirty = true
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
  })
  const book = createBook(ctx)
  // 책장 위 턴테이블 — 누르면 판이 돌고 팔이 건너가 바늘이 내려앉는 순간 음악이 차오른다(들면 바로 사그라든다)
  const bgm = createBgm()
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
  cam.start(lights.powerOn, warm)

  const lamp = createLamp(ctx, lights)
  /** 종이는 서는 자리가 곧 전체 화면 — 화면을 꽉 덮도록 다가가 서면 페이지로 넘어간다 */
  const arriveFull = (z: ZoneId) => {
    if (ctx.zone !== z) return
    // iframe 은 켜지 않는다 — 곧 같은 자리 · 같은 크기의 실제 페이지가 이 화면을 이어받는다(사진 → 페이지)
    ctx.arrived = true
    opts.onFull?.(z)
  }
  const print = createPrint(ctx, cam, arriveFull)
  const tag = createTag(ctx)

  // ── 프레임 ─────────────────────────────────────────────────
  let raf = 0
  let last = performance.now()
  let steamAcc = 0

  // ── 부분 다시 그리기 — 방은 그대로이고 김 · 홀로그램만 움직일 때 ─────────
  // 그 물건들이 화면에서 차지하는 네모만 비우고 그린다. 카메라를 그 네모의 부분 시야(setViewOffset)로 좁혀
  // 네모 밖 물건은 시야 절두체에서 걸러진다 — 그리는 호출 수 · 칠하는 화소 수가 함께 준다.
  /** 투영기 범위 — 첫 전체 그림 뒤(세계 행렬이 맞춰진 뒤) 한 번 잰다 */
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
  let needleWas = false
  let fallAcc = 0
  function frame(now: number) {
    raf = requestAnimationFrame(frame)
    if (compiling) return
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
    if ((!ctx.zone || ctx.zone === 'clipboard') && room.holo.step(dt, opts.reducedMotion, ctx.zone === 'clipboard')) parts.push(holoBox)
    // 머그의 김 — 둘러볼 때만, 초당 30장으로(그 밖엔 멈춰 있어 다시 그리지 않는다)
    if (!ctx.zone && !cam.flying && !opts.reducedMotion) {
      steamAcc += dt
      if (steamAcc >= STEAM_DT) {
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
    bgm.setLevel(ctx.zone === 'computer' ? 0 : 1)
    if (room.flag.step(dt, !ctx.zone && ctx.hover === 'flag', opts.reducedMotion)) {
      moving = true
      ctx.shadowsDirty = true
    }
    if (lamp.step(dt)) moving = true

    if (cam.step(dt)) moving = true

    if (frames.step(dt)) moving = true
    if (shots.stepBoard(dt)) moving = true

    tag.step(now)

    if (moving || ctx.dirty || ctx.shadowsDirty) {
      if (ctx.shadowsDirty) {
        renderer.shadowMap.needsUpdate = true
        ctx.shadowsDirty = false
      }
      renderer.render(scene, camera)
      frames.render(cam.flying)
      ctx.dirty = false
      if (holoBox.isEmpty()) holoBox.setFromObject(room.holo.group)
    } else if (parts.length) {
      // 방은 그대로 — 김 · 홀로그램 둘레만. 홀로그램의 재생 화면(CSS3D 층)이 켜지고 꺼지는 것도 따라 그린다
      if (!renderPart(parts)) renderer.render(scene, camera)
      if (parts.includes(holoBox)) frames.render(cam.flying)
    }
  }

  lights.applyLighting()
  shots.syncShots()
  await renderer.compileAsync(scene, camera)
  raf = requestAnimationFrame(frame)

  return {
    ready: warm,
    setWeather(w) {
      lights.setWeather(w)
      room.clock.setTemp(w.temp)
    },
    setTheme(theme) {
      lights.setTheme(theme)
      shots.setTheme(theme)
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
    focus(z) {
      if (ctx.zone === z && (ctx.arrived || cam.flying)) return
      const prev = ctx.zone
      if (prev && prev !== z) frames.leaveZone(prev)
      ctx.zone = z
      ctx.arrived = false
      input.setHoverHit(null)
      deck.setShown(false)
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
      deck.setShown(true)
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
    dispose() {
      cancelAnimationFrame(raf)
      ro.disconnect()
      bgm.dispose()
      input.dispose()
      frames.dispose()
      deck.dispose()
      room.dispose()
      envTex.dispose()
      shots.dispose()
      renderer.dispose()
    },
  }
}

export type { Lighting }
