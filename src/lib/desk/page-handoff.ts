// 작업실 → 페이지로 넘어가는 이음매. 작업실의 마지막 화면(또는 덮개)을 body 에 얹어 둔 채 길을 바꾸고,
// 새 페이지가 그 밑에서 다 그려지면(글꼴까지) 얹은 것을 천천히 걷는다 — 단색 화면이 번쩍 끼지 않는다.

import { DUR, EASE } from '@/lib/motion'

const ID = 'desk-handoff'
/** 'shot' = 작업실 화면 그대로(물건이 같은 자리에 있다) · 'veil' = 덮개 색 */
export type HandoffKind = 'shot' | 'veil'

export function holdHandoff(node: HTMLElement, kind: HandoffKind, background: string) {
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
  window.setTimeout(() => releaseHandoff(), 4000)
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
