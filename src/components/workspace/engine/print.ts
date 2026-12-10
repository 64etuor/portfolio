// 이력서 출력 — 처음 이력서로 갈 때 한 번, 프린터에서 뽑혀 나와 책상에 앉는다.
import * as THREE from 'three'
import type { ZoneId } from '../room'
import { PRINT_HOLD } from '../room/paper'
import { PRINT_S } from './constants'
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
      const k0 = room.printer.k
      printT += dt
      room.printer.set(Math.max(0, printT / PRINT_S))
      ctx.shadowsDirty = true
      // 출력이 다 끝나 받침에 놓인 뒤, 들려 더미 위로 옮겨 가기 시작하는 그때 카메라도 함께 다가간다 —
      // 종이가 더미에 얹히는 순간 화면을 꽉 채우며 도착한다(합쳐짐 · 줌이 한 움직임)
      if (k0 < PRINT_HOLD && room.printer.k >= PRINT_HOLD && ctx.zone === 'paper' && !ctx.arrived) {
        const left = (1 - PRINT_HOLD) * PRINT_S
        // 전체 화면 페이지가 종이를 그릴 바로 그 자리로 — 얹히는 순간 페이지로 이음매 없이 이어진다
        cam.flyTo(
          () => cam.pagePose('paper'),
          left,
          () => arrive('paper'),
          true,
        )
      }
      if (room.printer.k >= 1) printing = false
      return true
    },
  }
}
