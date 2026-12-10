// 입력 — 포인터 아래의 물건 · 유리 키 고르기, 누르기 · 끌어 돌리기, 컴퓨터 턱의 다이얼.
import * as THREE from 'three'
import { isZoneId } from '@/lib/desk/zones'
import type { ZoneId } from '../room'
import type { KnobId } from '../knobs'
import { ORBIT_PITCH, ORBIT_YAW } from './constants'
import type { Cam } from './camera'
import type { Ctx } from './ctx'
import type { HoverTarget } from '.'

export function createInput(ctx: Ctx, cam: Cam, pullBook: () => void) {
  const { opts, room, deck, camera, canvas, cssHost } = ctx
  const { parallaxGoal, orbitGoal } = cam

  /** 조상까지 다 보이는가(숨은 것은 맞히지 않는다) */
  const shown = (o: THREE.Object3D | null): boolean => {
    for (let x = o; x; x = x.parent) if (!x.visible) return false
    return true
  }
  const raycaster = new THREE.Raycaster()
  const ndc = new THREE.Vector2(9, 9)
  const pickables: THREE.Object3D[] = []
  room.root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh && o.userData.zone) pickables.push(o)
  })
  for (const o of [...room.windowPick, ...room.shelf.pick, ...room.flag.pick, ...room.stack.pick]) o.traverse((x) => (x as THREE.Mesh).isMesh && pickables.push(x))
  /** 포인터 아래 유리 키(판 위, 따로) */
  let deckHover: string | null = null
  let downAt: { x: number; y: number; hit: string | null } | null = null
  /** 끌기 — 8px 넘게 움직이면 누름이 아니라 방 돌리기 */
  let drag: { x: number; y: number; ox: number; oy: number; on: boolean } | null = null
  /** 'deck:<id>' · 'window' · 영역 id */
  function pick(): string | null {
    raycaster.setFromCamera(ndc, camera)
    const key = deck.pick(raycaster)
    if (key) return `deck:${key}`
    // 숨은 것(아직 프린터 속의 종이)은 맞히지 않는다
    const hit = raycaster.intersectObjects(pickables, false).find((h) => shown(h.object))
    if (!hit) return null
    if (hit.object.userData.action === 'daynight') return 'window'
    if (hit.object.userData.action === 'shelf') return 'shelf'
    if (hit.object.userData.action === 'flag') return 'flag'
    if (hit.object.userData.action === 'stack') return 'stack'
    return (hit.object.userData.zone as ZoneId | undefined) ?? null
  }
  function setNdc(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    if (e.pointerType === 'mouse') {
      parallaxGoal.copy(ndc)
      deck.setPointer(ndc.x, ndc.y)
    }
  }
  function syncLit() {
    // 메뉴 포커스 > 포인터가 올라간 물건 > 지금 다가가 있는 물건 — 그 키에 불이 든다
    deck.setLit(ctx.highlighted ?? (isZoneId(ctx.hover) ? ctx.hover : null) ?? ctx.zone)
    ctx.dirty = true
  }
  function setHoverHit(h: string | null) {
    const key = h?.startsWith('deck:') ? h.slice(5) : null
    const target: HoverTarget | null = key ? (isZoneId(key) ? key : null) : (h as HoverTarget | null)
    if (key !== deckHover) {
      deckHover = key
      deck.setHover(key)
    }
    canvas.style.cursor = h ? 'pointer' : ''
    if (target !== ctx.hover) {
      ctx.hover = target
      opts.onHover?.(target)
    }
    syncLit()
  }
  const onMove = (e: PointerEvent) => {
    setNdc(e)
    if (ctx.zone) return
    if (drag) {
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (!drag.on && Math.hypot(dx, dy) > 8) {
        drag.on = true
        deck.press(null)
        setHoverHit(null)
        try {
          canvas.setPointerCapture(e.pointerId)
        } catch {}
      }
      if (drag.on) {
        // 끄는 쪽으로 방이 따라 돈다(손으로 미는 느낌) — 화면 폭 하나를 끌면 가로 끝까지
        const k = (Math.PI * 0.55) / Math.max(600, ctx.vw)
        orbitGoal.x = THREE.MathUtils.clamp(drag.ox - dx * k, -ORBIT_YAW, ORBIT_YAW)
        orbitGoal.y = THREE.MathUtils.clamp(drag.oy - dy * k * 0.6, -ORBIT_PITCH, ORBIT_PITCH)
        canvas.style.cursor = 'grabbing'
        ctx.dirty = true
        return
      }
    }
    // 키를 누르고 있는 동안은 그 키에 빛을 둔다 — 눌려 가라앉은 키는 광선이 비껴가 호버가 풀려 버린다
    if (downAt?.hit?.startsWith('deck:')) return
    setHoverHit(pick())
  }
  const onDown = (e: PointerEvent) => {
    setNdc(e)
    const hit = ctx.zone ? null : pick()
    downAt = { x: e.clientX, y: e.clientY, hit }
    if (!ctx.zone && !cam.flying && e.button === 0 && !hit?.startsWith('deck:')) drag = { x: e.clientX, y: e.clientY, ox: orbitGoal.x, oy: orbitGoal.y, on: false }
    if (hit?.startsWith('deck:')) deck.press(hit.slice(5))
  }
  const onUp = (e: PointerEvent) => {
    setNdc(e)
    const d = downAt
    downAt = null
    deck.press(null)
    const dragged = drag?.on
    drag = null
    if (dragged) {
      try {
        canvas.releasePointerCapture(e.pointerId)
      } catch {}
      setHoverHit(ctx.zone ? null : pick())
      return
    }
    // 다가가 선 동안엔 방의 물건을 누르지 않는다 — 단 이력서 옆 전체 이력서 더미는 그 자리에서 집는다
    if (!d || !d.hit || (ctx.zone && d.hit !== 'stack')) return
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return
    if (pick() !== d.hit) return
    if (d.hit === 'window') opts.onDayNight?.()
    else if (d.hit === 'shelf') {
      opts.onShelf?.()
      pullBook()
    } else if (d.hit === 'flag') opts.onFlag?.()
    else if (d.hit === 'stack') opts.onStack?.()
    else if (d.hit.startsWith('deck:')) {
      const id = d.hit.slice(5)
      if (isZoneId(id)) opts.onSelect?.(id)
      else opts.onDeck?.(id)
    } else if (isZoneId(d.hit)) opts.onSelect?.(d.hit)
  }
  const onLeave = () => {
    if (drag?.on) return
    drag = null
    ndc.set(9, 9)
    parallaxGoal.set(0, 0)
    deck.setPointer(0, 0)
    deck.press(null)
    setHoverHit(null)
  }
  // 컴퓨터 앞에 서 있으면 캔버스는 포인터를 놓는다(iframe 이 받도록) — 그때 턱의 다이얼은 뒤의 무대 층에서 직접 맞힌다
  const knobHit = (e: PointerEvent | MouseEvent): KnobId | null => {
    if (ctx.zone !== 'computer' || !ctx.arrived) return null
    const r = canvas.getBoundingClientRect()
    ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
    raycaster.setFromCamera(ndc, camera)
    const hit = raycaster.intersectObjects(room.knobs.pick, false)[0]
    return (hit?.object.userData.knob as KnobId | undefined) ?? null
  }
  let knobHover: KnobId | null = null
  const onStageMove = (e: PointerEvent) => {
    const k = knobHit(e)
    if (k === knobHover) return
    knobHover = k
    cssHost.style.cursor = k ? 'pointer' : ''
    room.knobs.setHover(k)
  }
  const onStageClick = (e: MouseEvent) => {
    const k = knobHit(e)
    if (!k) return
    // 무대를 누르면 물러나는 동작(Workspace)까지 가지 않게
    e.stopPropagation()
    room.knobs.press(k)
    opts.onKnob?.(k)
  }
  cssHost.addEventListener('pointermove', onStageMove)
  cssHost.addEventListener('click', onStageClick)
  canvas.addEventListener('pointermove', onMove)
  canvas.addEventListener('pointerdown', onDown)
  canvas.addEventListener('pointerup', onUp)
  canvas.addEventListener('pointerleave', onLeave)

  return {
    syncLit,
    setHoverHit,
    /** 포인터로 방을 누른 채(끌기 시작 전 포함) */
    hasDrag: () => drag !== null,
    dispose() {
      cssHost.removeEventListener('pointermove', onStageMove)
      cssHost.removeEventListener('click', onStageClick)
      canvas.removeEventListener('pointermove', onMove)
      canvas.removeEventListener('pointerdown', onDown)
      canvas.removeEventListener('pointerup', onUp)
      canvas.removeEventListener('pointerleave', onLeave)
    },
  }
}
