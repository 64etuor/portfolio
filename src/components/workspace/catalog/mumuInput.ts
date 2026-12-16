import { createSwitchSound } from './mumuSwitch'
import * as T from 'three'
import type { mumuExterior } from './mumuExterior'
import { createOled } from './mumuOled'

export function mumuInput(canvas: HTMLCanvasElement, camera: T.Camera, model: ReturnType<typeof mumuExterior>, draw: (geometryChanged: boolean) => void) {
  const { body, keys, tilt, welcome } = model
  type Key = (typeof keys)[number]
  const oled = createOled(welcome)
  const sound = createSwitchSound()
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const ray = new T.Raycaster()
  const point = new T.Vector2()
  function pick(e: PointerEvent) {
    const r = canvas.getBoundingClientRect()
    point.set((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height)
    ray.setFromCamera(point, camera)
    const parent = ray.intersectObject(body)[0]?.object.parent
    return keys.find((k) => k.cap === parent)
  }
  let down: { id: number; x: number; y: number; key: Key } | null = null
  let current = 60,
    target = 60,
    from = 60,
    began = 0
  let frame = 0,
    last = 0
  const release = new Map<Key, number>()
  function schedule() {
    if (!frame) frame = requestAnimationFrame(tick)
  }
  function tick(now: number) {
    frame = 0
    const reduced = motion.matches
    const progress = reduced ? 1 : T.MathUtils.clamp((now - began) / 460, 0, 1)
    let geometryChanged = current !== target
    current = T.MathUtils.lerp(from, target, progress * progress * (3 - 2 * progress))
    tilt(current)
    let moving = current !== target
    const dt = Math.min(32, now - last)
    last = now
    keys.forEach((key) => {
      const { cap, travel } = key
      const releasing = (release.get(key) ?? 0) > now
      const held = down?.key === key || releasing
      const end = held ? -travel : 0
      const z = reduced ? end : T.MathUtils.damp(cap.position.z, end, held ? 38 : 24, dt / 1000)
      if (cap.position.z !== end) geometryChanged = true
      cap.position.z = Math.abs(z - end) < 0.002 ? end : z
      if (cap.position.z !== end || releasing) moving = true
    })
    const live = oled.paint(now, reduced)
    draw(geometryChanged)
    if (moving || live) schedule()
  }
  function activate(key: Key) {
    void sound.play(key.id)
    release.set(key, performance.now() + 100)
    canvas.dataset.display = oled.activate(key.id)
    schedule()
  }
  function press(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) {
      cancel()
      return
    }
    const key = pick(e)
    if (!key) return
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, key }
    schedule()
  }
  function cancel() {
    down = null
    schedule()
  }
  function move(e: PointerEvent) {
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) cancel()
    if (!e.buttons && e.pointerType === 'mouse') canvas.style.cursor = pick(e) ? 'pointer' : ''
  }
  function up(e: PointerEvent) {
    if (down?.id !== e.pointerId) return
    if (Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 6) activate(down.key)
    cancel()
  }
  function keyboard(e: KeyboardEvent) {
    if (!e.repeat && /^[1-9]$/.test(e.key)) activate(keys[Number(e.key) - 1])
  }
  canvas.addEventListener('keydown', keyboard)
  canvas.addEventListener('pointerdown', press)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', cancel)
  return {
    angle(value: number) {
      from = current
      target = value
      began = performance.now()
      schedule()
    },
    dispose() {
      cancelAnimationFrame(frame)
      oled.texture.dispose()
      sound.dispose()
      canvas.removeEventListener('keydown', keyboard)
      canvas.removeEventListener('pointerdown', press)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', cancel)
    },
  }
}
