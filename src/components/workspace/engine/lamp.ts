// 스탠드: 고른 것 쪽으로 팔 전체가 움직여 비춘다.
// 포인터가 물건 · 창 · 책장 · 유리 키에 걸리면 받침이 그쪽으로 돌고, 팔이 펴지거나 접혀 손목이 그 앞으로 가고,
// 갓이 마지막에 겨눈다. 각 관절은 무게가 다른 스프링이라 받침 → 팔 → 갓 순으로 살짝 늦게 따라온다.
// 빛은 좁고 밝아진다(낮엔 그때만 켜진다).
import * as THREE from 'three'
import { dampK, Spring } from '../anim'
import type { Ctx } from './ctx'
import type { Lights } from './lighting'
import type { HoverTarget } from '.'

export function createLamp(ctx: Ctx, lights: Lights) {
  const { opts, room } = ctx
  const { lamp } = lights
  const book = room.shelf.book
  const rig = room.lampRig
  const head = rig.head
  const restAim = room.lampTarget.position.clone()
  const aimGoal = new THREE.Vector3()
  const aimQ = new THREE.Quaternion()
  const parentQ = new THREE.Quaternion()
  const headW = new THREE.Vector3()
  const dirL = new THREE.Vector3()
  const localT = new THREE.Vector3()
  const DOWN = new THREE.Vector3(0, -1, 0)
  const spotK = new Spring(0, 90, 0.8)
  /** 비추던 빛을 놓는 빠르기 — 평소(포인터가 떠남)는 금방, 다가가 다 왔을 때는 넓게 퍼지며 천천히 */
  const SPOT_SNAP = 90
  const SPOT_SETTLE = 7
  // 받침(무겁다) · 팔 · 높이 — 겨냥점에서 손목 자리를 정한다
  const yawS = new Spring(0, 34, 0.82)
  const reachS = new Spring(0, 42, 0.78)
  const liftS = new Spring(0, 42, 0.78)
  function armGoal(target: THREE.Vector3) {
    rig.root.updateWorldMatrix(true, false)
    localT.copy(target)
    rig.root.worldToLocal(localT)
    const R = Math.hypot(localT.x, localT.z)
    let yaw = Math.atan2(-localT.z, localT.x)
    // 가장 가까운 쪽으로 돈다(한 바퀴 돌아가지 않게)
    while (yaw - yawS.x > Math.PI) yaw -= Math.PI * 2
    while (yaw - yawS.x < -Math.PI) yaw += Math.PI * 2
    const dy = localT.y - rig.shoulderY
    yawS.target = yaw
    // 멀리 있는 것은 팔을 뻗고, 벽 높은 곳은 손목을 들어 올린다
    reachS.target = THREE.MathUtils.clamp(R * 0.45, 12, 38)
    liftS.target = THREE.MathUtils.clamp(38 + dy * 0.3, 28, 50)
  }
  function aimHead(target: THREE.Vector3) {
    rig.root.updateMatrixWorld(true)
    head.getWorldPosition(headW)
    head.parent!.getWorldQuaternion(parentQ).invert()
    dirL.subVectors(target, headW).normalize().applyQuaternion(parentQ)
    aimQ.setFromUnitVectors(DOWN, dirL)
  }
  // 첫 자세: 쉬는 겨냥점(책상 앞 종이 쪽)
  armGoal(restAim)
  yawS.x = yawS.target
  reachS.x = reachS.target
  liftS.x = liftS.target
  rig.pose(yawS.x, reachS.x, liftS.x)
  aimHead(restAim)
  head.quaternion.copy(aimQ)
  rig.root.updateMatrixWorld(true)
  room.lampHead.getWorldPosition(lamp.position)
  function aimPoint(t: HoverTarget, out: THREE.Vector3) {
    if (t === 'window') return out.copy(ctx.windowTop).setY(ctx.windowTop.y - 40)
    if (t === 'poem') return out.copy(room.poem.tagAt)
    if (t === 'note') return out.copy(room.note.aimAt)
    if (t === 'mumu') return out.copy(room.mumu.tagAt)
    if (t === 'organizer') return out.copy(room.organizer.tagAt)
    if (t === 'p1s') return out.copy(room.catalog.printerAt).setY(92)
    if (t === 'shelf') return book.getWorldPosition(out)
    if (t === 'flag') return room.flag.aimAt(out)
    if (t === 'music') return room.turntable.disc.getWorldPosition(out)
    if (t === 'phone') return out.copy(room.phone.aimAt)
    if (t === 'card') return out.copy(room.card.aimAt)
    const s = room.surfaces[t]
    s.anchor.updateWorldMatrix(true, false)
    return out.setFromMatrixPosition(s.anchor.matrixWorld)
  }

  return {
    step(dt: number) {
      // 누른 것으로 날아가는 동안은 그것을 계속 비춘다 — 다 오면(페이지 · 판독면 · 옆 화면이 켜진다) 팔은 그 자리에 둔 채
      // 빛만 넓게 퍼지며 스러지고, 둘러보기로 물러나면 그제야 쉬는 자리로 돌아간다
      const flying = ctx.zone ? (ctx.arrived ? null : ctx.zone) : ctx.focusing
      const settled = !flying && (ctx.zone !== null || ctx.held)
      const t = flying ?? (settled ? null : (ctx.highlighted ?? ctx.hover))
      spotK.target = t ? 1 : 0
      spotK.stiffness = settled ? SPOT_SETTLE : SPOT_SNAP
      spotK.zeta = settled ? 1 : 0.8
      let moved = spotK.step(dt, opts.reducedMotion)
      if (t) aimPoint(t, aimGoal)
      else if (!settled) aimGoal.copy(restAim)
      armGoal(aimGoal)
      const armMoved = [yawS.step(dt, opts.reducedMotion), reachS.step(dt, opts.reducedMotion), liftS.step(dt, opts.reducedMotion)].some(Boolean)
      if (armMoved) {
        rig.pose(yawS.x, reachS.x, liftS.x)
        moved = true
      }
      // 빛의 겨냥점은 팔보다 조금 빨리, 갓은 손목이 자리 잡는 동안 따라 돈다
      const k = opts.reducedMotion ? 1 : dampK(6, dt)
      if (room.lampTarget.position.distanceToSquared(aimGoal) > 0.01) {
        room.lampTarget.position.lerp(aimGoal, k)
        room.lampTarget.updateMatrixWorld()
        moved = true
      }
      if (moved) {
        aimHead(room.lampTarget.position)
        const kh = opts.reducedMotion ? 1 : dampK(9, dt)
        head.quaternion.slerp(aimQ, kh)
      } else {
        aimHead(room.lampTarget.position)
        if (head.quaternion.angleTo(aimQ) > 1e-4) {
          head.quaternion.slerp(aimQ, opts.reducedMotion ? 1 : dampK(9, dt))
          moved = true
        }
      }
      if (moved) {
        rig.root.updateMatrixWorld(true)
        room.lampHead.getWorldPosition(lamp.position)
        ctx.shadowsDirty = true
      }
      const s = spotK.x
      lamp.intensity = lights.lampBase + (9 - 4.5 * lights.nightE) * s
      // 꺼진 스탠드(낮)는 그림자를 다시 구울 때 제 몫(2048² 한 장)을 건너뛴다 — castShadow 를 끄면 셰이더가 다시 엮여 멈칫하니 굽기만 쉰다.
      // 다시 켜지는 순간엔 꺼져 있던 동안의 움직임이 남지 않게 한 번 굽는다.
      // 단, 그림자 지도가 한 번은 만들어져 있어야 한다 — 없으면 그림자를 받는 재질이 빈 깊이 텍스처를 읽어 그리기가 통째로 실패한다(벽 · 책상이 사라짐)
      const lit = lamp.intensity > 1e-3 || !lamp.shadow.map
      if (lit !== lamp.shadow.autoUpdate) {
        lamp.shadow.autoUpdate = lit
        if (lit) ctx.shadowsDirty = true
      }
      lamp.angle = 0.78 - 0.36 * s
      lamp.penumbra = 0.7 - 0.2 * s
      room.bulb.emissiveIntensity = Math.max(lights.bulbBase, 2.6 * s)
      return moved
    },
  }
}
