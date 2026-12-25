// 실제 페이지 층(CSS3D, 캔버스 뒤) — 영역마다의 iframe, 미리보기 ⇄ 실제 페이지의 켜짐 · 꺼짐, 다가가 서고 떠나기.
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
import { TV_FRAME_NAME } from '@/lib/tv-embed'
import { PREVIEW_FRAMES } from '@/lib/desk/previews'
import { SCREEN_R_FRAC, type Surface, type ZoneId } from '../room'
import { damp } from '../anim'
import { FADE_EPS, FADE_SNAP, FRAME_W, LIVE_FADE } from './constants'
import type { Ctx } from './ctx'

interface Frame {
  obj: CSS3DObject
  wrap: HTMLDivElement
  iframe: HTMLIFrameElement
  loaded: boolean
  w: number
  h: number
}

export type Frames = ReturnType<typeof createFrames>

export function createFrames(ctx: Ctx) {
  const { opts, room, cssHost, canvas } = ctx

  const css = new CSS3DRenderer()
  const cssEl = css.domElement
  cssEl.style.position = 'absolute'
  cssEl.style.inset = '0'
  cssEl.style.pointerEvents = 'none'
  cssHost.appendChild(cssEl)
  const frames: Partial<Record<ZoneId, Frame>> = {}

  function ensureFrame(zone: ZoneId): Frame {
    const have = frames[zone]
    const s = room.surfaces[zone]
    const fw = FRAME_W[zone][ctx.narrow ? 1 : 0]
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
    if (process.env.NODE_ENV !== 'production' && !ctx.narrow && fh !== PREVIEW_FRAMES[zone].h)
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

  function setLiveVisuals(z: ZoneId, k: number) {
    const s: Surface = room.surfaces[z]
    const m = s.preview.material
    m.opacity = (1 - k) * (z === 'board' ? ctx.boardShot : 1)
    m.transparent = true
    s.preview.visible = m.opacity > FADE_EPS
    s.hole.visible = k > FADE_EPS
    for (const x of s.extras) x.visible = k < 0.5
  }

  function arrive(z: ZoneId) {
    ctx.arrived = true
    liveGoal[z] = 1
    const f = frames[z]
    if (f) f.wrap.style.pointerEvents = 'auto'
    canvas.style.pointerEvents = 'none'
    opts.onZone?.(z, true)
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

  return {
    frames,
    live,
    load,
    setLiveVisuals,
    arrive,
    leaveZone,
    setSize(vw: number, vh: number) {
      css.setSize(vw, vh)
    },
    /** 폰 폭 ⇄ 넓은 화면이 바뀌면 iframe 을 그 폭으로 다시 짓는다(켜져 있던 것은 다시 불러온다) */
    rebuild() {
      for (const z of Object.keys(frames) as ZoneId[]) {
        const had = frames[z]?.iframe.getAttribute('src')
        ensureFrame(z)
        if (had && liveGoal[z]) load(z)
      }
    },
    /** 페이지 켜짐 · 꺼짐 */
    step(dt: number) {
      let moving = false
      for (const z of Object.keys(live) as ZoneId[]) {
        const goal = liveGoal[z] && frames[z]?.loaded ? 1 : 0
        if (Math.abs(live[z] - goal) > FADE_EPS) {
          live[z] = opts.reducedMotion ? goal : damp(live[z], goal, LIVE_FADE, dt)
          if (Math.abs(live[z] - goal) < FADE_SNAP) live[z] = goal
          setLiveVisuals(z, live[z])
          if (live[z] === 0) settle(z)
          moving = true
        }
      }
      return moving
    },
    /** CSS 층을 그린다 — 포스터 앞에 멈춰 서 있으면 납작하게 편다 */
    render(flying: boolean) {
      unflattenPoster()
      css.render(ctx.scene, ctx.camera)
      if (ctx.zone === 'poster' && !flying) flattenPoster()
    },
    /** 작업실을 떠나 멈춰 둔다 — 켜져 있던 페이지는 다 내리고 면은 미리보기로(돌아오면 처음 선 방과 같다) */
    reset() {
      for (const z of Object.keys(frames) as ZoneId[]) {
        const f = frames[z]!
        f.wrap.style.pointerEvents = 'none'
        liveGoal[z] = 0
        live[z] = 0
        setLiveVisuals(z, 0)
        unload(z)
      }
      cssEl.remove()
    },
    /** 새 작업실의 페이지 층에 붙인다 */
    mount(host: HTMLElement) {
      host.appendChild(cssEl)
    },
    dispose() {
      cssEl.remove()
    },
  }
}
