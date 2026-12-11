// x-boule 포인터 입력 — ctx.container 위 레이캐스트로 kill 스위치 / 승인 대상(사람 노드 · latch 에이전트)을 집는다.
// 무엇을 할지는 runtime 이 정한다(여기선 판정 · 커서 · 리스너 수명만).

import type * as THREE from 'three'
import type { ThreeContext } from '../_host/three/types'

export type Pick = 'kill' | 'approve'

export interface InputHandlers {
  onPick(what: Pick): void
  /** 호버 대상이 지금 누를 수 있는지(커서 표시용) */
  canPick(what: Pick): boolean
  onHover(what: Pick | null): void
}

export function attachInput(ctx: ThreeContext, kill: THREE.Object3D, approve: THREE.Object3D[], h: InputHandlers) {
  const { THREE: T, container, camera } = ctx
  const ray = new T.Raycaster()
  const ndc = new T.Vector2()
  const targets = [kill, ...approve]
  const pick = (ev: PointerEvent): Pick | null => {
    const r = container.getBoundingClientRect()
    ndc.set(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera)
    const hit = ray.intersectObjects(targets, false)[0]
    if (!hit) return null
    return hit.object === kill ? 'kill' : 'approve'
  }
  const onDown = (ev: PointerEvent) => {
    const what = pick(ev)
    if (what) h.onPick(what)
  }
  const onMove = (ev: PointerEvent) => {
    const what = pick(ev)
    const live = what !== null && h.canPick(what) ? what : null
    h.onHover(live)
    container.style.cursor = live ? 'pointer' : ''
  }
  const onLeave = () => {
    h.onHover(null)
    container.style.cursor = ''
  }
  container.addEventListener('pointerdown', onDown)
  container.addEventListener('pointermove', onMove)
  container.addEventListener('pointerleave', onLeave)
  return () => {
    container.removeEventListener('pointerdown', onDown)
    container.removeEventListener('pointermove', onMove)
    container.removeEventListener('pointerleave', onLeave)
    container.style.cursor = ''
  }
}
