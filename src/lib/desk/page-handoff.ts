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
 * 스크롤 자리 그대로, 캔버스는 그림까지 옮기고, iframe · 영상은 뺀다(다시 불러오지 않게). 작업실이 다 서면 releaseHandoff 로 걷힌다.
 */
export function freezePage() {
  const node = document.createElement('div')
  node.style.overflow = 'hidden'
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
  // 작업실은 3D 를 세우는 데 더 걸린다(느린 기기) — 그 사이 빈 바탕이 보이느니 페이지를 조금 더 붙잡는다
  holdHandoff(node, 'shot', getComputedStyle(document.body).backgroundColor, 9000)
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
