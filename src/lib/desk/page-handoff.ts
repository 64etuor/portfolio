// 작업실 ↔ 페이지를 넘나드는 이음매. 떠나는 쪽의 마지막 화면(작업실의 한 장 · 페이지 그대로 · 덮개)을 body 에 얹어 둔 채 길을
// 바꾸고, 새 쪽이 그 밑에서 다 서면 얹은 것을 천천히 걷는다 — 단색 화면이 번쩍 끼지 않는다.

import { DUR, EASE } from '@/lib/motion'

const ID = 'desk-handoff'
/** 얹은 것을 끝내 걷는 안전 시한 — 받는 쪽이 맡으면(keepHandoff) 끈다 */
let safety = 0
/** 'shot' = 작업실 화면 그대로(물건이 같은 자리에 있다) · 'veil' = 덮개 색 */
type HandoffKind = 'shot' | 'veil'

export function holdHandoff(node: HTMLElement, kind: HandoffKind, background: string, timeout = 4000) {
  document.getElementById(ID)?.remove()
  node.id = ID
  node.setAttribute('aria-hidden', 'true')
  Object.assign(node.style, {
    position: 'fixed',
    inset: '0',
    width: '100%',
    height: '100%',
    zIndex: '2147483000',
    pointerEvents: 'none',
    background,
  })
  document.body.appendChild(node)
  document.documentElement.dataset.deskHandoff = kind
  // 길이 끝내 안 바뀌어도(막힘 · 실패) 화면을 가린 채 두지 않는다
  window.clearTimeout(safety)
  safety = window.setTimeout(() => releaseHandoff(), timeout)
}

/**
 * 받는 쪽이 얹은 것을 맡는다 — 안전 시한을 끄고, 제가 다 서면(또는 제 시한 · 실패 · 떠날 때) 반드시 releaseHandoff 를 부른다.
 * 느린 기기에서 받는 쪽이 아직 덜 그렸는데 시한이 먼저 와 빈 화면이 드러나지 않게
 */
export function keepHandoff() {
  window.clearTimeout(safety)
}

/**
 * 페이지에서 작업실로 돌아갈 때 — 지금 보이는 페이지를 그대로 한 벌 떠서 얹는다(작업실이 3D 를 세우는 동안 빈 바탕이 보이지 않게).
 * 스크롤 자리 그대로, 캔버스는 그림까지 옮기고, iframe · 영상은 뺀다(다시 불러오지 않게). 작업실이 다 서면 물러나는 물건에 태워 걷는다(rideHandoff).
 */
export function freezePage() {
  const node = document.createElement('div')
  // 페이지의 물건(종이 · 클립보드 · 액자 …)이 화면 어디에 있었나 — 돌아가며 이 자리를 방의 그 물건 위로 옮겨 태운다(rideHandoff)
  const obj = document.querySelector('.desk-object')?.getBoundingClientRect()
  if (obj?.width) node.dataset.obj = `${obj.left},${obj.top},${obj.width}`
  const layer = document.createElement('div')
  Object.assign(layer.style, { position: 'absolute', left: '0', top: `${-window.scrollY}px`, width: '100%' })
  for (const el of document.body.children) {
    if (!(el instanceof HTMLElement) || el.id === ID || /^(SCRIPT|STYLE|LINK|NEXTJS-PORTAL)$/.test(el.tagName) || el.classList.contains('route-tx')) continue
    const copy = el.cloneNode(true) as HTMLElement
    if (copy.id === BG_ID) copy.removeAttribute('id')
    copy.querySelectorAll('iframe, video, audio').forEach((n) => n.remove())
    const from = el.querySelectorAll('canvas')
    copy.querySelectorAll('canvas').forEach((cv, i) => {
      const o = from[i]
      if (!o?.width || !o.height) return
      cv.width = o.width
      cv.height = o.height
      try {
        cv.getContext('2d')?.drawImage(o, 0, 0)
      } catch {
        /* WebGL 캔버스 등 — 비워 둔다 */
      }
    })
    layer.appendChild(copy)
  }
  node.appendChild(layer)
  // 물건에 태워 걷을 때(rideHandoff) 처음 움직이는 프레임에 이 큰 화면을 새로 그리지 않게 — 3D 를 세우며 기다리는 지금 층으로 올려 둔다
  Object.assign(node.style, { transformOrigin: '0 0', transform: 'matrix3d(1,0,0,0,0,1,0,0,0,0,1,0,0,0,0,1)', willChange: 'transform, opacity' })
  // 작업실은 3D 를 세우는 데 더 걸린다(느린 기기) — 그 사이 빈 바탕이 보이느니 페이지를 조금 더 붙잡는다
  holdHandoff(node, 'shot', getComputedStyle(document.body).backgroundColor, 9000)
  // 화면 아래로 이어지는 종이도 한 장 더(화면 두 장 높이까지) 떠 둔다 — 처음엔 보이던 화면만 보이고(clip), 물건에 태워 줄어들 때 방의 종이처럼
  // 이어져 드러난다(화면 끝에서 잘라 두면 그 모서리가 물러나는 종이 한가운데에 금으로 남는다). 더 길면 걷히는 동안 GPU 가 합칠 층만 커진다
  // 물건이 화면 두 장보다 길면(낮은 노트북 화면 · 긴 클립보드) 방의 물건 끝(비율 1.5 까지)을 덮을 만큼 — 덜 뜨면 잘린 모서리가 물러나는 물건을 가로지른다
  const vh = window.innerHeight
  const need = obj?.width ? obj.top + obj.width * 1.5 : 0
  Object.assign(node.style, { overflow: 'hidden', bottom: 'auto', height: `${Math.round(Math.min(4 * vh, Math.max(2 * vh, need)))}px`, clipPath: `inset(0 0 ${vh}px 0)` })
}

/** 새 페이지가 섰다 — 얹어 둔 것을 걷는다. 넘어오는 중이었으면 그 종류를 돌려준다 */
export function releaseHandoff(): HandoffKind | null {
  const root = document.documentElement
  const kind = (root.dataset.deskHandoff as HandoffKind | undefined) ?? null
  delete root.dataset.deskHandoff
  const el = document.getElementById(ID)
  if (!el || el.dataset.leaving) return kind
  el.dataset.leaving = '1'
  const fade = () =>
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
        const anim = el.animate([{ opacity: 1 }, { opacity: 0 }], {
          duration: reduced ? 160 : kind === 'shot' ? DUR.page : DUR.slow,
          easing: EASE.standard,
          fill: 'forwards',
        })
        anim.finished.then(
          () => el.remove(),
          () => el.remove(),
        )
      }),
    )
  // 글꼴이 늦게 오면 글자가 바뀌어 보인다 — 기다리되 오래 붙잡지는 않는다
  Promise.race([document.fonts?.ready, new Promise((r) => window.setTimeout(r, 600))]).then(fade, fade)
  return kind
}

/** 화면 네 귀(px) — 왼위 · 오른위 · 오른아래 · 왼아래 */
type Quad = [number, number][]
/** 물건에 태워 걷기 — 물건 밖(바탕 · 막대)이 걷히는 · 페이지의 물건이 방의 물건 자리로 옮겨 붙는 · 스며 없어지는 시간(ms),
 *  카메라가 끝내 움직이지 않을 때 기다리는 시간 */
const RIDE = { clip: 340, settle: 460, fade: 720, wait: 1500 }

const dist = (a: [number, number], b: [number, number]) => Math.hypot(a[0] - b[0], a[1] - b[1])
const rect = (x: number, y: number, w: number, h: number): Quad => [
  [x, y],
  [x + w, y],
  [x + w, y + h],
  [x, y + h],
]
/** 끝이 느려지는 곡선(ease-out cubic) */
const easeOut = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3

/**
 * 돌아온 길 — 얹어 둔 페이지 화면을 물러나는 3D 물건에 태워 걷는다(정지한 화면이 움직이는 방 위에 떠 있지 않게).
 * watch 는 그 물건 면의 화면 네 귀를 지금 한 번, 그 뒤엔 방을 그릴 때마다 알린다(엔진 watchZone — 같은 프레임).
 * 카메라가 서 있는 동안엔 그대로, 물러나기 시작하면 —
 *  - 물건 밖 페이지(바탕 · 막대)는 페이지의 물건 자리로 오므라들어 걷히고,
 *  - 페이지의 물건(그 면과 같은 비율의 윗부분)은 방의 그 물건 네 귀로 옮겨 붙어(처음 자리가 같은 종이는 그대로) 같은 원근으로 함께 물러나며,
 *  - 방의 물건으로 스민다.
 */
export function rideHandoff(watch: (cb: (quad: Quad) => void) => () => void): () => void {
  const root = document.documentElement
  const el = document.getElementById(ID)
  if (!el || el.dataset.leaving || root.dataset.deskHandoff !== 'shot' || matchMedia('(prefers-reduced-motion: reduce)').matches) {
    releaseHandoff()
    return () => {}
  }
  delete root.dataset.deskHandoff
  el.dataset.leaving = '1'
  window.clearTimeout(safety)
  let q0: Quad | null = null
  /** 페이지 위 그 물건의 자리(떠 둔 화면의 좌표) — 방의 물건과 같은 비율로 자른 윗부분 */
  let src: Quad | null = null
  /** 처음 움직인 프레임의 시각 — 옮겨 붙기는 여기서 잰다(카메라가 늦게 떠나도 한 프레임에 붙지 않게) */
  let t0 = 0
  let fading = false
  let stop = () => {}
  const end = () => {
    window.clearTimeout(idle)
    stop()
    el.remove()
  }
  const begin = () => {
    if (fading) return
    fading = true
    window.clearTimeout(idle)
    // 막대 알약의 뒤 흐림(backdrop-filter)은 뺀다 — 층이 움직이는 프레임마다 GPU 가 다시 흐려 첫 움직임이 100–300 ms 씩 멎는다.
    // 막대는 곧 아래의 오므리기로 걷히는 자리라 흐림이 빠지는 것은 보이지 않는다
    const flat = document.createElement('style')
    flat.textContent = `#${ID} * { backdrop-filter: none !important; -webkit-backdrop-filter: none !important }`
    el.appendChild(flat)
    // 보이던 화면 그대로에서 페이지의 물건 자리(화면 밖까지)로 오므린다 — 화면 아래로 이어지던 종이는 방의 종이 끝까지 드러난다
    if (src) {
      const poly = (q: Quad) => `polygon(${q.map(([x, y]) => `${x.toFixed(1)}px ${y.toFixed(1)}px`).join(', ')})`
      el.animate([{ clipPath: poly(rect(0, 0, window.innerWidth, window.innerHeight)) }, { clipPath: poly(src) }], { duration: RIDE.clip, easing: EASE.out, fill: 'forwards' })
    }
    // 처음 조금은 짙은 채로(물건이 물러나는 게 보이게), 그 뒤 방의 물건으로 스민다
    el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.2 }, { opacity: 0 }], { duration: RIDE.fade, easing: 'cubic-bezier(0.45, 0, 0.55, 1)', fill: 'forwards' }).finished.then(end, end)
  }
  // 카메라가 끝내 움직이지 않으면(실패 등) 그 자리에서 스민다
  const idle = window.setTimeout(begin, RIDE.wait)
  stop = watch((q) => {
    if (!q0) {
      q0 = q
      // 방의 물건 면의 비율(세로/가로) — 페이지의 물건은 그 비율만큼의 윗부분이 면에 붙는다(긴 종이가 짧은 면에 눌리지 않게)
      const aspect = (dist(q[0], q[3]) + dist(q[1], q[2])) / Math.max(1, dist(q[0], q[1]) + dist(q[3], q[2]))
      const [x, y, w] = (el.dataset.obj ?? '').split(',').map(Number)
      src = w > 0 ? rect(x, y, w, w * aspect) : q
      return
    }
    // 반 px 도 안 움직였으면 아직 서 있다
    if (!fading && q.every((p, i) => Math.abs(p[0] - q0![i][0]) + Math.abs(p[1] - q0![i][1]) < 0.5)) return
    begin()
    if (!t0) t0 = performance.now()
    // 페이지의 물건 자리에서 방의 물건 네 귀로 — 처음엔 제자리(변환 없음), 곧 방의 물건에 붙어 함께 움직인다
    const k = easeOut((performance.now() - t0) / RIDE.settle)
    const to = src!.map((p, i) => [p[0] + (q[i][0] - p[0]) * k, p[1] + (q[i][1] - p[1]) * k] as [number, number])
    const m = homography(src!, to)
    if (m) el.style.transform = m
  })
  // 받는 쪽이 사라진다(다른 길로 떠남 · 컨텍스트 잃음) — 더는 프레임이 오지 않으니 그 자리에서 곧 걷는다(다음 화면을 가린 채 두지 않게)
  return () => {
    stop()
    window.clearTimeout(idle)
    if (fading || !el.isConnected) return
    fading = true
    el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: DUR.fast, easing: EASE.standard, fill: 'forwards' }).finished.then(end, end)
  }
}

/** 네 점 a → b 로 옮기는 원근 변환(호모그래피)을 CSS matrix3d 로 — transform-origin 0 0 기준. 풀 수 없으면 null */
export function homography(a: Quad, b: Quad): string | null {
  // h = [h11 h12 h13 h21 h22 h23 h31 h32], h33 = 1
  const M: number[][] = []
  for (let i = 0; i < 4; i++) {
    const [x, y] = a[i]
    const [u, v] = b[i]
    M.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u])
    M.push([0, 0, 0, x, y, 1, -v * x, -v * y, v])
  }
  // 가우스 소거(부분 피벗)
  for (let c = 0; c < 8; c++) {
    let piv = c
    for (let r = c + 1; r < 8; r++) if (Math.abs(M[r][c]) > Math.abs(M[piv][c])) piv = r
    if (Math.abs(M[piv][c]) < 1e-9) return null
    ;[M[c], M[piv]] = [M[piv], M[c]]
    for (let r = 0; r < 8; r++) {
      if (r === c) continue
      const f = M[r][c] / M[c][c]
      for (let k = c; k < 9; k++) M[r][k] -= f * M[c][k]
    }
  }
  const h = M.map((row, i) => row[8] / row[i])
  const [a1, b1, c1, d1, e1, f1, g1, h1] = h
  // 열 우선(column-major): x' = (a x + b y + c) / (g x + h y + 1)
  return `matrix3d(${[a1, d1, 0, g1, b1, e1, 0, h1, 0, 0, 1, 0, c1, f1, 0, 1].map((n) => +n.toFixed(9)).join(',')})`
}

// ── 종이 없는 책상 — 넘어온 페이지의 바탕 ──────────────────────────
// 3D 책상과 페이지 바탕은 같은 오크 사진이라도 조명 · 축척 · 색이 달라, 겹쳐 바꾸면 「다른 그림으로 바뀌는」 순간이 보인다.
// 그래서 넘어가기 직전 종이만 숨긴 3D 화면을 한 장 더 찍어, 그 페이지에 있는 동안 바탕으로 그대로 깐다 — 배경은 한 픽셀도
// 바뀌지 않고 같은 자리의 종이만 사진 → 실물로 스민다. 다른 길 · 낮밤 · 창 크기가 바뀌면(더는 맞지 않으니) 원래 바탕으로 천천히 돌아간다.
const BG_ID = 'desk-handoff-bg'
let bgCleanup: (() => void) | null = null

export function holdBackdrop(node: HTMLElement, pathname: string) {
  dropBackdrop(true)
  node.id = BG_ID
  node.dataset.path = pathname
  node.setAttribute('aria-hidden', 'true')
  Object.assign(node.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', zIndex: '-1', pointerEvents: 'none' })
  document.body.appendChild(node)
  const w0 = window.innerWidth
  const h0 = window.innerHeight
  const onResize = () => {
    if (Math.abs(window.innerWidth - w0) > 2 || Math.abs(window.innerHeight - h0) > 2) dropBackdrop()
  }
  const mo = new MutationObserver(() => dropBackdrop())
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  window.addEventListener('resize', onResize)
  bgCleanup = () => {
    mo.disconnect()
    window.removeEventListener('resize', onResize)
  }
}

function dropBackdrop(now = false) {
  bgCleanup?.()
  bgCleanup = null
  const el = document.getElementById(BG_ID)
  if (!el || el.dataset.leaving) return
  el.dataset.leaving = '1'
  if (now || matchMedia('(prefers-reduced-motion: reduce)').matches) return el.remove()
  el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: EASE.standard, fill: 'forwards' }).finished.then(
    () => el.remove(),
    () => el.remove(),
  )
}

/** 길이 바뀌었다 — 그 바탕을 찍은 페이지가 아니면 걷는다 */
export function syncBackdrop(pathname: string) {
  const el = document.getElementById(BG_ID)
  if (el && el.dataset.path !== pathname) dropBackdrop()
}
