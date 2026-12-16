// 데스크톱 화면, 다중 클라이언트, 시청각 타임라인과 중복 입력 검증.
import type { Object3D } from 'three'
import { mint, amber, blue, red, ink, steel, type Point } from './data'
import type { Director, Studio } from './build'

function display(k: Studio, parent: Object3D, pos: Point, title: string, color: string, status: string[]) {
  const { group, box, panel, cylinder } = k
  k.contact(parent, pos[0], pos[2], 3.7, 1.7, 0.04)
  const unit = group(parent, pos)
  box(unit, [0, 0.08, 0], [1.44, 0.13, 0.85], steel)
  box(unit, [0, 0.54, -0.13], [0.38, 1.04, 0.19], steel)
  box(unit, [0, 1.63, 0], [3.83, 2.46, 0.19], ink, 0, 0.09)
  box(unit, [0, 1.63, -0.04], [3.86, 2.49, 0.11], steel, 0, 0.06)
  cylinder(unit, [1.52, 0.46, 0.102], 0.021, 0.035, mint, 3).rotation.x = Math.PI / 2
  const screens = status.map((state, idx) =>
    panel(unit, [0, 1.65, 0.101], 3.63, 2.22, (c) => {
      c.fillStyle = '#071421'
      c.fillRect(0, 0, 768, 480)
      c.fillStyle = color
      c.font = '600 31px monospace'
      c.fillText(title, 42, 63)
      c.fillStyle = '#152f42'
      c.fillRect(40, 91, 688, 2)
      c.fillStyle = '#e0f2ff'
      c.font = '600 51px sans-serif'
      c.fillText(state, 42, 169, 674)
      if (status.length === 2) {
        for (let i = 0; i < 3; i++) {
          c.fillStyle = i === 1 ? '#214463' : '#112c3b'
          c.fillRect(40, 210 + i * 80, 688, 68)
          c.font = '600 30px monospace'
          c.fillStyle = '#accadc'
          c.fillText('WO–0' + (31 + i), 63, 256 + i * 80)
          c.fillStyle = i === 1 ? color : '#7795aa'
          c.fillText(status[i === 1 ? idx : 0], 467, 256 + i * 80)
        }
        return
      }
      for (let i = 0; i < 43; i++) {
        const v = 20 + Math.abs(Math.sin(i * 0.29 + idx) * Math.cos(i * 0.093 + idx)) * 146
        c.fillStyle = i < 26 + idx * 6 ? color : '#22465b'
        c.fillRect(42 + 16 * i, 394 - v, 10, v)
      }
      c.font = '24px monospace'
      c.fillStyle = '#9db9c8'
      c.fillText('01     02     03     04     05     06     07', 42, 445)
    }),
  )
  return { unit, sync: (step: number) => screens.forEach((screen, i) => (screen.visible = step === i)) }
}
function keyboard(k: Studio, parent: Object3D, z: number) {
  const keys = k.group(parent, [0, 0.12, z])
  k.box(keys, [0, 0, 0], [3, 0.16, 0.93], ink)
  for (let j = 0; j < 4; j++)
    for (let i = 0; i < 14; i++) k.box(keys, [(i - 6.5) * 0.207, 0.105, (j - 1.5) * 0.21], [0.182, 0.073, 0.178], i === 0 && j === 0 ? amber : steel, 0, 0.019)
  return keys
}
const workspace: Director = (k, w) => {
  const { group, box, cylinder, ring, orb, tag, line } = k
  const desk = group()
  box(desk, [0, -0.15, 0], [8.6, 0.34, 4.3], 0x885a3b, 0, 0.12)
  for (let i = 0; i < 9; i++) box(desk, [0, 0.021, -1.96 + i * 0.48], [8.45, 0.008, 0.013], 0x532e22)
  for (const x of [-3.55, 3.55]) box(desk, [x, -0.52, 0], [0.31, 0.64, 3.8], ink)
  const monitor = display(k, desk, [0, 0.04, -0.78], 'WORKSPACE / 03', '#53edd4', ['Portfolio', 'Focus · Monitor', 'Scene loaded'])
  keyboard(k, desk, 1.07)
  box(desk, [1.91, 0.135, 1.12], [0.45, 0.22, 0.69], steel, 0, 0.1)
  k.contact(desk, 2.89, 0.27, 1.5, 1.37, 0.034)
  const mug = group(desk, [2.89, 0, 0.27])
  cylinder(mug, [0, 0.49, 0], 0.43, 0.91, 0xe1c89e)
  cylinder(mug, [0, 0.956, 0], 0.386, 0.013, 0x271508)
  ring(mug, [0.43, 0.55, 0], 0.244, 0xe1c89e, 0.062, 0).rotation.x = 0
  for (let i = 0; i < 4; i++) box(desk, [-2.98, 0.12 + i * 0.21, 0.83], [1.48, 0.18, 1.87], [ink, steel, 0xaa481f, 0x37646b][i]).rotation.y = i * 0.12
  const lamp = group(desk, [-3.45, 0, -1.26])
  cylinder(lamp, [0, 0.09, 0], 0.52, 0.16, ink)
  line(
    lamp,
    [
      [0, 0, 0],
      [-0.48, 1.67, 0],
      [-0.39, 2.04, 0],
      [0.71, 2.79, 0],
    ],
    steel,
    0.057,
    0,
  )
  cylinder(lamp, [0.74, 2.64, 0], 0.48, 0.39, ink)
  cylinder(lamp, [0.74, 2.431, 0], 0.44, 0.036, amber, 3)
  const light = new k.T.PointLight(0xffaa58, 2.4, 4)
  light.position.set(0.74, 2.36, 0)
  lamp.add(light)
  const hit = orb(desk, [0, 0, 0], 0.058, mint, 4)
  const circle = ring(desk, [0, 0, 0], 0.24, mint)
  circle.rotation.x = 0
  const callout = tag(desk, [0, 3.27, -0.58], w[1], mint)
  return ({ step, a, b, t }) => {
    hit.position.set(1.7 - a * 1.48, 0.7 + 0.86 * a, -0.61)
    hit.visible = circle.visible = callout.visible = step === 1
    circle.position.copy(hit.position)
    circle.scale.setScalar(0.6 + (t % 1))
    monitor.sync(step)
    return [w[0] + '   /   3D', w[1] + '   /   PICK', 'CAM   /   ' + (1 + b * 1.2).toFixed(1) + '×'][step]
  }
}
const clients: Director = (k, w) => {
  const base = k.group()
  k.plate(base, 9.42, 3.89)
  const left = display(k, base, [-2.29, 0.03, -0.25], 'ELECTRON', '#61eccb', w)
  const right = display(k, base, [2.29, 0.03, -0.25], 'WEB  /  REACT', '#75bdff', w)
  left.unit.rotation.y = 0.16
  right.unit.rotation.y = -0.16
  const stream = k.group(base)
  k.cable(stream, [
    [-2.29, 0.18, 0.26],
    [-1.84, 0.25, 1.41],
    [0, 0.25, 1.52],
    [1.84, 0.25, 1.41],
    [2.29, 0.18, 0.26],
  ])
  for (const x of [-2.29, 2.29]) k.tag(base, [x, 3.26, -0.25], 'WO–032', x < 0 ? mint : blue)
  return ({ step }) => {
    left.sync(Number(step >= 1))
    right.sync(Number(step === 2))
    stream.visible = step > 0
    return ['WO–032', 'PATCH  /jobs/32', '2 / 2    SYNC ✓'][step]
  }
}
const sync: Director = (k, w) => {
  const { group, plate, box, cylinder, ring, tag } = k
  const deck = group()
  plate(deck, 9.7, 5.2)
  const reels = [-1, 1].map((d) => {
    const reel = group(deck, [d * 2.94, 0.17, -0.87])
    cylinder(reel, [0, 0.13, 0], 1.29, 0.19, ink)
    ring(reel, [0, 0.25, 0], 1.21, steel, 0.042, 0)
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3
      box(reel, [Math.sin(a) * 0.76, 0.24, Math.cos(a) * 0.76], [0.34, 0.09, 0.88], steel).rotation.y = a
    }
    cylinder(reel, [0, 0.31, 0], 0.32, 0.14, amber)
    ring(reel, [0, 0.391, 0], 0.2, amber)
    return reel
  })
  const screen = display(k, deck, [0, 0.02, -1.56], 'FRAME  /  24 FPS', '#72eaca', ['01 · IN', '02 · CUT', '03 · OUT'])
  screen.unit.scale.setScalar(0.78)
  const bars = Array.from({ length: 108 }, (_, j) => {
    const x = (j - 53.5) * 0.08
    return box(deck, [x, 0, 1.29], [0.047, 1, 0.29], j % 36 < 4 ? amber : mint, 0.93, 0)
  })
  const cursor = box(deck, [0, 1, 1.31], [0.029, 2.14, 1.17], 0xe3fbff, 1.25, 0)
  tag(deck, [-3.43, 0.37, 2.22], w[1], amber)
  tag(deck, [0, 2.68, -1.64], w[0])
  return ({ t, step }) => {
    screen.sync(step)
    reels.forEach((r) => (r.rotation.y = (t * Math.PI) / 2))
    const frame = t * 9
    bars.forEach((bar, i) => {
      const h = 0.08 + Math.abs(Math.sin(i * 2.29)) * (1.11 * Math.exp(-(i % 36) / 12) + 0.52 * Math.exp(-(((frame - i) / 4) ** 2)))
      bar.scale.y = h
      bar.position.y = 0.09 + h / 2
    })
    cursor.position.x = (frame - 54) * 0.08
    return '00:' + String(Math.floor(t)).padStart(2, '0') + ':' + String(Math.floor((t % 1) * 24)).padStart(2, '0') + '   /   24 FPS'
  }
}
const requirements: Director = (k, w) => {
  const { group, plate, box, tag, ring } = k
  const root = group()
  plate(root, 9, 4.5)
  const gate = group(root)
  for (const z of [-0.86, 0.86]) box(gate, [0, 1.25, z], [0.34, 2.5, 0.24], steel)
  box(gate, [0, 2.55, 0], [0.45, 0.29, 2.1], ink)
  const wall = box(gate, [0, 1.31, 0], [0.04, 2.32, 1.58], red, 1, 0, 0.28)
  tag(root, [0, 3.1, 0], 'UNIQUE', amber)
  const cards = [-1, 1].map((d) => {
    const card = group(root)
    box(card, [0, 1, 0], [2.27, 1.4, 0.14], 0x31465e)
    for (let i = 0; i < 29; i++) box(card, [-0.94 + i * 0.065, 0.77, 0.082], [i % 3 ? 0.027 : 0.051, 0.51, 0.015], 0xcef3f8, 1, 0)
    tag(card, [0, 1.42, 0.12], 'SN–0041', mint)
    ring(card, [0, 0.06, 0], 0.87, d < 0 ? red : mint)
    for (const x of [-0.98, 0.98]) box(card, [x, 0.18, 0], [0.08, 0.3, 0.08], steel)
    tag(card, [0, 2.12, 0], d < 0 ? 'POST /units' : '201 Created', d < 0 ? amber : mint)

    return card
  })
  const scanner = box(root, [0, 0.99, 0.19], [0.017, 1.47, 0.024], amber, 2.6, 0)
  return ({ a, b, step, t }) => {
    cards[0].position.x = -3.09 + 1.53 * a - 1.24 * b
    cards[1].position.x = 1.41 + 1.42 * a
    scanner.position.x = cards[0].position.x + Math.sin(t * Math.PI)
    wall.visible = step > 0
    return [w[0], w[1], '409   /   ' + w[2]][step]
  }
}
export const interfaces = { 'spatial-ui': workspace, 'desktop-app': clients, 'av-sync': sync, requirements }
