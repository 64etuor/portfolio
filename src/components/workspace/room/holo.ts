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
/** 재생 구멍은 큰 화면보다 살짝 뒤에 — 같은 평면이면 깊이가 엇갈려 화면 위에 체커 무늬로 구멍이 뚫린다 */
const HOLE_BACK = 0.08
/** 켜는 · 끄는 시간표 길이(s) */
const T_OPEN = 1.4
const T_CLOSE = 0.62
/** 재생 화면(iframe) 크기(px, 16:10) — 화면에 보이는 크기쯤으로(더 크게 그려 줄이면 픽셀만 버린다) */
const LIVE_W = 900
const LIVE_H = 562
/** 불러온 뒤 첫 그림이 앉기를 기다리는 시간(ms — 3D 로 기운 iframe 은 브라우저가 타일을 다 굽기 전엔 빈 칸(체커)으로 비친다) · 신호를 잡는 최소 시간 · 스틸이 부서져 재생으로 넘어가는 · 거꾸로 돌아오는 시간(s) */
const LIVE_SETTLE_MS = 900
const MIN_TUNE = 0.9
const T_SWITCH = 0.95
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
}

interface Card {
  file: string
  slug: string
  theta: number
  mesh: THREE.Mesh<THREE.CylinderGeometry, THREE.ShaderMaterial>
}

type Phase = 'none' | 'open' | 'shown' | 'close'

// ── 홀로그램 셰이더 공통 ─────────────────────────────────────
// 레퍼런스: 홀로그램 셰이더(가장자리 프레넬 · 흐르는 주사선 · 짧은 글리치 · 더하기 섞기 — Three.js Journey · ektogamat holographic material)와
// 부피 스포트라이트(시선과 면의 각도로 가장자리를 녹이고 멀어질수록 옅어지는 빛 원뿔 — threex/drei SpotLightMaterial).
// 섞기는 미리 곱한 알파: rgb·a 는 더하고(빛), a·uCover 만큼 뒤를 덮는다. 밤엔 덮지 않아 순수한 빛, 낮엔 조금 덮어
// 흰 벽 위에서도 하얗게 날아가지 않고 청록으로 선다(setNight).
const HOLO_OUT = /* glsl */ `
uniform float uCover;
void holoOut(vec3 rgb, float a) {
  vec4 c = linearToOutputTexel(vec4(rgb, 1.0));
  gl_FragColor = vec4(c.rgb * a, a * uCover);
}
`
function holoMat(vertexShader: string, fragmentShader: string, uniforms: Record<string, THREE.IUniform>) {
  return new THREE.ShaderMaterial({
    uniforms: { uCover: COVER, ...uniforms },
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  })
}
/** 모든 홀로그램 재질이 함께 쓰는 덮기 값(낮 0.5 ⇄ 밤 0) */
const COVER: THREE.IUniform<number> = { value: 0.5 }

const FACE_VERT = /* glsl */ `
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
void main() {
  vUv = uv;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = cameraPosition - wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`
// 빛기둥 · 빛 다리 — 렌즈 쪽이 밝고 멀수록 옅다. 원뿔은 시선과 면이 비스듬할수록(실루엣) 녹아 부피처럼, 위로 흐르는 가는 빛줄기
const BEAM_FRAG = /* glsl */ `
uniform float uOpacity;
uniform float uTime;
uniform float uFlat;
uniform vec3 uTint;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
float h1(float n) { return fract(sin(n) * 43758.5453); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = h1(i.x + i.y * 57.0), b = h1(i.x + 1.0 + i.y * 57.0), c = h1(i.x + (i.y + 1.0) * 57.0), d = h1(i.x + 1.0 + (i.y + 1.0) * 57.0);
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
${HOLO_OUT}
void main() {
  float v = vUv.y;
  float side = uFlat > 0.5 ? 1.0 - pow(abs(vUv.x - 0.5) * 2.0, 2.2) : pow(abs(dot(normalize(vN), normalize(vV))), 1.8);
  float fall = pow(1.0 - v, 1.6) * 0.85 + 0.15;
  fall *= smoothstep(0.0, 0.06, v) * 0.6 + 0.4;
  fall *= 1.0 - smoothstep(0.82, 1.0, v) * 0.7;
  float rays = 0.55 + 0.45 * vnoise(vec2(vUv.x * (uFlat > 0.5 ? 18.0 : 46.0), v * 2.5 - uTime * 0.7));
  float a = uOpacity * side * fall * rays * (1.0 + uCover * 1.4);
  holoOut(uTint * (1.0 + 0.6 * (1.0 - v)), clamp(a, 0.0, 1.0));
}
`
// 고리의 장 — 어두운 바탕은 비고 밝은 그림만 빛으로 선다(밝기로 알파), 청록으로 기운 색 · 흐르는 주사선 · 빛 틀(가운데에서 양옆으로 그어진다).
// 뒷면(고리 안쪽에서 비치는 반대편 장)은 흐리게
const CARD_FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uHasMap;
uniform float uFill;
uniform float uEdge;
uniform float uGlow;
uniform float uTime;
uniform float uAspect;
uniform vec3 uTint;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
${HOLO_OUT}
void main() {
  vec2 uv = vUv;
  vec3 img = uHasMap > 0.5 ? texture2D(uMap, uv).rgb : vec3(0.0);
  float l = dot(img, vec3(0.2126, 0.7152, 0.0722));
  float key = smoothstep(0.01, 0.22, l);
  // 장면 스틸은 어두운 화면이 많다 — 바탕은 옅은 청록 빛 막으로 남기고, 그림은 밝혀 읽히게
  vec3 col = uTint * 0.16 + mix(img * 1.8, uTint * (0.3 + 1.6 * l), 0.2);
  float scan = 0.78 + 0.22 * sin(uv.y * 170.0 - uTime * 4.0);
  float e = min(min(uv.x, 1.0 - uv.x) * uAspect, min(uv.y, 1.0 - uv.y));
  float frame = exp(-e * 90.0) * step(abs(uv.x - 0.5) * 2.0, uEdge);
  // 모서리 꺾쇠 — 틀보다 조금 더 밝게
  vec2 q = abs(uv - 0.5) * 2.0;
  float corner = step(0.86, q.x) * step(0.8, q.y) * exp(-e * 45.0) * uEdge;
  float face = gl_FrontFacing ? 1.0 : 0.32;
  float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
  float aImg = (0.5 + 0.45 * key) * scan * uFill;
  float aLine = clamp(frame * 0.9 + corner * 0.8 + fres * 0.25 * uFill, 0.0, 1.0) * (0.6 + uGlow);
  float a = clamp(aImg + aLine * (1.0 - aImg), 0.0, 1.0) * face;
  vec3 rgb = (col * aImg + uTint * 1.6 * aLine * (1.0 - aImg)) / max(aImg + aLine * (1.0 - aImg), 1e-4);
  holoOut(rgb, a);
}
`
// 고리 둘레의 가이드 — 위 · 아래 가는 레일, 아래 레일의 눈금, 레일을 따라 도는 빛 한 점
const RAIL_FRAG = /* glsl */ `
uniform float uOpacity;
uniform float uTime;
uniform float uPad;
uniform vec3 uTint;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
${HOLO_OUT}
void main() {
  float y = vUv.y;
  float rail = exp(-abs(y - uPad) * 260.0) + exp(-abs(y - 1.0 + uPad) * 260.0);
  float ticks = step(0.75, fract(vUv.x * 96.0)) * step(y, uPad) * step(uPad * 0.45, y);
  float run = exp(-pow(fract(vUv.x - uTime * 0.06) - 0.5, 2.0) * 900.0) * (exp(-abs(y - uPad) * 120.0) + exp(-abs(y - 1.0 + uPad) * 120.0));
  float face = gl_FrontFacing ? 1.0 : 0.4;
  float a = clamp(rail * 0.7 + ticks * 0.35 + run * 0.9, 0.0, 1.0) * uOpacity * face;
  holoOut(uTint * 1.5, a);
}
`
// 렌즈 위 빛무리 — 원판 위에 얹힌 둥근 번짐
const HALO_FRAG = /* glsl */ `
uniform float uOpacity;
uniform vec3 uTint;
varying vec2 vUv;
varying vec3 vN;
varying vec3 vV;
${HOLO_OUT}
void main() {
  float d = length(vUv - 0.5) * 2.0;
  float a = (exp(-d * d * 6.0) * 0.9 + exp(-d * 3.0) * 0.25) * smoothstep(1.0, 0.7, d) * uOpacity;
  holoOut(uTint * 1.4, a);
}
`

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
uniform float uTune;
uniform float uHole;
varying vec2 vUv;
${HOLO_OUT}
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
  img = mix(img, vec3(st) * 0.8, uNoise * 0.12);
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
  float tear = step(0.992 - 0.04 * uGlitch, hash(row + tq * 3.1)) * uGlitch;
  // 신호가 잡히면 위에서 아래로 쓸며 스틸을 걷는다(그 뒤로 재생이 비친다) — 켤 때와 같은 문법, 앞선은 밝은 줄 · 줄마다 살짝 어긋난다
  float sweep = uDissolve * 1.08 - 0.04 + (hash(floor(uv.y * 90.0)) - 0.5) * 0.012;
  float gone = smoothstep(sweep + 0.004, sweep - 0.004, 1.0 - uv.y);
  float soon = exp(-pow((1.0 - uv.y - sweep) / 0.012, 2.0)) * step(0.001, uDissolve) * step(uDissolve, 0.999);
  // 그림은 밝은 데가 더 짙게(어두운 바탕은 살짝 비친다) — 읽히는 화면이되 빛으로 선 막
  float lk = smoothstep(0.02, 0.35, dot(img, vec3(0.2126, 0.7152, 0.0722)));
  float aImg = shown * (1.0 - gone) * (0.84 + 0.14 * lk) * (0.9 + 0.1 * scan);
  // 재생 구멍이 열린 뒤엔 아직 안 걷힌 스틸이 뒤를 완전히 가린다(브라우저가 iframe 을 다 굽기 전의 빈 칸이 비치지 않게)
  if (uHole > 0.5) aImg = shown * (1.0 - gone);
  // 모서리 꺾쇠 · 신호를 잡는 동안 아랫변의 가는 진행 막대
  vec2 q = abs(uv - 0.5) * 2.0;
  float corner = step(0.93, q.x) * step(0.88, q.y) * exp(-e * 30.0);
  float bar = step(uv.y, 0.012) * step(0.004, uv.y) * step(uv.x, uTune) * step(0.001, uTune);
  float aOv = clamp(shown * (0.04 * scan + 0.4 * rim + 0.6 * corner + 0.45 * uFlash + 0.9 * soon + 0.85 * tear + 0.9 * bar), 0.0, 1.0) + lead;
  aOv = clamp(aOv, 0.0, 1.0);
  float outA = aOv + aImg * (1.0 - aOv);
  vec3 rgb = (uTint * aOv + img * aImg * (1.0 - aOv)) / max(outA, 1e-4);
  holoOut(rgb, outA * uAlpha);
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
    const inUse = new Set(cards.map((c) => c.mesh.material.uniforms.uMap.value))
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
  const beamMat = holoMat(FACE_VERT, BEAM_FRAG, { uOpacity: { value: 0 }, uTime: { value: 0 }, uFlat: { value: 0 }, uTint: { value: TEAL } })
  // 원점을 아랫변(렌즈)에 둔다 — 켤 때 렌즈에서 위로 솟는다
  const beamGeo = new THREE.CylinderGeometry(R * 0.96, 2.1, beamH, 48, 1, true)
  beamGeo.translate(0, beamH / 2, 0)
  const beam = new THREE.Mesh(beamGeo, beamMat)
  beam.position.y = 1.2
  group.add(beam)

  // 렌즈 위 빛무리 — 투영이 켜진 만큼
  const haloMat = holoMat(FACE_VERT, HALO_FRAG, { uOpacity: { value: 0 }, uTint: { value: TEAL } })
  const halo = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), haloMat)
  halo.rotation.x = -Math.PI / 2
  halo.position.y = 1.3
  halo.renderOrder = 2
  group.add(halo)

  const ring = new THREE.Group()
  ring.position.y = LIFT
  group.add(ring)
  // 고리 둘레 가이드 레일 — 장보다 조금 크고 높게, 한 번의 그리기
  const RAIL_PAD = 0.9
  const railH = CARD_H + RAIL_PAD * 2
  const railMat = holoMat(FACE_VERT, RAIL_FRAG, { uOpacity: { value: 0 }, uTime: { value: 0 }, uPad: { value: RAIL_PAD / railH }, uTint: { value: TEAL } })
  const rails = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.15, R + 0.15, railH, 96, 1, true), railMat)
  rails.renderOrder = 2
  ring.add(rails)
  // 장의 셰이더를 미리 — 숨은 본보기 한 장(엔진이 방을 세울 때 숨은 것까지 지어 둔다). 고리가 처음 떠오르는 순간 셰이더를 엮느라 멈추지 않게
  const cardUniforms = () => ({
    uMap: { value: null as THREE.Texture | null },
    uHasMap: { value: 0 },
    uFill: { value: 0 },
    uEdge: { value: 0 },
    uGlow: { value: 0 },
    uTime: { value: 0 },
    uAspect: { value: 1.6 },
    uTint: { value: TEAL },
  })
  const cardProto = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), holoMat(FACE_VERT, CARD_FRAG, cardUniforms()))
  cardProto.visible = false
  ring.add(cardProto)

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
    uTune: { value: 0 },
    uHole: { value: 0 },
  }
  const bigMat = holoMat(BIG_VERT, BIG_FRAG, uni)
  // 큰 화면은 읽혀야 하니 더 덮는다(낮 1 ⇄ 밤 0.65)
  bigMat.uniforms.uCover = { value: 1 }
  const big = new THREE.Mesh(bigGeo, bigMat)
  big.position.set(0, BIG_BOTTOM, BIG_Z)
  big.renderOrder = 5
  big.visible = false
  group.add(big)
  // 빛 다리 — 렌즈에서 큰 화면 아랫변으로 퍼지는 빛(아래가 밝고 위로 옅어지는 더하기 섞기)
  const bridgeGeo = new THREE.BufferGeometry()
  bridgeGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3))
  bridgeGeo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 1, 1]), 2))
  bridgeGeo.setAttribute('normal', new THREE.BufferAttribute(new Float32Array([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1]), 3))
  bridgeGeo.setIndex([0, 1, 2, 1, 3, 2])
  const bridgeMat = holoMat(FACE_VERT, BEAM_FRAG, { uOpacity: { value: 0 }, uTime: { value: 0 }, uFlat: { value: 1 }, uTint: { value: TEAL } })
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
  liveObj.position.set(0, BIG_BOTTOM + BIG_H / 2, BIG_Z - HOLE_BACK)
  liveObj.visible = false
  group.add(liveObj)
  const liveHole = holeMesh(BIG_W, BIG_H)
  liveHole.position.set(0, BIG_BOTTOM + BIG_H / 2, BIG_Z - HOLE_BACK)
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
    const u = c.mesh.material.uniforms
    const first = !u.uMap.value
    u.uMap.value = t
    u.uHasMap.value = 1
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
    }
    cards = []
    phase = 'none'
    popIdx = null
    uni.uMap.value = null
    stopLive()
  }

  /** 클립보드에서 고른 장면들 — 같은 묶음이면 고른 장만 바꾼다. 다른 묶음이면 지금 고리를 끄고 난 뒤 갈아 끼운다 */
  function setItems(items: HoloItem[], nextFocus: number | null) {
    const same = items.length === cards.length && items.every((it, i) => it.file === cards[i].file)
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
    const arc = Math.min(gap * FILL, (CARD_H * 1.6) / R)
    cards = items.map((it, i) => {
      const geo = new THREE.CylinderGeometry(R, R, CARD_H, 24, 1, true, i * gap - arc / 2, arc)
      // 본보기와 같은 셰이더(이미 지어 둔 프로그램을 그대로 쓴다) — 장마다 값만 따로
      const mat = cardProto.material.clone()
      mat.uniforms = { ...cardUniforms(), uCover: COVER }
      mat.uniforms.uAspect.value = (R * arc) / CARD_H
      const m = new THREE.Mesh(geo, mat)
      m.renderOrder = 3
      ring.add(m)
      return { file: it.file, slug: it.slug, theta: i * gap, mesh: m }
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
    const beamK = beamUp * Math.max(ringK, phase === 'open' ? 0.6 * (1 - seg(tt, 0.4, 0.7)) : 0)
    beamMat.uniforms.uOpacity.value = 0.34 * beamK + beamFlash * 2.5 * ringK
    beamMat.uniforms.uTime.value = clock
    beam.visible = beamMat.uniforms.uOpacity.value > 0.002
    // 렌즈 빛무리 — 고리든 큰 화면이든 투영이 켜진 만큼
    const projK = Math.max(beamK, phase !== 'none' ? 1 : 0) * shown
    haloMat.uniforms.uOpacity.value = 0.18 + 0.55 * projK
    // 레일 — 고리가 펴진 뒤 그어진다
    railMat.uniforms.uOpacity.value = outCubic(seg(riseT, 0.3, 0.75)) * ringK * (cards.length ? 1 : 0)
    railMat.uniforms.uTime.value = clock
    rails.visible = railMat.uniforms.uOpacity.value > 0.002
    // 고른 장은 켜는 첫머리에 한 번 밝아진다
    const pick = phase === 'open' ? Math.sin(Math.PI * seg(tt, 0, 0.32)) : 0
    const n = cards.length
    cards.forEach((c, i) => {
      const front = Math.max(0, Math.cos(c.theta + angle))
      const boost = c === src ? pick : 0
      // 장마다 — 앞(0번)에서 양옆으로 번져 간다: 빛 틀이 먼저 그어지고, 그림이 차오르며 한 번 깜빡인다
      const s0 = 0.34 + Math.min(i, n - i) * CARD_STAGGER
      const edgeIn = outCubic(seg(riseT, s0, s0 + 0.22))
      const fillIn = outCubic(seg(riseT, s0 + 0.1, s0 + 0.5)) * (1 - 0.55 * blip(riseT, s0 + 0.24, 0.035))
      const glow = 0.6 * Math.sin(Math.PI * seg(riseT, s0, s0 + 0.45))
      const u = c.mesh.material.uniforms
      u.uFill.value = Math.min(1, (0.25 + 0.75 * front) * ringK * fillIn + boost * 0.6)
      u.uEdge.value = edgeIn * ringK
      u.uGlow.value = Math.min(1, glow + boost) * ringK
      u.uTime.value = clock
      c.mesh.visible = ringK * edgeIn > 0.002
    })
    paintBig(src)
  }

  function paintBig(src: Card | null) {
    const on = src != null && phase !== 'none'
    big.visible = on
    bridge.visible = on
    liveHole.visible = on && live > 0.001
    if (!src || !on) return
    const map = src.mesh.material.uniforms.uMap.value as THREE.Texture | null
    uni.uMap.value = map
    uni.uHasMap.value = map ? 1 : 0
    // 구멍이 열리고 잠깐(전환의 앞 30%) 덮은 채로 기다렸다가 쓸어 걷는다 — 그 사이 iframe 이 화면에 보이는 것으로 쳐져 타일을 굽는다
    uni.uDissolve.value = seg(live, 0.3, 1)
    uni.uHole.value = live > 0.001 ? 1 : 0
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
    let tune = 0
    if (phase === 'shown' && liveFor != null && live < 1) {
      // 신호를 잡는 중(재생 페이지를 불러오는 동안) · 잡혀서 부서지는 중
      const b = burstAt(tuneT)
      const sw = Math.sin(Math.PI * live)
      // 신호를 잡는 동안 — 잔잔한 간섭 띠에 가끔 튀는 정도(화면이 고장 나 보이지 않게), 아랫변 막대가 차오른다
      noise = live > 0 ? 0.25 * sw : 0.06 + 0.3 * b
      glitch = live > 0 ? 0.08 + 0.3 * sw : 0.04 + 0.45 * b
      tune = live > 0 ? 1 - live : liveReady ? 1 : 0.85 * (1 - Math.exp(-tuneT / 1.2))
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
    uni.uTune.value = tune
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
    bridgeMat.uniforms.uOpacity.value = 0.55 * ray * alpha * shown * (1 - drop)
    bridgeMat.uniforms.uTime.value = clock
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

  /** 0 낮 · 1 밤 — 밤엔 뒤를 덮지 않는 순수한 빛, 낮엔 조금 덮어 흰 벽 위에서도 청록으로 선다 */
  function setNight(e: number) {
    COVER.value = 0.5 * (1 - e)
    bigMat.uniforms.uCover.value = 1 - 0.35 * e
  }

  /** 작업실을 떠나 멈춰 둔다 — 재생 중인 장면 화면(iframe)을 내린다(다시 붙이며 층을 옮겨 꽂을 때 저절로 다시 불러오지 않게) */
  function rest() {
    if (liveFor != null || liveFrame.getAttribute('src')) stopLive()
  }

  return { group, pickables: [base], step, setItems, setLocale, setNight, rest }
}
