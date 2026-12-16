// 공정 심사 서류의 대조와 작업 간 선후 관계를 공간에 배치한다.
import type { Director } from './build'
import { amber, blue, ink, mint, red, steel } from './data'
import { easeInOutCubic, seg } from '../_host/three/helpers'
import { schedule } from './model'

const gantt: Director = ({ group, plate, box, tag, orb }, w) => {
  const deck = group()
  plate(deck, 10, 5.76)
  const x = (d: number) => -3.67 + d * 0.68
  for (let i = 0; i < 13; i++) {
    box(deck, [x(i), 0.02, 0], [0.012, 0.02, 4.54], steel, 1, 0)
    if (i < 12) tag(deck, [x(i + 0.5), 0.1, -2.49], String(i + 1).padStart(2, '0'), 0x94bed5, 0.244)
  }
  const tasks = schedule(0).map(({ start, end }, i) => {
    const z = -1.59 + i * 1.1
    const color = [blue, mint, amber, blue][i]
    tag(deck, [-4.24, 0.24, z], w[i], color, 0.28)
    const task = group(deck, [0, 0.15, z])
    box(task, [0, 0.14, 0], [0.65, 0.36, 0.62], color, 0.46)
    box(task, [0, 0.34, 0], [0.65, 0.035, 0.62], color, 0.96)
    box(deck, [x((start + end) / 2), 0.05, z], [0.68 * (end - start), 0.055, 0.84], 0x293844)
    const link = box(deck, [x(end), 0.35, z + 0.56], [0.043, 0.044, 1.09], mint, 2)
    link.visible = i < 3
    const pin = orb(deck, [x(end), 0.36, z], 0.076, 0xffffff)
    return { start, end, task, link, pin }
  })
  const late = box(deck, [x(7), 0.47, 0.6], [1.33, 0.1, 0.81], red, 1.1)
  const gate = box(deck, [0, 0.72, 0], [0.018, 1.4, 4.36], mint, 1, 0, 0.37)
  return ({ a, b, step, t }) => {
    tasks.forEach(({ start, end, task, link, pin }, i) => {
      const s = start + (i > 1 ? 2 * b : 0),
        e = end + (i === 1 ? 2 * a : i > 1 ? 2 * b : 0)
      task.scale.x = e - s
      task.position.x = x((s + e) / 2)
      link.position.x = pin.position.x = x(e)
    })
    late.visible = step === 1
    gate.position.x = x(t)
    return step === 1 ? 'D07 – D08    +2d' : w[4] + '   D' + String(schedule(step)[3].end).padStart(2, '0')
  }
}
const audit: Director = ({ group, box, plate, panel, tag, cylinder, ring }, w) => {
  const desk = group()
  plate(desk, 9.55, 5.17, amber)
  const files = Array.from({ length: 3 }, (_, i) => {
    const folder = group(desk, [(i - 1) * 2.9, 0.14, 0])
    box(folder, [0, 0, 0], [2.66, 0.14, 3.75], ink)
    for (let j = 0; j < 4; j++) box(folder, [0, 0.09 + 0.027 * j, 0], [2.43, 0.024, 3.34], steel).rotation.y = 0.007 * j
    panel(folder, [0, 0.201, 0], 2.43, 3.34, (c) => {
      c.fillStyle = '#d0dce0'
      c.fillRect(0, 0, 768, 480)
      c.fillStyle = '#152534'
      c.font = 'bold 58px monospace'
      c.fillText('QMS / 0' + (i + 1), 52, 85)
      c.fillRect(52, 104, 664, 4)
      for (let j = 0; j < 7; j++) {
        c.fillStyle = '#3e5c69'
        c.fillRect(58, 141 + j * 32, 45, 13)
        c.fillStyle = '#77929f'
        c.fillRect(126, 141 + j * 32, 397 + ((j * 57) % 165), 11)
      }
      c.fillStyle = '#125f62'
      c.font = 'bold 29px monospace'
      c.fillText('QA   /   RECORD', 52, 440)
    }).rotation.x = -Math.PI / 2
    box(folder, [0, 0.24, -1.68], [0.91, 0.13, 0.35], steel)
    tag(folder, [0, 0.42, -2.02], w[i], blue, 0.32)
    const seal = group(folder, [0.66, 0.23, 0.99])
    ring(seal, [0, 0, 0], 0.38, 0x006644, 0.035, 0.6)
    ring(seal, [0, 0, 0], 0.31, 0x006644, 0.012, 0.6)
    box(seal, [0.063, 0.025, -0.03], [0.31, 0.034, 0.066], 0x006644).rotation.y = 0.77
    box(seal, [-0.13, 0.025, 0.03], [0.166, 0.034, 0.066], 0x006644).rotation.y = -0.65
    return { folder, seal }
  })
  const stamp = group(desk)
  cylinder(stamp, [0, 0.093, 0], 0.441, 0.19, ink)
  cylinder(stamp, [0, 0.37, 0], 0.17, 0.48, steel)
  cylinder(stamp, [0, 0.72, 0], 0.39, 0.31, 0xb05b32)
  const problem = tag(desk, [0.15, 1.28, 1.8], w[3], red, 0.37)
  return ({ a, b, step, t }) => {
    files[1].folder.position.y = 0.14 + 0.43 * (a - b)
    const press = easeInOutCubic(seg(t, 8.8, 9.48)) - easeInOutCubic(seg(t, 9.54, 10.25))
    files[1].seal.visible = t >= 9.46
    stamp.position.set(0.66 + 3 * (1 - a) + 1.35 * easeInOutCubic(seg(t, 10, 11)) * b, 0.376 + 1.8 * (1 - press), 0.99)
    problem.visible = step === 1
    return ['QMS   /   02 of 03', 'R–02    /   ' + w[3], w[4] + '   03 / 03'][step]
  }
}
export const planning = { schedule: gantt, 'quality-audit': audit }
