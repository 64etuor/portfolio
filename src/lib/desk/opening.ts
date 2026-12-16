// 작업실(홈)의 첫 화면 — 「커피 오프닝」. 방의 그 머그를 가까이 든 클로즈업에서 커피가 실제 로딩만큼 차오르고,
// 다 차면 같은 클로즈업의 3D 캔버스로 이어져 카메라가 방 전체로 물러난다.
//
// 이 파일은 엔진(카메라 자세 · 심도)과 HTML 층(Workspace) · 찍는 스크립트(scripts/capture-coffee-opening.ts)가 함께 쓰는 순수 값이다.
// 화면 비율 칸(wide · hd · tall)마다 클로즈업 구도가 하나씩 있고, 칸의 기준 비율과 다른 화면은 object-fit: cover 처럼 가운데를 잘라 본다
// — 엔진은 같은 자세에 cover 만큼의 확대(zoom)를 걸어 미리 찍은 사진과 한 화소도 어긋나지 않게 선다.

import { openingVersion } from './assets'

export type OpeningBucket = 'wide' | 'hd' | 'tall'

/** 칸의 기준 화면(px · 찍을 때의 DPR) — 사진 · 영상은 이 비율로 찍는다 */
export const OPENING_BUCKETS: Record<OpeningBucket, { w: number; h: number; dpr: number }> = {
  wide: { w: 1600, h: 1000, dpr: 1 },
  hd: { w: 1920, h: 1080, dpr: 1 },
  tall: { w: 430, h: 932, dpr: 2 },
}

/** 화면 → 칸. CSS(@container (orientation: portrait) · (min-aspect-ratio: 17/10))와 같은 셈 */
export function openingBucket(w: number, h: number): OpeningBucket {
  if (h >= w) return 'tall'
  return w / h >= 1.7 ? 'hd' : 'wide'
}

/** 칸의 비율보다 넓은 화면은 위아래를 잘라 본다(cover) — 그만큼 카메라를 당긴다(1 = 그대로) */
export function openingZoom(w: number, h: number): number {
  const b = OPENING_BUCKETS[openingBucket(w, h)]
  return Math.max(1, w / h / (b.w / b.h))
}

/**
 * 클로즈업 자세 — 머그 입구 가운데(세계 좌표)를 기준으로. az = 정면(+z)에서 오른쪽(+x)으로 도는 각, el = 내려다보는 각(라디안),
 * dist = 바라보는 점까지 거리(cm), look = 바라보는 점의 입구 가운데로부터의 차이(cm, 세계 축) — 머그를 화면 한쪽에 두려면 옆으로 민다.
 */
export interface OpeningShot {
  az: number
  el: number
  dist: number
  look: [number, number, number]
}

export const OPENING_SHOTS: Record<OpeningBucket, OpeningShot> = {
  // 넓은 화면: 왼쪽 칸(이름 · 메뉴)을 비우고 머그를 오른쪽 3분의 2 자리에. 스탠드 받침이 뒤에 어둡게 깔려 김이 읽힌다
  wide: { az: -0.42, el: 0.58, dist: 33, look: [-6, 0, 0] },
  hd: { az: -0.42, el: 0.58, dist: 33, look: [-7.4, 0, 0] },
  // 폰: 머그를 가운데, 스탠드 받침을 바로 뒤에 — 김이 어두운 받침 앞으로 오르고, 위엔 이름 · 아래엔 메뉴가 앉는다.
  // 조금 물러나 머그를 살짝 왼쪽에 — 손잡이가 화면 오른쪽 끝에 닿지 않게
  tall: { az: -0.5, el: 0.56, dist: 52, look: [0.9, 1, 0.4] },
}

/** 커피 높이(머그 바닥에서 cm) — 빈 잔(첫 장면: 내려다보는 각에서 안쪽 벽 아래로 커피가 겨우 비치는 높이) · 가득(3D 방의 커피 수면과 같다) */
export const COFFEE_LEVEL = { empty: 4.75, full: 7.6 }

/**
 * 심도 — 클로즈업은 머그에 초점, 방은 흐리다. 흐림 반지름(화면 높이에 대한 비, 무한히 먼 것)을 엔진 · 찍는 스크립트가 같이 쓴다.
 * 물러나는 동안 초점이 방으로 옮겨 가며(rack focus) 흐림이 0 으로 닫힌다.
 */
export const OPENING_DOF = {
  radius: 0.045,
  /** 초점 앞뒤로 이만큼(cm)은 선명하다 — 머그(손잡이까지)가 통째로 또렷하게 */
  band: 7,
}

/** 첫 화면 층의 파일 — public/room/opening/<theme>.<bucket>.<layer> */
export const openingBase = (theme: 'light' | 'dark', bucket: OpeningBucket) => `/room/opening/${theme}.${bucket}.`
export const openingFile = (theme: 'light' | 'dark', bucket: OpeningBucket, layer: 'plate' | 'liquid' | 'lip' | 'steam.webm' | 'steam.mov') =>
  `${openingBase(theme, bucket)}${layer}${layer.startsWith('steam') ? '' : '.webp'}${layer === 'plate' ? '?v=' + openingVersion(theme, bucket) : ''}`

/** 첫 화면 층을 찍는 스크립트의 손잡이(?opening-capture) — 이 기기(로컬)에서만. 방문자 주소에 붙어 와도 첫 화면 · 프레임이 멈추지 않게 */
export const isOpeningCapture = () => /^(localhost|127\.0\.0\.1|\[::1\])$/.test(window.location.hostname) && new URLSearchParams(window.location.search).has('opening-capture')

/**
 * 김 영상을 그 칸의 <video> 에 건다 — 사파리는 HEVC 알파(.mov), 나머지는 VP9 알파(.webm). 못 트는 곳이면 건너뛴다(김 없이 잔만).
 * 부트 스크립트에 소스째 박아 넣는다(prod CSP 에 eval 이 없다) — 바깥 값을 쓰지 않는 닫힌 함수로 둔다
 */
export function attachOpeningSteam(v: HTMLVideoElement, base: string) {
  if (v.dataset.src) return
  const mov = v.canPlayType('video/quicktime; codecs="hvc1"')
  const webm = v.canPlayType('video/webm; codecs="vp9"')
  if (!mov && !webm) return
  v.dataset.src = '1'
  v.muted = true
  v.addEventListener('playing', () => (v.dataset.on = '1'), { once: true })
  v.src = base + (mov ? 'steam.mov' : 'steam.webm')
  const p = v.play()
  if (p) p.catch(() => {})
}

/**
 * 홈의 첫 페인트 전(본문 맨 앞) — 이 화면에 맞는 칸 · 낮밤의 첫 화면 그림을 먼저 받게 하고(preload, 높은 우선순위),
 * 김 영상은 그 <video> 가 파싱되는 즉시 건다(JS 번들을 기다리지 않는다). 페이지에서 돌아오는 길(클라이언트 이동)엔 이 스크립트가 돌지 않는다.
 * 함수 본문이 글(toString)로 실려 가 모듈을 못 부르므로 경로는 openingBase 를 손으로 따라 쓴다
 */
function openingBoot(bucketOf: typeof openingBucket, steam: typeof attachOpeningSteam, plates: Record<string, string>) {
  const d = document.documentElement
  // 하드 로드 표시 — 잔 채우기(opening.ts)가 전체 로딩 시간을 문서를 연 때부터 잰다
  ;(window as unknown as { __deskBoot?: number }).__deskBoot = 1
  // 이 탭에서 이미 맞았다(새로 고침) — 첫 화면을 그리지 않는다. 첫 페인트 전에 표시만 하고 그림 · 김은 받지 않는다(Workspace 가 덮개로 맡는다).
  // 저장소 이름은 entry.ts WELCOMED_KEY 를 손으로 따라 쓴다(이 함수는 글로 실려 간다)
  try {
    if (sessionStorage.getItem('pf-welcomed') === '1' && !/[?&]opening-capture/.test(location.search)) {
      d.dataset.deskEntry = 'revisit'
      return
    }
  } catch {
    /* storage blocked — 처음으로 친다 */
  }
  // 칸은 첫 화면 층(.opening — 고정, 화면 가득)의 크기로 — 스크롤바를 뺀 크기(CSS 컨테이너 질의와 같은 값)
  const b = bucketOf(d.clientWidth || window.innerWidth, d.clientHeight || window.innerHeight)
  const base = '/room/opening/' + (d.dataset.theme === 'dark' ? 'dark' : 'light') + '.' + b + '.'
  for (const k of ['plate', 'lip', 'liquid']) {
    const l = document.createElement('link')
    l.rel = 'preload'
    l.as = 'image'
    l.href = k === 'plate' ? plates[base] : base + k + '.webp'
    l.setAttribute('fetchpriority', 'high')
    document.head.appendChild(l)
  }
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const find = () => {
    const v = document.querySelector<HTMLVideoElement>('video[data-steam="' + b + '"]')
    if (v) steam(v, base)
    return !!v
  }
  if (find()) return
  const mo = new MutationObserver(() => find() && mo.disconnect())
  mo.observe(d, { childList: true, subtree: true })
  document.addEventListener('DOMContentLoaded', () => mo.disconnect())
}

// 부트 스크립트가 실패해도 페이지는 선다(그림은 평소대로 받고, 김은 Workspace 가 건다)
const plates: Record<string, string> = {}
for (const theme of ['light', 'dark'] as const)
  for (const bucket of Object.keys(OPENING_BUCKETS) as OpeningBucket[]) plates[openingBase(theme, bucket)] = openingFile(theme, bucket, 'plate')
export const OPENING_BOOT_SCRIPT = `try{(${openingBoot.toString()})(${openingBucket.toString()},${attachOpeningSteam.toString()},${JSON.stringify(plates)})}catch(e){}`
