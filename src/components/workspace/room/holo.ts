// 홀로그램 투영기(스킬) — 클립보드 오른쪽 책상 위. 처음엔 원판만 켜져 있고, 클립보드(iframe 의 /skills)에서 영역을 고르면
// 그 영역 장면들의 스틸이 원판 위에 곡면 고리로 떠올라 돈다(페이지가 TV_HOLO 로 알린다).
//
// 작업을 고르면 투영기의 문법으로 큰 화면 하나를 켠다(종이처럼 펴지 않는다):
//   고른 장이 고리에서 한 번 밝아지고 → 고리가 빛기둥으로 빨려 내려가고 → 화면 아랫변에 빛줄이 옆으로 퍼지고 →
//   밝은 앞선이 아래에서 위로 쓸며 영상을 그린다(색 번짐 · 줄 어긋남이 함께 잦아든다) → 두 번 깜빡이고 선다 →
//   신호를 잡는다(굴러 올라가는 간섭 띠 · 정전기 · 불규칙한 글리치 — 장면 페이지를 불러오는 동안, 최소 MIN_TUNE) →
//   신호가 잡히면 스틸이 블록으로 부서져 나가며 그 틈으로 실제 장면 페이지(iframe, CSS3D 층)가 드러난다 →
//   재생 중에도 몇 초에 한 번 아주 짧게 튄다(살아 있는 투영처럼 — 그 순간만 다시 그린다).
// 끌 때는 거꾸로: 재생이 걷히고, 한 번 튀고, 세로로 눌려 한 줄 빛이 되고, 그 줄이 좁아지며 렌즈로 떨어진다.
// 연출은 정해진 시간표(초)로 그린다 — 다 선 뒤에는 다시 그리지 않는다(재생 중 작업실은 멈춰 있다).
import * as THREE from 'three'
import { CSS3DObject } from 'three/examples/jsm/renderers/CSS3DRenderer.js'
import { stillUrl, type StillLocale } from '@/lib/desk/stills'
import { TV_FRAME_NAME } from '@/lib/tv-embed'
import { holeMesh, mesh, std, type Kit } from './kit'

/** 고리 — 반지름 · 장 높이 · 장이 차지하는 호의 비율(나머지는 틈) · 원판 위로 떠 있는 높이(cm) */
const R = 10
const CARD_H = 6.2
const FILL = 0.84
const LIFT = 17
/** 도는 빠르기(rad/s) — 페이지의 투영기(11°/s)와 같다 · 고리가 돌아오는 빠르기(1/s) */
const SPIN = (11 * Math.PI) / 180
const RING_BACK = 3.5
/**
 * 고리가 켜지는 시간표(s) — 빛기둥이 렌즈에서 솟고 → 고리가 기둥을 타고 올라오며 펴지고 →
 * 장마다 앞에서부터 양옆으로 빛 틀이 먼저 그어진 뒤 그림이 차오른다(한 번 깜빡). 스틸을 다 받기 전엔 시작하지 않는다(최대 RISE_WAIT)
 */
const RISE_END = 1.45
const RISE_WAIT = 0.7
const CARD_STAGGER = 0.08
/** 묶음을 갈거나 끌 때 옛 고리가 빛기둥 속으로 가라앉는 시간(s) */
const T_SINK = 0.42
/** 받아 둔 스틸 텍스처 수(영역을 오가도 다시 받거나 다시 올리지 않게) */
const TEX_CACHE = 32
const TEAL = new THREE.Color('#7fe6ff')
/** 큰 화면 — 높이 · 폭(16:10) · 아랫변 높이(cm, 원판 위) · 고리 가운데에서 앞으로 나온 거리 */
const BIG_H = 20
const BIG_W = BIG_H * 1.6
const BIG_BOTTOM = 8.5
const BIG_Z = 1.5
/** 켜는 · 끄는 시간표 길이(s) */
const T_OPEN = 1.4
const T_CLOSE = 0.62
/** 재생 화면(iframe) 크기(px, 16:10) — 화면에 보이는 크기쯤으로(더 크게 그려 줄이면 픽셀만 버린다) */
const LIVE_W = 900
const LIVE_H = 562
/** 불러온 뒤 첫 그림이 앉기를 기다리는 시간(ms) · 신호를 잡는 최소 시간 · 스틸이 부서져 재생으로 넘어가는 · 거꾸로 돌아오는 시간(s) */
const LIVE_SETTLE_MS = 700
const MIN_TUNE = 0.9
const T_SWITCH = 0.6
const T_UNSWITCH = 0.22
/** 재생 중 잔글리치 — 주기(s) · 길이(s) */
const MICRO_EVERY = 5.5
const MICRO_LEN = 0.1
/** 다가갈 때 클립보드 옆에 함께 담을 반폭(고리 · 큰 화면 중 넓은 쪽) */
export const HOLO_HALF_W = Math.max(R, BIG_W / 2)

const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
/** 시간표의 한 구간에서 0..1 */
const seg = (t: number, a: number, b: number) => clamp01((t - a) / (b - a))
const outCubic = (x: number) => 1 - (1 - x) ** 3
const inCubic = (x: number) => x * x * x
const inOutCubic = (x: number) => (x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2)
/** 0..1 의사 난수(같은 n 이면 같은 값) */
const hash = (n: number) => {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return x - Math.floor(x)
}
/** 신호를 잡는 동안의 글리치 터짐 — 0.5s 칸마다 한 번, 칸 안 아무 때나 60~180ms(0 = 잠잠) */
const burstAt = (t: number) => {
  const k = Math.floor(t / 0.5)
  const start = k * 0.5 + hash(k) * 0.3
  return t >= start && t < start + 0.06 + hash(k + 7) * 0.12 ? 0.45 + 0.55 * hash(k + 3) : 0
}
/** 재생 중 잔글리치 — MICRO_EVERY 마다 한 번, 칸 안 아무 때나(0 = 잠잠) */
const microAt = (t: number) => {
  const k = Math.floor(t / MICRO_EVERY)
  const start = k * MICRO_EVERY + 1 + hash(k + 11) * (MICRO_EVERY - 2)
  return t >= start && t < start + MICRO_LEN ? 0.5 + 0.5 * hash(k + 5) : 0
}
/** t 근처 짧은 깜빡임(0..1, 폭 w 초) */
const blip = (t: number, at: number, w: number) => Math.max(0, 1 - Math.abs(t - at) / w)

export interface HoloItem {
  file: string
  /** /s/<slug> — 큰 화면에서 재생할 장면 */
  slug: string
  /** 고른 영역의 작업인가(아니면 고리를 채우려 빌려 온 다른 영역 장 — 흐리게) */
  own: boolean
}

interface Card {
  file: string
  slug: string
  own: boolean
  theta: number
  mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.MeshBasicMaterial>
  edge: THREE.LineSegments<THREE.EdgesGeometry, THREE.LineBasicMaterial>
}

type Phase = 'none' | 'open' | 'shown' | 'close'

// 큰 화면 — 아래에서 쓸어 올리는 앞선 · 주사선 · 가장자리 빛 · 줄 어긋남 · 색 번짐(레퍼런스: 홀로그램 셰이더의 scan · stripe · fresnel · glitch 조합)
const BIG_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`
const BIG_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uHasMap;
uniform float uReveal;
uniform float uWidth;
uniform float uGlitch;
uniform float uAlpha;
uniform float uDissolve;
uniform float uNoise;
uniform float uRoll;
uniform float uFlash;
uniform float uTime;
uniform float uAspect;
uniform vec3 uTint;
varying vec2 vUv;
float hash(float n) { return fract(sin(n) * 43758.5453); }
float hash2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  vec2 uv = vUv;
  // 빛줄이 가운데에서 옆으로 퍼진다(끌 때는 거꾸로 좁아진다)
  if (abs(uv.x - 0.5) * 2.0 > uWidth) discard;
  // 줄 어긋남 — 가로 띠 몇 개가 옆으로 튄다(띠는 시간에 따라 바뀐다)
  float tq = floor(uTime * 24.0);
  float band = floor(uv.y * 26.0) + tq * 13.0;
  float jump = step(0.74, hash(band + 1.7)) * (hash(band) - 0.5) * 0.07 * uGlitch;
  // 굴러 올라가는 간섭 띠 — 신호를 잡는 동안. 띠 안은 밝고 가늘게 출렁인다
  float roll = exp(-pow((fract(uv.y - uRoll) - 0.5) / 0.045, 2.0)) * step(0.001, uNoise);
  jump += roll * 0.01 * sin(uv.y * 340.0 + uTime * 50.0);
  vec2 suv = vec2(uv.x + jump, uv.y);
  float ca = 0.0014 + 0.012 * uGlitch;
  vec3 img = uTint * 0.18;
  if (uHasMap > 0.5) {
    img = vec3(texture2D(uMap, suv + vec2(ca, 0.0)).r, texture2D(uMap, suv).g, texture2D(uMap, suv - vec2(ca, 0.0)).b);
  }
  // 홀로그램 색 — 밝기를 살리며 청록으로 조금 기운다
  float l = dot(img, vec3(0.299, 0.587, 0.114));
  img = mix(img, uTint * l * 1.35, 0.2);
  // 정전기 — 굵은 알갱이가 매 장면 바뀐다 · 간섭 띠는 밝게
  float st = hash2(floor(uv * vec2(300.0, 190.0)) + tq * 1.37);
  img = mix(img, vec3(st) * 0.9, uNoise * 0.2);
  img *= 1.0 + roll * 0.45;
  // 아래에서 쓸어 올림 — 앞선 위는 아직 비어 있고, 앞선은 밝은 띠
  float shown = 1.0 - smoothstep(uReveal - 0.006, uReveal, uv.y);
  float lead = exp(-pow((uv.y - uReveal) / 0.03, 2.0)) * (1.0 - step(1.04, uReveal));
  // 주사선 · 가장자리 빛
  float scan = 0.5 + 0.5 * sin(uv.y * 520.0);
  float e = min(min(uv.x, 1.0 - uv.x) * uAspect, min(uv.y, 1.0 - uv.y));
  float rim = exp(-e * 70.0);
  // 끊긴 줄 — 하얗게 튀는 가는 선(글리치 · 정전기 때). 재생 위에도 그어진다
  float row = floor(uv.y * 180.0);
  float tear = step(0.986 - 0.05 * uGlitch, hash(row + tq * 3.1)) * clamp(uGlitch + uNoise * 0.4, 0.0, 1.0);
  // 신호가 잡히면 스틸이 블록으로 부서져 나간다(그 틈으로 재생이 비친다) — 곧 떨어질 블록은 먼저 번쩍인다
  float th = hash2(floor(uv * vec2(9.0, 14.0)) + 3.7) * 0.86;
  float gone = step(th, uDissolve);
  float soon = (1.0 - gone) * step(th - 0.14, uDissolve) * step(0.001, uDissolve);
  float aImg = shown * (1.0 - gone) * 0.9 * (0.84 + 0.16 * scan);
  float aOv = clamp(shown * (0.04 * scan + 0.4 * rim + 0.45 * uFlash + 0.5 * soon + 0.85 * tear), 0.0, 1.0) + lead;
  aOv = clamp(aOv, 0.0, 1.0);
  float outA = aOv + aImg * (1.0 - aOv);
  vec3 rgb = (uTint * aOv + img * aImg * (1.0 - aOv)) / max(outA, 1e-4);
  gl_FragColor = vec4(rgb, outA * uAlpha);
  #include <colorspace_fragment>
}
`

export function buildHolo(kit: Kit, at: { x: number; z: number }) {
  const { onDesk } = kit
  const group = new THREE.Group()
  // 스틸은 ImageBitmap 으로 받는다 — 디코드가 메인 스레드 밖에서 끝나, 처음 그릴 때 화면이 걸리지 않는다
  const loader = new THREE.ImageBitmapLoader().setOptions({ imageOrientation: 'flipY' })
  const texCache = new Map<string, THREE.Texture>()
  const evict = () => {
    if (texCache.size <= TEX_CACHE) return
    const inUse = new Set(cards.map((c) => c.mesh.material.map))
    for (const [k, t] of texCache) {
      if (texCache.size <= TEX_CACHE) break
      if (inUse.has(t)) continue
      texCache.delete(k)
      t.dispose()
      ;(t.image as ImageBitmap).close?.()
    }
  }

  // ── 원판(투영기) ─────────────────────────────────────────
  const base = mesh(new THREE.CylinderGeometry(6, 6.5, 1.2, 64), std('#1b2125', 0.32, 0.85))
  base.position.y = 0.6
  group.add(base)
  const rimMat = new THREE.MeshBasicMaterial({ color: TEAL, toneMapped: false })
  const rim = new THREE.Mesh(new THREE.TorusGeometry(5.2, 0.14, 8, 96), rimMat)
  rim.rotation.x = -Math.PI / 2
  rim.position.y = 1.22
  group.add(rim)
  const lensMat = new THREE.MeshBasicMaterial({ color: '#bff4ff', toneMapped: false })
  const lens = new THREE.Mesh(new THREE.CircleGeometry(2.1, 48), lensMat)
  lens.rotation.x = -Math.PI / 2
  lens.position.y = 1.23
  group.add(lens)

  // ── 빛기둥 — 원판에서 고리로 퍼진다(더하기 섞기, 깊이 안 씀). 고리가 떠 있을 때만 ──────────
  const beamH = LIFT - CARD_H / 2 - 1.2
  const beamMat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  // 원점을 아랫변(렌즈)에 둔다 — 켤 때 렌즈에서 위로 솟는다
  const beamGeo = new THREE.CylinderGeometry(R * 0.96, 2.1, beamH, 48, 1, true)
  beamGeo.translate(0, beamH / 2, 0)
  const beam = new THREE.Mesh(beamGeo, beamMat)
  beam.position.y = 1.2
  group.add(beam)

  const ring = new THREE.Group()
  ring.position.y = LIFT
  group.add(ring)

  // ── 큰 화면 — 원점을 아랫변에 둔다(세로로 눌릴 때 아랫변으로 모인다) ──────────
  const bigGeo = new THREE.PlaneGeometry(BIG_W, BIG_H)
  bigGeo.translate(0, BIG_H / 2, 0)
  const uni = {
    uMap: { value: null as THREE.Texture | null },
    uHasMap: { value: 0 },
    uReveal: { value: 0 },
    uWidth: { value: 0 },
    uGlitch: { value: 0 },
    uAlpha: { value: 0 },
    uDissolve: { value: 0 },
    uNoise: { value: 0 },
    uRoll: { value: 0 },
    uFlash: { value: 0 },
    uTime: { value: 0 },
    uAspect: { value: BIG_W / BIG_H },
    uTint: { value: TEAL.clone() },
  }
  const bigMat = new THREE.ShaderMaterial({ uniforms: uni, vertexShader: BIG_VERT, fragmentShader: BIG_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide })
  const big = new THREE.Mesh(bigGeo, bigMat)
  big.position.set(0, BIG_BOTTOM, BIG_Z)
  big.renderOrder = 5
  big.visible = false
  group.add(big)
  // 빛 다리 — 렌즈에서 큰 화면 아랫변으로 퍼지는 빛(아래가 밝고 위로 옅어지는 더하기 섞기)
  const bridgeGeo = new THREE.BufferGeometry()
  bridgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3))
  bridgeGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array([0.07, 0.15, 0.17, 0.07, 0.15, 0.17, 0.01, 0.025, 0.03, 0.01, 0.025, 0.03]), 3))
  bridgeGeo.setIndex([0, 1, 2, 1, 3, 2])
  const bridgeMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  })
  const bridge = new THREE.Mesh(bridgeGeo, bridgeMat)
  bridge.renderOrder = 4
  bridge.frustumCulled = false
  bridge.visible = false
  group.add(bridge)

  // ── 재생 화면 — 큰 화면 자리의 실제 장면 페이지(CSS3D 층, 캔버스 뒤). 구멍으로 비친다 ──────────
  const liveWrap = document.createElement('div')
  Object.assign(liveWrap.style, { position: 'relative', width: `${LIVE_W}px`, height: `${LIVE_H}px`, overflow: 'hidden', background: '#05090b', pointerEvents: 'none' })
  const liveFrame = document.createElement('iframe')
  // TV 안 페이지로 연다 — 장면 페이지가 사이트 바 · 제목 줄을 숨기고 장면만 꽉 채운다. ?holo = 줄여 띄우니 낮은 화질에서 시작
  liveFrame.name = TV_FRAME_NAME
  liveFrame.title = 'hologram'
  liveFrame.tabIndex = -1
  Object.assign(liveFrame.style, { width: '100%', height: '100%', border: '0', display: 'block', background: 'transparent' })
  liveWrap.appendChild(liveFrame)
  // 홀로그램 막 — 옅은 주사선 · 청록 가장자리. 섞기 모드는 쓰지 않는다(재생 중 매 장면 합성 비용)
  const liveFilm = document.createElement('div')
  Object.assign(liveFilm.style, {
    position: 'absolute',
    inset: '0',
    pointerEvents: 'none',
    background: 'repeating-linear-gradient(0deg, rgba(127,230,255,0.05) 0 1px, transparent 1px 4px)',
    boxShadow: 'inset 0 0 60px rgba(127,230,255,0.2), inset 0 0 0 1px rgba(127,230,255,0.55)',
  })
  liveWrap.appendChild(liveFilm)
  const liveObj = new CSS3DObject(liveWrap)
  liveObj.scale.setScalar(BIG_W / LIVE_W)
  liveObj.position.set(0, BIG_BOTTOM + BIG_H / 2, BIG_Z)
  liveObj.visible = false
  group.add(liveObj)
  const liveHole = holeMesh(BIG_W, BIG_H)
  liveHole.position.set(0, BIG_BOTTOM + BIG_H / 2, BIG_Z)
  group.add(liveHole)

  let cards: Card[] = []
  let locale: StillLocale = 'ko'
  let focus: number | null = null
  let angle = 0
  /** 묶음이 떠오른 정도(0 꺼짐 ⇄ 1) — 켜는 시간표(riseT)에서 나온다 · 스틸을 기다린 시간 · 받은 스틸 수 */
  let shown = 0
  let riseT = 0
  let waitT = 0
  let loaded = 0
  /** 바꿀 묶음 — 지금 고리를 먼저 끄고(큰 화면 → 고리 가라앉기) 갈아 끼운다 */
  let queued: { items: HoloItem[]; focus: number | null } | null = null
  let reducedNow = false
  /** 고리가 보이는 정도 — 켜는 시간표에서 빨려 내려가고, 다 끈 뒤 고른 게 없으면 돌아온다 */
  let ringK = 1
  let ringFrom = 1
  /** 큰 화면 — 단계 · 그 단계에 들어선 뒤 시간(s) · 띄운 장 */
  let phase: Phase = 'none'
  let tt = 0
  let popIdx: number | null = null
  /** 재생 — 띄운 장 · 첫 그림이 앉았나 · 스틸 ⇄ 재생(0..1) */
  let liveFor: number | null = null
  let liveReady = false
  let live = 0
  let clock = 0
  /** 신호를 잡기 시작한 뒤 시간(s) · 지난 장면이 잔글리치 중이었나 */
  let tuneT = 0
  let microWas = false

  liveFrame.addEventListener('load', () => {
    if (liveFor == null || !liveFrame.getAttribute('src') || liveFrame.src === 'about:blank') return
    const src = liveFrame.src
    window.setTimeout(() => {
      if (liveFrame.src === src && liveFor != null) liveReady = true
    }, LIVE_SETTLE_MS)
  })

  function applyTex(c: Card, t: THREE.Texture) {
    const first = !c.mesh.material.map
    c.mesh.material.map = t
    c.mesh.material.color.set(c.own ? '#ffffff' : '#9fb4b8')
    c.mesh.material.needsUpdate = true
    if (first) loaded++
  }

  function loadStill(c: Card) {
    const key = `${c.file}.${locale}`
    const hit = texCache.get(key)
    if (hit) {
      // 최근에 쓴 것으로 — 맨 뒤로 옮긴다
      texCache.delete(key)
      texCache.set(key, hit)
      return applyTex(c, hit)
    }
    loader.load(
      stillUrl(c.file, locale),
      (bmp) => {
        const t = new THREE.Texture(bmp as unknown as HTMLImageElement)
        t.flipY = false
        t.colorSpace = THREE.SRGBColorSpace
        t.anisotropy = 8
        t.needsUpdate = true
        texCache.set(key, t)
        evict()
        // 그 사이 장이 바뀌었거나 언어가 바뀌었으면 쓰지 않는다(받은 건 두고 다음에 쓴다)
        if (cards.includes(c) && `${c.file}.${locale}` === key) applyTex(c, t)
      },
      undefined,
      // 못 받아도 고리는 켠다(빈 장은 옅은 청록 틀로)
      () => {
        if (cards.includes(c)) loaded++
      },
    )
  }

  function stopLive() {
    liveFor = null
    liveReady = false
    live = 0
    liveFrame.removeAttribute('src')
    liveFrame.src = 'about:blank'
    liveObj.visible = false
    liveHole.visible = false
  }

  function clear() {
    for (const c of cards) {
      ring.remove(c.mesh)
      c.mesh.geometry.dispose()
      c.mesh.material.dispose()
      c.edge.geometry.dispose()
      c.edge.material.dispose()
    }
    cards = []
    phase = 'none'
    popIdx = null
    uni.uMap.value = null
    stopLive()
  }

  /** 클립보드에서 고른 장면들 — 같은 묶음이면 고른 장만 바꾼다. 다른 묶음이면 지금 고리를 끄고 난 뒤 갈아 끼운다 */
  function setItems(items: HoloItem[], nextFocus: number | null) {
    const same = items.length === cards.length && items.every((it, i) => it.file === cards[i].file && it.own === cards[i].own)
    if (same) {
      queued = null
      focus = nextFocus != null && nextFocus < items.length ? nextFocus : null
      return
    }
    // 아무것도 안 떠 있으면 바로, 떠 있으면 끄는 연출 뒤에(step 이 이어 받는다)
    if (!cards.length || reducedNow || shown === 0) return build(items, nextFocus)
    queued = { items, focus: nextFocus }
    focus = null
  }

  function build(items: HoloItem[], nextFocus: number | null) {
    queued = null
    focus = nextFocus != null && nextFocus < items.length ? nextFocus : null
    clear()
    const gap = (Math.PI * 2) / Math.max(items.length, 1)
    const arc = gap * FILL
    cards = items.map((it, i) => {
      const geo = new THREE.CylinderGeometry(R, R, CARD_H, 24, 1, true, i * gap - arc / 2, arc)
      const mat = new THREE.MeshBasicMaterial({ color: TEAL, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide, toneMapped: false })
      const m = new THREE.Mesh(geo, mat)
      m.renderOrder = 3
      const edge = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo, 30),
        new THREE.LineBasicMaterial({ color: TEAL, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }),
      )
      m.add(edge)
      ring.add(m)
      return { file: it.file, slug: it.slug, own: it.own, theta: i * gap, mesh: m, edge }
    })
    angle = 0
    shown = 0
    riseT = 0
    waitT = 0
    loaded = 0
    for (const c of cards) loadStill(c)
    // 처음부터 장을 고른 채로 왔으면 고리 없이 바로 그 장을 켠다
    ringK = focus == null ? 1 : 0
  }

  function setLocale(next: StillLocale) {
    if (next === locale) return
    locale = next
    for (const c of cards) loadStill(c)
    if (queued) queued = { ...queued }
  }

  // ── 그리기 ──────────────────────────────────────────────
  function paint() {
    const src = popIdx != null ? cards[popIdx] : null
    // 고리 — 빨려 내려갈 땐 세로로 납작해지며 빛기둥 속으로 가라앉는다
    const d = 1 - ringK
    // 켜기 — 빛기둥이 솟고(0~0.4s), 고리가 기둥을 타고 올라오며 펴진다(0.12~0.9s)
    const beamUp = outCubic(seg(riseT, 0, 0.4))
    const up = outCubic(seg(riseT, 0.12, 0.9))
    ring.rotation.y = angle
    ring.position.y = LIFT - (1 - up) * 9 - inCubic(d) * 9
    const rw = (1 - 0.25 * d) * (0.72 + 0.28 * up)
    ring.scale.set(rw, (1 - 0.9 * d) * (0.08 + 0.92 * up), rw)
    beam.scale.y = Math.max(0.001, beamUp)
    const beamFlash = 0.1 * blip(riseT, 0.38, 0.3) * (riseT < RISE_END ? 1 : 0)
    beamMat.opacity = 0.11 * beamUp * Math.max(ringK, phase === 'open' ? 0.6 * (1 - seg(tt, 0.4, 0.7)) : 0) + beamFlash * ringK
    // 고른 장은 켜는 첫머리에 한 번 밝아진다
    const pick = phase === 'open' ? Math.sin(Math.PI * seg(tt, 0, 0.32)) : 0
    const n = cards.length
    cards.forEach((c, i) => {
      const front = Math.max(0, Math.cos(c.theta + angle))
      const dim = c.own ? 1 : 0.5
      const boost = c === src ? pick : 0
      // 장마다 — 앞(0번)에서 양옆으로 번져 간다: 빛 틀이 먼저 그어지고, 그림이 차오르며 한 번 깜빡인다
      const s0 = 0.34 + Math.min(i, n - i) * CARD_STAGGER
      const edgeIn = outCubic(seg(riseT, s0, s0 + 0.22))
      const fillIn = outCubic(seg(riseT, s0 + 0.1, s0 + 0.5)) * (1 - 0.55 * blip(riseT, s0 + 0.24, 0.035))
      const glow = 0.6 * Math.sin(Math.PI * seg(riseT, s0, s0 + 0.45))
      c.mesh.material.opacity = Math.min(1, (0.1 + 0.88 * front) * dim * ringK * fillIn + boost * 0.6)
      c.edge.material.opacity = Math.min(1, ((0.3 + 0.65 * front) * dim + glow) * ringK * edgeIn + boost)
      c.mesh.visible = c.edge.material.opacity > 0.002
    })
    paintBig(src)
  }

  function paintBig(src: Card | null) {
    const on = src != null && phase !== 'none'
    big.visible = on
    bridge.visible = on
    liveHole.visible = on && live > 0.001
    if (!src || !on) return
    const map = src.mesh.material.map
    uni.uMap.value = map
    uni.uHasMap.value = map ? 1 : 0
    uni.uDissolve.value = live
    uni.uTime.value = clock
    let width = 1
    let reveal = 1.1
    let glitch = 0
    let alpha = 1
    let flash = 0
    let sy = 1
    let drop = 0
    let ray = 0.35
    let noise = 0
    let jitter = 0
    if (phase === 'shown' && liveFor != null && live < 1) {
      // 신호를 잡는 중(재생 페이지를 불러오는 동안) · 잡혀서 부서지는 중
      const b = burstAt(tuneT)
      const sw = Math.sin(Math.PI * live)
      noise = live > 0 ? 0.35 * sw : 0.14 + 0.5 * b
      glitch = live > 0 ? 0.25 + 0.75 * sw : 0.12 + 0.88 * b
      alpha = 1 - 0.3 * b * hash(Math.floor(clock * 30))
      flash = 0.25 * sw
      jitter = glitch
    } else if (phase === 'shown' && live === 1) {
      const m = microAt(clock)
      glitch = m
      jitter = m * 0.6
    } else if (phase === 'open') {
      const t = tt
      width = outCubic(seg(t, 0.34, 0.6))
      reveal = 1.1 * inOutCubic(seg(t, 0.52, 1.1))
      glitch = 0.9 * (1 - seg(t, 0.55, 1.35)) * seg(t, 0.34, 0.5)
      flash = 0.7 * blip(t, 1.1, 0.18)
      alpha = seg(t, 0.3, 0.38) * (1 - 0.5 * blip(t, 1.16, 0.04) - 0.32 * blip(t, 1.27, 0.035))
      ray = 0.35 + 0.65 * blip(t, 0.75, 0.45)
    } else if (phase === 'close') {
      const t = tt
      glitch = 0.75 * (1 - seg(t, 0, 0.36))
      alpha = (1 - 0.55 * blip(t, 0.04, 0.04)) * (1 - seg(t, 0.52, T_CLOSE))
      sy = 1 - 0.985 * inCubic(seg(t, 0.06, 0.34))
      flash = 0.9 * seg(t, 0.1, 0.34)
      width = 1 - inCubic(seg(t, 0.34, 0.54))
      drop = inCubic(seg(t, 0.42, T_CLOSE))
      ray = 0.35 + 0.5 * seg(t, 0.1, 0.34)
    }
    uni.uNoise.value = noise
    uni.uRoll.value = (clock * 0.55) % 1
    // 재생 화면도 글리치 때 옆으로 튄다(합성 단계의 이동만 — 비용 없음)
    const jx = jitter > 0 ? (hash(Math.floor(clock * 30)) - 0.5) * 14 * jitter : 0
    liveFrame.style.transform = jx ? `translateX(${jx.toFixed(1)}px)` : ''
    uni.uWidth.value = width
    uni.uReveal.value = reveal
    uni.uGlitch.value = glitch
    uni.uFlash.value = flash
    uni.uAlpha.value = alpha * shown
    big.scale.y = sy
    big.position.y = BIG_BOTTOM - (BIG_BOTTOM - 1.3) * drop
    // 빛 다리 — 렌즈 → 큰 화면 아랫변(퍼진 폭만큼)
    const br = bridgeGeo.attributes.position as THREE.BufferAttribute
    const hw = (BIG_W / 2) * width
    const by = big.position.y
    br.setXYZ(0, -1.6, 1.25, 0)
    br.setXYZ(1, 1.6, 1.25, 0)
    br.setXYZ(2, -hw, by, BIG_Z)
    br.setXYZ(3, hw, by, BIG_Z)
    br.needsUpdate = true
    bridgeMat.opacity = ray * alpha * shown * (1 - drop)
  }
  paint()

  /**
   * dt 만큼 민다 — 움직였으면 true(엔진이 다시 그린다). playing = 클립보드 앞에 서 있다(그때만 장면을 재생한다).
   * 차례: 고른 장이 바뀌면 재생을 걷고 → 끄고 → 다음 장을 켠다. 풀면 끈 뒤 고리가 돌아온다.
   */
  function step(dt: number, reduced: boolean, playing: boolean): boolean {
    reducedNow = reduced
    const k0 = ringK
    const l0 = live
    const a0 = angle
    let anim = false
    // 바꿀 묶음이 있으면 — 큰 화면이 다 꺼진 뒤 고리를 가라앉히고, 다 가라앉으면 갈아 끼운다
    if (queued) {
      if (reduced) build(queued.items, queued.focus)
      else if (phase === 'none') {
        ringK = Math.max(0, ringK - dt / T_SINK)
        anim = true
        if (ringK === 0) {
          const q = queued
          build(q.items, q.focus)
          // 고른 채로 온 묶음이 아니면 새 고리는 렌즈에서 다시 솟는다
          if (focus == null) ringK = 1
        }
      }
    }
    // 켜기 — 스틸을 다 받았거나(대개 바로) 오래 기다렸으면 시간표를 민다
    if (cards.length && riseT < RISE_END) {
      if (reduced) riseT = RISE_END
      else if (loaded >= cards.length || (waitT += dt) >= RISE_WAIT || riseT > 0) riseT = Math.min(RISE_END, riseT + dt)
      anim = true
    }
    shown = cards.length ? (reduced ? 1 : outCubic(seg(riseT, 0, 0.9))) : 0

    const keep = popIdx != null && popIdx === focus
    // 재생 — 고른 장이 다 켜져 서 있고 클립보드 앞일 때만
    const wantLive = keep && phase === 'shown' && playing
    if (wantLive && liveFor !== popIdx && popIdx != null) {
      liveFor = popIdx
      liveReady = false
      liveObj.visible = true
      liveFrame.src = `/s/${cards[popIdx].slug}?holo`
      tuneT = 0
      // CSS3D 층은 그릴 때에만 iframe 을 문서에 붙인다 — 멈춰 있던 작업실을 한 번 그려야 불러오기 시작한다
      anim = true
    }
    if (wantLive && liveFor != null) tuneT += dt
    // 신호를 잡는 동안(재생이 아직 다 안 섰으면) 매 장면 그린다 — 간섭 띠 · 정전기가 흐른다
    if (liveFor != null && live < 1 && !reduced) anim = true
    const liveGoal = wantLive && liveReady && tuneT >= MIN_TUNE ? 1 : 0
    if (live !== liveGoal) live = reduced ? liveGoal : liveGoal > live ? Math.min(1, live + dt / T_SWITCH) : Math.max(0, live - dt / T_UNSWITCH)
    if (!wantLive && live === 0 && liveFor != null) stopLive()
    // 재생 중 잔글리치 — 그 순간과 끝난 직후 한 번만 그린다
    const micro = phase === 'shown' && live === 1 && !reduced && microAt(clock) > 0
    if (micro || microWas) anim = true
    microWas = micro

    // 단계 넘기기
    if (phase === 'none' && focus != null && cards.length) {
      popIdx = focus
      phase = reduced ? 'shown' : 'open'
      tt = 0
      ringFrom = ringK
    } else if ((phase === 'open' || phase === 'shown') && !keep && live === 0) {
      phase = reduced ? 'none' : 'close'
      tt = 0
    }
    if (phase === 'open' || phase === 'close') {
      tt += dt
      anim = true
      if (phase === 'open' && tt >= T_OPEN) phase = 'shown'
      else if (phase === 'close' && tt >= T_CLOSE) {
        phase = 'none'
        popIdx = null
      }
    }
    if (phase === 'close' && reduced) {
      phase = 'none'
      popIdx = null
    }
    clock += dt

    // 고리 — 켜는 동안 빨려 내려가고, 다 끈 뒤 고른 게 없으면 다시 떠오른다
    if (phase === 'open') ringK = ringFrom * (1 - inOutCubic(seg(tt, 0.08, 0.5)))
    else if (phase !== 'none') ringK = 0
    else if (focus == null && !queued) {
      ringK = reduced ? 1 : 1 + (ringK - 1) * Math.exp(-RING_BACK * dt)
      if (ringK > 0.998) ringK = 1
    }
    if (cards.length && phase === 'none' && focus == null && !reduced) angle -= SPIN * dt * ringK

    const moved = anim || Math.abs(ringK - k0) > 1e-4 || Math.abs(live - l0) > 1e-4 || Math.abs(angle - a0) > 1e-5
    if (!moved) return false
    paint()
    return true
  }

  onDesk(group, at.x, at.z, 0)
  group.traverse((o) => (o.castShadow = false))
  base.castShadow = true

  return { group, pickables: [base], step, setItems, setLocale }
}
