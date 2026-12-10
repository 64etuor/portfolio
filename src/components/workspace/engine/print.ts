// 이력서 출력 — 처음 이력서로 갈 때 한 번, 프린터에서 뽑혀 나와 책상에 앉는다.
import * as THREE from 'three'
import type { ZoneId } from '../room'
import { FLY_S, PRINT_ARRIVE_DELAY_MS, PRINT_S } from './constants'
import type { Cam } from './camera'
import type { Ctx, Pose } from './ctx'

export function createPrint(ctx: Ctx, cam: Cam, arrive: (z: ZoneId) => void) {
  const { opts, room } = ctx
  let printing = false
  let printT = 0

  return {
    /** 출력을 지켜보는 자리 — 프린터와 종이가 앉을 자리를 함께 내려다본다 */
    watchPose(): Pose {
      const target = new THREE.Vector3(32, 77, 34)
      const dir = new THREE.Vector3(0, 0.95, 1).normalize()
      const d = 92 * Math.max(1, 16 / 9 / (ctx.vw / ctx.vh))
      return cam.lookPose(target.clone().addScaledVector(dir, d), target, new THREE.Vector3(0, 1, 0))
    },
    start() {
      if (room.printer.k >= 1 || printing) return
      if (opts.reducedMotion) {
        room.printer.set(1)
        return
      }
      printing = true
      // 카메라가 프린터 앞에 거의 다다랐을 즈음 첫 장이 밀려 나오기 시작한다
      printT = -0.75
    },
    step(dt: number) {
      if (!printing) return false
      printT += dt
      room.printer.set(Math.max(0, printT / PRINT_S))
      ctx.shadowsDirty = true
      if (room.printer.k >= 1) {
        printing = false
        // 다 앉았다 — 이제 종이 앞으로 다가가 페이지를 켠다
        if (ctx.zone === 'paper')
          window.setTimeout(
            () =>
              ctx.zone === 'paper' &&
              !ctx.arrived &&
              cam.flyTo(
                () => cam.zonePose('paper'),
                FLY_S.printArrive,
                () => arrive('paper'),
              ),
            PRINT_ARRIVE_DELAY_MS,
          )
      }
      return true
    },
  }
}
