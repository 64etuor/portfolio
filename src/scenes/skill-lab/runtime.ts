// 장면마다 렌즈와 동작을 따로 두되 조명, 재생 시계와 제어는 기존 Three 호스트가 관리한다.
import { roomEnvironment } from '../_host/three/env'
import type { ThreeContext, ThreeSetupResult } from '../_host/three/types'
import { setData, setStyle, setText } from '../_host/three/helpers'
import { sfx } from '@/lib/sfx'
import { studio, type Director } from './build'
import { lenses } from './data'
import { phase, TIMELINE } from './timeline'
import type { LabId } from './copy'
import { applications } from './applications'
import { operations } from './operations'
import { research } from './research'
import { analytics } from './analytics'
import { factory } from './factory'
import { systems } from './systems'
import { interfaces } from './interfaces'
import { planning } from './planning'

const directors: Record<LabId, Director> = { ...applications, ...operations, ...research, ...analytics, ...factory, ...systems, ...interfaces, ...planning }
const sounds = ['beep', 'cut', 'chime'] as const
export async function setup(ctx: ThreeContext, id: LabId, words: string[]): Promise<ThreeSetupResult> {
  const { scene, camera, container, size } = ctx
  const env = await roomEnvironment(ctx)
  scene.environment = env.texture
  scene.environmentIntensity = 0.32
  const kit = studio(ctx),
    direct = directors[id](kit, words)
  const lens = lenses[id]
  const root = container.parentElement
  const buttons = Array.from(root?.querySelectorAll<HTMLButtonElement>('button') ?? [])
  const readout = root?.querySelector<HTMLElement>('output')
  const rail = root?.querySelector<HTMLElement>('[data-rail]')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let fixed: number | null = null,
    last = -1,
    audio = false,
    clock = 0,
    offset = 0
  function update(now: number) {
    clock = now
    const f = phase(fixed ?? (reduced.matches ? TIMELINE.settle : now - offset))
    const value = direct(f)
    kit.ticks.forEach((tick) => tick(f))
    const close = id === 'spatial-ui' ? f.b : 0
    const yaw = (lens.yaw + 0.15 * f.turn) * (1 - close)
    const elevation = lens.pitch + 0.05 * f.pulse - 0.28 * close
    const distance = (lens.distance - 0.68 * f.a + 0.28 * f.pulse - 6.5 * close) * Math.max(1, (1.52 * size.h) / size.w)
    const y = (lens.height ?? 1.03) + 0.55 * close
    const radius = distance * Math.cos(elevation)
    camera.position.set(Math.sin(yaw) * radius, y + Math.sin(elevation) * distance, Math.cos(yaw) * radius)
    camera.lookAt(0, y, 0)
    if (last !== f.step) {
      if (audio) sfx.play(sounds[f.step])
      last = f.step
    }
    setText(readout, value)
    setStyle(rail, 'transform', 'scaleX(' + (f.t / TIMELINE.period).toFixed(4) + ')')
    buttons.forEach((btn, i) => setData(btn, 'current', i === f.step ? '1' : '0'))
  }
  const handlers = buttons.map((btn, i) => {
    const select = () => {
      if (id === 'av-sync') {
        sfx.prime()
        audio = true
        last = -1
      }
      fixed = i < 3 ? i * TIMELINE.beat + 2.35 : null
      if (fixed === null) offset = clock
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)))
      update(clock)
      if (ctx.composer) ctx.composer.render(0)
      else ctx.renderer.render(scene, camera)
    }
    btn.addEventListener('click', select)
    btn.disabled = false
    return select
  })
  return {
    update,
    dispose() {
      env.dispose()
      buttons.forEach((btn, i) => btn.removeEventListener('click', handlers[i]))
    },
  }
}
