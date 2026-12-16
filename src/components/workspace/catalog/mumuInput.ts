import type { Assistant } from './mumuAssistant'
import { pages, resolveKey, type DeckPage } from './mumuKeys'
import { createSwitchSound } from './mumuSwitch'
import * as T from 'three'
import type { mumuExterior } from './mumuExterior'
import { createOled } from './mumuOled'

export function mumuInput(
  canvas: HTMLCanvasElement,
  camera: T.Camera,
  model: ReturnType<typeof mumuExterior>,
  ko: boolean,
  onPage: (page: DeckPage) => void,
  draw: (geometryChanged: boolean) => void,
) {
  const { body, keys, tilt } = model
  type Key = (typeof keys)[number]
  const oled = createOled(model, ko)
  const sound = createSwitchSound()
  let assistant: Assistant = 'ChatGPT'
  const motion = matchMedia('(prefers-reduced-motion: reduce)')
  const ray = new T.Raycaster()
  const point = new T.Vector2()
  const knobCenter = new T.Vector3()
  function pick(e: PointerEvent | WheelEvent) {
    const r = canvas.getBoundingClientRect()
    point.set((2 * (e.clientX - r.left)) / r.width - 1, 1 - (2 * (e.clientY - r.top)) / r.height)
    ray.setFromCamera(point, camera)
    const parent = ray.intersectObject(body)[0]?.object.parent
    const key = keys.find((k) => k.cap === parent)
    if (key) return key
    // 작은 노브 주변에 여유를 주되 다른 키의 직접 적중을 우선한다.
    const center = dial.localToWorld(knobCenter.set(0, 0, 1.4)).project(camera)
    if (Math.hypot(((point.x - center.x) * r.width) / 2, ((point.y - center.y) * r.height) / 2) < 30) return knob
  }
  let down: { id: number; x: number; y: number; key: Key } | null = null
  const knob = keys.find((k) => k.id === 'volume')!
  const dial = knob.cap
  let rotation = 0
  let turned = false
  let timer = 0
  let lastWheel = -Infinity
  function sync() {
    canvas.dataset.display = oled.display
    canvas.dataset.page = oled.page
    schedule()
  }
  function turn(direction: number) {
    rotation -= (direction * Math.PI * 2) / pages.length
    canvas.removeAttribute('title')
    oled.turn(direction)
    onPage(oled.page)
    sync()
  }
  let current = 60,
    target = 60,
    from = 60,
    began = 0
  let frame = 0,
    last = 0
  const release = new Map<Key, number>()
  function schedule() {
    clearTimeout(timer)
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
    if (dial.rotation.z !== rotation) {
      geometryChanged = true
      const next = T.MathUtils.damp(dial.rotation.z, rotation, 18, dt / 1000)
      dial.rotation.z = reduced || Math.abs(next - rotation) < 0.002 ? rotation : next
      moving ||= dial.rotation.z !== rotation
    }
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
    const delay = oled.paint(now, reduced, assistant)
    if (canvas.dataset.display !== oled.display) canvas.dataset.display = oled.display
    draw(geometryChanged)
    if (moving) schedule()
    else if (delay) timer = window.setTimeout(schedule, delay)
  }
  function activate(key: Key) {
    void sound.play(key.id)
    release.set(key, performance.now() + 100)
    const action = resolveKey(oled.page, key.id)
    oled.activate(action)
    sync()
  }
  function press(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0) {
      cancel()
      return
    }
    const key = pick(e)
    if (!key) return
    if (key.id === 'volume') {
      e.stopImmediatePropagation()
      canvas.setPointerCapture(e.pointerId)
      turned = false
    }
    down = { id: e.pointerId, x: e.clientX, y: e.clientY, key }
    schedule()
  }
  function cancel() {
    down = null
    schedule()
  }
  function wheel(e: WheelEvent) {
    if (!e.deltaY || pick(e)?.cap !== dial) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (e.timeStamp - lastWheel < 140) return
    lastWheel = e.timeStamp
    turn(Math.sign(e.deltaY))
  }
  function move(e: PointerEvent) {
    if (down?.key.cap === dial && down.id === e.pointerId) {
      const x = e.clientX - down.x,
        y = down.y - e.clientY
      const delta = Math.abs(x) > Math.abs(y) ? x : y
      if (Math.abs(delta) >= (turned ? 48 : 10)) {
        turn(Math.sign(delta))
        turned = true
        down.x = e.clientX
        down.y = e.clientY
      }
      return
    }
    if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) cancel()
    if (!e.buttons && e.pointerType === 'mouse') {
      const key = pick(e)
      canvas.style.cursor = key?.cap === dial ? 'ew-resize' : key ? 'pointer' : ''
      const title = key ? resolveKey(oled.page, key.id) : ''
      canvas.title = title === 'LISTENING' ? assistant : title
    }
  }
  function up(e: PointerEvent) {
    if (down?.id !== e.pointerId) return
    if (!(down.key === knob && turned) && Math.hypot(e.clientX - down.x, e.clientY - down.y) <= 6) activate(down.key)
    cancel()
  }
  function keyboard(e: KeyboardEvent) {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
      e.preventDefault()
      turn(e.key === 'ArrowLeft' ? -1 : 1)
    }
    if (!e.repeat && /^[1-9]$/.test(e.key)) activate(keys[Number(e.key) - 1])
  }
  sync()
  canvas.addEventListener('wheel', wheel, { capture: true, passive: false })
  canvas.addEventListener('keydown', keyboard)
  canvas.addEventListener('pointerdown', press, true)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerup', up)
  canvas.addEventListener('pointercancel', cancel)
  return {
    turn,
    refresh: schedule,
    choose: sound.choose,
    setAssistant(name: Assistant) {
      assistant = name
      model.setAssistant(name)
      canvas.dataset.assistant = name
      schedule()
    },
    angle(value: number) {
      from = current
      target = value
      began = performance.now()
      schedule()
    },
    dispose() {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      canvas.removeAttribute('title')
      canvas.removeAttribute('data-assistant')
      oled.dispose()
      canvas.removeEventListener('wheel', wheel, true)
      sound.dispose()
      canvas.removeEventListener('keydown', keyboard)
      canvas.removeEventListener('pointerdown', press, true)
      canvas.removeEventListener('pointermove', move)
      canvas.removeEventListener('pointerup', up)
      canvas.removeEventListener('pointercancel', cancel)
    },
  }
}
