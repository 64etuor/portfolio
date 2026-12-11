'use client'

// 낮밤 · 언어를 바꿀 때 페이지 전체를 한 장의 사진처럼 스미게 넘긴다(View Transitions 의 루트 교차 페이드).
// CSS 전환으로는 못 넘기는 것까지 — 캔버스에 그린 글자 · 섞기 모드 · 그라디언트 · SVG 글자 — 한 번에 부드럽게 넘어간다.
// 작업실(/)은 빼고(방의 빛이 따로 2.2s 동안 바뀌고, 3D 를 사진으로 굳히면 그동안 멈춘다), 움직임 줄이기면 쓰지 않는다.

export type SnapshotKind = 'theme' | 'locale'

/** 바뀌는 동안 새 장면을 기다리는 몫 — 다시 마운트되는 장면들이 준비됐다고 알릴 때까지(최대 SETTLE_MAX_MS) */
const SETTLE_MAX_MS = 1200
const settling = new Set<Promise<void>>()

/** 장면 호스트가 다시 마운트할 때 — 준비되면 resolve 를 부른다 */
export function holdSnapshot(): () => void {
  let done!: () => void
  const p = new Promise<void>((r) => (done = r))
  settling.add(p)
  void p.then(() => settling.delete(p))
  return done
}

export function canSnapshotFade(): boolean {
  if (typeof document === 'undefined' || !('startViewTransition' in document)) return false
  if (window.location.pathname === '/' || document.hidden) return false
  return !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** update 를 사진 교차 페이드로 감싼다 — 못 쓰면 false(부른 쪽이 원래 방식으로) */
export function snapshotFade(kind: SnapshotKind, update: () => void): boolean {
  if (!canSnapshotFade()) return false
  const root = document.documentElement
  root.dataset.vt = kind
  const vt = document.startViewTransition(async () => {
    update()
    // React 가 새 글을 그리고(마이크로태스크), 다시 마운트되는 장면이 준비될 때까지 — 다음 사진은 그 뒤에 찍힌다
    await new Promise((r) => setTimeout(r, 0))
    if (settling.size) await Promise.race([Promise.all([...settling]), new Promise((r) => setTimeout(r, SETTLE_MAX_MS))])
  })
  vt.finished.finally(() => {
    if (root.dataset.vt === kind) delete root.dataset.vt
  })
  return true
}
